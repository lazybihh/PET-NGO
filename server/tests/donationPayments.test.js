import { test } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import mongoose from 'mongoose';
import { createHmac, createHash, randomUUID, randomBytes } from 'node:crypto';
import { once } from 'node:events';
import donationRoutes from '../routes/donationRoutes.js';
import { getPaymentConfig } from '../utils/payment.js';
import { callGateway, recoverOrder, reconcilePayments, reconcileUnresolvedDonations, setGatewayFactory, startReconciliationScheduler } from '../utils/donationGateway.js';
import Donation from '../models/Donation.js';
import Admin from '../models/Admin.js';
import Policy from '../models/Policies.js';
import PaymentEvent from '../models/PaymentEvent.js';
import DonationPage, { initializeDonationPage } from '../models/DonationPage.js';
import { sessionHash, SESSION_COOKIE } from '../middleware/auth.js';

const hash = value => createHash('sha256').update(value).digest('hex');
const accessToken = () => randomBytes(32).toString('hex');
const signature = (orderId, paymentId, secret = 'fixture-secret') => createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest('hex');
const capturedPayment = (orderId, paymentId, overrides = {}) => ({
  id: paymentId,
  order_id: orderId,
  currency: 'INR',
  amount: 50000,
  status: 'captured',
  captured: true,
  method: 'upi',
  amount_refunded: 0,
  created_at: 1700000000,
  ...overrides,
});

function buildClient(handlers = {}) {
  return {
    orders: {
      create: async data => handlers.createOrder
        ? handlers.createOrder(data)
        : { id: handlers.orderId || 'order_' + randomBytes(6).toString('hex'), receipt: data.receipt, amount: data.amount, currency: data.currency, notes: data.notes },
      all: async () => ({ items: handlers.orders || [] }),
      fetchPayments: async orderId => {
        if (handlers.fetchPayments) return handlers.fetchPayments(orderId);
        const payments = typeof handlers.payments === 'function' ? await handlers.payments(orderId) : handlers.payments || [];
        return { items: payments };
      },
    },
    payments: {
      fetch: async paymentId => {
        if (handlers.fetchPayment) return handlers.fetchPayment(paymentId);
        return typeof handlers.payment === 'function' ? handlers.payment(paymentId) : handlers.payment;
      },
      fetchMultipleRefund: async (paymentId, params) => {
        if (handlers.fetchRefunds) return handlers.fetchRefunds(paymentId, params);
        return { items: handlers.refunds || [] };
      },
    },
  };
}

