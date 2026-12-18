import 'dotenv/config';
import express from 'express';
import { createHmac, timingSafeEqual, randomBytes } from 'node:crypto';
import cors from 'cors';
import multer from 'multer';
import { connectDB } from './config/db.js';
import { initializeOwner } from './models/Admin.js';
import { initializeSettings } from './models/SiteSettings.js';
import settingsRoutes, { serveSettingsImage } from './routes/settingsRoutes.js';
import { initializeAbout } from './models/About.js';
import { initializeHumanWelfare } from './models/HumanWelfare.js';
import humanWelfareRoutes, { serveHumanWelfareImage } from './routes/humanWelfareRoutes.js';
import { initializeAnimalFeeding } from './models/AnimalFeeding.js';
import animalFeedingRoutes, { serveAnimalFeedingImage } from './routes/animalFeedingRoutes.js';
import { initializeAnimalRescue } from './models/AnimalRescue.js';
import animalRescueRoutes, { serveAnimalRescueImage } from './routes/animalRescueRoutes.js';
import { requireTrustedOrigin } from './middleware/auth.js';
import authRoutes from './routes/authRoutes.js';
import aboutRoutes, { servePublicAboutImage } from './routes/aboutRoutes.js';

import { initializeAdoption } from './models/Adoption.js';
import AdoptionApplication from './models/AdoptionApplication.js';
import adoptionRoutes, { serveAdoptionImage } from './routes/adoptionRoutes.js';

import { initializeMedia } from './models/Media.js';
import mediaRoutes, { serveMediaImage } from './routes/mediaRoutes.js';

import { initializeHome } from './models/Home.js';
import homeRoutes, { serveHomeImage } from './routes/homeRoutes.js';

import { initializeContact } from './models/Contact.js';
import contactRoutes from './routes/contactRoutes.js';
import { initializePolicies } from './models/Policies.js';
import policyRoutes, { servePolicyDocument } from './routes/policyRoutes.js';
import { initializeGetInvolved } from './models/GetInvolved.js';
import { initializeInvolvementRequests } from './models/InvolvementRequest.js';
import getInvolvedRoutes, { serveGetInvolvedImage } from './routes/getInvolvedRoutes.js';
import donationRoutes, { serveDonationImage } from './routes/donationRoutes.js';
import Donation from './models/Donation.js';
import PaymentEvent from './models/PaymentEvent.js';
import { initializeDonationPage } from './models/DonationPage.js';

