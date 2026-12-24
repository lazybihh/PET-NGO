import { Router } from 'express';
import path from 'node:path';
import multer from 'multer';
import { Home, defaults, pageContent, sections, validateHome } from '../models/Home.js';
import { requireAdmin } from '../middleware/auth.js';
import { storeImage, deleteImage, badRequest, uploadRoot } from '../middleware/upload.js';

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 18, fields: 1, fieldSize: 128 * 1024, parts: 20 } });
const current = () => Home.findOne({ key: 'home' }).lean();
const slots = raw => { const data = raw.homepage ? raw : { ...raw, homepage: pageContent(raw).homepage }; return new Map([
  ...data.banners.map((banner, index) => [`banner${index}`, [banner, 'file']]),
  ['intro', [data.introduction, 'image']],
  ['inset', [data.introduction, 'inset']],
  ...data.work.cards.map((card, index) => [`work${index}`, [card, 'image']]),
  ['animalPanel', [data.work, 'animalPanelImage']],
  ['humanPanel', [data.work, 'humanPanelImage']],
  ['ogImage', [data.metadata, 'ogImage']],
  ['adoptionImage', [data.homepage, 'adoptionImage']],
]); };
const references = data => new Set([...slots(data).values()].map(([item, key]) => item[key]).filter(Boolean));
const fields = [...Array.from({ length: 8 }, (_, i) => `banner${i}`), 'intro', 'inset', 'work0', 'work1', 'work2', 'work3', 'animalPanel', 'humanPanel', 'ogImage', 'adoptionImage'];

export async function serveHomeImage(req, res) {
  const { filename } = req.params;
  if (!/^[a-f0-9-]{36}\.webp$/.test(filename)) return res.status(404).end();
  const data = await current();
  if (!data || !references(data).has(`/uploads/home/${filename}`)) return res.status(404).end();
  res.set('Cache-Control', 'no-store');
  res.sendFile(filename, { root: path.join(uploadRoot, 'home'), dotfiles: 'deny', cacheControl: false }, error => {
    if (error && !res.headersSent) res.status(error.status === 404 ? 404 : 500).end();
  });
}

router.get('/home', async (req, res) => {
  const data = await current();
  res.set('Cache-Control', 'no-store').json(pageContent(data || defaults));
});
router.get('/admin/home', requireAdmin, async (req, res) => {
  const data = await current();
  if (!data) return res.status(503).json({ message: 'Home content is unavailable.' });
  res.set('Cache-Control', 'no-store').json(pageContent(data, true));
});
router.put('/admin/home', requireAdmin, upload.fields(fields.map(name => ({ name, maxCount: 1 }))), async (req, res) => {
  const old = await current();
  if (!old) return res.status(503).json({ message: 'Home content is unavailable.' });
  let body;
  try { body = JSON.parse(req.body.content); } catch { throw badRequest('Invalid Home content.'); }
  if (!body || !Number.isInteger(body.revision) || Object.keys(body).some(key => !sections.includes(key) && !['revision', 'updatedAt'].includes(key))) throw badRequest('Invalid Home fields.');
  if (body.revision !== old.revision) return res.status(409).json({ message: 'Home has changed. Reload before saving.' });
  const content = Object.fromEntries(sections.map(key => [key, body[key]]));
  if (!validateHome(content)) throw badRequest('Check the Home fields and selection limits.');
  const candidate = new Home(content);
  await candidate.validate();
  const { revision, updatedAt, ...clean } = pageContent(candidate.toObject(), true);
  // Release the obsolete alias only when it points to the migrated adoption image.
  if (old.introduction?.image?.startsWith("/uploads/home/") && old.introduction.image === pageContent(old, true).homepage.adoptionImage && clean.introduction.image === old.introduction.image) clean.introduction.image = "";
  const targets = slots(clean);
  const allowed = new Set([...references(old), ...references(defaults)]);
  for (const [slot, [item, key]] of targets) {
    if (item[key] && !allowed.has(item[key])) throw badRequest('Use the upload control to choose images.');
    if (slot.startsWith('banner') && !item[key] && !req.files?.[slot]?.[0]) throw badRequest('Choose an image for every banner.');
  }
  if (Object.keys(req.files || {}).some(slot => !targets.has(slot))) throw badRequest('Invalid image slot.');
  const created = [];
  let attempted = false;
  try {
    for (const [slot, [item, key]] of targets) {
      const file = req.files?.[slot]?.[0];
      if (file) {
        item[key] = await storeImage(file, 'home');
        created.push(item[key]);
      }
    }
    attempted = true;
    const saved = await Home.findOneAndUpdate({ key: 'home', revision: old.revision }, { $set: clean, $inc: { revision: 1 } }, { new: true, runValidators: true }).lean();
    if (!saved) {
      await Promise.all(created.map(url => deleteImage(url, 'home')));
      return res.status(409).json({ message: 'Home has changed. Reload before saving.' });
    }
    const retained = references(saved);
    await Promise.all([...references(old)].filter(url => !retained.has(url)).map(url => deleteImage(url, 'home')));
    res.set('Cache-Control', 'no-store').json(pageContent(saved, true));
  } catch (error) {
    if (!attempted) await Promise.all(created.map(url => deleteImage(url, 'home')));
    else {
      // An ambiguous write may have committed. Never delete its images without a successful read.
      try { const latest = await current(); if (latest) { const retained = references(latest); await Promise.all(created.filter(url => !retained.has(url)).map(url => deleteImage(url, 'home'))); } } catch { /* retain files when database state is unknown */ }
    }
    throw error;
  }
});

export default router;
