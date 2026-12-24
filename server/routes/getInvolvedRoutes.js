import { Router } from 'express';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { Adoption, Animal, animalContent } from '../models/Adoption.js';
import { profileTemplates } from '../models/adoptionProfileFields.js';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { rateLimit } from 'express-rate-limit';
import GetInvolved, {
  adminGetInvolvedContent, getInvolvedDefaults, getInvolvedImageUrls, pageKeys, publicGetInvolvedContent,
  supplyGroupIds, supplyUnitIds, validateGetInvolvedContent,
} from '../models/GetInvolved.js';
import InvolvementRequest, {
  allowedNextStatuses, canTransition, exportFileNames, referencePrefixes, requestStatuses, statusLabels,
} from '../models/InvolvementRequest.js';
import { requireAdmin } from '../middleware/auth.js';
import {
  badRequest, deleteImage, deleteSubmissionPhoto, storeImage, storeSubmissionPhoto, submissionPhotoUpload, uploadRoot, upload,
} from '../middleware/upload.js';
import { csvPhone, csvRow, csvText, normalizePhone } from './contactRoutes.js';

const router = Router();
const noStore = res => res.set('Cache-Control', 'no-store');
const conflict = message => Object.assign(new Error(message), { status: 409 });
const missing = message => Object.assign(new Error(message), { status: 404 });
const validId = id => /^[a-f0-9]{24}$/i.test(id || '');
const validType = type => pageKeys.includes(type);
const currentPage = type => GetInvolved.findOne({ key: type }).lean();
const validOptionId = value => typeof value === 'string' && /^[a-z0-9-]{1,64}$/.test(value);
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// India Standard Time (UTC+05:30) calendar-day boundaries.
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
function istDayStart(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const utcMidnight = Date.parse(`${value}T00:00:00.000Z`);
  if (Number.isNaN(utcMidnight) || new Date(utcMidnight).toISOString().slice(0, 10) !== value) return null;
  return new Date(utcMidnight - IST_OFFSET_MS);
}
function istDateCode() {
  return new Date(Date.now() + IST_OFFSET_MS).toISOString().slice(0, 10).replaceAll('-', '');
}
function makeReference(type) {
  return `${referencePrefixes[type]}-${istDateCode()}-${randomBytes(3).toString('hex').toUpperCase()}`;
}

// ---------- Public page images and content ----------

export async function serveGetInvolvedImage(req, res) {
  const { filename } = req.params;
  if (!/^[a-f0-9-]{36}\.webp$/.test(filename)) return res.status(404).end();
  const docs = await GetInvolved.find({ key: { $in: pageKeys } }).lean();
  const referenced = new Set(docs.flatMap(doc => getInvolvedImageUrls(doc)));
  if (!referenced.has(`/uploads/get-involved/${filename}`)) return res.status(404).end();
  res.set('Cache-Control', 'no-store');
  res.sendFile(filename, { root: path.join(uploadRoot, 'get-involved'), dotfiles: 'deny', cacheControl: false }, error => {
    if (error && !res.headersSent) res.status(error.status === 404 ? 404 : 500).end();
  });
}

router.get('/get-involved/:type', async (req, res) => {
  const { type } = req.params;
  if (!validType(type)) throw missing('Page not found.');
  const doc = await currentPage(type);
  if (!doc) return res.status(503).json({ message: 'This page is unavailable.' });
  res.set('Cache-Control', 'no-cache').json(publicGetInvolvedContent(doc));
});

// ---------- Admin page content ----------

router.get('/admin/get-involved/:type', requireAdmin, async (req, res) => {
  const { type } = req.params;
  if (!validType(type)) throw missing('Page not found.');
  const doc = await currentPage(type);
  if (!doc) return res.status(503).json({ message: 'This page is unavailable.' });
  noStore(res).json(adminGetInvolvedContent(doc));
});

router.put('/admin/get-involved/:type', requireAdmin, upload.fields([{ name: 'banner', maxCount: 1 }, { name: 'intro', maxCount: 1 }]), async (req, res) => {
  const { type } = req.params;
  if (!validType(type)) throw missing('Page not found.');
  const existing = await currentPage(type);
  if (!existing) return res.status(503).json({ message: 'This page is unavailable.' });
  let incoming;
  if (req.is('multipart/form-data')) {
    try { incoming = JSON.parse(req.body.content); } catch { throw badRequest('Invalid page content.'); }
  } else {
    incoming = req.body;
  }
  if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming)) throw badRequest('Invalid page content.');
  if (Object.keys(incoming).some(key => !['banner', 'introduction', 'form', 'additional', 'revision'].includes(key)) || !Number.isInteger(incoming.revision)) {
    throw badRequest('A valid content revision is required.');
  }
  if (incoming.revision !== existing.revision) throw conflict('This page was updated elsewhere. Reload before saving.');
  const content = {
    banner: incoming.banner, introduction: incoming.introduction, form: incoming.form, additional: incoming.additional,
  };
  const allowedImages = new Set([...getInvolvedImageUrls(existing), ...getInvolvedImageUrls(getInvolvedDefaults[type])]);
  const clean = validateGetInvolvedContent(type, content, allowedImages, existing);
  const files = req.files || {};
  if (type === 'rehome-pet' && files.intro?.[0] && !clean.introduction.imageAlt) throw badRequest('Introduction image alt text is required.');
  const created = [];
  let committed = false;
  let updateAttempted = false;
  try {
    if (files.banner?.[0]) {
      clean.banner.image = await storeImage(files.banner[0], 'get-involved');
      created.push(clean.banner.image);
    }
    if (files.intro?.[0]) {
      clean.introduction.image = await storeImage(files.intro[0], 'get-involved');
      created.push(clean.introduction.image);
    }
    updateAttempted = true;
    const saved = await GetInvolved.findOneAndUpdate(
      { key: type, revision: existing.revision },
      { $set: clean, $inc: { revision: 1 } },
      { new: true, runValidators: true },
    ).lean();
    if (!saved) {
      updateAttempted = false;
      for (const url of created) await deleteImage(url, 'get-involved');
      throw conflict('Another administrator saved changes. Reload before trying again.');
    }
    committed = true;
    const retained = new Set(getInvolvedImageUrls(saved));
    for (const url of new Set(getInvolvedImageUrls(existing))) {
      if (!retained.has(url)) await deleteImage(url, 'get-involved');
    }
    noStore(res).json(adminGetInvolvedContent(saved));
  } catch (error) {
    if (!committed && !updateAttempted) for (const url of created) await deleteImage(url, 'get-involved');
    throw error;
  }
});

