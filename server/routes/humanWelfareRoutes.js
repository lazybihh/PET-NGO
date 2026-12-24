import { Router } from 'express';
import path from 'node:path';
import HumanWelfare, { pageContent, sections, validatePageContent } from '../models/HumanWelfare.js';
import { requireAdmin } from '../middleware/auth.js';
import { upload, storeImage, deleteImage, badRequest, uploadRoot } from '../middleware/upload.js';

const router = Router();
const moduleName = 'human-welfare';
const current = () => HumanWelfare.findOne({ key: moduleName }).lean();
const slots = data => new Map([
  ['banner', [data.banner, 'image']],
  ...Object.entries(data.photographs).map(([key, photo]) => [key, [photo, 'src']]),
  ['ogImage', [data.metadata, 'ogImage']],
]);
const referenced = data => new Set([...slots(data).values()].map(([object, key]) => object[key]).filter(Boolean));

export async function serveHumanWelfareImage(req, res) {
  const name = req.params.filename;
  if (!/^[a-f0-9-]{36}\.webp$/.test(name)) return res.status(404).end();
  const document = await current();
  if (!document || !referenced(document).has(`/uploads/${moduleName}/${name}`)) return res.status(404).end();
  res.set('Cache-Control', 'no-store');
  res.sendFile(name, { root: path.join(uploadRoot, moduleName), dotfiles: 'deny', cacheControl: false }, error => {
    if (error && !res.headersSent) res.status(error.status === 404 ? 404 : 500).end();
  });
}

router.get('/human-welfare', async (req, res) => {
  const data = await current();
  if (!data) return res.status(503).json({ message: 'Page content is unavailable.' });
  res.set('Cache-Control', 'no-cache').json(pageContent(data));
});

router.get('/admin/human-welfare', requireAdmin, async (req, res) => {
  const data = await current();
  if (!data) return res.status(503).json({ message: 'Page content is unavailable.' });
  res.set('Cache-Control', 'no-store').json(pageContent(data, true));
});

const uploadFields = ['banner', 'photo1', 'photo2', 'photo3', 'photo4', 'photo5', 'ogImage'].map(name => ({ name, maxCount: 1 }));
router.put('/admin/human-welfare', requireAdmin, upload.fields(uploadFields), async (req, res) => {
  const existing = await current();
  if (!existing) return res.status(503).json({ message: 'Page content is unavailable.' });
  let incoming;
  try { incoming = JSON.parse(req.body.content); } catch { throw badRequest('Invalid page content.'); }
  if (!incoming || !Number.isInteger(incoming.revision)) throw badRequest('A valid revision is required.');
  if (incoming.revision !== existing.revision) return res.status(409).json({ message: 'Content was updated elsewhere. Reload before saving.' });
  if (Object.keys(incoming).some(key => !sections.includes(key) && !['revision', 'updatedAt'].includes(key))) throw badRequest('Unknown page fields.');
  const fields = Object.fromEntries(sections.map(key => [key, incoming[key]]));
  if (!validatePageContent(fields)) throw badRequest('Check all required content fields and card slots.');
  const candidate = new HumanWelfare({ ...fields, redesignApplied: true, revision: incoming.revision });
  await candidate.validate();
  const clean = pageContent(candidate.toObject());
  const nextSlots = slots(clean);
  // Compare the exact image paths delivered to the editor, including migrated bundled defaults.
  const previousSlots = slots(pageContent(existing));
  for (const [slot, [object, key]] of nextSlots) {
    const [oldObject, oldKey] = previousSlots.get(slot);
    if (object[key] !== oldObject[oldKey] && !(slot === 'ogImage' && object[key] === '')) throw badRequest('Use the upload control to replace an image.');
  }
  const created = [];
  let updateAttempted = false;
  try {
    for (const [slot, [object, key]] of nextSlots) {
      const file = req.files?.[slot]?.[0];
      if (!file) continue;
      const url = await storeImage(file, moduleName);
      created.push(url);
      object[key] = url;
    }
    updateAttempted = true;
    const saved = await HumanWelfare.findOneAndUpdate({ key: moduleName, revision: existing.revision }, {
      $set: { ...clean, redesignApplied: true }, $inc: { revision: 1 },
    }, { new: true, runValidators: true }).lean();
    if (!saved) {
      for (const url of created) await deleteImage(url, moduleName);
      return res.status(409).json({ message: 'Another administrator saved changes. Reload before saving again.' });
    }
    const retained = referenced(saved);
    for (const url of referenced(existing)) if (!retained.has(url)) await deleteImage(url, moduleName);
    res.set('Cache-Control', 'no-store').json(pageContent(saved, true));
  } catch (error) {
    // Keep files when the database commit outcome is uncertain.
    if (!updateAttempted) for (const url of created) await deleteImage(url, moduleName);
    throw error;
  }
});

export default router;
