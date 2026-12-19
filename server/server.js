import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
dotenv.config({ path: path.join(path.dirname(fileURLToPath(import.meta.url)), '.env') });
import express from 'express';
import { donationWebhook, startReconciliationScheduler } from './utils/donationGateway.js';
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
import { initializeHumanRescue } from './models/HumanRescue.js';
import animalRescueRoutes, { serveAnimalRescueImage } from './routes/animalRescueRoutes.js';
import humanRescueRoutes, { serveHumanRescueImage } from './routes/humanRescueRoutes.js';
import { requireTrustedOrigin } from './middleware/auth.js';
import authRoutes from './routes/authRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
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
app.get('/uploads/human-rescue/:filename', serveHumanRescueImage);
app.get('/uploads/adoption/:filename', serveAdoptionImage);
app.get('/uploads/media-:kind/:filename', serveMediaImage);
app.get('/uploads/policies/:filename', servePolicyDocument);
app.get('/uploads/get-involved/:filename', serveGetInvolvedImage);
app.get('/uploads/donation/:filename', serveDonationImage);
// Razorpay signs the exact raw body; this route must run before express.json and origin checks.
app.post('/api/donation/webhook', express.raw({ type: 'application/json', limit: '256kb' }), donationWebhook);
app.use('/api', requireTrustedOrigin, express.json({ limit: '128kb' }));
app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
app.use('/api/auth', authRoutes);
app.use('/api', adminRoutes);
app.use('/api', aboutRoutes);
app.use('/api', settingsRoutes);
app.use('/api', humanWelfareRoutes);
app.use('/api', animalFeedingRoutes);
app.use('/api', animalRescueRoutes);
app.use('/api', humanRescueRoutes);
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
  if ([400, 404, 409, 413, 503].includes(error.status)) return res.status(error.status).json({ message: error.status === 413 ? 'Request too large.' : error.message });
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
  await initializeHumanRescue();
  await initializeAdoption();
  await AdoptionApplication.init();
  await initializeMedia();
  await initializeHome();
  console.log("Welfare content initialization completed (Human Rescue, About, Home).");
  await initializeContact();
  await initializePolicies();
  await initializeGetInvolved();
  await initializeInvolvementRequests();
  await initializeDonationPage();
  await Donation.init();
  await PaymentEvent.init();
  app.listen(Number(process.env.PORT || 5000), () => {
    console.log(`Kind Pet Soul API listening on port ${process.env.PORT || 5000}`);
    startReconciliationScheduler();
  });
} catch (error) {
  console.error('Startup failed:', error.message);
  process.exit(1);
}