const app = express();
app.disable('x-powered-by');
app.use((req, res, next) => {
  res.set('X-Content-Type-Options', 'nosniff');
  next();
});
app.use(cors({ origin: process.env.CLIENT_ORIGIN, credentials: true, methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'] }));
app.get('/uploads/home/:filename', serveHomeImage);
app.get('/uploads/about/:filename', servePublicAboutImage);
app.get('/uploads/settings/:filename', serveSettingsImage);
app.get('/uploads/human-welfare/:filename', serveHumanWelfareImage);
app.get('/uploads/animal-feeding/:filename', serveAnimalFeedingImage);
app.get('/uploads/animal-rescue/:filename', serveAnimalRescueImage);
app.get('/uploads/adoption/:filename', serveAdoptionImage);
app.get('/uploads/media-:kind/:filename', serveMediaImage);
app.get('/uploads/policies/:filename', servePolicyDocument);
app.get('/uploads/get-involved/:filename', serveGetInvolvedImage);
app.get('/uploads/donation/:filename', serveDonationImage);
// Razorpay signs the exact raw body; this route must run before express.json and origin checks.
app.post('/api/donation/webhook', express.raw({ type: 'application/json', limit: '256kb' }), async (req, res) => {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret || !Buffer.isBuffer(req.body)) return res.status(503).end();
  const signature = req.get('x-razorpay-signature') || '';
  if (!/^[a-f0-9]{64}$/i.test(signature)) return res.status(400).end();
  const expected = createHmac('sha256', secret).update(req.body).digest('hex');
  const a = Buffer.from(expected, 'hex'); const b = Buffer.from(signature, 'hex');
  if (a.length !== b.length || !timingSafeEqual(a, b)) return res.status(400).end();

  let payload;
  try { payload = JSON.parse(req.body.toString('utf8')); } catch { return res.status(400).end(); }
  const eventId = req.get('x-razorpay-event-id');
  if (!eventId || eventId.length > 160 || typeof payload.event !== 'string') return res.status(400).end();

  let eventDoc;
  try {
    eventDoc = await PaymentEvent.create({ eventId, event: payload.event, status: 'processing' });
  } catch (error) {
    if (error.code !== 11000) throw error;
    eventDoc = await PaymentEvent.findOne({ eventId });
    if (!eventDoc) return res.status(503).end();
    if (eventDoc.status === 'processed') return res.status(200).json({ received: true, duplicate: true });
    if (eventDoc.status === 'processing' && Date.now() - new Date(eventDoc.updatedAt).getTime() < 5 * 60 * 1000) {
      return res.status(200).json({ received: true, processing: true });
    }
    eventDoc.status = 'processing'; eventDoc.lastError = ''; await eventDoc.save();
  }

  try {
    const paymentEntity = payload.payload?.payment?.entity;
    const refundEntity = payload.payload?.refund?.entity;
    if (paymentEntity?.order_id && ['payment.captured', 'payment.failed', 'payment.authorized'].includes(payload.event)) {
      const donation = await Donation.findOne({ gatewayOrderId: paymentEntity.order_id, provider: 'razorpay' });
      if (donation && paymentEntity.currency === donation.currency && paymentEntity.amount === donation.amountPaise && paymentEntity.id) {
        const now = new Date();
        if (payload.event === 'payment.captured' && paymentEntity.status === 'captured') {
          await Donation.findOneAndUpdate(
            { _id: donation._id, status: { $nin: ['successful', 'partially_refunded', 'refunded'] }, $or: [{ gatewayPaymentId: '' }, { gatewayPaymentId: paymentEntity.id }] },
            { $set: { status: 'successful', gatewayPaymentId: paymentEntity.id, paidAt: donation.paidAt || now, 'receipt.number': donation.receipt?.number || `KPS-R-${randomBytes(6).toString('hex').toUpperCase()}`, 'receipt.issuedAt': donation.receipt?.issuedAt || now }, $push: { attempts: { provider: 'razorpay', status: 'captured', orderId: paymentEntity.order_id, paymentId: paymentEntity.id, createdAt: now }, history: { status: 'successful', note: 'Captured payment confirmed by authenticated Razorpay webhook.', at: now } } },
            { runValidators: true },
          );
        } else if (payload.event === 'payment.failed' && !['successful', 'partially_refunded', 'refunded'].includes(donation.status)) {
          await Donation.findOneAndUpdate(
            { _id: donation._id, status: { $in: ['pending', 'processing'] } },
            { $set: { status: 'failed', gatewayPaymentId: paymentEntity.id }, $push: { attempts: { provider: 'razorpay', status: 'failed', orderId: paymentEntity.order_id, paymentId: paymentEntity.id, message: 'Webhook payment.failed', createdAt: now }, history: { status: 'failed', note: 'Payment failure confirmed by authenticated Razorpay webhook.', at: now } } },
            { runValidators: true },
          );
        } else if (payload.event === 'payment.authorized') {
          await Donation.findOneAndUpdate(
            { _id: donation._id, status: { $in: ['pending', 'processing'] }, $or: [{ gatewayPaymentId: '' }, { gatewayPaymentId: paymentEntity.id }] },
            { $set: { status: 'processing', gatewayPaymentId: paymentEntity.id }, $push: { attempts: { provider: 'razorpay', status: 'authorized', orderId: paymentEntity.order_id, paymentId: paymentEntity.id, createdAt: now }, history: { status: 'processing', note: 'Payment authorized; capture is still required.', at: now } } },
            { runValidators: true },
          );
        }
      }
    }

    if (refundEntity && payload.event?.startsWith('refund.')) {
      const donation = await Donation.findOne({ gatewayPaymentId: refundEntity.payment_id, provider: 'razorpay' });
      if (donation && refundEntity.currency === donation.currency && Number.isSafeInteger(refundEntity.amount)) {
        const refund = donation.refunds.find(item => item.providerRefundId === refundEntity.id);
        if (refund && refund.amountPaise === refundEntity.amount) {
          if (refund.status === 'processed' || (refund.status === 'failed' && payload.event === 'refund.pending')) {
            eventDoc.status = 'processed'; eventDoc.processedAt = new Date(); await eventDoc.save();
            return res.status(200).json({ received: true, stale: true });
          }
          const nextStatus = payload.event === 'refund.processed' ? 'processed' : payload.event === 'refund.failed' ? 'failed' : 'pending';
          const update = { $set: { 'refunds.$.status': nextStatus } };
          if (nextStatus === 'processed') {
            const processed = donation.refunds.filter(item => item.status === 'processed' || item.providerRefundId === refundEntity.id).reduce((sum, item) => sum + item.amountPaise, 0);
            update.$set.status = processed >= donation.amountPaise ? 'refunded' : 'partially_refunded';
            update.$push = { history: { status: update.$set.status, note: 'Razorpay refund confirmed as processed.', at: new Date() } };
          }
          await Donation.updateOne({ _id: donation._id, 'refunds.providerRefundId': refundEntity.id }, update);
        }
      }
    }
    eventDoc.status = 'processed'; eventDoc.processedAt = new Date(); eventDoc.lastError = ''; await eventDoc.save();
    return res.status(200).json({ received: true });
  } catch (error) {
    eventDoc.status = 'failed'; eventDoc.lastError = String(error?.message || 'Webhook processing failed').slice(0, 500);
    await eventDoc.save().catch(() => {});
    console.error('Donation webhook processing failed:', error?.message || error);
    return res.status(500).json({ received: false });
  }
});
app.use('/api', requireTrustedOrigin, express.json({ limit: '128kb' }));
app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
app.use('/api/auth', authRoutes);
app.use('/api', aboutRoutes);
app.use('/api', settingsRoutes);
app.use('/api', humanWelfareRoutes);
app.use('/api', animalFeedingRoutes);
app.use('/api', animalRescueRoutes);
app.use('/api', adoptionRoutes);
app.use('/api', mediaRoutes);
app.use('/api', homeRoutes);
app.use('/api', contactRoutes);
app.use('/api', policyRoutes);
app.use('/api', getInvolvedRoutes);
app.use('/api', donationRoutes);
app.use('/api', (req, res) => res.status(404).json({ message: 'Endpoint not found.' }));
app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error instanceof multer.MulterError) return res.status(400).json({ message: 'Upload limit exceeded or invalid upload fields.' });
  if (['ValidationError', 'CastError', 'StrictModeError'].includes(error.name)) {
    return res.status(400).json({ message: 'Invalid content. Check required fields, text lengths, URLs and contact details.' });
  }
  if (error.code === 11000) return res.status(409).json({ message: 'This record already exists or has changed. Reload and try again.' });
  if ([400, 404, 409, 413].includes(error.status)) return res.status(error.status).json({ message: error.status === 413 ? 'Request too large.' : error.message });
  console.error(error);
  res.status(500).json({ message: 'The server could not complete the request.' });
});

try {
  if (!process.env.CLIENT_ORIGIN || new URL(process.env.CLIENT_ORIGIN).origin !== process.env.CLIENT_ORIGIN) {
    throw new Error('CLIENT_ORIGIN must be the exact website origin, without a trailing slash.');
  }
  if (process.env.NODE_ENV === 'production' && !process.env.CLIENT_ORIGIN.startsWith('https://')) {
    throw new Error('Production requires an HTTPS website origin.');
  }
  await connectDB();
  await initializeOwner();
  await initializeAbout();
  await initializeSettings();
  await initializeHumanWelfare();
  await initializeAnimalFeeding();
  await initializeAnimalRescue();
  await initializeAdoption();
  await AdoptionApplication.init();
  await initializeMedia();
  await initializeHome();
  await initializeContact();
  await initializePolicies();
  await initializeGetInvolved();
  await initializeInvolvementRequests();
  await initializeDonationPage();
  await Donation.init();
  await PaymentEvent.init();
  app.listen(Number(process.env.PORT || 5000), () => console.log(`Kind Pet Soul API listening on port ${process.env.PORT || 5000}`));
} catch (error) {
  console.error('Startup failed:', error.message);
  process.exit(1);
}
