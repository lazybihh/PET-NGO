import { Router } from 'express';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { rateLimit } from 'express-rate-limit';
import Contact, { ContactEnquiry, contactContent, contactSections, enquiryStatuses } from '../models/Contact.js';
import { requireAdmin } from '../middleware/auth.js';

const router = Router();
const noStore = res => res.set('Cache-Control', 'no-store');
const badRequest = message => Object.assign(new Error(message), { status: 400 });
const missing = message => Object.assign(new Error(message), { status: 404 });
const conflict = message => Object.assign(new Error(message), { status: 409 });
const validId = id => /^[a-f0-9]{24}$/i.test(id || '');
const currentPage = () => Contact.findOne({ key: 'contact' }).lean();
const statusLabels = { new: 'New', in_progress: 'In Progress', resolved: 'Resolved' };

// ---------- Contact page content ----------

router.get('/contact', async (req, res) => {
  const doc = await currentPage();
  if (!doc) return res.status(503).json({ message: 'Contact page content is unavailable.' });
  res.set('Cache-Control', 'no-cache').json(contactContent(doc));
});

router.get('/admin/contact', requireAdmin, async (req, res) => {
  const doc = await currentPage();
  if (!doc) return res.status(503).json({ message: 'Contact page content is unavailable.' });
  noStore(res).json(contactContent(doc, true));
});

router.put('/admin/contact', requireAdmin, async (req, res) => {
  const existing = await currentPage();
  if (!existing) return res.status(503).json({ message: 'Contact page content is unavailable.' });
  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw badRequest('Invalid contact page content.');
  if (Object.keys(body).some(key => ![...contactSections, 'revision'].includes(key))) throw badRequest('Unknown content fields.');
  if (!Number.isInteger(body.revision) || body.revision !== existing.revision) {
    throw conflict('This page was updated elsewhere. Reload before saving.');
  }
  if (contactSections.some(key => !body[key] || typeof body[key] !== 'object' || Array.isArray(body[key]))) {
    throw badRequest('All contact page sections are required.');
  }
  const fields = Object.fromEntries(contactSections.map(key => [key, body[key]]));
  if (fields.help.rehomeTitle === undefined && existing.help.rehomeTitle !== undefined) fields.help = { ...fields.help, rehomeTitle: existing.help.rehomeTitle };
  const candidate = new Contact({ ...fields, key: 'contact', revision: body.revision });
  await candidate.validate();
  const validated = candidate.toObject();
  const clean = Object.fromEntries(contactSections.map(key => [key, validated[key]]));
  const saved = await Contact.findOneAndUpdate(
    { key: 'contact', revision: existing.revision },
    { $set: clean, $inc: { revision: 1 } },
    { new: true, runValidators: true },
  ).lean();
  if (!saved) throw conflict('Another administrator saved changes. Reload before trying again.');
  noStore(res).json(contactContent(saved, true));
});

// ---------- Public contact form submission ----------

export const enquiryLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { message: 'Too many enquiries. Please try again later.' },
});

const submissionFields = ['name', 'email', 'phone', 'topicId', 'message'];
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizePhone(value) {
  return String(value || '').trim().replace(/[\s()-]/g, '').replace(/^\+91/, '');
}

function makeReference() {
  const day = new Date().toISOString().slice(0, 10).replaceAll('-', '');
  return `CE-${day}-${randomBytes(3).toString('hex').toUpperCase()}`;
}

