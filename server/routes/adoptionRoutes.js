import { Router } from 'express';
import mongoose from 'mongoose';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { rateLimit } from 'express-rate-limit';
import { Adoption, Animal, animalContent, animalFields, pageContent, pageKeys, publicFilter } from '../models/Adoption.js';
import AdoptionApplication, { activeStatuses, statuses, transitions } from '../models/AdoptionApplication.js';
import { requireAdmin } from '../middleware/auth.js';
import { upload, storeImage, deleteImage, badRequest, uploadRoot } from '../middleware/upload.js';

const router = Router();
const moduleName = 'adoption';
const noStore = res => res.set('Cache-Control', 'no-store');
const conflict = message => Object.assign(new Error(message), { status: 409 });
const missing = message => Object.assign(new Error(message), { status: 404 });
const current = () => Adoption.findOne({ key: 'adoption' }).lean();
const validId = id => /^[a-f0-9]{24}$/i.test(id || '');
const photoFields = ['photo0', 'photo1', 'photo2', 'photo3', 'photo4'];
const filesFor = names => upload.fields(names.map(name => ({ name, maxCount: 1 })));

function parseContent(req) {
  let body;
  try { body = JSON.parse(req.body.content); } catch { throw badRequest('Invalid content.'); }
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw badRequest('Invalid content.');
  return body;
}
function checkKeys(body, allowed) {
  if (Object.keys(body).some(key => !allowed.includes(key))) throw badRequest('Unknown content fields.');
}
function checkRevision(body, doc) {
  if (!Number.isInteger(body.revision) || body.revision !== doc.revision) throw conflict('Content changed. Reload before saving.');
}
function pageImages(doc) { return [doc.banner.image, doc.metadata.ogImage]; }
async function cleanImages(previous, retained) {
  for (const url of new Set(previous.filter(Boolean))) {
    if (retained.includes(url) || !url.startsWith('/uploads/adoption/')) continue;
    // Check both collections before removing a managed file.
    const [page, animal] = await Promise.all([
      Adoption.exists({ $or: [{ 'banner.image': url }, { 'metadata.ogImage': url }] }),
      Animal.exists({ images: url }),
    ]);
    if (!page && !animal) await deleteImage(url, moduleName);
  }
}
async function sendImage(req, res) {
  res.set('Cache-Control', 'no-store');
  res.sendFile(req.params.filename, { root: path.join(uploadRoot, moduleName), dotfiles: 'deny', cacheControl: false }, error => {
    if (error && !res.headersSent) res.status(error.status === 404 ? 404 : 500).end();
  });
}
const validFilename = name => /^[a-f0-9-]{36}\.webp$/.test(name);
export async function serveAdoptionImage(req, res) {
  if (!validFilename(req.params.filename)) return res.status(404).end();
  const url = `/uploads/adoption/${req.params.filename}`;
  const [page, animal] = await Promise.all([
    Adoption.exists({ $or: [{ 'banner.image': url }, { 'metadata.ogImage': url }] }),
    Animal.exists({ ...publicFilter, images: url }),
  ]);
  if (!page && !animal) return res.status(404).end();
  await sendImage(req, res);
}
router.get('/admin/adoption/images/:filename', requireAdmin, async (req, res) => {
  if (!validFilename(req.params.filename)) return res.status(404).end();
  const url = `/uploads/adoption/${req.params.filename}`;
  if (!await Animal.exists({ images: url }) && !await Adoption.exists({ $or: [{ 'banner.image': url }, { 'metadata.ogImage': url }] })) return res.status(404).end();
  await sendImage(req, res);
});
router.get('/adoption', async (req, res) => {
  const doc = await current();
  if (!doc) return res.status(503).json({ message: 'Page content is unavailable.' });
  noStore(res).json(pageContent(doc));
});
router.get('/admin/adoption', requireAdmin, async (req, res) => {
  const doc = await current();
  if (!doc) return res.status(503).json({ message: 'Page content is unavailable.' });
  noStore(res).json(pageContent(doc, true));
});
router.put('/admin/adoption', requireAdmin, filesFor(['banner', 'ogImage']), async (req, res) => {
  const old = await current();
  if (!old) return res.status(503).json({ message: 'Page content is unavailable.' });
  const body = parseContent(req);
  checkKeys(body, [...pageKeys, 'revision']);
  checkRevision(body, old);
  const candidate = new Adoption(Object.fromEntries(pageKeys.map(key => [key, body[key]])));
  await candidate.validate();
  const data = pageContent(candidate.toObject());
  for (const [object, key, previous] of [[data.banner, 'image', old.banner.image], [data.metadata, 'ogImage', old.metadata.ogImage]]) {
    if (object[key] !== previous && object[key] !== '') throw badRequest('Use the upload control to replace an image.');
  }
  const created = [];
  let attempted = false;
  try {
    for (const [slot, object, key] of [['banner', data.banner, 'image'], ['ogImage', data.metadata, 'ogImage']]) {
      if (req.files?.[slot]?.[0]) {
        object[key] = await storeImage(req.files[slot][0], moduleName);
        created.push(object[key]);
      }
    }
    attempted = true;
    const saved = await Adoption.findOneAndUpdate({ key: 'adoption', revision: old.revision }, { $set: data, $inc: { revision: 1 } }, { new: true, runValidators: true }).lean();
    if (!saved) {
      await cleanImages(created, []);
      throw conflict('Content changed. Reload before saving.');
    }
    await cleanImages(pageImages(old), pageImages(saved));
    noStore(res).json(pageContent(saved, true));
  } catch (error) {
    if (!attempted) await cleanImages(created, []);
    throw error;
  }
});

