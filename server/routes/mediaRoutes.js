import { Router } from 'express';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { Media, kinds, publicMedia, editableMedia, applyCategories, validateMedia, validateMediaPageCopy } from '../models/Media.js';
import { requireAdmin } from '../middleware/auth.js';
import { upload, storeImage, deleteImage, uploadRoot, badRequest } from '../middleware/upload.js';

const router = Router();
const current = kind => Media.findOne({ key: kind }).lean();
const moduleName = kind => `media-${kind}`;
const checkKind = (req, res, next) => kinds.includes(req.params.kind) ? next() : res.status(404).json({ message: 'Collection not found.' });
const conflict = res => res.status(409).json({ message: 'Content changed in another session. Reload before saving.' });
const slugify = value => value.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 100);
const fields = ['title', 'categoryId', 'summary', 'coverImage', 'coverAlt', 'src', 'alt', 'images', 'content', 'imageSlots', 'additionalPhotoSlots', 'portrait', 'involvement', 'outcomeTitle', 'outcome', 'location', 'eventDate', 'publishedAt', 'featured', 'published', 'sample'];

function recordImages(record) {
  return [record.coverImage, record.src, ...(record.images || []).map(image => image.src)].filter(Boolean);
}
function references(data) {
  return new Set([data.metadata?.ogImage, ...data.records.flatMap(recordImages)].filter(Boolean));
}
function sendImage(req, res, kind) {
  res.set('Cache-Control', 'private, no-store');
  res.sendFile(req.params.filename, { root: path.join(uploadRoot, moduleName(kind)), dotfiles: 'deny', cacheControl: false }, error => {
    if (error && !res.headersSent) res.status(error.status === 404 ? 404 : 500).end();
  });
}
export async function serveMediaImage(req, res) {
  const { kind, filename } = req.params;
  if (!kinds.includes(kind) || !/^[a-f0-9-]{36}\.webp$/.test(filename)) return res.status(404).end();
  const data = await current(kind);
  if (!data || !references(publicMedia(data)).has(`/uploads/${moduleName(kind)}/${filename}`)) return res.status(404).end();
  sendImage(req, res, kind);
}
router.get('/admin/media/:kind/images/:filename', requireAdmin, checkKind, async (req, res) => {
  const { kind, filename } = req.params;
  if (!/^[a-f0-9-]{36}\.webp$/.test(filename)) return res.status(404).end();
  const data = await current(kind);
  if (!data || !references(data).has(`/uploads/${moduleName(kind)}/${filename}`)) return res.status(404).end();
  sendImage(req, res, kind);
});
router.get('/media/:kind', checkKind, async (req, res) => {
  const data = await current(req.params.kind);
  if (!data) return res.status(503).json({ message: 'Media is unavailable.' });
  res.set('Cache-Control', 'no-cache').json(publicMedia(data));
});
router.get('/admin/media/:kind', requireAdmin, checkKind, async (req, res) => {
  const data = await current(req.params.kind);
  if (!data) return res.status(503).json({ message: 'Media is unavailable.' });
  res.set('Cache-Control', 'no-store').json(editableMedia(data));
});

function imageSlots(record, kind) {
  if (kind === 'gallery') return new Map([['src', [record, 'src']]]);
  return new Map([['coverImage', [record, 'coverImage']], ...(record.images || []).map((image, index) => [`photo${index}`, [image, 'src']])]);
}