router.post('/contact/enquiries', enquiryLimiter, async (req, res) => {
  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw badRequest('Invalid enquiry.');
  const allowed = [...submissionFields, 'requestId', 'website'];
  if (Object.keys(body).some(key => !allowed.includes(key))) throw badRequest('Invalid enquiry fields.');
  if (typeof body.requestId !== 'string' || !/^[a-f0-9-]{36}$/i.test(body.requestId)) {
    throw badRequest('A valid submission reference is required.');
  }
  if (body.website !== undefined && typeof body.website !== 'string') throw badRequest('Invalid enquiry.');
  // Simple honeypot: accept silently without storing when a bot fills the hidden field.
  if (typeof body.website === 'string' && body.website.trim()) {
    return noStore(res).status(201).json({ received: true });
  }
  // Idempotent retry: return the accepted reference before validating current topics,
  // so a retry still succeeds if its original topic was renamed or removed later.
  const previous = await ContactEnquiry.findOne({ requestId: body.requestId }).select('reference').lean();
  if (previous) {
    return noStore(res).status(201).json({ received: true, reference: previous.reference });
  }
  const page = await currentPage();
  if (!page) return res.status(503).json({ message: 'Contact form is unavailable.' });
  const errors = {};
  const fields = {};
  for (const key of submissionFields) {
    if (typeof body[key] !== 'string') errors[key] = 'Invalid value.';
    else fields[key] = body[key].trim();
  }
  if (!errors.name) {
    if (!fields.name) errors.name = 'Please enter your name.';
    else if (fields.name.length > 100) errors.name = 'Name must be 100 characters or fewer.';
  }
  if (!errors.email) {
    if (!fields.email) errors.email = 'Please enter your email address.';
    else if (fields.email.length > 254) errors.email = 'Email address must be 254 characters or fewer.';
    else if (!emailPattern.test(fields.email)) errors.email = 'Enter a valid email address.';
  }
  if (!errors.phone) {
    const raw = body.phone.trim();
    const phone = normalizePhone(raw);
    if (!raw) errors.phone = 'Please enter your mobile number.';
    else if (raw.length > 18 || !/^[6-9]\d{9}$/.test(phone)) errors.phone = 'Enter 10 digits starting with 6, 7, 8 or 9.';
    else fields.phone = phone;
  }
  const topics = page.form?.topics || [];
  const topic = topics.find(item => item.id === fields.topicId);
  if (errors.topicId) {
    // Keep the generic message for non-string values.
  } else if (!fields.topicId || !/^[a-z0-9-]{1,64}$/.test(fields.topicId) || !topic) {
    errors.topicId = 'Please choose a valid topic.';
  }
  if (!errors.message) {
    if (!fields.message) errors.message = 'Please write a message.';
    else if (fields.message.length < 10) errors.message = 'Please write at least a short sentence (10 characters).';
    else if (fields.message.length > 1500) errors.message = 'Message must be 1500 characters or fewer.';
  }
  if (Object.keys(errors).length) {
    return noStore(res).status(400).json({ message: 'Please check the highlighted fields.', errors });
  }
  let saved = null;
  for (let attempt = 0; attempt < 5 && !saved; attempt++) {
    try {
      saved = await ContactEnquiry.create({
        requestId: body.requestId,
        reference: makeReference(),
        name: fields.name,
        email: fields.email.toLowerCase(),
        phone: fields.phone,
        topicId: fields.topicId,
        topicLabel: topic.label,
        message: fields.message,
      });
    } catch (error) {
      if (error.code === 11000 && error.keyPattern?.requestId) {
        const duplicate = await ContactEnquiry.findOne({ requestId: body.requestId }).select('reference').lean();
        if (duplicate) return noStore(res).status(201).json({ received: true, reference: duplicate.reference });
      }
      if (error.code === 11000 && error.keyPattern?.reference && attempt < 4) continue;
      throw error;
    }
  }
  if (!saved) throw conflict('Unable to save the enquiry. Please try again.');
  noStore(res).status(201).json({ received: true, reference: saved.reference });
});

// ---------- Admin enquiry management ----------

const escapeRegex = value => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Enquiry date filters use calendar days in India Standard Time (UTC+05:30).
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

function istDayStart(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const utcMidnight = Date.parse(`${value}T00:00:00.000Z`);
  if (Number.isNaN(utcMidnight) || new Date(utcMidnight).toISOString().slice(0, 10) !== value) return null;
  return new Date(utcMidnight - IST_OFFSET_MS);
}

function parseEnquiryFilters(query) {
  const filter = { archived: query.archived === 'true' };
  if (query.status) {
    if (!enquiryStatuses.includes(query.status)) throw badRequest('Invalid status filter.');
    filter.status = query.status;
  }
  if (query.topicId) {
    if (typeof query.topicId !== 'string' || !/^[a-z0-9-]{1,64}$/.test(query.topicId)) throw badRequest('Invalid topic filter.');
    filter.topicId = query.topicId;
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
    const or = [{ name: regex }, { email: regex }, { reference: regex }];
    const digits = search.replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '');
    if (digits.length >= 3) or.push({ phone: { $regex: `^${digits}` } });
    filter.$or = or;
  }
  const sort = query.sort === 'oldest' ? { createdAt: 1, _id: 1 } : { createdAt: -1, _id: -1 };
  return { filter, sort };
}