router.get('/animals', async (req, res) => {
  const filter = { ...publicFilter };
  if (req.query.featured === 'true') Object.assign(filter, { featured: true, status: 'available' });
  const animals = await Animal.find(filter).sort({ createdAt: -1, _id: -1 }).lean();
  noStore(res).json(animals.map(animal => animalContent(animal)));
});
router.get('/animals/:slug', async (req, res) => {
  const animal = await Animal.findOne({ ...publicFilter, slug: req.params.slug }).lean();
  if (!animal) throw missing('Animal profile unavailable.');
  noStore(res).json(animalContent(animal));
});
function pagination(req) {
  const page = Math.max(1, Math.min(100000, Number.parseInt(req.query.page, 10) || 1));
  return { page, limit: 20 };
}
const escapeSearch = value => String(value || '').trim().slice(0, 100).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
router.get('/admin/animals', requireAdmin, async (req, res) => {
  const filter = {};
  if (req.query.status === 'archived') filter.archived = true;
  else if (req.query.status === 'draft') Object.assign(filter, { archived: false, published: false });
  else if (req.query.status === 'sample') Object.assign(filter, { archived: false, sample: true });
  else if (['available', 'pending', 'adopted'].includes(req.query.status)) Object.assign(filter, { archived: false, sample: { $ne: true }, status: req.query.status });
  else filter.archived = false;
  if (req.query.q) filter.name = { $regex: escapeSearch(req.query.q), $options: 'i' };
  const { page, limit } = pagination(req);
  const [items, total, counts] = await Promise.all([
    Animal.find(filter).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean(), Animal.countDocuments(filter),
    Animal.aggregate([{ $match: { archived: false } }, { $group: { _id: { $cond: [{ $eq: ['$sample', true] }, 'sample', '$status'] }, count: { $sum: 1 } } }]),
  ]);
  noStore(res).json({ items: items.map(doc => animalContent(doc, true)), total, page, limit, counts: Object.fromEntries(counts.map(x => [x._id, x.count])) });
});
router.get('/admin/animals/:id', requireAdmin, async (req, res) => {
  if (!validId(req.params.id)) throw missing('Animal not found.');
  const animal = await Animal.findById(req.params.id).lean();
  if (!animal) throw missing('Animal not found.');
  noStore(res).json(animalContent(animal, true));
});
async function saveAnimal(req, res) {
  const id = req.params.id;
  if (id && !validId(id)) throw missing('Animal not found.');
  const old = id ? await Animal.findById(id).lean() : null;
  if (id && !old) throw missing('Animal not found.');
  if (old?.archived) throw conflict('Archived animals cannot be edited.');
  const body = parseContent(req);
  checkKeys(body, [...animalFields, 'revision']);
  if (old) checkRevision(body, old);
  if (!['published', 'featured'].every(key => typeof body[key] === 'boolean') || ![null, true, false].includes(body.specialCare)) throw badRequest('Invalid publication or care settings.');
  if (!Array.isArray(body.images) || body.images.length > 5 || body.images.some(url => typeof url !== 'string' || (url && !old?.images.includes(url)))) throw badRequest('Choose up to five photographs using the upload controls.');
  for (let i = 0; i < 5; i++) if (req.files?.[`photo${i}`]?.length && i >= body.images.length) throw badRequest('Invalid photograph slot.');
  if (body.images.some((url, i) => !url && !req.files?.[`photo${i}`]?.[0])) throw badRequest('Choose a file for each new photograph.');
  const existingPhotos = body.images.filter(Boolean);
  if (new Set(existingPhotos).size !== existingPhotos.length) throw badRequest('Duplicate photographs are not allowed.');
  const data = Object.fromEntries(animalFields.map(key => [key, body[key]]));
  const slug = old?.slug || `${String(body.name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 65).replace(/-$/, '') || 'animal'}-${randomUUID().slice(0, 8)}`;
  const candidate = new Animal({ ...data, slug, status: old?.status || 'available' });
  await candidate.validate();
  const clean = Object.fromEntries(animalFields.map(key => [key, candidate.toObject()[key]]));
  if (!clean.published || old?.status === 'adopted') clean.featured = false;
  const created = [];
  let attempted = false;
  try {
    for (let i = 0; i < clean.images.length; i++) {
      if (req.files?.[`photo${i}`]?.[0]) {
        clean.images[i] = await storeImage(req.files[`photo${i}`][0], moduleName);
        created.push(clean.images[i]);
      }
    }
    attempted = true;
    const saved = old ? await Animal.findOneAndUpdate({ _id: old._id, revision: old.revision, archived: false }, { $set: clean, $inc: { revision: 1 } }, { new: true, runValidators: true }).lean() : (await Animal.create({ ...clean, slug })).toObject();
    if (!saved) {
      await cleanImages(created, []);
      throw conflict('Animal changed. Reload before saving.');
    }
    if (old) await cleanImages(old.images, saved.images);
    noStore(res).status(old ? 200 : 201).json(animalContent(saved, true));
  } catch (error) {
    if (!attempted) await cleanImages(created, []);
    throw error;
  }
}
router.post('/admin/animals', requireAdmin, filesFor(photoFields), saveAnimal);
router.put('/admin/animals/:id', requireAdmin, filesFor(photoFields), saveAnimal);
router.delete('/admin/animals/:id', requireAdmin, async (req, res) => {
  if (!validId(req.params.id)) throw missing('Animal not found.');
  if (!Number.isInteger(req.body?.revision)) throw badRequest('A valid revision is required.');
  await mongoose.connection.transaction(async session => {
    const animal = await Animal.findOneAndUpdate({ _id: req.params.id, archived: false, revision: req.body?.revision }, { $inc: { revision: 1 } }, { new: true, session });
    if (!animal) throw conflict('Animal changed or is unavailable. Reload before archiving.');
    if (await AdoptionApplication.exists({ animal: animal._id, status: { $in: activeStatuses } }).session(session)) throw conflict('Resolve active applications before archiving this animal.');
    await Animal.updateOne(
      { _id: animal._id, revision: animal.revision },
      { $set: { archived: true, published: false, featured: false } },
      { session, runValidators: true },
    );
  });
  noStore(res).json({ archived: true });
});

const submitLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: 'draft-8', legacyHeaders: false, message: { message: 'Too many applications. Please try again later.' } });
const applicationFields = ['fullName', 'phone', 'email', 'locality', 'housing', 'experience', 'permission', 'existingPets', 'householdAgreement', 'reason'];
router.post('/adoption/applications', submitLimiter, async (req, res) => {
  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw badRequest('Invalid application.');
  checkKeys(body, [...applicationFields, 'animalId', 'requestId', 'adult', 'consent']);
  if (!validId(body.animalId) || !/^[a-f0-9-]{36}$/i.test(body.requestId || '') || body.adult !== true || body.consent !== true) throw badRequest('Check eligibility and consent.');
  if (applicationFields.some(key => typeof body[key] !== 'string')) throw badRequest('Check all application fields.');
  const fields = Object.fromEntries(applicationFields.map(key => [key, body[key].trim()]));
  fields.phone = fields.phone.replace(/\s/g, '').replace(/^\+91/, '');
  if (fields.housing !== 'Rented home') fields.permission = '';
  if (fields.experience !== 'Currently have pets') fields.existingPets = '';
  await mongoose.connection.transaction(async session => {
    const previous = await AdoptionApplication.findOne({ requestId: body.requestId }).session(session);
    if (previous) {
      if (String(previous.animal) !== body.animalId || previous.phone !== fields.phone) throw conflict('This application reference is already used.');
      return;
    }
    // All application decisions and submissions write the same animal document.
    // This prevents a concurrent application from slipping through after approval.
    const animal = await Animal.findOneAndUpdate({ _id: body.animalId, ...publicFilter, sample: { $ne: true }, status: 'available' }, { $inc: { revision: 1 } }, { new: true, session });
    if (!animal) throw conflict('This animal is no longer accepting applications.');
    if (await AdoptionApplication.exists({ animal: animal._id, phone: fields.phone, status: { $in: activeStatuses } }).session(session)) throw conflict('Unable to accept another application. Contact the team if you need assistance.');
    await AdoptionApplication.create([{ ...fields, animal: animal._id, animalName: animal.name, animalSlug: animal.slug, requestId: body.requestId, adult: true, consent: true }], { session });
  });
  noStore(res).status(201).json({ received: true, reference: body.requestId });
});
router.get('/admin/adoption/applications', requireAdmin, async (req, res) => {
  const filter = {};
  if (statuses.includes(req.query.status)) filter.status = req.query.status;
  if (req.query.animal && validId(req.query.animal)) filter.animal = req.query.animal;
  if (req.query.q) {
    const search = { $regex: escapeSearch(req.query.q), $options: 'i' };
    filter.$or = [{ fullName: search }, { animalName: search }, { phone: search }];
  }
  const { page, limit } = pagination(req);
  const [items, total, counts] = await Promise.all([
    AdoptionApplication.find(filter).select('animal animalName animalSlug fullName status createdAt revision').sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    AdoptionApplication.countDocuments(filter), AdoptionApplication.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
  ]);
  noStore(res).json({ items, total, page, limit, counts: Object.fromEntries(counts.map(x => [x._id, x.count])) });
});
router.get('/admin/adoption/applications/:id', requireAdmin, async (req, res) => {
  if (!validId(req.params.id)) throw missing('Application not found.');
  const record = await AdoptionApplication.findById(req.params.id).select('-requestId').lean();
  if (!record) throw missing('Application not found.');
  noStore(res).json(record);
});
router.patch('/admin/adoption/applications/:id', requireAdmin, async (req, res) => {
  if (!validId(req.params.id)) throw missing('Application not found.');
  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw badRequest('Invalid application update.');
  checkKeys(body, ['status', 'notes', 'revision']);
  if (!statuses.includes(body.status) || typeof body.notes !== 'string' || body.notes.length > 5000) throw badRequest('Invalid status or notes.');
  let result;
  await mongoose.connection.transaction(async session => {
    const record = await AdoptionApplication.findById(req.params.id).session(session);
    if (!record) throw missing('Application not found.');
    checkRevision(body, record);
    if (record.status !== body.status) {
      if (!transitions[record.status].includes(body.status)) throw conflict('This status change is not allowed.');
      const animal = await Animal.findOneAndUpdate({ _id: record.animal }, { $inc: { revision: 1 } }, { new: true, session });
      if (!animal) throw conflict('The associated animal is unavailable.');
      if (body.status === 'approved') {
        if (animal.sample || animal.archived || !animal.published || animal.status !== 'available' || animal.approvedApplication) throw conflict('Another adoption is pending or this animal is unavailable.');
        animal.status = 'pending';
        animal.approvedApplication = record._id;
      } else if (record.status === 'approved') {
        if (animal.status !== 'pending' || String(animal.approvedApplication) !== String(record._id)) throw conflict('The animal reservation has changed.');
        if (body.status === 'completed') {
          animal.status = 'adopted';
          animal.featured = false;
          await AdoptionApplication.updateMany({ animal: animal._id, _id: { $ne: record._id }, status: { $in: activeStatuses } }, { $set: { status: 'closed' }, $inc: { revision: 1 }, $push: { history: { status: 'closed', at: new Date(), by: req.admin.email } } }, { session });
        } else animal.status = 'available';
        animal.approvedApplication = null;
      }
      // Use an explicit update so the immutable sample flag is never re-validated on save.
      await Animal.updateOne(
        { _id: animal._id, revision: animal.revision },
        { $set: { status: animal.status, approvedApplication: animal.approvedApplication, featured: animal.featured } },
        { session, runValidators: true },
      );
      record.status = body.status;
      record.history.push({ status: body.status, at: new Date(), by: req.admin.email });
    }
    record.notes = body.notes;
    record.revision += 1;
    // Notes-only edits must also reject concurrent changes.
    const saved = await AdoptionApplication.findOneAndUpdate({ _id: record._id, revision: body.revision }, { $set: { status: record.status, notes: record.notes, history: record.history }, $inc: { revision: 1 } }, { new: true, runValidators: true, session }).select('-requestId').lean();
    if (!saved) throw conflict('Application changed. Reload before saving.');
    result = saved;
  });
  noStore(res).json(result);
});

export default router;
