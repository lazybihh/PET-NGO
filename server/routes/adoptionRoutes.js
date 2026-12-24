import { Router } from 'express';
import mongoose from 'mongoose';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { rateLimit } from 'express-rate-limit';
import {
  Adoption, Animal, animalContent, animalFields, animalOptionDefaults, animalOptionFields,
  pageContent, pageKeys, publicFilter, validateAnimalFieldDefinitions, validateAnimalOptionSets,
} from '../models/Adoption.js';
import { profileTemplates, validateProfileFields } from '../models/adoptionProfileFields.js';
import AdoptionApplication, { activeStatuses, statuses, transitions } from '../models/AdoptionApplication.js';
import { requireAdmin } from '../middleware/auth.js';
import { upload, storeImage, deleteImage, badRequest, uploadRoot } from '../middleware/upload.js';

const router = Router();
const moduleName = 'adoption';
const noStore = res => res.set('Cache-Control', 'no-store');
const conflict = message => Object.assign(new Error(message), { status: 409 });
const missing = message => Object.assign(new Error(message), { status: 404 });
const current = () => Adoption.findOne({ key: 'adoption' }).lean();
const currentCatalog = () => current();
const validId = id => /^[a-f0-9]{24}$/i.test(id || '');
const photoFields = ['photo0', 'photo1', 'photo2', 'photo3', 'photo4'];
const filesFor = names => upload.fields(names.map(name => ({ name, maxCount: 1 })));
async function catalogUsage(fieldDefinitions = []) {
  const [standardEntries, customRows] = await Promise.all([
    Promise.all(Object.keys(animalOptionFields).map(async field => {
      const path = field === 'specialCare' ? 'specialCare' : `compatibility.${field}`;
      const rows = await Animal.aggregate([{ $group: { _id: `$${path}`, count: { $sum: 1 } } }]);
      return [field, Object.fromEntries(rows.filter(row => typeof row._id === 'string').map(row => [row._id, row.count]))];
    })),
    Animal.aggregate([
      { $project: { values: { $objectToArray: { $ifNull: ['$customFields', {}] } } } },
      { $unwind: '$values' },
      { $group: { _id: { field: '$values.k', value: '$values.v' }, count: { $sum: 1 } } },
    ]),
  ]);
  const usage = Object.fromEntries(standardEntries);
  const fieldUsage = {};
  for (const field of fieldDefinitions) {
    const rows = customRows.filter(row => row._id.field === field.id && typeof row._id.value === 'string' && row._id.value.trim());
    usage[field.id] = Object.fromEntries(rows.map(row => [row._id.value, row.count]));
    fieldUsage[field.id] = rows.reduce((total, row) => total + row.count, 0);
  }
  return { usage, fieldUsage };
}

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
router.get('/admin/adoption/options', requireAdmin, async (req, res) => {
  const doc = await current();
  if (!doc) return res.status(503).json({ message: 'Adoption options are unavailable.' });
  if (req.query.templates === 'true') return noStore(res).json({ templates: profileTemplates(doc), revision: doc.optionRevision || 0 });
  const fieldDefinitions = doc.fieldDefinitions || [];
  noStore(res).json({
    templates: profileTemplates(doc),
    optionSets: doc.optionSets || animalOptionDefaults,
    fieldDefinitions,
    revision: doc.optionRevision || 0,
    ...(await catalogUsage(fieldDefinitions)),
  });
});
router.put('/admin/adoption/options', requireAdmin, async (req, res) => {
  const body = req.body;
  if (body && Object.hasOwn(body, 'templates')) {
    if (Object.keys(body).some(key => !['templates','revision'].includes(key)) || !Number.isInteger(body.revision) || body.revision < 0) throw badRequest('A valid template revision is required.');
    const templates = validateProfileFields(body.templates);
    const saved = await Adoption.findOneAndUpdate(
      { key:'adoption', optionRevision:body.revision },
      { $set:{ profileTemplates:templates }, $inc:{ optionRevision:1 } },
      { new:true, runValidators:true },
    ).lean();
    if (!saved) throw conflict('Adoption templates changed. Reload before saving.');
    return noStore(res).json({ templates:profileTemplates(saved), revision:saved.optionRevision });
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)
    || Object.keys(body).some(key => !['optionSets', 'fieldDefinitions', 'revision'].includes(key))
    || !Number.isInteger(body.revision) || body.revision < 0) {
    throw badRequest('A valid field and option revision is required.');
  }
  const existing = await current();
  if (!existing) return res.status(503).json({ message: 'Adoption options are unavailable.' });
  if (Array.isArray(existing.profileTemplates)) throw conflict('The new global templates are enabled. Reload the current admin editor.');
  const revision = existing.optionRevision || 0;
  if (body.revision !== revision) throw conflict('Adoption options changed. Reload before saving.');
  const optionSets = validateAnimalOptionSets(body.optionSets);
  const fieldDefinitions = validateAnimalFieldDefinitions(body.fieldDefinitions ?? existing.fieldDefinitions ?? []);
  for (const [field, values] of Object.entries(existing.optionSets || animalOptionDefaults)) {
    const remaining = new Set((optionSets[field] || []).map(item => item.id));
    for (const previous of values) {
      if (remaining.has(previous.id)) {
        const next = optionSets[field].find(item => item.id === previous.id);
        if (next.meaning !== previous.meaning && await Animal.exists({ [`${field === 'specialCare' ? 'specialCare' : `compatibility.${field}`}`]: previous.id })) {
          throw conflict(`Cannot change the meaning of "${previous.label}" while animal profiles use it.`);
        }
        continue;
      }
      if (previous.standard) throw badRequest('Standard options cannot be deleted.');
      const path = field === 'specialCare' ? 'specialCare' : `compatibility.${field}`;
      if (await Animal.exists({ [path]: previous.id })) {
        throw conflict(`Cannot delete "${previous.label}" because animal profiles use it. Deactivate it instead.`);
      }
    }
  }
  const previousFields = existing.fieldDefinitions || [];
  const newFields = new Map(fieldDefinitions.map(field => [field.id, field]));
  for (const previous of previousFields) {
    const next = newFields.get(previous.id);
    const fieldPath = `customFields.${previous.id}`;
    const referenced = await Animal.exists({ [fieldPath]: { $exists: true, $nin: ['', null] } });
    if (!next) {
      if (referenced) throw conflict(`Cannot delete "${previous.label}" because animal profiles use it.`);
      continue;
    }
    if (previous.type !== next.type && referenced) {
      throw conflict(`Cannot change the type of "${previous.label}" while animal profiles use it.`);
    }
    const nextOptionIds = new Set(next.options.map(option => option.id));
    for (const oldOption of previous.options || []) {
      if (!nextOptionIds.has(oldOption.id) && await Animal.exists({ [fieldPath]: oldOption.id })) {
        throw conflict(`Cannot delete "${oldOption.label}" because animal profiles use it. Deactivate it instead.`);
      }
    }
  }
  const animalRevision = existing.animalRevision || 0;
  const saved = await Adoption.findOneAndUpdate(
    { key: 'adoption', optionRevision: revision, animalRevision },
    { $set: { optionSets, fieldDefinitions }, $inc: { optionRevision: 1 } },
    { new: true, runValidators: true },
  ).lean();
  if (!saved) throw conflict('Adoption options changed. Reload before saving.');
  const savedFields = saved.fieldDefinitions || [];
  noStore(res).json({
    optionSets: saved.optionSets,
    fieldDefinitions: savedFields,
    revision: saved.optionRevision,
    ...(await catalogUsage(savedFields)),
  });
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
  const catalog = await currentCatalog();
  noStore(res).json(animals.map(animal => animalContent(animal, false, catalog?.optionSets || animalOptionDefaults, catalog?.fieldDefinitions || [])));
});
router.get('/animals/:slug', async (req, res) => {
  const animal = await Animal.findOne({ ...publicFilter, slug: req.params.slug }).lean();
  if (!animal) throw missing('Animal profile unavailable.');
  const catalog = await currentCatalog();
  noStore(res).json(animalContent(animal, false, catalog?.optionSets || animalOptionDefaults, catalog?.fieldDefinitions || []));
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
  const catalog = await currentCatalog();
  noStore(res).json({ items: items.map(doc => animalContent(doc, true, catalog?.optionSets || animalOptionDefaults, catalog?.fieldDefinitions || [])), total, page, limit, counts: Object.fromEntries(counts.map(x => [x._id, x.count])) });
});
router.get('/admin/animals/:id', requireAdmin, async (req, res) => {
  if (!validId(req.params.id)) throw missing('Animal not found.');
  const animal = await Animal.findById(req.params.id).lean();
  if (!animal) throw missing('Animal not found.');
  const catalog = await currentCatalog();
  noStore(res).json(animalContent(animal, true, catalog?.optionSets || animalOptionDefaults, catalog?.fieldDefinitions || []));
});
async function saveAnimal(req, res) {
  const id = req.params.id;
  if (id && !validId(id)) throw missing('Animal not found.');
  const old = id ? await Animal.findById(id).lean() : null;
  if (id && !old) throw missing('Animal not found.');
  if (old?.archived) throw conflict('Archived animals cannot be edited.');
  const body = parseContent(req);
  checkKeys(body, [...animalFields, 'profileFields', 'revision', 'templateRevision']);
  if (old) checkRevision(body, old);
  if (!['published', 'featured'].every(key => typeof body[key] === 'boolean')) throw badRequest('Invalid publication settings.');
  if (!Array.isArray(body.images) || body.images.length > 5 || body.images.some(url => typeof url !== 'string' || (url && !old?.images.includes(url)))) throw badRequest('Choose up to five photographs using the upload controls.');
  for (let i = 0; i < 5; i++) if (req.files?.[`photo${i}`]?.length && i >= body.images.length) throw badRequest('Invalid photograph slot.');
  if (body.images.some((url, i) => !url && !req.files?.[`photo${i}`]?.[0])) throw badRequest('Choose a file for each new photograph.');
  const existingPhotos = body.images.filter(Boolean);
  if (new Set(existingPhotos).size !== existingPhotos.length) throw badRequest('Duplicate photographs are not allowed.');
  const catalog = await currentCatalog();
  if (!catalog) return res.status(503).json({ message: 'Adoption options are unavailable.' });
  const optionSets = catalog.optionSets || animalOptionDefaults;
  const fieldDefinitions = catalog.fieldDefinitions || [];
  const oldContent = old ? animalContent(old, true, optionSets, fieldDefinitions) : null;
  let data;
  if (Object.hasOwn(body,'profileFields')) {
    if (!old && body.templateRevision !== (catalog.optionRevision || 0)) throw conflict('Global fields changed. Reload before creating a profile.');
    const profileFields = validateProfileFields(body.profileFields);
    data = Object.fromEntries(animalFields.filter(key=>!['health','compatibility','specialCare','customFields','careRequirements'].includes(key)).map(key=>[key,body[key]]));
    data.profileFields = profileFields;
  } else {
    if (Array.isArray(catalog.profileTemplates) || (old && Array.isArray(old.profileFields))) throw conflict('Reload the current profile editor to edit these fields.');
    function optionId(field, value) {
      const items = optionSets[field] || animalOptionDefaults[field];
      if (field === 'specialCare' && typeof value === 'boolean') value = value ? 'yes' : 'no';
      const legacy = typeof value === 'string'
        ? ({ yes: 'yes', no: 'no', 'not assessed': 'not-assessed', 'not-assessed': 'not-assessed' })[value.trim().toLowerCase()]
        : null;
      const id = items.some(item => item.id === value) ? value : legacy || (value == null || value === '' ? 'not-assessed' : null);
      const option = items.find(item => item.id === id);
      if (!option || (!option.active && oldContent?.[field === 'specialCare' ? 'specialCare' : 'compatibility']?.[field] !== id
        && !(field === 'specialCare' && oldContent?.specialCare === id))) {
        throw badRequest(`${animalOptionFields[field]} must use an active option.`);
      }
      return id;
    }
    if (!body.compatibility || typeof body.compatibility !== 'object' || Array.isArray(body.compatibility)
      || Object.keys(body.compatibility).some(key => !['dogs', 'cats', 'children'].includes(key))) {
      throw badRequest('Invalid compatibility options.');
    }
    const compatibility = Object.fromEntries(['dogs', 'cats', 'children'].map(key => [key, optionId(key, body.compatibility[key])]));
    const suppliedCustomFields = body.customFields ?? {};
    if (!suppliedCustomFields || typeof suppliedCustomFields !== 'object' || Array.isArray(suppliedCustomFields)) {
      throw badRequest('Invalid custom field values.');
    }
    const customFieldMap = new Map(fieldDefinitions.map(field => [field.id, field]));
    const customFields = {};
    for (const [fieldId, value] of Object.entries(suppliedCustomFields)) {
      if (!customFieldMap.has(fieldId) && typeof value === 'string' && !value.trim()) continue;
      if (!customFieldMap.has(fieldId)) throw badRequest('A custom field is no longer available.');
    }
    for (const field of fieldDefinitions) {
      const raw = suppliedCustomFields[field.id];
      if (raw === undefined || raw === null || raw === '') continue;
      if (typeof raw !== 'string') throw badRequest(`${field.label} must be text.`);
      const value = raw.trim();
      if (!value) continue;
      if (!field.active && !old?.customFields?.[field.id]) throw badRequest(`${field.label} is inactive for new profiles.`);
      if (field.type === 'dropdown') {
        const option = field.options.find(item => item.id === value);
        if (!option || (!option.active && old?.customFields?.[field.id] !== value)) {
          throw badRequest(`Choose an active option for ${field.label}.`);
        }
        customFields[field.id] = value;
      } else {
        const max = field.type === 'shortText' ? 250 : 3000;
        if (value.length > max) throw badRequest(`${field.label} must be ${max} characters or fewer.`);
        customFields[field.id] = value;
      }
    }
    data = Object.fromEntries(animalFields.map(key => [key, body[key]]));
    data.compatibility = compatibility;
    data.specialCare = optionId('specialCare', body.specialCare);
    data.customFields = customFields;
  }
  const slug = old?.slug || `${String(body.name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 65).replace(/-$/, '') || 'animal'}-${randomUUID().slice(0, 8)}`;
  const candidate = new Animal({ ...data, slug, status: old?.status || 'available' });
  await candidate.validate();
  const clean = Object.fromEntries((Array.isArray(data.profileFields) ? [...Object.keys(data)] : animalFields).map(key => [key, candidate.toObject()[key]]));
  if (!clean.published || old?.status === 'adopted') clean.featured = false;
  const created = [];
  let committed = false;
  try {
    for (let i = 0; i < clean.images.length; i++) {
      if (req.files?.[`photo${i}`]?.[0]) {
        clean.images[i] = await storeImage(req.files[`photo${i}`][0], moduleName);
        created.push(clean.images[i]);
      }
    }
    const saved = await mongoose.connection.transaction(async session => {
      const guard = await Adoption.updateOne(
        { key: 'adoption', optionRevision: catalog.optionRevision || 0, animalRevision: catalog.animalRevision || 0 },
        { $inc: { animalRevision: 1 } },
        { session },
      );
      if (guard.modifiedCount !== 1) throw conflict('Adoption fields or options changed. Reload before saving.');
      const result = old
        ? await Animal.findOneAndUpdate({ _id: old._id, revision: old.revision, archived: false }, { $set: clean, $inc: { revision: 1 } }, { new: true, runValidators: true, session }).lean()
        : (await Animal.create([{ ...clean, slug }], { session }))[0].toObject();
      if (!result) throw conflict('Animal changed. Reload before saving.');
      return result;
    });
    committed = true;
    if (old) await cleanImages(old.images, saved.images);
    noStore(res).status(old ? 200 : 201).json(animalContent(saved, true, optionSets, fieldDefinitions));
  } catch (error) {
    if (!committed) await cleanImages(created, []);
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