router.get('/admin/contact/enquiries', requireAdmin, async (req, res) => {
  const { filter, sort } = parseEnquiryFilters(req.query);
  const page = Math.max(1, Math.min(100000, Number.parseInt(req.query.page, 10) || 1));
  const limit = 20;
  const [items, total, statusCounts, topicRows] = await Promise.all([
    ContactEnquiry.find(filter)
      .select('reference name email phone topicId topicLabel status archived createdAt updatedAt resolvedAt revision')
      .sort(sort).skip((page - 1) * limit).limit(limit).lean(),
    ContactEnquiry.countDocuments(filter),
    ContactEnquiry.aggregate([{ $match: { archived: false } }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
    ContactEnquiry.aggregate([
      { $sort: { createdAt: -1, _id: -1 } },
      { $group: { _id: '$topicId', label: { $first: '$topicLabel' } } },
      { $project: { _id: 0, id: '$_id', label: 1 } },
      { $sort: { label: 1 } },
    ]),
  ]);
  const counts = { total: 0, new: 0, in_progress: 0, resolved: 0 };
  for (const row of statusCounts) {
    if (row._id in counts) counts[row._id] = row.count;
    counts.total += row.count;
  }
  noStore(res).json({ items, total, page, limit, counts, topics: topicRows });
});

// ---------- CSV export (registered before dynamic :id routes) ----------
// OWASP CSV Injection guidance: untrusted cells are quoted, and values that begin
// with formula characters, whitespace/control characters before a formula character,
// or Unicode formula variants are prefixed with a single quote.
const formulaCharacters = new Set(['=', '+', '-', '@', '\uFF1D', '\uFF0B', '\uFF0D', '\uFF20', '\u2212', '\uFE63', '\uFE62']);

function needsFormulaPrefix(text) {
  if (!text) return false;
  if (text[0] === '\t' || text[0] === '\n') return true;
  let index = 0;
  while (index < text.length) {
    const character = text[index];
    if (/\s/.test(character) && !formulaCharacters.has(character)) {
      index += 1;
      continue;
    }
    return formulaCharacters.has(character);
  }
  return false;
}

export function csvText(value) {
  if (value === null || value === undefined) return '""';
  let text = '';
  const raw = String(value);
  for (let index = 0; index < raw.length; index++) {
    const character = raw[index];
    const code = raw.charCodeAt(index);
    if (character === '\r') {
      if (raw[index + 1] === '\n') index += 1;
      text += '\n';
      continue;
    }
    if (character === '\n' || character === '\t') {
      text += character;
      continue;
    }
    if (code <= 0x1f || code === 0x7f) continue;
    text += character;
  }
  if (needsFormulaPrefix(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}

// Phone numbers are validated digits only, so an Excel text formula is safe here
// and keeps the number as text instead of a numeric value.
export function csvPhone(value) {
  const digits = String(value || '').replace(/\D/g, '').slice(0, 15);
  return digits ? `="${digits}"` : '""';
}

export const csvHeaders = [
  'Enquiry Reference', 'Full Name', 'Email Address', 'Mobile Number', 'Topic',
  'Message', 'Status', 'Archived', 'Received Date', 'Last Updated', 'Resolved Date',
];

export function csvRow(cells) {
  return `${cells.join(',')}\r\n`;
}

router.get('/admin/contact/enquiries/export', requireAdmin, async (req, res) => {
  const scope = req.query.scope;
  if (!['selected', 'filtered', 'all'].includes(scope)) throw badRequest('Choose a valid export scope.');
  let filter;
  let sort;
  if (scope === 'selected') {
    const raw = Array.isArray(req.query.ids) ? req.query.ids.join(',') : String(req.query.ids || '');
    const ids = [...new Set(raw.split(',').map(value => value.trim()).filter(Boolean))];
    if (!ids.length) throw badRequest('Select at least one enquiry to export.');
    if (ids.length > 500) throw badRequest('Selected export supports up to 500 enquiries. Use Export filtered results or Export all enquiries for larger sets.');
    if (ids.some(id => !validId(id))) throw badRequest('Invalid enquiry selection.');
    filter = { _id: { $in: ids } };
    sort = { createdAt: -1, _id: -1 };
  } else if (scope === 'filtered') {
    ({ filter, sort } = parseEnquiryFilters(req.query));
  } else {
    filter = {};
    sort = { createdAt: -1, _id: -1 };
  }
  const filename = `contact-enquiries-${new Date().toISOString().slice(0, 10)}.csv`;
  res.status(200);
  res.set({
    'Content-Type': 'text/csv; charset=utf-8',
    'Content-Disposition': `attachment; filename="${filename}"`,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  let started = false;
  try {
    res.write(`\uFEFF${csvRow(csvHeaders.map(header => csvText(header)))}`);
    started = true;
    const cursor = ContactEnquiry.find(filter)
      .sort(sort)
      .select('reference name email phone topicLabel message status archived createdAt updatedAt resolvedAt')
      .lean()
      .cursor({ batchSize: 200 });
    for await (const doc of cursor) {
      if (res.destroyed) break;
      const row = csvRow([
        csvText(doc.reference),
        csvText(doc.name),
        csvText(doc.email),
        csvPhone(doc.phone),
        csvText(doc.topicLabel),
        csvText(doc.message),
        csvText(statusLabels[doc.status] || doc.status),
        csvText(doc.archived ? 'Yes' : 'No'),
        csvText(doc.createdAt ? new Date(doc.createdAt).toISOString() : ''),
        csvText(doc.updatedAt ? new Date(doc.updatedAt).toISOString() : ''),
        csvText(doc.resolvedAt ? new Date(doc.resolvedAt).toISOString() : ''),
      ]);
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

router.get('/admin/contact/enquiries/:id', requireAdmin, async (req, res) => {
  if (!validId(req.params.id)) throw missing('Enquiry not found.');
  const record = await ContactEnquiry.findById(req.params.id).select('-requestId -__v').lean();
  if (!record) throw missing('Enquiry not found.');
  noStore(res).json(record);
});

router.patch('/admin/contact/enquiries/:id', requireAdmin, async (req, res) => {
  if (!validId(req.params.id)) throw missing('Enquiry not found.');
  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw badRequest('Invalid enquiry update.');
  if (Object.keys(body).some(key => !['status', 'notes', 'archived', 'revision'].includes(key))) {
    throw badRequest('Invalid enquiry update fields.');
  }
  if (!Number.isInteger(body.revision)) throw badRequest('A valid revision is required.');
  if (body.status !== undefined && !enquiryStatuses.includes(body.status)) throw badRequest('Invalid enquiry status.');
  if (body.notes !== undefined && (typeof body.notes !== 'string' || body.notes.length > 5000)) throw badRequest('Internal notes must be 5000 characters or fewer.');
  if (body.archived !== undefined && typeof body.archived !== 'boolean') throw badRequest('Invalid archive setting.');
  const existing = await ContactEnquiry.findById(req.params.id).select('status notes archived archivedAt resolvedAt revision').lean();
  if (!existing) throw missing('Enquiry not found.');
  if (body.revision !== existing.revision) throw conflict('This enquiry changed. Reload before saving.');
  const status = body.status === undefined ? existing.status : body.status;
  const notes = body.notes === undefined ? existing.notes : body.notes;
  const archived = body.archived === undefined ? existing.archived : body.archived;
  const resolvedAt = status === 'resolved'
    ? (existing.status === 'resolved' && existing.resolvedAt ? existing.resolvedAt : new Date())
    : null;
  const archivedAt = archived ? (existing.archived && existing.archivedAt ? existing.archivedAt : new Date()) : null;
  const saved = await ContactEnquiry.findOneAndUpdate(
    { _id: existing._id, revision: body.revision },
    { $set: { status, notes, archived, archivedAt, resolvedAt }, $inc: { revision: 1 } },
    { new: true, runValidators: true },
  ).select('-requestId -__v').lean();
  if (!saved) throw conflict('This enquiry changed. Reload before saving.');
  noStore(res).json(saved);
});

router.delete('/admin/contact/enquiries/:id', requireAdmin, async (req, res) => {
  if (!validId(req.params.id)) throw missing('Enquiry not found.');
  if (!Number.isInteger(req.body?.revision)) throw badRequest('A valid revision is required.');
  const deleted = await ContactEnquiry.findOneAndDelete({ _id: req.params.id, revision: req.body.revision }).select('-requestId -__v').lean();
  if (!deleted) {
    if (await ContactEnquiry.exists({ _id: req.params.id })) throw conflict('This enquiry changed. Reload before deleting.');
    throw missing('Enquiry not found.');
  }
  noStore(res).json({ deleted: true, reference: deleted.reference });
});

export default router;