router.put('/admin/media/:kind', requireAdmin, checkKind, upload.any(), async (req, res) => {
  const { kind } = req.params;
  const existing = await current(kind);
  if (!existing) return res.status(503).json({ message: 'Media is unavailable.' });
  let payload;
  try { payload = JSON.parse(req.body.content); } catch { throw badRequest('Invalid content.'); }
  if (!payload || !Number.isInteger(payload.revision)) throw badRequest('A valid revision is required.');
  if (payload.revision !== existing.revision) return conflict(res);
  const draft = editableMedia(structuredClone(existing));
  let slots = new Map();
  let allowed = new Set();
  if (payload.action === 'categories') {
    applyCategories(draft, payload.categories);
  } else if (payload.action === 'page') {
    if (typeof payload.heading !== 'string' || !payload.heading.trim() || payload.heading.length > 200 || typeof payload.intro !== 'string' || payload.intro.length > 2000) throw badRequest('Invalid page introduction.');
    draft.heading = payload.heading;
    draft.intro = payload.intro;
    draft.pageCopy = validateMediaPageCopy(kind, payload.pageCopy, draft.pageCopy);
    // Gallery SEO was previously retained but not editable. Older clients can still omit it.
    if (kind !== 'gallery' || payload.metadata !== undefined) {
      draft.metadata = payload.metadata;
      if (!draft.metadata || typeof draft.metadata !== 'object') throw badRequest('Invalid metadata.');
      slots = new Map([['ogImage', [draft.metadata, 'ogImage']]]);
      allowed = new Set([existing.metadata.ogImage]);
    }
  } else if (payload.action === 'delete') {
    if (!draft.records.some(record => record.id === payload.id)) return res.status(404).json({ message: 'Record not found.' });
    draft.records = draft.records.filter(record => record.id !== payload.id);
  } else if (payload.action === 'record') {
    const input = payload.record;
    if (!input || typeof input !== 'object' || Array.isArray(input) || typeof input.title !== 'string' || !input.title.trim()) throw badRequest('A title is required.');
    const old = input.id ? draft.records.find(record => record.id === input.id) : null;
    if (input.id && !old) return res.status(404).json({ message: 'Record not found.' });
    if (!draft.categories.some(category => category.id === input.categoryId)) throw badRequest('Choose a valid category.');
    if (Object.keys(input).some(key => !fields.includes(key) && !['id', 'slug'].includes(key))) throw badRequest('Unknown record fields.');
    const record = Object.fromEntries(fields.filter(key => Object.hasOwn(input, key)).map(key => [key, input[key]]));
    for (const key of ['published', 'sample', 'featured', 'portrait']) if (typeof record[key] !== 'boolean') throw badRequest('Invalid record status.');
    record.id = old?.id || randomUUID();
    record.slug = kind === 'gallery' ? '' : old?.slug || `${slugify(input.title) || 'media'}-${record.id.slice(0, 8)}`;
    if (!Array.isArray(record.images) || record.images.length > 15 || record.images.some(image => !image || typeof image !== 'object' || Array.isArray(image))) throw badRequest('Invalid photographs.');
    slots = imageSlots(record, kind);
    allowed = new Set(old ? recordImages(old) : []);
    if (recordImages(record).some(source => !allowed.has(source))) throw badRequest('Use the upload control to replace a photograph.');
    if (kind === 'gallery' && (record.coverImage || record.images.length || record.content?.length)) throw badRequest('Gallery records contain one photograph.');
    if (kind !== 'gallery' && record.src) throw badRequest('Use the cover and additional photograph controls.');
    if (old) draft.records = draft.records.map(item => item.id === old.id ? record : item);
    else draft.records.unshift(record);
  } else throw badRequest('Unknown action.');

  for (const [object, key] of slots.values()) {
    if (object[key] && !allowed.has(object[key])) throw badRequest('Use the upload control to replace a photograph.');
  }
  const files = req.files || [];
  if (new Set(files.map(file => file.fieldname)).size !== files.length || files.some(file => !slots.has(file.fieldname))) throw badRequest('Invalid upload fields.');
  const created = [];
  let attempted = false;
  try {
    for (const file of files) {
      const url = await storeImage(file, moduleName(kind));
      created.push(url);
      const [object, key] = slots.get(file.fieldname);
      object[key] = url;
    }
    const candidate = new Media({ key: kind, ...draft });
    await candidate.validate();
    const clean = editableMedia(candidate.toObject());
    delete clean.updatedAt;
    delete clean.revision;
    validateMedia(clean, kind);
    attempted = true;
    const saved = await Media.findOneAndUpdate({ key: kind, revision: existing.revision }, {
      $set: clean, $inc: { revision: 1 },
    }, { new: true, runValidators: true }).lean();
    if (!saved) {
      for (const url of created) await deleteImage(url, moduleName(kind));
      return conflict(res);
    }
    const retained = references(saved);
    for (const url of references(existing)) if (!retained.has(url)) await deleteImage(url, moduleName(kind));
    res.set('Cache-Control', 'no-store').json(editableMedia(saved));
  } catch (error) {
    // If the database outcome is unknown, retain the uploaded files for reconciliation.
    if (!attempted) for (const url of created) await deleteImage(url, moduleName(kind));
    throw error;
  }
});
export default router;
