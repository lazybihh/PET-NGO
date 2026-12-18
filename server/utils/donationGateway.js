import { createHmac, timingSafeEqual } from 'node:crypto';
import { getPaymentConfig } from './payment.js';
import PaymentEvent from '../models/PaymentEvent.js';
import Razorpay from 'razorpay';
import Donation from '../models/Donation.js';

export const paidStates = ['successful', 'partially_refunded', 'refunded'];

export function gateway(config) {
  return new Razorpay({ key_id: config.keyId, key_secret: config.secret });
}

export function matchesOrder(order, donation) {
  return order?.id && order.receipt === donation.reference && order.currency === donation.currency &&
    order.amount === donation.amountPaise && order.notes?.donationReference === donation.reference;
}

// Only recover an existing order. A timeout is not proof that creation failed.
export async function recoverOrder(client, donation) {
  const { items } = await client.orders.all({ receipt: donation.reference });
  const matches = items.filter(order => matchesOrder(order, donation));
  if (matches.length !== 1) return null;
  const orderId = matches[0].id;
  return Donation.findOneAndUpdate(
    { _id: donation._id, gatewayOrderId: '', status: 'pending' },
    { $set: { gatewayOrderId: orderId }, $push: { attempts: { provider: 'razorpay', status: 'created', orderId, message: 'Recovered by receipt' } } },
    { new: true },
  ) || null;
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
  const filter = { _id: donation._id, gatewayOrderId: payment.order_id, status: { $nin: paidStates } };
  const fields = { status, gatewayPaymentId: payment.id };
  if (captured) {
    fields.paidAt = now;
    fields.paymentMethod = payment.method || 'Razorpay';
    fields['receipt.number'] = donation.receipt?.number || 'KPS-R-' + donation.reference;
    fields['receipt.issuedAt'] = donation.receipt?.issuedAt || now;
  } else {
    filter.status = { $in: authorized ? ['pending', 'failed', 'processing'] : ['pending', 'processing'] };
    if (failed) filter.gatewayPaymentId = { $in: ['', payment.id] };
    else filter.$nor = [{ status: 'processing', gatewayPaymentId: payment.id }];
  }
  const updated = await Donation.findOneAndUpdate(filter, {
    $set: fields,
    $push: {
      attempts: { provider: 'razorpay', status: captured ? 'captured' : payment.status, orderId: payment.order_id, paymentId: payment.id, createdAt: now },
      history: { status, note: 'Razorpay confirmed ' + payment.status, at: now },
    },
  }, { new: true, runValidators: true });
  const current = updated || await Donation.findById(donation._id);
  if (captured && current.gatewayPaymentId !== payment.id) throw new Error('Conflicting capture');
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

export async function reconcilePayments(client, donation) {
  const { items } = await client.orders.fetchPayments(donation.gatewayOrderId);
  const payment = ['refunded','captured','authorized'].map(status => items.find(row => row.status === status)).find(Boolean);
  let updated = donation;
  if (payment) {
    updated = await recordPayment(donation, payment);
    if (payment.amount_refunded || payment.status === 'refunded') {
      let skip = 0;
      while (true) {
        const result = await client.payments.fetchMultipleRefund(payment.id, { count: 100, skip });
        for (const refund of result.items) updated = await recordRefund(updated, refund);
        if (result.items.length < 100) break;
        skip += result.items.length;
      }
    }
  }
  return { updated, checked: items.length, reconciliation: payment?.status || 'no-captured-payment-found' };
}

export async function donationWebhook(req, res) {
  let config;
  try { config = getPaymentConfig(); } catch { return res.sendStatus(503); }
  if (config.provider !== 'razorpay' || !Buffer.isBuffer(req.body)) return res.sendStatus(503);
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
      if (payload.event === 'order.paid') await reconcilePayments(gateway(config), donation);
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
