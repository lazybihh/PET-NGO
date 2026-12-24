import sharp from 'sharp';
import { fileURLToPath } from 'node:url';
import { gateway, matchesOrder, recoverOrder, recordPayment, reconcilePayments, paidStates, callGateway, unresolvedStatuses } from '../utils/donationGateway.js';
import { Router } from 'express';
import path from 'node:path';
import { once } from 'node:events';
import { createHash, createHmac, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { rateLimit } from 'express-rate-limit';
import DonationPage, { donationPageContent, completeDonationPageCopy, donationFormCopy, donationSupportingCopy } from '../models/DonationPage.js';
import Donation from '../models/Donation.js';
import Policy from '../models/Policies.js';
import { requireAdmin } from '../middleware/auth.js';
import { upload, storeImage, deleteImage, badRequest, uploadRoot } from '../middleware/upload.js';
import { csvText, csvPhone, csvRow } from './contactRoutes.js';
import { isGatewayAuthError, gatewayFailureMessage, getPaymentConfig, validateDonationInput } from '../utils/payment.js';

const router = Router();
router.use(['/donation', '/admin/donation', '/admin/donations'], (req, res, next) => {
  if (req.method === 'POST' && req.body?.reference !== undefined && typeof req.body.reference !== 'string') return res.sendStatus(400);
  next();
});
const lookupLimit = rateLimit({ windowMs: 60000, limit: 60, standardHeaders: true, legacyHeaders: false });

const bad = message => Object.assign(new Error(message), { status: 400 });
const notFound = message => Object.assign(new Error(message), { status: 404 });
const conflict = message => Object.assign(new Error(message), { status: 409 });
const hash = value => createHash('sha256').update(value).digest('hex');
const noStore = res => res.set('Cache-Control', 'no-store, private');
const limit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 12, standardHeaders: 'draft-8', legacyHeaders: false, message: { message: 'Too many donation attempts. Please wait and try again.' } });
const paymentConfig = () => { try { return getPaymentConfig(); } catch (error) { error.status = 503; throw error; } };
const pageDoc = () => DonationPage.findOne({ key: 'donation' }).lean();
const imageSlots = data => new Map([
  ['introductionImage', [data.introduction, 'image']],
  ...(data.impact?.cards || []).map(card => [`impact:${card.id}`, [card, 'image']]),
]);
const referencedImages = data => new Set([...imageSlots(data).values()].map(([object, field]) => object[field]).filter(Boolean));
export async function serveDonationImage(req, res) {
  const name = req.params.filename;
  if (!/^[a-f0-9-]{36}\.webp$/.test(name)) return res.status(404).end();
  const document = await pageDoc();
  if (!document || !referencedImages(document).has(`/uploads/donation/${name}`)) return res.status(404).end();
  res.set('Cache-Control', 'no-store');
  res.sendFile(name, { root: path.join(uploadRoot, 'donation'), dotfiles: 'deny', cacheControl: false }, error => {
    if (error && !res.headersSent) res.status(error.status === 404 ? 404 : 500).end();
  });
}
const publicPage = doc => ({ ...donationPageContent(doc), _id: undefined, key: undefined, revision: undefined });
// A local reservation can exist before Razorpay confirms an order.
const unconfirmedOrder = { $and: [
  { $eq: ['$provider', 'razorpay'] },
  { $eq: ['$status', 'pending'] },
  { $eq: [{ $ifNull: ['$gatewayOrderId', ''] }, ''] },
] };
const adminStatus = d => d.provider === 'razorpay' && d.status === 'pending' && !d.gatewayOrderId
  ? 'order_unconfirmed' : d.status;

const safeDonation = d => ({ reference: d.reference, amount: d.amountPaise / 100, currency: d.currency, purposeLabel: d.purposeLabel, status: d.status, mode: d.mode, provider: d.provider, paymentMethod: d.paymentMethod, paidAt: d.paidAt, createdAt: d.createdAt, refunds: d.refunds?.map(r => ({ amount: r.amountPaise / 100, status: r.status, reference: r.providerRefundId || '' })) || [] });
const moneyMode = config => config.mode;