// ---------- Public request submissions ----------

export const involvementLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { message: 'Too many submissions. Please try again later.' },
});

const submissionFields = {
  'rehome-pet': ['fullName','phone','email','locality','petName','animalTypeId','breed','petAge','petGenderId','vaccinationId','description','careRequirements','consent'],
  volunteer: ['fullName', 'phone', 'email', 'locality', 'interests', 'ageGroupId', 'guardianConsent', 'availabilityId', 'experience', 'consent'],
  'report-animal': ['fullName', 'phone', 'locality', 'animalTypeId', 'otherAnimal', 'reportCategoryId', 'animalCount', 'landmark', 'locationDetails', 'description', 'consent'],
  'report-human': ['fullName', 'phone', 'locality', 'reportCategoryId', 'landmark', 'locationDetails', 'description', 'consent'],
  'request-help': ['fullName', 'phone', 'email', 'locality', 'assistanceTypes', 'recipientId', 'permissionConfirmed', 'beneficiaryId', 'urgencyId', 'description', 'consent'],
  'donate-supplies': ['fullName', 'phone', 'email', 'locality', 'items', 'handoverId', 'supplyNotes', 'consent'],
};

function readBoolean(value) {
  if (value === true || value === 'true') return true;
  if (value === false || value === 'false' || value === undefined || value === null || value === '') return false;
  return null;
}

function activeMap(items) {
  return new Map((items || []).filter(item => item.active).map(item => [item.id, item.label]));
}

function textField(body, key, label, max, errors, required = true) {
  if (body[key] === undefined || body[key] === null) {
    if (required) errors[key] = `${label} is required.`;
    return '';
  }
  if (typeof body[key] !== 'string') {
    errors[key] = 'Invalid value.';
    return '';
  }
  const value = body[key].trim();
  if (required && !value) errors[key] = `${label} is required.`;
  else if (value.length > max) errors[key] = `${label} must be ${max} characters or fewer.`;
  return value;
}

function optionField(body, key, label, options, errors) {
  if (!validOptionId(body[key])) {
    errors[key] = `Please choose ${label}.`;
    return null;
  }
  const found = options.get(body[key]);
  if (!found) {
    errors[key] = 'This option is no longer available. Please review your choice.';
    return null;
  }
  return { id: body[key], label: found };
}

function multiOptionField(body, key, label, options, errors) {
  if (!Array.isArray(body[key]) || body[key].length < 1 || body[key].length > 20) {
    errors[key] = `Select at least one ${label}.`;
    return [];
  }
  const ids = [...new Set(body[key])];
  if (ids.some(id => !validOptionId(id))) {
    errors[key] = 'Invalid selection.';
    return [];
  }
  const result = [];
  for (const id of ids) {
    const found = options.get(id);
    if (!found) {
      errors[key] = 'Some selected options are no longer available. Please review your choices.';
      return [];
    }
    result.push({ id, label: found });
  }
  return result;
}