test('webhook-free Razorpay verification and reconciliation', { skip: !process.env.TEST_MONGODB_URI, timeout: 180000 }, async t => {
  const dbName = 'kps_dp_' + randomBytes(6).toString('hex');
  await mongoose.connect(process.env.TEST_MONGODB_URI, { dbName, serverSelectionTimeoutMS: 10000 });
  t.after(async () => {
    setGatewayFactory(null);
    if (mongoose.connection.name === dbName) await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });
  Object.assign(process.env, {
    NODE_ENV: 'test',
    PAYMENT_MODE: 'razorpay',
    RAZORPAY_KEY_ID: 'rzp_test_fixture',
    RAZORPAY_KEY_SECRET: 'fixture-secret',
    RAZORPAY_WEBHOOK_SECRET: '',
    RAZORPAY_WEBHOOKS_ENABLED: '',
    RAZORPAY_ALLOW_TEST_IN_PRODUCTION: '',
    RAZORPAY_LIVE_ENABLED: '',
  });
  await Promise.all([Donation.init(), PaymentEvent.init(), initializeDonationPage()]);
  await Policy.collection.insertMany(['terms', 'privacy'].map(key => ({ key, published: { title: key }, publishedVersion: 1 })));
  const adminToken = randomBytes(32).toString('hex');
  await Admin.create({
    email: 'owner@example.com',
    passwordHash: 'fixture',
    role: 'owner',
    sessions: [{ hash: sessionHash(adminToken), expiresAt: new Date(Date.now() + 600000) }],
  });
  const admin = { cookie: SESSION_COOKIE + '=' + adminToken };

  let currentClient = buildClient();
  const gatewayConfigs = [];
  setGatewayFactory(config => {
    gatewayConfigs.push({ keyId: config.keyId, mode: config.mode, webhookEnabled: config.webhookEnabled, secretMatches: config.secret === 'fixture-secret' });
    return currentClient;
  });

  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json(), donationRoutes);
  app.use((error, req, res, next) => res.status(error.status || 500).json({ message: error.message }));
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  const base = 'http://127.0.0.1:' + server.address().port;
  let ipSequence = 0;
  async function request(path, expected, body, headers = {}, method) {
    const response = await fetch(base + path, {
      method: method || (body !== undefined ? 'POST' : 'GET'),
      headers: {
        'Content-Type': 'application/json',
        'X-Forwarded-For': `10.9.${Math.floor(ipSequence / 250)}.${(ipSequence++ % 250) + 1}`,
        ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await response.text();
    assert.equal(response.status, expected, path + ' ' + text.slice(0, 200));
    return response.headers.get('content-type')?.includes('json') ? JSON.parse(text) : text;
  }
  async function createDonation(overrides = {}) {
    const token = accessToken();
    const reference = 'KPS-PAY-' + randomBytes(4).toString('hex').toUpperCase();
    const orderId = overrides.gatewayOrderId ?? 'order_' + randomBytes(6).toString('hex');
    const doc = await Donation.create({
      reference,
      requestId: randomUUID(),
      donor: { name: 'Test Donor', email: 'donor@example.com', phone: '9876543210', anonymous: false },
      amountPaise: 50000,
      currency: 'INR',
      purposeId: 'general',
      purposeLabel: 'Wherever needed most',
      provider: 'razorpay',
      mode: 'test',
      status: 'pending',
      gatewayOrderId: orderId,
      accessTokenHash: hash(token),
      consent: { accepted: true, acceptedAt: new Date(), policyRevision: 'privacy:1;terms:1' },
      history: [{ status: 'pending', note: 'fixture' }],
      ...overrides,
    });
    return { doc, token, reference, orderId, accessToken: token };
  }
  const baseSettings = { batchSize: 25, intervalMs: 60000, lookbackHours: 168, timeoutMs: 200, maxBackoffMs: 600000 };

  await t.test('server-side order creation stores expected values and never exposes the key secret', async () => {
    await Donation.deleteMany({});
    let createdArgs;
    currentClient = buildClient({
      orderId: 'order_created_1',
      createOrder: data => {
        createdArgs = data;
        return { id: 'order_created_1', receipt: data.receipt, amount: data.amount, currency: data.currency, notes: data.notes };
      },
    });
    const config = await request('/donation/config', 200);
    assert.equal(config.enabled, true);
    assert.equal(config.provider, 'razorpay');
    assert.equal(config.mode, 'test');
    assert.equal(config.keyId, 'rzp_test_fixture');
    assert.equal(JSON.stringify(config).includes('fixture-secret'), false);
    const orderRequest = {
      requestId: randomUUID(),
      accessToken: accessToken(),
      name: 'Order Donor',
      phone: '9876543210',
      email: 'order@example.com',
      purposeId: 'general',
      amount: 500,
      amountPaise: 100,
      consent: true,
      anonymous: false,
    };
    const payment = await request('/donation/order', 201, orderRequest);
    assert.equal(payment.provider, 'razorpay');
    assert.equal(payment.mode, 'test');
    assert.equal(payment.keyId, 'rzp_test_fixture');
    assert.equal(payment.orderId, 'order_created_1');
    assert.equal(JSON.stringify(payment).includes('fixture-secret'), false);
    assert.equal(createdArgs.amount, 50000);
    assert.equal(createdArgs.currency, 'INR');
    assert.equal(createdArgs.notes.donationReference, payment.donation.reference);
    const stored = await Donation.findOne({ reference: payment.donation.reference });
    assert.equal(stored.amountPaise, 50000);
    assert.equal(stored.currency, 'INR');
    assert.equal(stored.mode, 'test');
    assert.equal(stored.gatewayOrderId, 'order_created_1');
    assert.equal(stored.status, 'pending');
    assert.equal(gatewayConfigs.at(-1).secretMatches, true);
    assert.equal(JSON.stringify(gatewayConfigs.at(-1)).includes('fixture-secret'), false);

    currentClient = buildClient({ fetchPayments: async () => {
      throw Object.assign(new Error('Authentication failed'), { statusCode: 401 });
    } });
    const retry = await request('/donation/order', 503, orderRequest);
    assert.match(retry.message, /Razorpay rejected the configured credentials/);
    assert.equal((await Donation.findOne({ reference: payment.donation.reference })).gatewayOrderId, payment.orderId);
    assert.equal(await Donation.countDocuments({ requestId: orderRequest.requestId }), 1);
  });

  await t.test('verification rejects forged signatures, substitution and amount or currency mismatches', async () => {
    await Donation.deleteMany({});
    const donation = await createDonation();
    const payId = 'pay_valid_1';
    const body = extra => ({
      reference: donation.reference,
      accessToken: donation.token,
      razorpay_order_id: donation.orderId,
      razorpay_payment_id: payId,
      razorpay_signature: signature(donation.orderId, payId),
      ...extra,
    });
    currentClient = buildClient({ payment: capturedPayment(donation.orderId, payId) });
    await request('/donation/verify', 400, body({ razorpay_signature: 'a'.repeat(64) }));
    await request('/donation/verify', 400, body({ razorpay_order_id: 'order_other' }));
    currentClient = buildClient({ payment: capturedPayment(donation.orderId, payId, { order_id: 'order_other' }) });
    await request('/donation/verify', 400, body());
    currentClient = buildClient({ payment: capturedPayment(donation.orderId, payId, { amount: 49900 }) });
    await request('/donation/verify', 400, body());
    currentClient = buildClient({ payment: capturedPayment(donation.orderId, payId, { currency: 'USD' }) });
    await request('/donation/verify', 400, body());
    currentClient = buildClient({ payment: capturedPayment(donation.orderId, 'pay_other') });
    await request('/donation/verify', 400, body());
    let current = await Donation.findById(donation.doc._id);
    assert.equal(current.status, 'pending');
    assert.equal(current.gatewayPaymentId, '');
    assert.equal(current.receipt.number, '');
    assert.equal(current.attempts.length, 0);
    currentClient = buildClient({ payment: capturedPayment(donation.orderId, payId, { captured: false }) });
    await request('/donation/verify', 409, body());
    current = await Donation.findById(donation.doc._id);
    assert.equal(current.status, 'pending');
    currentClient = buildClient({ fetchPayment: async () => { throw new Error('connect ECONNREFUSED'); } });
    const unavailable = await request('/donation/verify', 503, body());
    assert.match(unavailable.message, /temporarily unavailable/);
    assert.equal(JSON.stringify(unavailable).includes('fixture-secret'), false);
    current = await Donation.findById(donation.doc._id);
    assert.equal(current.status, 'pending');
    assert.equal(current.receipt.number, '');
    currentClient = buildClient({ payment: capturedPayment(donation.orderId, payId) });
    const verified = await request('/donation/verify', 200, body());
    assert.equal(verified.donation.status, 'successful');
    assert.equal(verified.donation.reference, donation.reference);
    current = await Donation.findById(donation.doc._id);
    assert.equal(current.status, 'successful');
    assert.equal(current.gatewayPaymentId, payId);
    assert.equal(current.receipt.number, 'KPS-R-' + donation.reference);
    assert.equal(current.attempts.filter(row => row.status === 'captured').length, 1);
    const receipt = await request('/donation/receipt/' + donation.reference, 200, undefined, { 'x-donation-access': donation.token });
    assert.match(receipt, /TEST RECEIPT - NO MONETARY OR TAX VALUE/);
  });

  await t.test('authorized uncaptured payments stay processing until capture and duplicate or concurrent verification is idempotent', async () => {
    await Donation.deleteMany({});
    const donation = await createDonation();
    const payId = 'pay_auth_1';
    const body = {
      reference: donation.reference,
      accessToken: donation.token,
      razorpay_order_id: donation.orderId,
      razorpay_payment_id: payId,
      razorpay_signature: signature(donation.orderId, payId),
    };
    currentClient = buildClient({ payment: capturedPayment(donation.orderId, payId, { status: 'authorized', captured: false }) });
    const first = await request('/donation/verify', 200, body);
    assert.equal(first.donation.status, 'processing');
    let current = await Donation.findById(donation.doc._id);
    assert.equal(current.status, 'processing');
    assert.equal(current.receipt.number, '');
    assert.equal(current.paidAt, undefined);
    await request('/donation/receipt/' + donation.reference, 409, undefined, { 'x-donation-access': donation.token });
    currentClient = buildClient({ payments: [capturedPayment(donation.orderId, payId)] });
    const config = getPaymentConfig(process.env);
    const reconciled = await reconcileUnresolvedDonations({ client: currentClient, config, settings: baseSettings });
    assert.equal(reconciled.recovered, 1);
    current = await Donation.findById(donation.doc._id);
    assert.equal(current.status, 'successful');
    const issuedAt = current.receipt.issuedAt.toISOString();
    currentClient = buildClient({ payment: capturedPayment(donation.orderId, payId) });
    const duplicate = await request('/donation/verify', 200, body);
    assert.equal(duplicate.donation.status, 'successful');
    current = await Donation.findById(donation.doc._id);
    assert.equal(current.attempts.filter(row => row.status === 'captured').length, 1);
    assert.equal(current.history.filter(row => row.status === 'successful').length, 1);
    assert.equal(current.receipt.issuedAt.toISOString(), issuedAt);
    await request('/donation/receipt/' + donation.reference, 404, undefined, { 'x-donation-access': 'f'.repeat(64) });
    await request('/admin/donations/' + donation.doc._id + '/receipt', 401);
    const adminReceipt = await request('/admin/donations/' + donation.doc._id + '/receipt', 200, undefined, admin);
    assert.match(adminReceipt, /TEST RECEIPT/);

    const race = await createDonation();
    const racePay = 'pay_race_1';
    currentClient = buildClient({ payment: capturedPayment(race.orderId, racePay) });
    const raceBody = {
      reference: race.reference,
      accessToken: race.token,
      razorpay_order_id: race.orderId,
      razorpay_payment_id: racePay,
      razorpay_signature: signature(race.orderId, racePay),
    };
    const raceResults = await Promise.all([
      request('/donation/verify', 200, raceBody),
      request('/donation/verify', 200, raceBody),
    ]);
    assert.ok(raceResults.every(result => result.donation.status === 'successful'));
    const raceDoc = await Donation.findById(race.doc._id);
    assert.equal(raceDoc.attempts.filter(row => row.status === 'captured').length, 1);
    assert.equal(raceDoc.history.filter(row => row.status === 'successful').length, 1);
    assert.equal(raceDoc.receipt.number, 'KPS-R-' + race.reference);
  });

  await t.test('reconciliation recovers missed callbacks, handles attempts, failures, refunds, backoff, batches and overlap', async () => {
    const config = getPaymentConfig(process.env);
    const now = new Date();
    await Donation.deleteMany({});
    const missed = await createDonation({ status: 'failed' });
    currentClient = buildClient({
      payments: [
        capturedPayment(missed.orderId, 'pay_fail_a', { status: 'failed', captured: false, created_at: 100 }),
        capturedPayment(missed.orderId, 'pay_cap_a', { created_at: 200 }),
      ],
    });
    let run = await reconcileUnresolvedDonations({ client: currentClient, config, settings: baseSettings, now });
    assert.equal(run.recovered, 1);
    let current = await Donation.findById(missed.doc._id);
    assert.equal(current.status, 'successful');
    assert.equal(current.gatewayPaymentId, 'pay_cap_a');
    assert.equal(current.attempts.filter(row => row.status === 'captured').length, 1);
    assert.equal(current.receipt.number, 'KPS-R-' + missed.reference);
    assert.equal(current.reconcileAfter, null);
    run = await reconcileUnresolvedDonations({ client: currentClient, config, settings: baseSettings, now: new Date(now.getTime() + 3600000) });
    assert.equal(run.scanned, 0);
    current = await Donation.findById(missed.doc._id);
    assert.equal(current.receipt.number, 'KPS-R-' + missed.reference);

    await Donation.deleteMany({});
    const failed = await createDonation();
    currentClient = buildClient({ payments: [capturedPayment(failed.orderId, 'pay_only_fail', { status: 'failed', captured: false })] });
    run = await reconcileUnresolvedDonations({ client: currentClient, config, settings: baseSettings, now });
    assert.equal(run.scanned, 1);
    current = await Donation.findById(failed.doc._id);
    assert.equal(current.status, 'failed');
    assert.equal(current.receipt.number, '');
    assert.equal(current.attempts.filter(row => row.status === 'failed').length, 1);
    await reconcileUnresolvedDonations({ client: currentClient, config, settings: baseSettings, now: new Date(now.getTime() + 61000) });
    current = await Donation.findById(failed.doc._id);
    assert.equal(current.attempts.filter(row => row.status === 'failed').length, 1);

    await Donation.deleteMany({});
    const delayed = await createDonation();
    currentClient = buildClient({ payments: [capturedPayment(delayed.orderId, 'pay_created', { status: 'created', captured: false })] });
    await reconcileUnresolvedDonations({ client: currentClient, config, settings: baseSettings, now });
    current = await Donation.findById(delayed.doc._id);
    assert.equal(current.status, 'pending');
    currentClient = buildClient({ payments: [capturedPayment(delayed.orderId, 'pay_auth_b', { status: 'authorized', captured: false })] });
    await reconcileUnresolvedDonations({ client: currentClient, config, settings: baseSettings, now: new Date(now.getTime() + 61000) });
    current = await Donation.findById(delayed.doc._id);
    assert.equal(current.status, 'processing');
    assert.equal(current.receipt.number, '');

    await Donation.deleteMany({});
    const flaky = await createDonation();
    currentClient = buildClient({ fetchPayments: async () => { throw new Error('timeout'); } });
    run = await reconcileUnresolvedDonations({ client: currentClient, config, settings: baseSettings, now });
    assert.equal(run.failed, 1);
    current = await Donation.findById(flaky.doc._id);
    assert.equal(current.status, 'pending');
    assert.equal(current.reconcileAttempts, 1);
    assert.ok(current.reconcileAfter > now);
    assert.match(current.reconcileError, /retry scheduled/);
    currentClient = buildClient({ payments: [capturedPayment(flaky.orderId, 'pay_flaky_ok')] });
    run = await reconcileUnresolvedDonations({ client: currentClient, config, settings: baseSettings, now: new Date(now.getTime() + 1000) });
    assert.equal(run.scanned, 0);
    run = await reconcileUnresolvedDonations({ client: currentClient, config, settings: baseSettings, now: new Date(current.reconcileAfter.getTime() + 1) });
    assert.equal(run.recovered, 1);
    current = await Donation.findById(flaky.doc._id);
    assert.equal(current.status, 'successful');
    assert.equal(current.reconcileAttempts, 0);
    assert.equal(current.reconcileError, '');

    await Donation.deleteMany({});
    const hung = await createDonation();
    let releaseHung;
    currentClient = buildClient({ fetchPayments: () => new Promise(resolve => { releaseHung = resolve; }) });
    run = await reconcileUnresolvedDonations({ client: currentClient, config, settings: { ...baseSettings, timeoutMs: 30 }, now });
    releaseHung({ items: [] });
    assert.equal(run.failed, 1);
    current = await Donation.findById(hung.doc._id);
    assert.equal(current.status, 'pending');

    await Donation.deleteMany({});
    const refunded = await createDonation();
    currentClient = buildClient({
      payments: [capturedPayment(refunded.orderId, 'pay_refund_1', { amount_refunded: 20000 })],
      refunds: [{ id: 'rfnd_test_1', payment_id: 'pay_refund_1', amount: 20000, currency: 'INR', status: 'processed' }],
    });
    run = await reconcileUnresolvedDonations({ client: currentClient, config, settings: baseSettings, now });
    assert.equal(run.recovered, 1);
    current = await Donation.findById(refunded.doc._id);
    assert.equal(current.status, 'partially_refunded');
    assert.equal(current.refunds.length, 1);
    assert.equal(current.refunds[0].status, 'processed');
    const idempotent = await reconcilePayments(currentClient, current, 500);
    assert.equal(idempotent.updated.status, 'partially_refunded');
    assert.equal(idempotent.updated.refunds.length, 1);

    await Donation.deleteMany({});
    const pendingRefund = await createDonation();
    currentClient = buildClient({
      payments: [capturedPayment(pendingRefund.orderId, 'pay_refund_2', { amount_refunded: 50000 })],
      refunds: [{ id: 'rfnd_test_2', payment_id: 'pay_refund_2', amount: 50000, currency: 'INR', status: 'pending' }],
    });
    await reconcileUnresolvedDonations({ client: currentClient, config, settings: baseSettings, now });
    current = await Donation.findById(pendingRefund.doc._id);
    assert.equal(current.status, 'successful');
    assert.equal(current.refunds[0].status, 'pending');
    currentClient = buildClient({
      payments: [capturedPayment(pendingRefund.orderId, 'pay_refund_2', { amount_refunded: 50000 })],
      refunds: [{ id: 'rfnd_test_2', payment_id: 'pay_refund_2', amount: 50000, currency: 'INR', status: 'processed' }],
    });
    const finalRefund = await reconcilePayments(currentClient, current, 500);
    assert.equal(finalRefund.updated.status, 'refunded');
    assert.equal(finalRefund.updated.refunds.length, 1);
    assert.equal(finalRefund.updated.refunds[0].status, 'processed');

    await Donation.deleteMany({});
    const testDonation = await createDonation();
    const liveDonation = await createDonation({ mode: 'live' });
    currentClient = buildClient({ payments: [capturedPayment(testDonation.orderId, 'pay_mode_test')] });
    run = await reconcileUnresolvedDonations({ client: currentClient, config, settings: baseSettings, now });
    assert.equal(run.scanned, 1);
    assert.equal(run.recovered, 1);
    current = await Donation.findById(testDonation.doc._id);
    assert.equal(current.status, 'successful');
    const liveCurrent = await Donation.findById(liveDonation.doc._id);
    assert.equal(liveCurrent.status, 'pending');
    assert.equal(liveCurrent.reconcileAttempts, 0);

    await Donation.deleteMany({});
    const batchDocs = [await createDonation(), await createDonation(), await createDonation()];
    const paymentMap = new Map(batchDocs.map((item, index) => [item.orderId, capturedPayment(item.orderId, 'pay_batch_' + index)]));
    currentClient = buildClient({ payments: orderId => [paymentMap.get(orderId)] });
    run = await reconcileUnresolvedDonations({ client: currentClient, config, settings: { ...baseSettings, batchSize: 2 }, now });
    assert.equal(run.scanned, 2);
    assert.equal(run.recovered, 2);
    run = await reconcileUnresolvedDonations({ client: currentClient, config, settings: { ...baseSettings, batchSize: 2 }, now: new Date(now.getTime() + 61000) });
    assert.equal(run.recovered, 1);

    await Donation.deleteMany({});
    const overlap = await createDonation();
    let release;
    const hold = new Promise(resolve => { release = resolve; });
    currentClient = buildClient({ payments: async () => { await hold; return [capturedPayment(overlap.orderId, 'pay_overlap')]; } });
    const firstRun = reconcileUnresolvedDonations({ client: currentClient, config, settings: baseSettings, now });
    const secondRun = await reconcileUnresolvedDonations({ client: currentClient, config, settings: baseSettings, now });
    assert.equal(secondRun.skipped, true);
    assert.equal(secondRun.reason, 'already-running');
    release();
    const firstResult = await firstRun;
    assert.equal(firstResult.recovered, 1);
    current = await Donation.findById(overlap.doc._id);
    assert.equal(current.status, 'successful');
    assert.equal(current.attempts.filter(row => row.status === 'captured').length, 1);
  });

  await t.test('scheduler recovers missing orders and synchronizes dashboard refunds', async () => {
    await Donation.deleteMany({});
    const config = getPaymentConfig(process.env);
    const pending = await createDonation({ gatewayOrderId: '' });
    const orderId = 'order_recovered_scheduler';
    const order = { id: orderId, receipt: pending.reference, notes: { donationReference: pending.reference }, amount: 50000, currency: 'INR' };
    const now = new Date();
    let creates = 0;
    const payment = capturedPayment(orderId, 'pay_recovered_scheduler');
    const client = buildClient({ orders: [order], payments: [payment], createOrder: () => { creates++; throw Error('unexpected create'); } });
    const recovered = await reconcileUnresolvedDonations({ client, config, settings: baseSettings, now });
    assert.equal(recovered.recovered, 1);
    assert.equal(creates, 0);
    let current = await Donation.findById(pending.doc._id);
    assert.equal(current.gatewayOrderId, orderId);
    assert.equal(current.status, 'successful');
    for (const [day, amount, status] of [[1, 20000, 'partially_refunded'], [2, 50000, 'refunded']]) {
      const refundClient = buildClient({
        payments: [{ ...payment, amount_refunded: amount }],
        refunds: [{ id: 'rfnd_dashboard_1', payment_id: payment.id, amount: 20000, currency: 'INR', status: 'processed' },
          ...(day === 2 ? [{ id: 'rfnd_dashboard_2', payment_id: payment.id, amount: 30000, currency: 'INR', status: 'processed' }] : [])],
      });
      const result = await reconcileUnresolvedDonations({ client: refundClient, config, settings: baseSettings, now: new Date(now.getTime() + day * 86400000 + 1000) });
      assert.equal(result.refundChecked, 1);
      current = await Donation.findById(pending.doc._id);
      assert.equal(current.status, status);
      assert.equal(current.refunds.length, day);
    }
  });

  await t.test('unconfirmed orders are separate from pending payments', async () => {
    await Donation.deleteMany({});
    const local = await createDonation({ gatewayOrderId: '' });
    const linked = await createDonation();
    const pending = await request('/admin/donations?mode=test&status=pending', 200, undefined, admin);
    assert.equal(pending.stats.pending, 1);
    assert.deepEqual(pending.items.map(row => row.reference), [linked.reference]);
    const attempts = await request('/admin/donations?mode=test&status=order_unconfirmed', 200, undefined, admin);
    assert.deepEqual(attempts.items.map(row => row.reference), [local.reference]);
    assert.equal(attempts.items[0].adminStatus, 'order_unconfirmed');
  });

  await t.test('admin reconciliation, unresolved review, mode separation, demo isolation and scheduler', async () => {
    await Donation.deleteMany({});
    const razorpayDonation = await createDonation({ createdAt: new Date(Date.now() - 8 * 86400000) });
    currentClient = buildClient({});
    await request('/donation/demo/complete', 404, { reference: razorpayDonation.reference, accessToken: razorpayDonation.token, outcome: 'success' });
    let current = await Donation.findById(razorpayDonation.doc._id);
    assert.equal(current.status, 'pending');
    currentClient = buildClient({ payments: [capturedPayment(razorpayDonation.orderId, 'pay_admin_1', { amount: 100 })] });
    await request('/admin/donations/' + razorpayDonation.doc._id + '/reconcile', 503, {}, admin);
    current = await Donation.findById(razorpayDonation.doc._id);
    assert.equal(current.status, 'pending');
    const unresolved = await request('/admin/donations?mode=test&unresolved=1', 200, undefined, admin);
    assert.equal(unresolved.total, 1);
    assert.equal(unresolved.items[0]._id, String(razorpayDonation.doc._id));
    assert.equal(unresolved.items[0].provider, 'razorpay');
    assert.equal(unresolved.items[0].gatewayOrderId, razorpayDonation.orderId);
    const demoToken = accessToken();
    await Donation.create({
      reference: 'KPS-DEMO-ADMIN',
      requestId: randomUUID(),
      donor: { name: 'Demo Donor', email: 'demo@example.com', phone: '9876543210', anonymous: false },
      amountPaise: 90000,
      currency: 'INR',
      purposeId: 'general',
      purposeLabel: 'Wherever needed most',
      provider: 'demo',
      mode: 'demo',
      status: 'successful',
      gatewayOrderId: 'DEMO-ORDER-1',
      gatewayPaymentId: 'DEMO-PAY-1',
      paidAt: new Date(),
      receipt: { number: 'KPS-R-KPS-DEMO-ADMIN', issuedAt: new Date() },
      accessTokenHash: hash(demoToken),
      consent: { accepted: true, acceptedAt: new Date(), policyRevision: 'privacy:1;terms:1' },
    });
    currentClient = buildClient({ payments: [capturedPayment(razorpayDonation.orderId, 'pay_admin_1')] });
    const reconciled = await request('/admin/donations/' + razorpayDonation.doc._id + '/reconcile', 200, {}, admin);
    assert.equal(reconciled.donation.status, 'successful');
    assert.equal(reconciled.gatewayPaymentsChecked, 1);
    assert.equal(reconciled.reconciliation, 'captured');
    current = await Donation.findById(razorpayDonation.doc._id);
    assert.equal(current.receipt.number, 'KPS-R-' + razorpayDonation.reference);
    assert.equal(current.attempts.filter(row => row.status === 'captured').length, 1);
    assert.equal((await request('/admin/donations?mode=test&unresolved=1', 200, undefined, admin)).total, 0);
    const testList = await request('/admin/donations?mode=test', 200, undefined, admin);
    assert.equal(testList.total, 1);
    assert.equal(testList.items[0].reference, razorpayDonation.reference);
    assert.equal(testList.stats.received, 50000);
    const demoList = await request('/admin/donations?mode=demo', 200, undefined, admin);
    assert.equal(demoList.total, 1);
    assert.equal(demoList.stats.received, 90000);
    const liveList = await request('/admin/donations?mode=live', 200, undefined, admin);
    assert.equal(liveList.total, 0);
    assert.equal(liveList.stats.received, 0);
    const detail = await request('/admin/donations/' + razorpayDonation.doc._id, 200, undefined, admin);
    assert.equal(detail.gatewayPaymentId, 'pay_admin_1');
    assert.ok(detail.reconciliation.lastAttemptAt);

    await Donation.deleteMany({});
    const scheduled = await createDonation();
    currentClient = buildClient({ payments: [capturedPayment(scheduled.orderId, 'pay_scheduled')] });
    const logs = [];
    const stop = startReconciliationScheduler({
      env: process.env,
      settings: { enabled: true, initialDelayMs: 5, intervalMs: 15, batchSize: 5, lookbackHours: 168, timeoutMs: 200, maxBackoffMs: 1000 },
      logger: { error: message => logs.push(message) },
    });
    const deadline = Date.now() + 3000;
    while (Date.now() < deadline) {
      const fresh = await Donation.findById(scheduled.doc._id).lean();
      if (fresh.status === 'successful') break;
      await new Promise(resolve => setTimeout(resolve, 20));
    }
    stop();
    const scheduledDoc = await Donation.findById(scheduled.doc._id).lean();
    assert.equal(scheduledDoc.status, 'successful');
    assert.equal(scheduledDoc.attempts.filter(row => row.status === 'captured').length, 1);
    assert.equal(logs.some(line => line.includes('fixture-secret')), false);
  });
});

test('gateway timeout does not release capacity while the underlying promise is outstanding', async () => {
  const releases = [];
  const requests = Array.from({ length: 8 }, () => callGateway(() => new Promise(resolve => releases.push(resolve)), 10));
  const keepAlive = setTimeout(() => {}, 1000);
  try {
    const results = await Promise.allSettled(requests);
    assert.ok(results.every(result => result.status === 'rejected' && /timed out/.test(result.reason.message)));
    await assert.rejects(callGateway(() => { throw Error('must never start'); }), /capacity exhausted/);
  } finally {
    releases.forEach(resolve => resolve());
    clearTimeout(keepAlive);
  }
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(await callGateway(() => Promise.resolve('ok')), 'ok');
});

test('scheduler selects missing order IDs and bounds independent refund checks without a database', async () => {
  const now = new Date('2026-01-10T00:00:00Z');
  const queries = [];
  const updates = [];
  const pending = { _id: 'pending', reference: 'KPS-PENDING', status: 'pending', mode: 'test', amountPaise: 50000, currency: 'INR', gatewayOrderId: '' };
  const captured = { _id: 'paid', status: 'successful', gatewayOrderId: 'order_paid' };
  const model = {
    find(query) {
      queries.push(query);
      return { sort() { return this; }, limit(size) {
        assert.equal(size, 2);
        return Promise.resolve(queries.length === 1 ? [pending] : [captured]);
      } };
    },
    async updateOne(filter, update) { updates.push({ filter, update }); },
  };
  const client = buildClient({ orders: [] });
  const result = await reconcileUnresolvedDonations({
    client, model, config: { provider: 'razorpay', mode: 'test', enabled: true }, now,
    settings: { batchSize: 2, intervalMs: 60000, lookbackHours: 168, timeoutMs: 100, maxBackoffMs: 600000 },
    reconcile: async (_client, donation) => {
      assert.equal(donation, captured);
      return { updated: { ...donation, status: 'partially_refunded' }, checked: 1 };
    },
  });
  assert.equal(queries[0].gatewayOrderId, undefined);
  assert.equal(queries[0].createdAt.$gte.toISOString(), '2026-01-03T00:00:00.000Z');
  assert.deepEqual(queries[1].status.$in, ['successful', 'partially_refunded']);
  assert.equal(queries[1].createdAt, undefined);
  assert.equal(result.failed, 1);
  assert.equal(result.refundChecked, 1);
  assert.equal(updates.length, 2);
});

test('order recovery accepts only a unique matching receipt and never creates an order', async t => {
  const donation = { _id: 'fixture', reference: 'KPS-RECOVERY', provider: 'razorpay', mode: 'test', currency: 'INR', amountPaise: 50000, gatewayOrderId: '' };
  const order = { id: 'order_match', receipt: donation.reference, notes: { donationReference: donation.reference }, currency: 'INR', amount: 50000 };
  const update = t.mock.method(Donation, 'findOneAndUpdate', async (filter, patch) => {
    assert.deepEqual(filter.gatewayOrderId, { $in: ['', null] });
    assert.equal(filter.mode, donation.mode);
    return { ...donation, gatewayOrderId: patch.$set.gatewayOrderId };
  });
  const client = buildClient({ orders: [order, { ...order, id: 'order_invalid', amount: 100 }], createOrder: () => assert.fail('recovery must never create orders') });
  assert.equal((await recoverOrder(client, donation)).gatewayOrderId, order.id);
  assert.equal(update.mock.callCount(), 1);
  const ambiguous = buildClient({ orders: [order, { ...order, id: 'order_second' }] });
  assert.equal(await recoverOrder(ambiguous, donation), null);
  assert.equal(update.mock.callCount(), 1);
});


test('only confirmed order authentication rejections permit a fresh creation', async t => {
  const original = process.env;
  process.env = { ...original, NODE_ENV: 'test', PAYMENT_MODE: 'auto', RAZORPAY_KEY_ID: 'rzp_test_fixture', RAZORPAY_KEY_SECRET: 'fixture' };
  t.after(() => {
    process.env = original;
    setGatewayFactory(null);
  });
  const purposes = [{ id: 'general', label: 'General', active: true }];
  t.mock.method(DonationPage, 'findOne', () => ({ lean: () => ({ form: { minimum: 1, maximum: 1000, purposes } }) }));
  t.mock.method(Policy, 'find', () => ({ select: () => ({ lean: () => [
    { key: 'privacy', published: true }, { key: 'terms', published: true },
  ] }) }));
  let saved;
  t.mock.method(Donation, 'findOne', () => ({ select: () => saved && { ...saved } }));
  t.mock.method(Donation, 'create', data => {
    saved = { currency: 'INR', ...data, _id: 'fixture' };
    return saved;
  });
  function update(filter, patch) {
    if (Object.keys(filter).some(key => filter[key] !== saved[key])) return null;
    Object.assign(saved, patch.$set);
    return { ...saved };
  }
  t.mock.method(Donation, 'updateOne', update);
  t.mock.method(Donation, 'findOneAndUpdate', update);
  const handler = donationRoutes.stack.find(layer => layer.route?.path === '/donation/order').route.stack.at(-1).handle;
  const body = { requestId: randomUUID(), accessToken: accessToken(), name: 'Example', phone: '9876543210', amount: 500, purposeId: 'general', consent: true };
  async function submit() {
    const response = {
      set() { return this; },
      status(code) { this.code = code; return this; },
      json() {},
    };
    try {
      await handler({ body }, response);
      return response.code;
    } catch (error) {
      if (error.status !== 409) throw error;
      return error.status;
    }
  }
  for (const failure of [401, 403, 504]) {
    saved = null;
    let creates = 0;
    setGatewayFactory(() => ({ orders: {
      async create(data) {
        creates++;
        if (creates === 1) throw Object.assign(new Error('Gateway error'), { statusCode: failure });
        return { ...data, id: 'order_example' };
      },
      async all() { return { items: [] }; },
    } }));
    assert.equal(await submit(), 503);
    const reference = saved.reference;
    const results = await Promise.all([submit(), submit()]);
    assert.deepEqual(results.sort(), failure === 504 ? [409, 409] : [201, 409]);
    assert.equal(creates, failure === 504 ? 1 : 2);
    assert.equal(saved.reference, reference);
    assert.equal(saved.gatewayOrderId, failure === 504 ? '' : 'order_example');
  }
});