let logo;
async function receiptPdf(d) {
  logo ??= await sharp(fileURLToPath(new URL('../../public/images/branding/logo.webp', import.meta.url)))
    .resize(128, 128, { fit: 'contain', background: '#ffffff' }).flatten({ background: '#ffffff' })
    .jpeg().toBuffer().then(buffer => buffer.toString('hex') + '>').catch(() => '');
  const refunded = d.refunds.filter(row => row.status === 'processed').reduce((sum, row) => sum + row.amountPaise, 0);
  const esc = value => String(value ?? '').replace(/[\\()]/g, '\\$&').replace(/[^\x20-\x7E]/g, '?');
  const paidDate = d.paidAt ? new Date(d.paidAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'long', timeStyle: 'short' }) : 'Not available';
  const demo = d.mode === 'demo' || d.mode === 'test';
  const commands = [
    '0.965 0.957 0.925 rg 0 0 612 792 re f',
    '0.10 0.25 0.17 rg 42 680 528 70 re f',
    logo ? 'q 52 0 0 52 503 689 cm /Logo Do Q' : '',
    '1 1 1 rg BT /F2 22 Tf 64 718 Td (KIND PET SOUL) Tj ET',
    '0.91 0.78 0.48 rg BT /F1 9 Tf 64 697 Td (DONATION ACKNOWLEDGEMENT) Tj ET',
    '0.10 0.25 0.17 rg BT /F2 19 Tf 58 630 Td (Thank you for your kindness.) Tj ET',
    '0.35 0.40 0.35 rg BT /F1 10 Tf 58 607 Td (Your contribution has been recorded as a confirmed payment.) Tj ET',
    '0.80 0.77 0.68 RG 58 580 m 554 580 l S',
    '0.35 0.40 0.35 rg BT /F1 9 Tf 58 548 Td (DONATION AMOUNT) Tj ET',
    `0.10 0.25 0.17 rg BT /F2 27 Tf 58 510 Td (INR ${(d.amountPaise / 100).toFixed(2)}) Tj ET`,
    '0.80 0.77 0.68 RG 58 480 m 554 480 l S',
  ];
  const fields = [
    ['Receipt number', d.receipt?.number || 'Not issued'],
    ['Donation reference', d.reference],
    ['Donor name', d.donor?.name || 'Donor'],
    ['Donation purpose', d.purposeLabel],
    ['Payment date (IST)', paidDate],
    ['Payment reference', d.gatewayPaymentId || 'Not available'],
    ['Payment method', d.paymentMethod || d.provider],
    ['Payment environment', d.mode.toUpperCase()],
    ['Refunded (INR)', (refunded / 100).toFixed(2)],
    ['Net amount (INR)', ((d.amountPaise - refunded) / 100).toFixed(2)],
  ];
  let y = 448;
  for (const [label, value] of fields) {
    commands.push(`0.42 0.46 0.41 rg BT /F1 9 Tf 58 ${y} Td (${esc(label.toUpperCase())}) Tj ET`);
    const size = Math.min(11, 390 / Math.max(1, esc(value).length));
    commands.push(`0.12 0.17 0.13 rg BT /F2 ${size} Tf 210 ${y} Td (${esc(value)}) Tj ET`);
    y -= 27;
  }
  commands.push('0.80 0.77 0.68 RG 58 170 m 554 170 l S');
  commands.push(`0.10 0.25 0.17 rg BT /F2 10 Tf 58 142 Td (${demo ? d.mode.toUpperCase() + ' RECEIPT - NO MONETARY OR TAX VALUE' : 'Donation acknowledgement - not a statutory tax certificate'}) Tj ET`);
  commands.push('0.38 0.42 0.38 rg BT /F1 8 Tf 58 116 Td (No NGO registration, tax exemption or statutory eligibility is represented by this document.) Tj ET');
  commands.push('0.38 0.42 0.38 rg BT /F1 8 Tf 58 92 Td (Please retain this acknowledgement for your personal records.) Tj ET');
  const stream = commands.join('\n');
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << ${logo ? '/XObject << /Logo 7 0 R >>' : ''} /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>',
    `<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`,
  ];
  if (logo) objects.push(`<< /Type /XObject /Subtype /Image /Width 128 /Height 128 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter [/ASCIIHexDecode /DCTDecode] /Length ${logo.length} >>\nstream\n${logo}\nendstream`);
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((object, index) => { offsets.push(Buffer.byteLength(pdf)); pdf += `${index + 1} 0 obj\n${object}\nendobj\n`; });
  const xref = Buffer.byteLength(pdf);
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let index = 1; index < offsets.length; index++) pdf += `${String(offsets[index]).padStart(10, '0')} 00000 n \n`;
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(pdf);
}

router.get('/donation', async (req, res) => {
  const doc = await pageDoc();
  if (!doc) return res.status(503).json({ message: 'Donation page content is unavailable.' });
  res.set('Cache-Control', 'no-cache').json(publicPage(doc));
});
router.get('/donation/config', (req, res) => {
  const config = paymentConfig();
  noStore(res).json({ enabled: config.enabled, provider: config.provider, mode: config.mode, keyId: config.keyId || '' });
});