async function handleSubmission(type, req, res) {
  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw badRequest('Invalid submission.');
  const allowed = [...submissionFields[type], 'requestId', 'website'];
  if (Object.keys(body).some(key => !allowed.includes(key))) throw badRequest('Invalid submission fields.');
  if (typeof body.requestId !== 'string' || !/^[a-f0-9-]{36}$/i.test(body.requestId)) {
    throw badRequest('A valid submission reference is required.');
  }
  if (body.website !== undefined && typeof body.website !== 'string') throw badRequest('Invalid submission.');
  const files = req.files || [];
  if (files.length && !['report-animal', 'report-human', 'rehome-pet'].includes(type)) throw badRequest('Photographs are only accepted for rescue and rehoming requests.');
  if (typeof body.website === 'string' && body.website.trim()) {
    return noStore(res).status(201).json({ received: true });
  }

  // Idempotent retry: return the accepted reference before validating current options,
  // so a retry still succeeds if its original option was deactivated or removed later.
  const previous = await InvolvementRequest.findOne({ requestId: body.requestId }).select('reference type').lean();
  if (previous) {
    if (previous.type !== type) throw conflict('This submission reference is already in use.');
    return noStore(res).status(201).json({ received: true, reference: previous.reference });
  }

  const page = await currentPage(type);
  if (!page) return res.status(503).json({ message: 'This form is unavailable.' });
  const formOptions = page.form || {};
  const errors = {};
  const contact = {};
  contact.name = textField(body, 'fullName', 'Full name', 100, errors);
  if (typeof body.phone !== 'string' || !body.phone.trim()) {
    errors.phone = 'Please enter your mobile number.';
  } else {
    const raw = body.phone.trim();
    const phone = normalizePhone(raw);
    if (raw.length > 18 || !/^[6-9]\d{9}$/.test(phone)) errors.phone = 'Enter 10 digits starting with 6, 7, 8 or 9.';
    else contact.phone = phone;
  }
  if (submissionFields[type].includes('email')) {
    contact.email = textField(body, 'email', 'Email address', 254, errors, false);
    if (contact.email && !emailPattern.test(contact.email)) errors.email = 'Enter a valid email address.';
    if (contact.email) contact.email = contact.email.toLowerCase();
  }
  contact.locality = textField(body, 'locality', 'City or locality', 150, errors);
  if (readBoolean(body.consent) !== true) errors.consent = 'Please confirm that the information is accurate and agree to be contacted.';

  let details = {};
  if (type === 'volunteer') {
    const interests = activeMap(formOptions.interests);
    const selected = multiOptionField(body, 'interests', 'volunteering interest', interests, errors);
    if (selected.length && selected.some(item => item.id === 'not-sure-yet') && selected.length > 1) {
      errors.interests = 'Choose “Not sure yet” on its own, or clear it to select other interests.';
    }
    const ageGroup = optionField(body, 'ageGroupId', 'an age group', activeMap(formOptions.ageGroups), errors);
    const availability = optionField(body, 'availabilityId', 'availability', activeMap(formOptions.availability), errors);
    if (ageGroup?.id === 'under-18' && readBoolean(body.guardianConsent) !== true) {
      errors.guardianConsent = 'Please confirm parent or guardian consent for an applicant under 18.';
    }
    const experience = textField(body, 'experience', 'Skills or experience', 1500, errors, false);
    details = {
      interests: errors.interests ? [] : selected,
      ageGroupId: ageGroup?.id || '',
      ageGroupLabel: ageGroup?.label || '',
      guardianConsent: ageGroup?.id === 'under-18' ? true : false,
      availabilityId: availability?.id || '',
      availabilityLabel: availability?.label || '',
      experience,
    };
  } else if (type === 'report-animal') {
    const animalType = optionField(body, 'animalTypeId', 'an animal type', activeMap(formOptions.animalTypes), errors);
    const reportCategory = optionField(body, 'reportCategoryId', 'a report category', activeMap(formOptions.reportCategories), errors);
    let otherAnimal = '';
    if (animalType?.id === 'other') otherAnimal = textField(body, 'otherAnimal', 'Specify animal', 120, errors);
    let animalCount = 1;
    if (body.animalCount !== undefined && body.animalCount !== null && String(body.animalCount).trim() !== '') {
      const rawCount = String(body.animalCount).trim();
      animalCount = Number(rawCount);
      if (!/^\d+$/.test(rawCount) || !Number.isInteger(animalCount) || animalCount < 1 || animalCount > 1000) {
        errors.animalCount = 'Enter a whole number from 1 to 1000, or leave blank.';
      }
    }
    const landmark = textField(body, 'landmark', 'Nearest landmark', 200, errors, false);
    const locationDetails = textField(body, 'locationDetails', 'Location or Maps link', 500, errors, false);
    const description = textField(body, 'description', 'Situation description', 2000, errors);
    if (!errors.description && description.length < 10) errors.description = 'Please write at least a short description (10 characters).';
    details = {
      animalTypeId: animalType?.id || '',
      animalTypeLabel: animalType?.label || '',
      otherAnimal,
      reportCategoryId: reportCategory?.id || '',
      reportCategoryLabel: reportCategory?.label || '',
      animalCount,
      landmark,
      locationDetails,
      description,
    };
  } else if (type === 'report-human') {
    const category = optionField(body, 'reportCategoryId', 'a report category', activeMap(formOptions.reportCategories), errors);
    const description = textField(body, 'description', 'Situation description', 2000, errors);
    if (!errors.description && description.length < 10) errors.description = 'Please write at least 10 characters.';
    details = { reportCategoryId: category?.id || '', reportCategoryLabel: category?.label || '', description, landmark: textField(body, 'landmark', 'Nearest landmark', 200, errors, false), locationDetails: textField(body, 'locationDetails', 'Location or Maps link', 500, errors, false) };
  } else if (type === 'rehome-pet') {
    const species = optionField(body,'animalTypeId','species',activeMap(formOptions.animalTypes),errors);
    const gender = optionField(body,'petGenderId','gender',activeMap(formOptions.petGenders),errors);
    const vaccination = optionField(body,'vaccinationId','vaccination status',activeMap(formOptions.vaccinations),errors);
    const description = textField(body,'description','Reason for rehoming',2000,errors);
    if (description.length < 10) errors.description = 'Please provide at least 10 characters.';
    details = {
      petName: textField(body,'petName','Pet name',100,errors),
      breed: textField(body,'breed','Breed',120,errors,false),
      petAge: textField(body,'petAge','Approximate age',100,errors),
      animalTypeId: species?.id || '', animalTypeLabel: species?.label || '',
      petGenderId: gender?.id || '', petGenderLabel: gender?.label || '',
      vaccinationId: vaccination?.id || '', vaccinationLabel: vaccination?.label || '',
      description, careRequirements: textField(body,'careRequirements','Care needs',2000,errors,false),
      ownershipConsent: readBoolean(body.consent) === true,
    };
  } else if (type === 'request-help') {
    const assistance = multiOptionField(body, 'assistanceTypes', 'assistance type', activeMap(formOptions.assistanceTypes), errors);
    const recipient = optionField(body, 'recipientId', 'who needs assistance', activeMap(formOptions.recipientOptions), errors);
    if (recipient?.id === 'someone-else' && readBoolean(body.permissionConfirmed) !== true) {
      errors.permissionConfirmed = 'Please confirm that you have permission to share information about this person.';
    }
    const beneficiary = optionField(body, 'beneficiaryId', 'the approximate number of people', activeMap(formOptions.beneficiaryOptions), errors);
    const urgency = optionField(body, 'urgencyId', 'urgency', activeMap(formOptions.urgencyOptions), errors);
    const description = textField(body, 'description', 'Assistance description', 1500, errors);
    if (!errors.description && description.length < 10) errors.description = 'Please write at least a short description (10 characters).';
    details = {
      assistanceTypes: errors.assistanceTypes ? [] : assistance,
      recipientId: recipient?.id || '',
      recipientLabel: recipient?.label || '',
      permissionConfirmed: recipient?.id === 'someone-else' ? true : false,
      beneficiaryId: beneficiary?.id || '',
      beneficiaryLabel: beneficiary?.label || '',
      urgencyId: urgency?.id || '',
      urgencyLabel: urgency?.label || '',
      description,
    };
  } else if (type === 'donate-supplies') {
    const activeGroups = new Map((formOptions.supplyGroups || []).filter(group => group.active && supplyGroupIds.includes(group.id)).map(group => [group.id, group.label]));
    const supplies = new Map((formOptions.supplies || []).filter(item => item.active && activeGroups.has(item.groupId)).map(item => [item.id, item]));
    const units = activeMap(formOptions.units);
    const items = [];
    if (!Array.isArray(body.items) || body.items.length < 1 || body.items.length > 30) {
      errors.items = 'Add at least one supply item.';
    } else {
      for (const raw of body.items) {
        if (!raw || typeof raw !== 'object' || Array.isArray(raw) || Object.keys(raw).some(key => !['itemId', 'unitId', 'quantity'].includes(key))) {
          errors.items = 'Invalid supply item.';
          break;
        }
        if (!validOptionId(raw.itemId) || !supplies.has(raw.itemId)) {
          errors.items = 'A selected supply is no longer available. Please review your items.';
          break;
        }
        const item = supplies.get(raw.itemId);
        const unitLabel = validOptionId(raw.unitId) && supplyUnitIds(item, formOptions.units).includes(raw.unitId) ? units.get(raw.unitId) : null;
        if (!unitLabel) {
          errors.items = 'The selected unit is not available for this supply. Please review your items.';
          break;
        }
        const quantity = typeof raw.quantity === 'number' ? raw.quantity : Number(String(raw.quantity ?? '').trim());
        if (!Number.isFinite(quantity) || quantity < 0.01 || quantity > 1000000) {
          errors.items = 'Enter a quantity between 0.01 and 1,000,000.';
          break;
        }
        items.push({
          itemId: item.id,
          itemLabel: item.label,
          groupId: item.groupId,
          groupLabel: activeGroups.get(item.groupId),
          unitId: raw.unitId,
          unitLabel,
          quantity: Math.round(quantity * 100) / 100,
        });
      }
    }
    const handover = optionField(body, 'handoverId', 'a handover preference', activeMap(formOptions.handoverOptions), errors);
    const supplyNotes = textField(body, 'supplyNotes', 'Additional information', 1000, errors, false);
    details = {
      items: errors.items ? [] : items,
      handoverId: handover?.id || '',
      handoverLabel: handover?.label || '',
      supplyNotes,
    };
  }

  if (Object.keys(errors).length) {
    return noStore(res).status(400).json({ message: 'Please check the highlighted fields.', errors });
  }

  const photoFilenames = [];
  let committed = false;
  const cleanupPhotos = async () => {
    await Promise.all(photoFilenames.map(deleteSubmissionPhoto));
    photoFilenames.length = 0;
  };
  try {
    for (const file of files) {
      try {
        photoFilenames.push(await storeSubmissionPhoto(file));
      } catch (error) {
        if (error.status === 400) {
          await cleanupPhotos();
          return noStore(res).status(400).json({ message: error.message, errors: { photo: error.message } });
        }
        throw error;
      }
    }
    let saved = null;
    for (let attempt = 0; attempt < 5 && !saved; attempt++) {
      try {
        saved = await InvolvementRequest.create({
          type,
          requestId: body.requestId,
          reference: makeReference(type),
          name: contact.name,
          phone: contact.phone,
          email: contact.email || '',
          locality: contact.locality,
          status: 'new',
          statusHistory: [{ status: 'new', changedAt: new Date(), changedBy: 'Website submission' }],
          revision: 0,
          ...details,
          ...(photoFilenames.length ? { photoFilenames, photoFilename: photoFilenames[0] } : {}),
        });
      } catch (error) {
        if (error.code === 11000 && error.keyPattern?.requestId) {
          const duplicate = await InvolvementRequest.findOne({ requestId: body.requestId }).select('reference type').lean();
          if (duplicate) {
            await cleanupPhotos();
            if (duplicate.type !== type) throw conflict('This submission reference is already in use.');
            return noStore(res).status(201).json({ received: true, reference: duplicate.reference });
          }
        }
        if (error.code === 11000 && error.keyPattern?.reference && attempt < 4) continue;
        throw error;
      }
    }
    if (!saved) throw conflict('Unable to save the submission. Please try again.');
    committed = true;
    noStore(res).status(201).json({ received: true, reference: saved.reference });
  } catch (error) {
    if (!committed) await cleanupPhotos();
    throw error;
  }
}

