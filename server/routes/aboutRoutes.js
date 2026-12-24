import { Router } from 'express';
import path from 'node:path';
import About, { aboutContent, sections } from '../models/About.js';
import { requireAdmin } from '../middleware/auth.js';
import { upload, storeAboutImage, deleteAboutImage, badRequest, uploadRoot } from '../middleware/upload.js';

const router = Router();
const current = () => About.findOne({ key: 'about' }).lean();
const slots = data => new Map([
  ['who', [data.who, 'image']],
  ['banner', [data.banner, 'image']],
  ['introduction', [data.introduction, 'image']],
  ['story', [data.story, 'image']],
  ['metadata', [data.metadata, 'ogImage']],
  ...data.team.members.map(member => [`team:${member.id}`, [member, 'image']]),
]);
const referenced = data => new Set([...slots(data).values()].map(([object, key]) => object[key]).filter(Boolean));

// A draft team photograph is not exposed simply because it exists on disk.
// Public images must still be referenced by the published page.
function serveImage(publicOnly) {
  return async (req, res) => {
    const name = req.params.filename;
    if (!/^[a-f0-9-]{36}\.webp$/.test(name)) {
      return res.status(404).end();
    }
    const document = await current();
    const url = `/uploads/about/${name}`;
    if (!document || !referenced(aboutContent(document, publicOnly)).has(url)) {
      return res.status(404).end();
    }
    res.set('Cache-Control', 'no-store');
    res.sendFile(name, { root: path.join(uploadRoot, 'about'), dotfiles: 'deny', cacheControl: false }, error => {
      if (error && !res.headersSent) res.status(error.status === 404 ? 404 : 500).end();
    });
  };
}

export const servePublicAboutImage = serveImage(true);
router.get('/admin/about/images/:filename', requireAdmin, serveImage(false));

router.get('/about', async (req, res) => {
  const data = await current();
  if (!data) return res.status(503).json({ message: 'About Us content is unavailable.' });
  res.set('Cache-Control', 'no-cache').json(aboutContent(data, true));
});

router.get('/admin/about', requireAdmin, async (req, res) => {
  const data = await current();
  if (!data) return res.status(503).json({ message: 'About Us content is unavailable.' });
  res.set('Cache-Control', 'no-store').json(aboutContent(data));
});

router.put('/admin/about', requireAdmin, upload.any(), async (req, res) => {
  const existing = await current();
  if (!existing) return res.status(503).json({ message: 'About Us content is unavailable.' });
  let incoming;
  try { incoming = JSON.parse(req.body.content); }
  catch { throw badRequest('Invalid About Us content.'); }
  if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming) || !Number.isInteger(incoming.revision)) {
    throw badRequest('A valid content revision is required.');
  }
  if (incoming.revision !== existing.revision) {
    return res.status(409).json({ message: 'This page was updated elsewhere. Reload before saving.' });
  }
  const fields = Object.fromEntries(sections.map(key => [key, incoming[key]]));
  // Reject missing sections and non-boolean publish flags before Mongoose casting.
  if (sections.some(key => !fields[key] || typeof fields[key] !== 'object' || Array.isArray(fields[key])) ||
      !Array.isArray(fields.team.members) || !Array.isArray(fields.values.items) ||
      fields.team.members.some(member => !member || typeof member.verified !== 'boolean' ||
        (member.demo !== undefined && typeof member.demo !== 'boolean') ||
        typeof member.id !== 'string' || typeof member.name !== 'string' ||
        typeof member.designation !== 'string' || !Number.isInteger(member.order))) {
    throw badRequest('Invalid About Us sections or team profiles.');
  }
  for (const member of fields.team.members) {
    const old = existing.team.members.find(item => item.id === member.id);
    if (old?.demo && !member.demo) throw badRequest('Create a separate verified profile instead of publishing a demonstration member.');
    if (member.demo && member.verified) throw badRequest('Demonstration members cannot be published.');
  }
  const candidate = new About({ ...fields, revision: incoming.revision });
  await candidate.validate();
  const validated = candidate.toObject();
  const clean = Object.fromEntries(sections.map(key => [key, validated[key]]));
  const previousSlots = slots(existing);
  const nextSlots = slots(clean);
  const newFiles = req.files || [];
  const uploadKeys = new Set();
  // Image URLs are not arbitrary user input. Retain the current image in the same slot or clear it.
  for (const [slot, [object, field]] of nextSlots) {
    const previous = previousSlots.get(slot);
    if (object[field] && (!previous || object[field] !== previous[0][previous[1]])) {
      throw badRequest('Use the image upload control to replace a photograph.');
    }
  }
  for (const file of newFiles) {
    if (!nextSlots.has(file.fieldname) || uploadKeys.has(file.fieldname)) throw badRequest('Invalid or duplicate image slot.');
    uploadKeys.add(file.fieldname);
  }
  const created = [];
  let committed = false;
  let updateAttempted = false;
  try {
    for (const file of newFiles) {
      const [object, field] = nextSlots.get(file.fieldname);
      const url = await storeAboutImage(file);
      created.push(url);
      object[field] = url;
    }
    // Optimistic concurrency prevents simultaneous editors from silently overwriting one another.
    updateAttempted = true;
    const saved = await About.findOneAndUpdate({ key: 'about', revision: existing.revision }, {
      $set: clean, $inc: { revision: 1 },
    }, { new: true, runValidators: true }).lean();
    if (!saved) {
      updateAttempted = false;
      for (const url of created) await deleteAboutImage(url);
      return res.status(409).json({ message: 'Another administrator saved changes. Reload before trying again.' });
    }
    committed = true;
    const retained = referenced(saved);
    for (const url of referenced(existing)) {
      if (!retained.has(url)) await deleteAboutImage(url);
    }
    res.set('Cache-Control', 'no-store').json(aboutContent(saved));
  } catch (error) {
    // If the database outcome is uncertain, retain files rather than risk deleting a referenced image.
    if (!committed && !updateAttempted) for (const url of created) await deleteAboutImage(url);
    throw error;
  }
});

export default router;