router.post('/donation/order', limit, async (req, res) => {
  const config = paymentConfig();
  if (!config.enabled) return res.status(503).json({ message: 'Online donations are temporarily unavailable. Please contact the team.' });
  const page = await pageDoc();
  if (!page) return res.status(503).json({ message: 'Donation page content is unavailable.' });
  const policies = await Policy.find({ key: { $in: ['privacy','terms'] } }).select('key published publishedVersion').lean();
  const privacy = policies.find(p => p.key === 'privacy'); const terms = policies.find(p => p.key === 'terms');
  if (!privacy?.published || !terms?.published) return res.status(503).json({ message: 'Donations are temporarily unavailable until the current Privacy Policy and Terms & Conditions have been reviewed and published by an administrator.' });
  const input = validateDonationInput(req.body, page);
  if (typeof req.body.accessToken !== 'string' || !/^[a-f0-9]{64}$/.test(req.body.accessToken)) throw bad('Invalid donation token.');
  let previous = await Donation.findOne({ requestId: input.requestId }).select('+accessTokenHash');
  if (previous) {
    if (previous.amountPaise !== input.amountPaise || previous.donor.name !== input.donor.name || previous.donor.email !== input.donor.email || previous.donor.phone !== input.donor.phone || previous.donor.anonymous !== input.donor.anonymous || previous.purposeId !== input.purposeId) throw conflict('This request ID was already used with different donation details.');
    const token = req.body.accessToken;
    if (token && previous.accessTokenHash === hash(token)) {
      if (config.provider !== previous.provider || config.mode !== previous.mode) throw Object.assign(new Error('The payment environment changed after this donation was started. Check its status before continuing.'), { status: 409 });
      try {
        if (!previous.gatewayOrderId && previous.provider === 'razorpay') {
          if (previous.orderAuthRejected && previous.status === 'pending') {
            // Only one concurrent retry may submit a replacement order.
            const claimed = await Donation.findOneAndUpdate({
              _id: previous._id,
              gatewayOrderId: '',
              status: 'pending',
              orderAuthRejected: true,
            }, { $set: { orderAuthRejected: false } }, { new: true });
            if (!claimed) throw conflict('Another retry is in progress. Check this donation again shortly.');
            return createCheckoutOrder(claimed, config, token, res);
          }
          previous = await recoverOrder(gateway(config), previous, config.apiTimeoutMs);
          if (!previous) throw conflict('The original order is still unconfirmed. Retry this same request later.');
        }
        if (!previous.gatewayOrderId || ['cancelled','expired'].includes(previous.status)) throw conflict('This payment attempt cannot be safely resumed. Check its status and start a fresh donation only when the original attempt is resolved.');
        if (previous.provider === 'razorpay' && !paidStates.includes(previous.status)) {
          const { updated } = await reconcilePayments(gateway(config), previous, config.apiTimeoutMs);
          previous = updated;
        }
      } catch (error) {
        if (error.status) throw error;
        throw Object.assign(new Error(gatewayFailureMessage(error, 'resume')), { status: 503 });
      }
      return noStore(res).json({ donation: safeDonation(previous), accessToken: token, provider: previous.provider, mode: previous.mode, orderId: previous.gatewayOrderId, keyId: config.keyId || '', name: previous.donor.name, email: previous.donor.email, phone: previous.donor.phone });
    }
    throw conflict('This donation request already exists. Start a new donation if it is safe to do so.');
  }
  const accessToken = typeof req.body.accessToken === 'string' && /^[a-f0-9]{64}$/.test(req.body.accessToken) ? req.body.accessToken : '';
  if (!accessToken) throw bad('A secure donation access token is required.');
  const reference = `KPS-${new Date().toISOString().slice(0,10).replaceAll('-','')}-${randomBytes(4).toString('hex').toUpperCase()}`;
  const demoOrder = config.provider === 'demo' ? 'DEMO-' + randomUUID() : '';
  const donation = await Donation.create({ ...input, gatewayOrderId: demoOrder, reference, accessTokenHash: hash(accessToken), consent: { accepted: true, acceptedAt: new Date(), policyRevision: `privacy:${privacy.publishedVersion};terms:${terms.publishedVersion}` }, provider: config.provider, mode: moneyMode(config), status: 'pending', history: [{ status: 'pending', note: demoOrder ? 'Demo order created.' : 'Order creation requested.' }] });
  return createCheckoutOrder(donation, config, accessToken, res);
});

async function createCheckoutOrder(donation, config, accessToken, res) {
  const { reference, gatewayOrderId: demoOrder } = donation;
  let authRejected = false;
  try {
    let orderId = demoOrder;
    if (!orderId) {
      const order = await callGateway(() => gateway(config).orders.create({
        amount: donation.amountPaise, currency: 'INR', receipt: reference, notes: { donationReference: reference },
      }), config.apiTimeoutMs).catch(error => {
        // Only an explicit rejection of creation permits a new attempt.
        authRejected = isGatewayAuthError(error);
        throw error;
      });
      if (!matchesOrder(order, donation)) throw new Error('Order mismatch');
      orderId = order.id;
    }
    await Donation.updateOne({ _id: donation._id, gatewayOrderId: demoOrder }, {
      $set: { gatewayOrderId: orderId },
      $push: { attempts: { provider: config.provider, status: 'created', orderId } },
    });
    noStore(res).status(201).json({ donation: safeDonation(donation), accessToken, provider: config.provider, mode: config.mode, orderId, keyId: config.keyId || '', name: donation.donor.name, email: donation.donor.email, phone: donation.donor.phone });
  } catch (error) {
    // Log the real cause server-side (never the secret) so a 503 can be diagnosed.
    console.error('[donation] order creation failed:', {
      reference,
      status: error?.statusCode ?? error?.status,
      code: error?.error?.code,
      description: error?.error?.description || error?.message,
    });
    const note = authRejected
      ? 'Razorpay rejected order authentication. Retry after correcting credentials.'
      : 'Order creation unconfirmed. Recover by receipt.';
    await Donation.updateOne({ _id: donation._id, status: 'pending', gatewayOrderId: '' }, {
      $set: { orderAuthRejected: authRejected },
      $push: { history: { status: 'pending', note } },
    });
    return noStore(res).status(503).json({ message: gatewayFailureMessage(error, 'create'), reference });
  }
}

