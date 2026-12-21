import { createHmac, timingSafeEqual } from 'node:crypto';
import { getPaymentConfig, getReconciliationSettings } from './payment.js';
import PaymentEvent from '../models/PaymentEvent.js';
import Razorpay from 'razorpay';
import Donation from '../models/Donation.js';

export const paidStates = ['successful', 'partially_refunded', 'refunded'];
export const unresolvedStatuses = ['pending', 'processing', 'failed', 'cancelled', 'expired'];

const defaultGatewayFactory = config => {
  const client = new Razorpay({ key_id: config.keyId, key_secret: config.secret });
  // The SDK uses Axios internally. Abort the underlying HTTP request, including connection setup.
  client.api.rq.interceptors.request.use(request => ({
    ...request,
    timeout: config.apiTimeoutMs ?? 8000,
    signal: AbortSignal.timeout(config.apiTimeoutMs ?? 8000),
  }));
  return client;
};
let gatewayFactory = defaultGatewayFactory;
export function setGatewayFactory(factory) {
  gatewayFactory = typeof factory === 'function' ? factory : defaultGatewayFactory;
}
export function gateway(config) {
  return gatewayFactory(config);
}

let pendingGatewayRequests = 0;
export async function callGateway(start, timeoutMs = 8000) {
  if (pendingGatewayRequests >= 8) throw new Error('Gateway request capacity exhausted');
  pendingGatewayRequests++;
  const promise = Promise.resolve().then(start).finally(() => { pendingGatewayRequests--; });
  let timer;
  try {
    return await Promise.race([
      Promise.resolve(promise),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('Gateway request timed out')), timeoutMs);
        timer.unref?.();
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

export function matchesOrder(order, donation) {
  return order?.id && order.receipt === donation.reference && order.currency === donation.currency &&
    order.amount === donation.amountPaise && order.notes?.donationReference === donation.reference;
}

// Only recover an existing order. A timeout is not proof that creation failed.
export async function recoverOrder(client, donation, timeoutMs = 8000) {
  const { items } = await callGateway(() => client.orders.all({ receipt: donation.reference, count: 100 }), timeoutMs);
  // A full page cannot establish that the matching receipt is unique.
  if (!Array.isArray(items) || items.length >= 100) return null;
  const matches = items.filter(order => matchesOrder(order, donation));
  if (matches.length !== 1) return null;
  const orderId = matches[0].id;
  const linked = await Donation.findOneAndUpdate(
    { _id: donation._id, gatewayOrderId: { $in: ['', null] }, status: { $in: unresolvedStatuses }, provider: 'razorpay', mode: donation.mode },
    { $set: { gatewayOrderId: orderId }, $push: { attempts: { provider: 'razorpay', status: 'created', orderId, message: 'Recovered by receipt' } } },
    { new: true },
  );
  if (linked) return linked;
  const current = await Donation.findById(donation._id);
  return current?.gatewayOrderId === orderId ? current : null;
}

export async function recordPayment(donation, payment) {
  if (donation.provider !== 'razorpay' || !payment?.id || !donation.gatewayOrderId ||
      payment.order_id !== donation.gatewayOrderId || payment.amount !== donation.amountPaise ||
      payment.currency !== donation.currency) throw new Error('Gateway payment mismatch');
  const captured = ['captured', 'refunded'].includes(payment.status);
  if (captured && payment.captured !== true) throw new Error('Unconfirmed capture');
  const authorized = payment.status === 'authorized';
  const failed = payment.status === 'failed';
  if (!captured && !authorized && !failed) return donation;
  const now = new Date();
  const status = captured ? 'successful' : failed ? 'failed' : 'processing';
  const filter = { _id: donation._id, gatewayOrderId: payment.order_id, provider: 'razorpay', status: { $nin: paidStates } };
  const fields = { status, gatewayPaymentId: payment.id };
  if (captured) {
    fields.paidAt = now;
    fields.paymentMethod = payment.method || 'Razorpay';
    fields['receipt.number'] = donation.receipt?.number || 'KPS-R-' + donation.reference;
    fields['receipt.issuedAt'] = donation.receipt?.issuedAt || now;
  } else if (authorized) {
    filter.attempts = { $not: { $elemMatch: { paymentId: payment.id, status: 'authorized' } } };
    filter.$nor = [{ status: 'processing', gatewayPaymentId: payment.id }];
  } else {
    filter.status = { $in: ['pending', 'failed', 'cancelled', 'expired'] };
    filter.attempts = { $not: { $elemMatch: { paymentId: payment.id, status: 'failed' } } };
  }
  const updated = await Donation.findOneAndUpdate(filter, {
    $set: fields,
    $push: {
      attempts: { provider: 'razorpay', status: captured ? 'captured' : payment.status, orderId: payment.order_id, paymentId: payment.id, createdAt: now },
      history: { status, note: 'Razorpay confirmed ' + payment.status, at: now },
    },
  }, { new: true, runValidators: true });
  const current = updated || await Donation.findById(donation._id);
  if (!current) throw new Error('Donation not found');
  if (captured && current.gatewayPaymentId !== payment.id) throw new Error('Conflicting capture');
  if (paidStates.includes(current.status) && current.gatewayPaymentId !== payment.id) throw new Error('Conflicting capture');
  return current;
}

// Compare and swap the refund history, including concurrent distinct partial refunds.
export async function recordRefund(donation, refund) {
  if (!refund?.id || !refund.payment_id || !Number.isSafeInteger(refund.amount) || refund.amount <= 0 ||
      refund.currency !== donation.currency || !['processed','pending','failed'].includes(refund.status)) throw new Error('Invalid refund');
  for (let attempt = 0; attempt < 5; attempt++) {
    const current = await Donation.findById(donation._id).lean();
    if (!current || current.provider !== 'razorpay' || current.gatewayPaymentId !== refund.payment_id ||
        !paidStates.includes(current.status)) throw new Error('Capture not recorded');
    const refunds = current.refunds || [];
    const existing = refunds.find(row => row.providerRefundId === refund.id);
    if (existing && existing.amountPaise !== refund.amount) throw new Error('Refund amount mismatch');
    if (existing && (existing.status === refund.status || existing.status === 'processed' ||
        (existing.status === 'failed' && refund.status === 'pending'))) return current;
    if (existing) existing.status = refund.status;
    else refunds.push({ providerRefundId: refund.id, amountPaise: refund.amount, status: refund.status, reason: 'Razorpay refund', createdAt: new Date() });
    const total = refunds.reduce((sum, row) => sum + (row.status === 'processed' ? row.amountPaise : 0), 0);
    if (total > current.amountPaise) throw new Error('Refund exceeds capture');
    const status = total === current.amountPaise ? 'refunded' : total ? 'partially_refunded' : current.status;
    const updated = await Donation.findOneAndUpdate({ _id: current._id, __v: current.__v ?? 0, status: current.status }, {
      $set: { refunds, status }, $inc: { __v: 1 },
      $push: { history: { status, note: 'Refund ' + refund.id + ' ' + refund.status, at: new Date() } },
    }, { new: true, runValidators: true });
    if (updated) return updated;
  }
  throw new Error('Concurrent refund updates');
}

export async function reconcilePayments(client, donation, timeoutMs = 8000) {
  const { items } = await callGateway(() => client.orders.fetchPayments(donation.gatewayOrderId), timeoutMs);
  const list = Array.isArray(items) ? items : [];
  const capturedPayments = list.filter(row => ['captured', 'refunded'].includes(row.status) && row.captured === true);
  const existing = donation.gatewayPaymentId ? capturedPayments.find(row => row.id === donation.gatewayPaymentId) : null;
  const chosenCaptured = existing || capturedPayments.find(row => row.status === 'refunded') || capturedPayments.find(row => row.status === 'captured') || capturedPayments[0];
  const authorized = list.find(row => row.status === 'authorized');
  const inProgress = list.some(row => row.status === 'created');
  const latestFailed = list.filter(row => row.status === 'failed')
    .sort((a, b) => (Number(b.created_at) || 0) - (Number(a.created_at) || 0))[0];
  if (paidStates.includes(donation.status) && !existing) throw new Error('Recorded capture missing from gateway response');
  const payment = chosenCaptured || authorized || (!inProgress ? latestFailed : null);
  let updated = donation;
  if (payment) {
    updated = await recordPayment(donation, payment);
    if (['captured', 'refunded'].includes(payment.status) && payment.captured === true &&
        (payment.amount_refunded || payment.status === 'refunded' || paidStates.includes(donation.status) || donation.refunds?.some(refund => refund.status === 'pending'))) {
      let skip = 0;
      for (let page = 0; page < 20; page++) {
        const result = await callGateway(() => client.payments.fetchMultipleRefund(payment.id, { count: 100, skip }), timeoutMs);
        const refunds = Array.isArray(result?.items) ? result.items : [];
        for (const refund of refunds) updated = await recordRefund(updated, refund);
        if (refunds.length < 100) break;
        skip += refunds.length;
        if (page === 19) throw new Error('Refund pagination limit reached');
      }
    }
  }
  return { updated, checked: list.length, reconciliation: payment?.status || 'no-captured-payment-found' };
}

let activeReconciliation = null;

export async function reconcileUnresolvedDonations({ client, config, settings = {}, now = new Date(), model = Donation, reconcile = reconcilePayments } = {}) {
  if (activeReconciliation) return { skipped: true, reason: 'already-running', scanned: 0, checked: 0, recovered: 0, failed: 0 };
  activeReconciliation = runReconciliation({ client, config, settings, now, model, reconcile });
  try {
    return await activeReconciliation;
  } finally {
    activeReconciliation = null;
  }
}

async function runReconciliation({ client, config, settings, now, model, reconcile }) {
  const resolved = { ...getReconciliationSettings(), ...settings };
  const paymentConfig = config || getPaymentConfig();
  if (!paymentConfig.enabled || paymentConfig.provider !== 'razorpay') {
    return { skipped: true, reason: 'gateway-not-active', scanned: 0, checked: 0, recovered: 0, failed: 0 };
  }
  const gatewayClient = client || gateway(paymentConfig);
  const timeoutMs = settings.timeoutMs ?? resolved.timeoutMs ?? paymentConfig.apiTimeoutMs;
  const cutoff = new Date(now.getTime() - resolved.lookbackHours * 3600000);
  const query = {
    provider: 'razorpay',
    mode: paymentConfig.mode,
    orderAuthRejected: { $ne: true },
    status: { $in: unresolvedStatuses },
    createdAt: { $gte: cutoff },
    $or: [{ reconcileAfter: { $exists: false } }, { reconcileAfter: null }, { reconcileAfter: { $lte: now } }],
  };
  const rows = await model.find(query).sort({ reconcileAfter: 1, createdAt: 1 }).limit(resolved.batchSize);
  // Separate capacity and cadence for paid donations, including older captures.
  const refundCutoff = new Date(now.getTime() - 24 * 3600000);
  const refundRows = await model.find({
    provider: 'razorpay', mode: paymentConfig.mode,
    gatewayOrderId: { $type: 'string', $gt: '' },
    status: { $in: ['successful', 'partially_refunded'] },
    $and: [
      { $or: [{ lastReconciledAt: null }, { lastReconciledAt: { $lte: refundCutoff } }] },
      { $or: [{ reconcileAfter: null }, { reconcileAfter: { $lte: now } }] },
    ],
  }).sort({ lastReconciledAt: 1, createdAt: 1 }).limit(resolved.batchSize);
  let checked = 0;
  let recovered = 0;
  let failed = 0;
  for (const donation of rows) {
    try {
      const linked = donation.gatewayOrderId ? donation : await recoverOrder(gatewayClient, donation, timeoutMs);
      if (!linked) throw new Error('No unique matching gateway order');
      const result = await reconcile(gatewayClient, linked, timeoutMs);
      const updated = result?.updated || donation;
      checked += result?.checked || 0;
      if (paidStates.includes(updated.status)) {
        recovered++;
        await model.updateOne({ _id: donation._id }, {
          $set: { reconcileAttempts: 0, lastReconciledAt: now, reconcileError: '' },
          $unset: { reconcileAfter: 1 },
        });
      } else {
        await model.updateOne({ _id: donation._id, status: { $nin: paidStates } }, {
          $set: { reconcileAttempts: 0, lastReconciledAt: now, reconcileError: '', reconcileAfter: new Date(now.getTime() + resolved.intervalMs) },
        });
      }
    } catch {
      failed++;
      const attempts = (donation.reconcileAttempts || 0) + 1;
      const delay = Math.min(resolved.maxBackoffMs, resolved.intervalMs * 2 ** Math.min(attempts - 1, 5));
      await model.updateOne({ _id: donation._id, status: { $nin: paidStates } }, {
        $set: {
          reconcileAttempts: attempts,
          lastReconciledAt: now,
          reconcileAfter: new Date(now.getTime() + delay),
          reconcileError: 'Gateway request failed; retry scheduled.',
        },
      });
    }
  }
  let refundChecked = 0;
  let refundFailed = 0;
  for (const donation of refundRows) {
    try {
      await reconcile(gatewayClient, donation, timeoutMs);
      refundChecked++;
      await model.updateOne({ _id: donation._id }, {
        $set: { lastReconciledAt: now, reconcileError: '', reconcileAttempts: 0 },
        $unset: { reconcileAfter: 1 },
      });
    } catch {
      refundFailed++;
      await model.updateOne({ _id: donation._id, status: { $in: ['successful', 'partially_refunded'] } }, {
        $inc: { reconcileAttempts: 1 },
        $set: { lastReconciledAt: now, reconcileError: 'Refund reconciliation failed; retry scheduled.', reconcileAfter: new Date(now.getTime() + 24 * 3600000) },
      });
    }
  }
  return { skipped: false, scanned: rows.length, checked, recovered, failed, refundScanned: refundRows.length, refundChecked, refundFailed };
}

let activeSchedulerStop = null;
export function startReconciliationScheduler({ env = process.env, settings, logger = console, run = reconcileUnresolvedDonations } = {}) {
  if (activeSchedulerStop) return activeSchedulerStop;
  const resolved = { ...getReconciliationSettings(), ...(settings || {}) };
  if (!resolved.enabled) return () => {};
  let stopped = false;
  let timer = null;
  const stop = () => {
    stopped = true;
    if (timer) clearTimeout(timer);
    timer = null;
    if (activeSchedulerStop === stop) activeSchedulerStop = null;
  };
  const schedule = delay => {
    if (stopped) return;
    timer = setTimeout(tick, delay);
    timer.unref?.();
  };
  const tick = async () => {
    if (stopped) return;
    try {
      const config = getPaymentConfig(env);
      if (config.enabled && config.provider === 'razorpay') {
        await run({ config, settings: resolved });
      }
    } catch (error) {
      const message = error?.code === 'PAYMENT_CONFIGURATION_ERROR'
        ? error.message
        : 'Donation reconciliation skipped due to an unexpected error.';
      logger.error?.(message);
    } finally {
      schedule(resolved.intervalMs);
    }
  };
  activeSchedulerStop = stop;
  schedule(resolved.initialDelayMs ?? Math.min(resolved.intervalMs, 10000));
  return stop;
}

export async function donationWebhook(req, res) {
  let config;
  try { config = getPaymentConfig(); } catch { return res.sendStatus(503); }
  if (config.provider !== 'razorpay' || !config.webhookEnabled || !config.webhookSecret || !Buffer.isBuffer(req.body)) return res.sendStatus(503);
  const signature = req.get('x-razorpay-signature') || '';
  const expected = createHmac('sha256', config.webhookSecret).update(req.body).digest();
  if (!/^[a-f0-9]{64}$/i.test(signature) || !timingSafeEqual(expected, Buffer.from(signature, 'hex'))) return res.sendStatus(400);
  let payload;
  try { payload = JSON.parse(req.body.toString('utf8')); } catch { return res.sendStatus(400); }
  const id = req.get('x-razorpay-event-id');
  if (!id || id.length > 160 || typeof payload?.event !== 'string') return res.sendStatus(400);
  const eventId = config.mode + ':' + id;
  let event;
  try {
    event = await PaymentEvent.create({ eventId, event: payload.event });
  } catch (error) {
    if (error.code !== 11000) throw error;
    event = await PaymentEvent.findOneAndUpdate({
      eventId, $or: [{ status: 'failed' }, { status: 'processing', updatedAt: { $lt: new Date(Date.now() - 60000) } }],
    }, { $set: { status: 'processing', lastError: '' } }, { new: true });
    if (!event) {
      if (await PaymentEvent.exists({ eventId, status: 'processed' })) return res.json({ received: true, duplicate: true });
      return res.sendStatus(503);
    }
  }
  const lease = { _id: event._id, status: 'processing', updatedAt: event.updatedAt };
  try {
    const scope = { provider: 'razorpay', mode: config.mode };
    if (['payment.captured','payment.authorized','payment.failed','order.paid'].includes(payload.event)) {
      const payment = payload.payload?.payment?.entity;
      const orderId = payment?.order_id || payload.payload?.order?.entity?.id;
      if (!orderId || typeof orderId !== 'string') throw new Error('Missing order');
      const donation = await Donation.findOne({ ...scope, gatewayOrderId: orderId });
      if (!donation) throw new Error('Order not yet linked');
      if (payload.event === 'order.paid') await reconcilePayments(gateway(config), donation, config.apiTimeoutMs);
      else {
        if (payload.event !== 'payment.' + payment?.status) throw new Error('Event mismatch');
        await recordPayment(donation, payment);
      }
    } else if (['refund.created','refund.processed','refund.failed'].includes(payload.event)) {
      const refund = payload.payload?.refund?.entity;
      if (!refund?.payment_id || typeof refund.payment_id !== 'string') throw new Error('Missing payment');
      let donation = await Donation.findOne({ ...scope, gatewayPaymentId: refund.payment_id });
      if (!donation || !paidStates.includes(donation.status)) {
        const payment = await gateway(config).payments.fetch(refund.payment_id);
        if (!payment.order_id || payment.id !== refund.payment_id) throw new Error('Payment mismatch');
        donation = await Donation.findOne({ ...scope, gatewayOrderId: payment.order_id });
        if (!donation) throw new Error('Order not yet linked');
        donation = await recordPayment(donation, payment);
      }
      await recordRefund(donation, refund);
    }
    await PaymentEvent.updateOne(lease, { $set: { status: 'processed', processedAt: new Date() } });
    res.json({ received: true });
  } catch {
    await PaymentEvent.updateOne(lease, { $set: { status: 'failed', lastError: 'Payment reconciliation required' } });
    res.sendStatus(503);
  }
}