router.post('/get-involved/:type/requests', involvementLimiter, submissionPhotoUpload.array('photo', 3), async (req, res) => {
  const { type } = req.params;
  if (!validType(type)) throw missing('Page not found.');
  await handleSubmission(type, req, res);
});

// ---------- Private submission photographs ----------

router.get('/admin/get-involved/photos/:filename', requireAdmin, async (req, res) => {
  const { filename } = req.params;
  if (!/^[a-f0-9-]{36}\.webp$/.test(filename)) return res.status(404).end();
  const exists = await InvolvementRequest.exists({ type: { $in: ['report-animal', 'report-human', 'rehome-pet'] }, $or: [{ photoFilename: filename }, { photoFilenames: filename }] });
  if (!exists) return res.status(404).end();
  res.set({ 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  res.sendFile(filename, { root: path.join(uploadRoot, 'private-involvement'), dotfiles: 'deny', cacheControl: false }, error => {
    if (error && !res.headersSent) res.status(error.status === 404 ? 404 : 500).end();
  });
});

// ---------- Admin request management ----------

const escapeRegex = value => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const categoryFields = {
  'rehome-pet': 'animalTypeId',
  volunteer: 'interests.id',
  'report-animal': 'reportCategoryId',
  'report-human': 'reportCategoryId',
  'request-help': 'assistanceTypes.id',
  'donate-supplies': 'items.groupId',
};
const searchFields = {
  'rehome-pet': ['petName','animalTypeLabel','breed','description'],
  volunteer: ['interests.label', 'availabilityLabel', 'ageGroupLabel', 'experience'],
  'report-animal': ['animalTypeLabel', 'otherAnimal', 'reportCategoryLabel', 'landmark', 'description'],
  'report-human': ['reportCategoryLabel', 'landmark', 'description'],
  'request-help': ['assistanceTypes.label', 'recipientLabel', 'beneficiaryLabel', 'urgencyLabel', 'description'],
  'donate-supplies': ['items.itemLabel', 'items.groupLabel', 'items.unitLabel', 'handoverLabel', 'supplyNotes'],
};

function parseRequestFilters(type, query) {
  const filter = { type, archived: query.archived === 'true' };
  if (query.status) {
    if (!requestStatuses[type].includes(query.status)) throw badRequest('Invalid status filter.');
    filter.status = query.status;
  }
  if (query.category) {
    if (!validOptionId(query.category)) throw badRequest('Invalid category filter.');
    filter[categoryFields[type]] = query.category;
  }
  if (query.from) {
    const start = istDayStart(query.from);
    if (!start) throw badRequest('Invalid start date.');
    filter.createdAt = { ...(filter.createdAt || {}), $gte: start };
  }
  if (query.to) {
    const end = istDayStart(query.to);
    if (!end) throw badRequest('Invalid end date.');
    filter.createdAt = { ...(filter.createdAt || {}), $lte: new Date(end.getTime() + 24 * 60 * 60 * 1000 - 1) };
  }
  if (filter.createdAt?.$gte && filter.createdAt?.$lte && filter.createdAt.$gte > filter.createdAt.$lte) {
    throw badRequest('The start date must be on or before the end date.');
  }
  if (typeof query.q === 'string' && query.q.trim()) {
    const search = query.q.trim().slice(0, 100);
    const regex = { $regex: escapeRegex(search), $options: 'i' };
    const or = [{ reference: regex }, { name: regex }, { email: regex }, { locality: regex }];
    for (const field of searchFields[type]) or.push({ [field]: regex });
    const digits = search.replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '');
    if (digits.length >= 3) or.push({ phone: { $regex: `^${digits}` } });
    filter.$or = or;
  }
  const sort = query.sort === 'oldest' ? { createdAt: 1, _id: 1 } : { createdAt: -1, _id: -1 };
  return { filter, sort };
}

router.get('/admin/get-involved/:type/requests', requireAdmin, async (req, res) => {
  const { type } = req.params;
  if (!validType(type)) throw missing('Page not found.');
  const { filter, sort } = parseRequestFilters(type, req.query);
  const page = Math.max(1, Math.min(100000, Number.parseInt(req.query.page, 10) || 1));
  const limit = 20;
  let categoryPipeline;
  if (type === 'volunteer') {
    categoryPipeline = [{ $match: { type, 'interests.id': { $exists: true } } }, { $unwind: '$interests' }, { $group: { _id: '$interests.id', label: { $first: '$interests.label' } } }];
  } else if (type === 'rehome-pet') {
    categoryPipeline = [{ $match: { type, animalTypeId: { $exists: true, $ne: '' } } }, { $group: { _id: '$animalTypeId', label: { $first: '$animalTypeLabel' } } }];
  } else if (['report-animal','report-human'].includes(type)) {
    categoryPipeline = [{ $match: { type, reportCategoryId: { $exists: true, $ne: '' } } }, { $group: { _id: '$reportCategoryId', label: { $first: '$reportCategoryLabel' } } }];
  } else if (type === 'request-help') {
    categoryPipeline = [{ $match: { type, 'assistanceTypes.id': { $exists: true } } }, { $unwind: '$assistanceTypes' }, { $group: { _id: '$assistanceTypes.id', label: { $first: '$assistanceTypes.label' } } }];
  } else {
    categoryPipeline = [{ $match: { type, 'items.groupId': { $exists: true } } }, { $unwind: '$items' }, { $group: { _id: '$items.groupId', label: { $first: '$items.groupLabel' } } }];
  }
  categoryPipeline.push({ $project: { _id: 0, id: '$_id', label: 1 } }, { $sort: { label: 1 } });

  const [items, total, statusCounts, categoryRows] = await Promise.all([
    InvolvementRequest.find(filter)
      .select(type === 'rehome-pet'
        ? 'type reference petName animalTypeId animalTypeLabel status archived createdAt updatedAt'
        : type === 'report-human'
        ? 'type reference reportCategoryId reportCategoryLabel status archived createdAt updatedAt'
        : '-requestId -__v -notes -statusHistory -photoFilename -photoOriginalName -photoFilenames')
      .sort(sort).skip((page - 1) * limit).limit(limit).lean(),
    InvolvementRequest.countDocuments(filter),
    InvolvementRequest.aggregate([{ $match: { type, archived: false } }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
    InvolvementRequest.aggregate(categoryPipeline),
  ]);
  const counts = { total: 0 };
  for (const status of requestStatuses[type]) counts[status] = 0;
  for (const row of statusCounts) {
    if (row._id in counts) counts[row._id] = row.count;
    counts.total += row.count;
  }
  noStore(res).json({
    items, total, page, limit, counts,
    statuses: requestStatuses[type],
    statusLabels: statusLabels[type],
    categories: categoryRows.filter(row => row.id),
  });
});

// ---------- CSV exports (registered before dynamic :id routes) ----------

const exportColumns = {
  'rehome-pet': { headers: ['Reference','Pet name','Species','Status','Archived','Received Date'], row: doc => [csvText(doc.reference),csvText(doc.petName),csvText(doc.animalTypeLabel),csvText(statusLabels['rehome-pet'][doc.status]),csvText(doc.archived ? 'Yes' : 'No'),csvText(doc.createdAt ? new Date(doc.createdAt).toISOString() : '')] },
  volunteer: {
    headers: ['Volunteer Reference', 'Full Name', 'Mobile Number', 'Email Address', 'City / Locality', 'Volunteering Interests', 'Availability', 'Age Group', 'Guardian Consent', 'Skills or Experience', 'Status', 'Archived', 'Received Date', 'Last Updated'],
    row: doc => [
      csvText(doc.reference), csvText(doc.name), csvPhone(doc.phone), csvText(doc.email), csvText(doc.locality),
      csvText((doc.interests || []).map(item => item.label).join('; ')), csvText(doc.availabilityLabel),
      csvText(doc.ageGroupLabel), csvText(doc.guardianConsent ? 'Yes' : 'No'), csvText(doc.experience),
      csvText(statusLabels.volunteer[doc.status] || doc.status), csvText(doc.archived ? 'Yes' : 'No'),
      csvText(doc.createdAt ? new Date(doc.createdAt).toISOString() : ''), csvText(doc.updatedAt ? new Date(doc.updatedAt).toISOString() : ''),
    ],
  },
  'report-animal': {
    headers: ['Report Reference', 'Reporter Name', 'Mobile Number', 'City / Locality', 'Animal Type', 'Other Animal Details', 'Report Category', 'Number of Animals', 'Nearest Landmark', 'Location or Maps Link', 'Situation Description', 'Status', 'Archived', 'Received Date', 'Last Updated'],
    row: doc => [
      csvText(doc.reference), csvText(doc.name), csvPhone(doc.phone), csvText(doc.locality),
      csvText(doc.animalTypeLabel), csvText(doc.otherAnimal), csvText(doc.reportCategoryLabel), csvText(doc.animalCount),
      csvText(doc.landmark), csvText(doc.locationDetails), csvText(doc.description),
      csvText(statusLabels['report-animal'][doc.status] || doc.status), csvText(doc.archived ? 'Yes' : 'No'),
      csvText(doc.createdAt ? new Date(doc.createdAt).toISOString() : ''), csvText(doc.updatedAt ? new Date(doc.updatedAt).toISOString() : ''),
    ],
  },
  'report-human': { headers: ['Reference','Category','Status','Archived','Received Date'], row: doc => [csvText(doc.reference),csvText(doc.reportCategoryLabel),csvText(statusLabels['report-human'][doc.status]),csvText(doc.archived ? 'Yes' : 'No'),csvText(doc.createdAt ? new Date(doc.createdAt).toISOString() : '')] },
  'request-help': {
    headers: ['Request Reference', 'Requester Name', 'Mobile Number', 'Email Address', 'City / Locality', 'Assistance Requested', 'Recipient', 'Permission Confirmed', 'Approximate Number of People', 'Urgency', 'Request Description', 'Status', 'Archived', 'Received Date', 'Last Updated'],
    row: doc => [
      csvText(doc.reference), csvText(doc.name), csvPhone(doc.phone), csvText(doc.email), csvText(doc.locality),
      csvText((doc.assistanceTypes || []).map(item => item.label).join('; ')), csvText(doc.recipientLabel),
      csvText(doc.recipientId === 'someone-else' ? (doc.permissionConfirmed ? 'Yes' : 'No') : 'Not required'),
      csvText(doc.beneficiaryLabel), csvText(doc.urgencyLabel), csvText(doc.description),
      csvText(statusLabels['request-help'][doc.status] || doc.status), csvText(doc.archived ? 'Yes' : 'No'),
      csvText(doc.createdAt ? new Date(doc.createdAt).toISOString() : ''), csvText(doc.updatedAt ? new Date(doc.updatedAt).toISOString() : ''),
    ],
  },
  'donate-supplies': {
    headers: ['Contribution Reference', 'Contributor Name', 'Mobile Number', 'Email Address', 'City / Locality', 'Supply Items', 'Supply Categories', 'Handover Preference', 'Item Condition and Additional Information', 'Status', 'Archived', 'Received Date', 'Last Updated'],
    row: doc => [
      csvText(doc.reference), csvText(doc.name), csvPhone(doc.phone), csvText(doc.email), csvText(doc.locality),
      csvText((doc.items || []).map(item => `${item.itemLabel} — ${item.quantity} ${item.unitLabel}`).join('; ')),
      csvText([...new Set((doc.items || []).map(item => item.groupLabel).filter(Boolean))].join('; ')),
      csvText(doc.handoverLabel), csvText(doc.supplyNotes),
      csvText(statusLabels['donate-supplies'][doc.status] || doc.status), csvText(doc.archived ? 'Yes' : 'No'),
      csvText(doc.createdAt ? new Date(doc.createdAt).toISOString() : ''), csvText(doc.updatedAt ? new Date(doc.updatedAt).toISOString() : ''),
    ],
  },
};

router.get('/admin/get-involved/:type/requests/export', requireAdmin, async (req, res) => {
  const { type } = req.params;
  if (!validType(type)) throw missing('Page not found.');
  const scope = req.query.scope;
  if (!['selected', 'filtered', 'all', 'range'].includes(scope)) throw badRequest('Choose a valid export scope.');
  let filter;
  let sort = { createdAt: -1, _id: -1 };
  if (scope === 'selected') {
    const raw = Array.isArray(req.query.ids) ? req.query.ids.join(',') : String(req.query.ids || '');
    const ids = [...new Set(raw.split(',').map(value => value.trim()).filter(Boolean))];
    if (!ids.length) throw badRequest('Select at least one record to export.');
    if (ids.length > 500) throw badRequest('Selected export supports up to 500 records. Use Export filtered results or Export all records for larger sets.');
    if (ids.some(id => !validId(id))) throw badRequest('Invalid selection.');
    filter = { type, _id: { $in: ids } };
  } else if (scope === 'filtered') {
    ({ filter, sort } = parseRequestFilters(type, req.query));
  } else if (scope === 'range') {
    const start = istDayStart(req.query.from);
    const end = istDayStart(req.query.to);
    if (!start || !end) throw badRequest('Choose a valid start and end date for range export.');
    const endTime = new Date(end.getTime() + 24 * 60 * 60 * 1000 - 1);
    if (start > endTime) throw badRequest('The start date must be on or before the end date.');
    filter = { type, createdAt: { $gte: start, $lte: endTime } };
  } else {
    filter = { type };
  }
  const columns = exportColumns[type];
  const filename = `${exportFileNames[type]}-${new Date().toISOString().slice(0, 10)}.csv`;
  res.status(200);
  res.set({
    'Content-Type': 'text/csv; charset=utf-8',
    'Content-Disposition': `attachment; filename="${filename}"`,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  let started = false;
  try {
    res.write(`\uFEFF${csvRow(columns.headers.map(header => csvText(header)))}`);
    started = true;
    const cursor = InvolvementRequest.find(filter)
      .sort(sort)
      .select(type === 'rehome-pet'
        ? 'reference petName animalTypeLabel status archived createdAt'
        : type === 'report-human'
        ? 'reference reportCategoryLabel status archived createdAt'
        : 'type reference name phone email locality status archived createdAt updatedAt interests availabilityLabel ageGroupLabel guardianConsent experience animalTypeLabel otherAnimal reportCategoryLabel animalCount landmark locationDetails description assistanceTypes recipientId recipientLabel permissionConfirmed beneficiaryLabel urgencyLabel items handoverLabel supplyNotes')
      .lean()
      .cursor({ batchSize: 200 });
    for await (const doc of cursor) {
      if (res.destroyed) break;
      const row = csvRow(columns.row(doc));
      if (!res.write(row)) await once(res, 'drain');
    }
    res.end();
  } catch (error) {
    if (started) {
      res.destroy();
      return;
    }
    throw error;
  }
});

router.get('/admin/get-involved/:type/requests/:id', requireAdmin, async (req, res) => {
  const { type, id } = req.params;
  if (!validType(type)) throw missing('Page not found.');
  if (!validId(id)) throw missing('Record not found.');
  const record = await InvolvementRequest.findOne({ _id: id, type }).select('-requestId -__v').lean();
  if (!record) throw missing('Record not found.');
  const linked = type === 'rehome-pet' ? await Animal.exists({ _id: id, slug: `rehome-${id.toLowerCase()}` }) : null;
  noStore(res).json({ ...record, ...(linked ? { adoptionDraftId: String(linked._id) } : {}), allowedStatuses: allowedNextStatuses(type, record.status) });
});

router.patch('/admin/get-involved/:type/requests/:id', requireAdmin, async (req, res) => {
  const { type, id } = req.params;
  if (!validType(type)) throw missing('Page not found.');
  if (!validId(id)) throw missing('Record not found.');
  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw badRequest('Invalid record update.');
  if (Object.keys(body).some(key => !['status', 'notes', 'archived', 'revision'].includes(key))) throw badRequest('Invalid record update fields.');
  if (!Number.isInteger(body.revision)) throw badRequest('A valid revision is required.');
  if (body.status !== undefined && !requestStatuses[type].includes(body.status)) throw badRequest('Invalid status.');
  if (body.notes !== undefined && (typeof body.notes !== 'string' || body.notes.length > 5000)) throw badRequest('Internal notes must be 5000 characters or fewer.');
  if (body.archived !== undefined && typeof body.archived !== 'boolean') throw badRequest('Invalid archive setting.');
  const existing = await InvolvementRequest.findOne({ _id: id, type }).select('status notes archived archivedAt revision').lean();
  if (!existing) throw missing('Record not found.');
  if (body.revision !== existing.revision) throw conflict('This record changed. Reload before saving.');
  const status = body.status === undefined ? existing.status : body.status;
  const statusChanged = status !== existing.status;
  if (statusChanged && !canTransition(type, existing.status, status)) {
    throw badRequest(`This status change is not allowed: ${statusLabels[type][existing.status]} to ${statusLabels[type][status]}.`);
  }
  const notes = body.notes === undefined ? existing.notes : body.notes;
  const archived = body.archived === undefined ? existing.archived : body.archived;
  const archivedAt = archived ? (existing.archived && existing.archivedAt ? existing.archivedAt : new Date()) : null;
  const update = {
    $set: { status, notes, archived, archivedAt },
    $inc: { revision: 1 },
  };
  if (statusChanged) {
    update.$push = { statusHistory: { status, changedAt: new Date(), changedBy: req.admin.email || '' } };
  }
  const saved = await InvolvementRequest.findOneAndUpdate(
    { _id: id, type, revision: body.revision },
    update,
    { new: true, runValidators: true },
  ).select('-requestId -__v').lean();
  if (!saved) throw conflict('This record changed. Reload before saving.');
  noStore(res).json({ ...saved, allowedStatuses: allowedNextStatuses(type, saved.status) });
});

router.delete('/admin/get-involved/:type/requests/:id', requireAdmin, async (req, res) => {
  const { type, id } = req.params;
  if (!validType(type)) throw missing('Page not found.');
  if (!validId(id)) throw missing('Record not found.');
  if (!Number.isInteger(req.body?.revision)) throw badRequest('A valid revision is required.');
  const deleted = await InvolvementRequest.findOneAndDelete({ _id: id, type, revision: req.body.revision }).select('reference photoFilename photoFilenames').lean();
  if (!deleted) {
    if (await InvolvementRequest.exists({ _id: id, type })) throw conflict('This record changed. Reload before deleting.');
    throw missing('Record not found.');
  }
  await Promise.all([...new Set([...(deleted.photoFilenames || []), deleted.photoFilename].filter(Boolean))].map(deleteSubmissionPhoto));
  noStore(res).json({ deleted: true, reference: deleted.reference });
});

router.post('/admin/get-involved/rehome-pet/requests/:id/adoption-draft', requireAdmin, async (req, res) => {
  const { id } = req.params;
  if (!validId(id)) throw missing('Record not found.');
  const body = req.body;
  if (!body || Object.keys(body).some(key => !['revision','species','age','gender','photos','confirmed'].includes(key)) ||
      !Number.isInteger(body.revision) || body.confirmed !== true ||
      !['Dog','Cat'].includes(body.species) || !['Young','Adult','Senior'].includes(body.age) ||
      !['Male','Female'].includes(body.gender) || !Array.isArray(body.photos) || body.photos.length > 3 ||
      new Set(body.photos).size !== body.photos.length) throw badRequest('Confirm the pet details and approved photographs.');
  const request = await InvolvementRequest.findOne({ _id: id, type: 'rehome-pet' }).lean();
  if (!request) throw missing('Record not found.');
  if (request.status !== 'accepted' || request.archived || !request.ownershipConsent || request.revision !== body.revision) throw conflict('Save an accepted, active request before creating a draft.');
  const catalog = await Adoption.findOne({key:'adoption'}).lean();
  if (!catalog) return res.status(503).json({message:'Adoption fields are unavailable.'});
  const serialize = animal => animalContent(animal,true,catalog.optionSets,catalog.fieldDefinitions);
  const existing = await Animal.findById(id).lean();
  if (existing) {
    if (existing.slug !== `rehome-${id.toLowerCase()}`) throw conflict('Unable to link the existing animal record.');
    return noStore(res).json({ animal: serialize(existing), existing: true });
  }
  const approved = new Set([...(request.photoFilenames || []), request.photoFilename].filter(Boolean));
  if (body.photos.some(name => typeof name !== 'string' || !/^[a-f0-9-]{36}\.webp$/.test(name) || !approved.has(name))) throw badRequest('Select only photographs from this request.');
  const assessedSpecies = request.animalTypeId === 'dog' ? 'Dog' : request.animalTypeId === 'cat' ? 'Cat' : ['dog','cat'].includes(request.animalTypeLabel.toLowerCase()) ? request.animalTypeLabel.toLowerCase() === 'dog' ? 'Dog' : 'Cat' : null;
  if (!assessedSpecies || body.species !== assessedSpecies) throw badRequest('Only assessed dog or cat requests can be converted to the existing adoption module.');
  const images = [];
  let writeAttempted = false;
  try {
    for (const name of body.photos) {
      const buffer = await readFile(path.join(uploadRoot, 'private-involvement', name));
      images.push(await storeImage({ buffer }, 'adoption'));
    }
    if (!await InvolvementRequest.exists({ _id: id, type: 'rehome-pet', status: 'accepted', archived: false, revision: body.revision })) throw conflict('The request changed. Reload before converting.');
    // Same immutable ID in a different collection prevents duplicate drafts on concurrent requests.
    writeAttempted = true;
    const animal = await Animal.create({ _id: id, slug: `rehome-${id.toLowerCase()}`,
      name: request.petName, species: body.species, age: body.age, gender: body.gender,
      breed: request.breed, images, profileFields: profileTemplates(catalog), published: false, featured: false, sample: false });
    return noStore(res).status(201).json({ animal: serialize(animal), existing: false });
  } catch (error) {
    // A network failure can be ambiguous: never remove files referenced by a
    // committed draft. If the outcome cannot be read, leave files for repair.
    if (writeAttempted) {
      const saved = await Animal.findById(id).lean();
      if (saved?.slug === `rehome-${id.toLowerCase()}`) {
        await Promise.all(images.filter(url => !saved.images.includes(url)).map(url => deleteImage(url, 'adoption')));
        return noStore(res).json({ animal: serialize(saved), existing: true });
      }
    }
    await Promise.all(images.map(url => deleteImage(url, 'adoption')));
    if (error.code === 'ENOENT') throw badRequest('An approved photograph is unavailable. Remove it from the selection and retry.');
    throw error;
  }
});

export default router;