router.post('/donation/demo/complete', limit, async (req, res) => {
  const config = paymentConfig();
  if (config.provider !== 'demo' || process.env.NODE_ENV === 'production') {
    throw Object.assign(new Error('Demo payments are unavailable.'), { status: 404 });
  }
  const { reference, accessToken, outcome } = req.body || {};
  if (!['success', 'failed', 'pending', 'cancelled'].includes(outcome)) throw bad('Invalid demo payment outcome.');
  if (typeof reference !== 'string' || typeof accessToken !== 'string') throw bad('Missing reference or access token.');
  const donation = await Donation.findOne({ reference }).select('+accessTokenHash');
  if (!donation || donation.provider !== 'demo' || donation.mode !== 'demo' || !accessToken || donation.accessTokenHash !== hash(accessToken)) throw notFound('Donation could not be found.');
  if (['successful', 'refunded', 'partially_refunded'].includes(donation.status)) return noStore(res).json({ donation: safeDonation(donation) });
  if (!['pending', 'processing'].includes(donation.status)) throw conflict('This donation can no longer be completed.');

  const paymentId = outcome === 'success' ? `DEMO-PAY-${randomBytes(8).toString('hex').toUpperCase()}` : '';
  const next = outcome === 'success' ? 'successful' : outcome === 'failed' ? 'failed' : outcome === 'cancelled' ? 'cancelled' : 'pending';
  const now = new Date();
  const update = {
    $push: {
      attempts: { provider: 'demo', status: outcome === 'success' ? 'captured' : outcome, orderId: donation.gatewayOrderId, paymentId, message: `Demo outcome: ${outcome}`, createdAt: now },
      history: { status: next, note: `Demo payment ${outcome}.`, at: now },
    },
  };
  if (outcome === 'success') {
    update.$set = { status: 'successful', paymentMethod: 'Demo', gatewayPaymentId: paymentId, paidAt: now, 'receipt.number': 'KPS-R-' + donation.reference, 'receipt.issuedAt': now };
  } else if (outcome === 'failed' || outcome === 'cancelled') {
    update.$set = { status: next };
  }
  const updated = await Donation.findOneAndUpdate(
    { _id: donation._id, status: { $in: ['pending', 'processing'] }, provider: 'demo', mode: 'demo' },
    update,
    { new: true, runValidators: true },
  );
  if (!updated) {
    const current = await Donation.findById(donation._id);
    if (current && ['successful', 'refunded', 'partially_refunded'].includes(current.status)) return noStore(res).json({ donation: safeDonation(current) });
    throw conflict('This donation was updated by another request. Refresh its status before continuing.');
  }
  noStore(res).json({ donation: safeDonation(updated) });
});

router.post('/donation/verify', limit, async (req, res) => {
  const { reference, accessToken, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body || {};
  if (typeof razorpay_signature !== 'string' || typeof razorpay_order_id !== 'string' || typeof razorpay_payment_id !== 'string' || !/^[a-f0-9]{64}$/i.test(razorpay_signature || '')) throw bad('Payment verification details are incomplete.');
  if (typeof reference !== 'string' || typeof accessToken !== 'string') throw bad('Missing reference or access token.');
  const donation = await Donation.findOne({ reference }).select('+accessTokenHash');
  if (!donation || !accessToken || donation.accessTokenHash !== hash(accessToken)) throw notFound('Donation could not be found.');
  if (donation.provider !== 'razorpay' || donation.gatewayOrderId !== razorpay_order_id) throw bad('Payment order does not match this donation.');
  if (['successful', 'partially_refunded', 'refunded'].includes(donation.status)) {
    if (donation.gatewayPaymentId === razorpay_payment_id) return noStore(res).json({ donation: safeDonation(donation) });
    throw conflict('This donation already has a different verified payment.');
  }
  const config = paymentConfig();
  if (config.provider !== 'razorpay' || config.mode !== donation.mode) throw Object.assign(new Error('The payment configuration does not match this donation. Contact support before retrying.'), { status: 503 });
  const expected = createHmac('sha256', config.secret).update(`${donation.gatewayOrderId}|${razorpay_payment_id}`).digest('hex');
  const a = Buffer.from(expected, 'hex'); const b = Buffer.from(razorpay_signature, 'hex');
  if (a.length !== b.length || !timingSafeEqual(a, b)) throw bad('Payment signature verification failed.');

  let payment;
  try { payment = await callGateway(() => gateway(config).payments.fetch(razorpay_payment_id), config.apiTimeoutMs); }
  catch { throw Object.assign(new Error('Payment verification is temporarily unavailable. Do not pay again. Check this donation status shortly.'), { status: 503 }); }
  if (!payment || payment.id !== razorpay_payment_id || payment.order_id !== donation.gatewayOrderId ||
      payment.amount !== donation.amountPaise || payment.currency !== donation.currency) throw bad('Payment mismatch.');
  if (['captured','refunded'].includes(payment.status) && payment.captured !== true) throw conflict('The payment is not captured yet. Check the donation status again shortly.');
  let updated;
  try { updated = await recordPayment(donation, payment); }
  catch (error) {
    if (error.message === 'Conflicting capture') throw conflict('A different payment is already recorded for this donation.');
    if (error.message === 'Gateway payment mismatch' || error.message === 'Unconfirmed capture') throw bad('Payment mismatch.');
    throw error;
  }
  if (paidStates.includes(updated.status) && updated.gatewayPaymentId !== payment.id) throw conflict('Different payment already recorded.');
  noStore(res).json({ donation: safeDonation(updated) });
});

router.get('/donation/status/:reference', lookupLimit, async (req, res) => {
  const token = req.get('x-donation-access');
  const donation = await Donation.findOne({ reference: req.params.reference }).select('+accessTokenHash');
  if (!donation || !token || donation.accessTokenHash !== hash(token)) throw notFound('Donation could not be found.');
  noStore(res).json({ donation: safeDonation(donation) });
});

router.get('/donation/receipt/:reference', lookupLimit, async (req, res) => {
  const token = req.get('x-donation-access');
  const d = await Donation.findOne({ reference: req.params.reference }).select('+accessTokenHash');
  if (!d || !token || d.accessTokenHash !== hash(token)) throw notFound('Receipt could not be found.');
  if (!['successful', 'partially_refunded', 'refunded'].includes(d.status)) throw conflict('A receipt is available only after a confirmed successful payment.');
    noStore(res).type('application/pdf').set('Content-Disposition', `attachment; filename="${d.receipt.number}.pdf"`).send(await receiptPdf(d));
});


router.get('/admin/donations/:id/receipt', requireAdmin, async (req,res) => {
  const d = await Donation.findById(req.params.id).lean();
  if (!d) throw notFound('Donation not found.');
  if (!['successful','partially_refunded','refunded'].includes(d.status)) throw conflict('A receipt is available only for a confirmed successful donation.');
  noStore(res).type('application/pdf').set('Content-Disposition', `attachment; filename=\"${d.receipt.number}.pdf\"`).send(await receiptPdf(d));
});

router.get('/admin/donation', requireAdmin, async (req, res) => { const d = await pageDoc(); if (!d) return res.status(503).json({ message: 'Donation page content unavailable.' }); noStore(res).json(donationPageContent(d)); });
router.put('/admin/donation', requireAdmin, upload.any(), async (req, res) => {
  const current = await pageDoc(); if (!current) throw notFound('Donation page content unavailable.');
  let body;
  try { body = req.body?.content ? JSON.parse(req.body.content) : req.body || {}; } catch { throw bad('Donation page content is invalid.'); } if (!Number.isInteger(body.revision) || body.revision !== current.revision) throw conflict('Donation page changed elsewhere. Reload before saving.');
  const allowed = ['introduction', 'form', 'impact', 'supporting', 'revision']; if (Object.keys(body).some(k => !allowed.includes(k))) throw bad('Unknown donation content fields.');
  const object = (value, fields, label) => { if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).some(key => !fields.includes(key))) throw bad(`${label} content is invalid.`); };
  const text = (value, max, label, required = true) => { if (typeof value !== 'string' || value.length > max || (required && !value.trim())) throw bad(`${label} is invalid.`); };
  object(body.introduction, ['eyebrow','heading','highlight','description','image'], 'Introduction');
  text(body.introduction.eyebrow, 100, 'Introduction eyebrow'); text(body.introduction.heading, 150, 'Introduction heading'); text(body.introduction.highlight, 150, 'Introduction highlight'); text(body.introduction.description, 1200, 'Introduction description'); text(body.introduction.image || '', 500, 'Introduction image', false);
  const f = body.form; object(f, ['heading','description','amounts','minimum','maximum','purposes', ...Object.keys(donationFormCopy)], 'Donation form');
  text(f.heading, 150, 'Form heading'); text(f.description || '', 1000, 'Form description', false);
  if (!Array.isArray(f.amounts) || f.amounts.length > 12 || f.amounts.some(n => !Number.isSafeInteger(n) || n < 1 || n > 1000000) || new Set(f.amounts).size !== f.amounts.length || !Array.isArray(f.purposes) || f.purposes.length < 1 || f.purposes.length > 30) throw bad('Donation form amounts or purposes are invalid.');
  if (!Number.isInteger(f.minimum) || !Number.isInteger(f.maximum) || f.minimum < 1 || f.maximum < f.minimum || f.maximum > 1000000) throw bad('Donation limits are invalid.');
  const ids = f.purposes.map(p => p?.id); if (!f.amounts.length || f.amounts.some(n => n < f.minimum || n > f.maximum) || !f.purposes.some(p => p?.active)) throw bad('Provide valid presets and an active purpose.');
  if (ids.some(id => typeof id !== 'string' || !/^[a-z0-9-]{1,64}$/.test(id)) || new Set(ids).size !== ids.length || f.purposes.some(p => { object(p,['id','label','active'],'Donation purpose'); return typeof p.active !== 'boolean' || typeof p.label !== 'string' || !p.label.trim() || p.label.length > 100; })) throw bad('Donation purposes need unique IDs, labels and active states.');
  object(body.impact, ['heading','description','cards'], 'Impact'); text(body.impact.heading,150,'Impact heading'); text(body.impact.description,1000,'Impact description',false);
  if (!Array.isArray(body.impact.cards) || body.impact.cards.length > 20) throw bad('Impact cards are invalid.');
  const cardIds = body.impact.cards.map(card=>card?.id); if (cardIds.some(id=>typeof id !== 'string' || !/^[a-z0-9-]{1,64}$/.test(id)) || new Set(cardIds).size!==cardIds.length) throw bad('Impact cards need unique stable IDs.');
  body.impact.cards.forEach(card=>{object(card,['id','title','description','image'],'Impact card');text(card.title,150,'Impact card title');text(card.description,800,'Impact card description');text(card.image || '',500,'Impact card image',false);});
  object(body.supporting,['notice','faqs','thankYou','paymentNotice', ...Object.keys(donationSupportingCopy)],'Supporting information'); text(body.supporting.notice,1000,'Donation notice',false);
  text(body.supporting.thankYou ?? '', 120, 'Thank you heading', false);
  text(body.supporting.paymentNotice ?? '', 500, 'Checkout notice', false);
  if (!Array.isArray(body.supporting.faqs) || body.supporting.faqs.length>30) throw bad('Donation FAQs are invalid.');
  const faqIds=body.supporting.faqs.map(faq=>faq?.id); if(faqIds.some(id=>typeof id !== 'string' || !/^[a-z0-9-]{1,64}$/.test(id))||new Set(faqIds).size!==faqIds.length) throw bad('Donation FAQs need unique stable IDs.');
  body.supporting.faqs.forEach(faq=>{object(faq,['id','question','answer'],'Donation FAQ');text(faq.question,240,'FAQ question');text(faq.answer,1200,'FAQ answer');});
  completeDonationPageCopy(body, current);
  const update = { introduction: body.introduction, form: body.form, impact: body.impact, supporting: body.supporting };
  const candidateSlots = imageSlots(update);
  const existingSlots = imageSlots(current);
  for (const [slot, [object, field]] of candidateSlots) {
    const previous = existingSlots.get(slot);
    const value = object[field] || '';
    if (value && (!previous || value !== (previous[0][previous[1]] || ''))) throw bad('Use the donation image upload control to replace an image.');
  }
  const files = req.files || [];
  const uploadKeys = new Set();
  for (const file of files) {
    if (!candidateSlots.has(file.fieldname) || uploadKeys.has(file.fieldname)) throw bad('Invalid or duplicate donation image upload slot.');
    uploadKeys.add(file.fieldname);
  }
  const created = [];
  let updateAttempted = false;
  try {
    for (const file of files) {
      const [object, field] = candidateSlots.get(file.fieldname);
      const url = await storeImage(file, 'donation');
      created.push(url);
      object[field] = url;
    }
    updateAttempted = true;
    const saved = await DonationPage.findOneAndUpdate({ key: 'donation', revision: current.revision }, { $set: update, $inc: { revision: 1 } }, { new: true, runValidators: true }).lean();
    if (!saved) {
      updateAttempted = false;
      throw conflict('Another administrator saved donation content. Reload and try again.');
    }
    const retained = referencedImages(saved);
    for (const url of referencedImages(current)) if (!retained.has(url)) await deleteImage(url, 'donation');
    noStore(res).json(donationPageContent(saved));
  } catch (error) {
    if (!updateAttempted) for (const url of created) await deleteImage(url, 'donation');
    throw error;
  }
});

function reportingQuery(req) {
  const query = {};
  let activeMode = process.env.NODE_ENV === 'production' ? 'live' : 'demo';
  try {
    const active = paymentConfig();
    if (['demo', 'test', 'live'].includes(active.mode)) activeMode = active.mode;
  } catch {}
  if (['demo', 'test', 'live'].includes(req.query.mode)) query.mode = req.query.mode;
  else if (!req.query.mode || req.query.mode === 'active') query.mode = activeMode;
  else throw bad('Choose a single donation mode.');
  if (req.query.status === 'order_unconfirmed') {
    query.$expr = unconfirmedOrder;
  } else if (req.query.status) {
    const statuses = ['pending', 'processing', 'successful', 'failed', 'cancelled', 'expired', 'partially_refunded', 'refunded'];
    if (!statuses.includes(req.query.status)) throw bad('Invalid donation status filter.');
    query.status = req.query.status;
    if (query.status === 'pending') query.$expr = { $not: [unconfirmedOrder] };
  }
  if (req.query.provider) {
    if (!['demo', 'razorpay'].includes(req.query.provider)) throw bad('Invalid payment provider filter.');
    query.provider = req.query.provider;
  }
  if (req.query.unresolved === '1' || req.query.unresolved === 'true') {
    query.provider = 'razorpay';
    query.gatewayOrderId = { $type: 'string', $gt: '' };
    if (typeof query.status === 'string' && !unresolvedStatuses.includes(query.status)) query.status = { $in: [] };
    else if (!query.status) query.status = { $in: unresolvedStatuses };
  }
  if (req.query.purposeId) query.purposeId = String(req.query.purposeId).slice(0, 64);
  if (req.query.search) {
    const search = String(req.query.search).slice(0, 100).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    query.$or = [{ reference: new RegExp(search, 'i') }, { 'donor.name': new RegExp(search, 'i') }, { 'donor.email': new RegExp(search, 'i') }, { 'donor.phone': new RegExp(search, 'i') }];
  }
  if (req.query.selectedIds) {
    const ids = String(req.query.selectedIds).split(',');
    if (!ids.length || ids.length > 500 || ids.some(id => !/^[a-f0-9]{24}$/i.test(id))) throw bad('Selected export supports up to 500 valid donation records.');
    query._id = { $in: ids };
  }
  for (const date of [req.query.dateFrom, req.query.dateTo]) {
    if (date && (typeof date !== 'string' || !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0,10) !== date)) throw bad('Invalid donation date.');
  }
  const dateFilter = {};
  if (req.query.dateFrom) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(req.query.dateFrom)) throw bad('Invalid start date.');
    dateFilter.$gte = new Date(`${req.query.dateFrom}T00:00:00+05:30`);
  }
  if (req.query.dateTo) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(req.query.dateTo)) throw bad('Invalid end date.');
    dateFilter.$lte = new Date(`${req.query.dateTo}T23:59:59.999+05:30`);
  }
  if (dateFilter.$gte && dateFilter.$lte && dateFilter.$gte > dateFilter.$lte) throw bad('Start date must not be after end date.');
  if (Object.keys(dateFilter).length) query.createdAt = dateFilter;

  return query;
}

router.get('/admin/donations/export', requireAdmin, async (req, res) => {
  const query = reportingQuery(req);
  noStore(res).type('text/csv').set('Content-Disposition', 'attachment; filename="donations.csv"');
  res.write(csvRow(['Reference', 'Name', 'Email', 'Phone', 'Amount INR', 'Purpose', 'Provider', 'Mode', 'Status', 'Date'].map(csvText)));
  const cursor = Donation.find(query).sort({ createdAt: -1 }).select('reference donor amountPaise purposeLabel provider mode status gatewayOrderId createdAt').lean().cursor();
  try {
    for await (const d of cursor) {
      const row = [d.reference, d.donor?.name, d.donor?.email, csvPhone(d.donor?.phone), (d.amountPaise / 100).toFixed(2), d.purposeLabel, d.provider, d.mode, adminStatus(d), d.createdAt?.toISOString()];
      if (!res.write(csvRow(row.map((value, index) => index === 3 ? value : csvText(value))))) await once(res, 'drain');
    }
    res.end();
  } catch (error) {
    cursor.close();
    if (!res.headersSent) throw error;
    res.destroy(error);
  }
});
router.get('/admin/donations', requireAdmin, async (req, res) => {
  const page = Math.floor(Math.max(1, Math.min(100000, Number(req.query.page) || 1)));
  const limitCount = Math.max(1, Math.min(100, Math.floor(Number(req.query.limit) || 20)));
  const query = reportingQuery(req);
  const effectiveMode = query.mode;
  const sort = req.query.sort === 'date_asc' ? { createdAt: 1 } : req.query.sort === 'amount_desc' ? { amountPaise: -1, createdAt: -1 } : { createdAt: -1 };
  const financialMatch = { mode: effectiveMode };
  sort._id = sort.createdAt;
  const istParts = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Kolkata', year: 'numeric', month: 'numeric' }).formatToParts(new Date());
  const istYear = Number(istParts.find(part => part.type === 'year').value);
  const istMonth = Number(istParts.find(part => part.type === 'month').value);
  const monthStart = new Date(Date.UTC(istYear, istMonth - 1, 1) - 330 * 60 * 1000);
  const trendStart = new Date(Date.UTC(istYear, istMonth - 12, 1) - 330 * 60 * 1000);
  const [rows, total, aggregate, trend, purposeRows] = await Promise.all([
    Donation.find(query).sort(sort).skip((page - 1) * limitCount).limit(limitCount).lean(),
    Donation.countDocuments(query),
    Donation.aggregate([
      { $match: financialMatch },
      { $group: {
        _id: null,
        count: { $sum: 1 },
        successful: { $sum: { $cond: [{ $in: ['$status', ['successful', 'partially_refunded', 'refunded']] }, 1, 0] } },
        received: { $sum: { $cond: [{ $in: ['$status', ['successful', 'partially_refunded', 'refunded']] }, '$amountPaise', 0] } },
        refunded: { $sum: { $reduce: { input: { $ifNull: ['$refunds', []] }, initialValue: 0, in: { $add: ['$$value', { $cond: [{ $eq: ['$$this.status', 'processed'] }, '$$this.amountPaise', 0] }] } } } },
        pending: { $sum: { $cond: [{ $and: [{ $in: ['$status', ['pending', 'processing']] }, { $not: [unconfirmedOrder] }] }, 1, 0] } },
        failed: { $sum: { $cond: [{ $in: ['$status', ['failed']] }, 1, 0] } },
        thisMonthCount: { $sum: { $cond: [{ $and: [{ $in: ['$status', ['successful', 'partially_refunded', 'refunded']] }, { $gte: ['$paidAt', monthStart] }] }, 1, 0] } },
        thisMonthAmount: { $sum: { $cond: [{ $and: [{ $in: ['$status', ['successful', 'partially_refunded', 'refunded']] }, { $gte: ['$paidAt', monthStart] }] }, '$amountPaise', 0] } },
      } },
    ]),
    Donation.aggregate([
      { $match: { ...financialMatch, status: { $in: ['successful', 'partially_refunded', 'refunded'] }, paidAt: { $gte: trendStart } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m', date: '$paidAt', timezone: 'Asia/Kolkata' } }, amount: { $sum: '$amountPaise' }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]),
    Donation.aggregate([
      { $match: { ...financialMatch, status: { $in: ['successful', 'partially_refunded', 'refunded'] } } },
      { $group: { _id: '$purposeId', label: { $first: '$purposeLabel' }, amount: { $sum: '$amountPaise' }, count: { $sum: 1 } } },
      { $sort: { amount: -1 } },
    ]),
  ]);
  const totals = aggregate[0] || { count: 0, successful: 0, received: 0, refunded: 0, pending: 0, failed: 0, thisMonthCount: 0, thisMonthAmount: 0 };
  totals.netReceived = Math.max(0, totals.received - totals.refunded);
  totals.averageSuccessful = totals.successful ? Math.round(totals.received / totals.successful) : 0;
  const purposes = await Donation.aggregate([
    { $match: financialMatch },
    { $group: { _id: '$purposeId', label: { $first: '$purposeLabel' } } },
    { $sort: { label: 1 } },
  ]);
  noStore(res).json({
    mode: effectiveMode,
    purposes: purposes.map(item => ({ id: item._id, label: item.label })),
    items: rows.map(d => ({ ...safeDonation(d), adminStatus: adminStatus(d), _id: d._id, donor: d.donor, purposeId: d.purposeId, gatewayOrderId: d.gatewayOrderId, gatewayPaymentId: d.gatewayPaymentId, history: d.history, attempts: d.attempts, receipt: d.receipt, refunds: d.refunds, reconciliation: { attempts: d.reconcileAttempts || 0, lastAttemptAt: d.lastReconciledAt || null, nextAttemptAt: d.reconcileAfter || null, lastError: d.reconcileError || '' } })),
    total, page, pages: Math.ceil(total / limitCount), stats: totals,
    trend: trend.map(item => ({ month: item._id, amount: item.amount, count: item.count })),
    purposeBreakdown: purposeRows.map(item => ({ id: item._id, label: item.label, amount: item.amount, count: item.count })),
  });
});
router.get('/admin/donations/:id', requireAdmin, async (req,res) => { const d = await Donation.findById(req.params.id).lean(); if (!d) throw notFound('Donation not found.'); noStore(res).json({ ...safeDonation(d), adminStatus: adminStatus(d), _id:d._id, donor:d.donor, purposeId:d.purposeId, gatewayOrderId:d.gatewayOrderId, gatewayPaymentId:d.gatewayPaymentId, attempts:d.attempts, history:d.history, refunds:d.refunds, receipt:d.receipt, consent:d.consent, reconciliation:{ attempts:d.reconcileAttempts || 0, lastAttemptAt:d.lastReconciledAt || null, nextAttemptAt:d.reconcileAfter || null, lastError:d.reconcileError || '' } }); });
router.post('/admin/donations/:id/reconcile', requireAdmin, async (req, res) => {
  const donation = await Donation.findById(req.params.id);
  if (!donation) throw notFound('Donation not found.');
  if (donation.provider !== 'razorpay') throw conflict('This donation has no Razorpay order to reconcile.');
  const config = paymentConfig();
  if (config.provider !== 'razorpay' || config.mode !== donation.mode) throw Object.assign(new Error('The active Razorpay configuration does not match this donation mode.'), { status: 503 });
  const client = gateway(config);
  let result;
  try {
    const linked = donation.gatewayOrderId ? donation : await recoverOrder(client, donation, config.apiTimeoutMs);
    if (!linked) throw conflict('No unique matching gateway order found. Retry reconciliation later.');
    result = await reconcilePayments(client, linked, config.apiTimeoutMs);
  } catch (error) {
    if (error.status) throw error;
    throw Object.assign(new Error('Razorpay could not finish reconciliation. Check the latest donation status and try again later.'), { status: 503 });
  }
  const { updated, checked, reconciliation } = result;
  await Donation.updateOne({ _id: updated._id }, paidStates.includes(updated.status)
    ? { $set: { lastReconciledAt: new Date(), reconcileError: '', reconcileAttempts: 0 }, $unset: { reconcileAfter: 1 } }
    : { $set: { lastReconciledAt: new Date(), reconcileError: '', reconcileAfter: null } });
  noStore(res).json({ donation: safeDonation(updated), gatewayPaymentsChecked: checked, reconciliation });
});

router.post('/admin/donations/:id/refund', requireAdmin, async (req,res) => {
  if (req.admin.role !== 'owner') throw Object.assign(new Error('Only the account owner can initiate refunds.'), { status:403 });
  const d = await Donation.findById(req.params.id); if (!d) throw notFound('Donation not found.');
  if (!['successful','partially_refunded'].includes(d.status)) throw conflict('Only captured payments with a remaining balance can be refunded.');
  if (d.mode === 'live') throw Object.assign(new Error('Live refunds remain disabled until dedicated financial permissions and audited refund reconciliation are configured.'), { status: 403 });
  if (d.provider !== 'demo' || d.mode !== 'demo' || !d.gatewayPaymentId || paymentConfig().provider !== 'demo') throw Object.assign(new Error('This payment provider does not support simulated refunds.'), { status: 400 });
  const amount = Number(req.body?.amount); const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : '';
  if (!Number.isSafeInteger(amount) || amount < 1 || !reason || reason.length > 500) throw bad('Enter a valid refund amount and reason.');
  const refundRecord = { providerRefundId:`DEMO-REF-${randomBytes(5).toString('hex').toUpperCase()}`, amountPaise:amount, reason, status:'processed', createdAt:new Date() };
  const previousRefunded = { $sum: { $map: { input: { $filter: { input: '$refunds', as: 'refund', cond: { $eq: ['$$refund.status','processed'] } } }, as: 'refund', in: '$$refund.amountPaise' } } };
  const updated = await Donation.findOneAndUpdate(
    { _id:d._id, status:{ $in:['successful','partially_refunded'] }, $expr:{ $lte:[{ $add:[previousRefunded,amount] },'$amountPaise'] } },
    [{ $set:{ refunds:{ $concatArrays:[{ $ifNull:['$refunds',[]] },{ $literal: [refundRecord] }] }, status:{ $cond:[{ $eq:[{ $add:[previousRefunded,amount] },'$amountPaise'] },'refunded','partially_refunded'] }, history:{ $concatArrays:[{ $ifNull:['$history',[]] },[{ status:{ $cond:[{ $eq:[{ $add:[previousRefunded,amount] },'$amountPaise'] },'refunded','partially_refunded'] },note:`Demo refund processed: ${amount} paise.`,at:new Date() }]] } } }],
    { new:true }
  );
  if (!updated) throw conflict('The refundable balance changed. Reload the donation and try again.');
  noStore(res).json({ donation:safeDonation(updated) });
});
export default router;
