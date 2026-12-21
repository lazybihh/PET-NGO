import { Router } from 'express';
import path from 'node:path';
import SiteSettings, { settingsContent, sections } from '../models/SiteSettings.js';
import { requireAdmin } from '../middleware/auth.js';
import { upload, storeImage, deleteImage, badRequest, uploadRoot } from '../middleware/upload.js';

const router = Router();
const current = () => SiteSettings.findOne({ key: 'settings' }).lean();
const slots = data => new Map([
  ['logo', [data.branding, 'logo']],
  ['ogImage', [data.metadata, 'ogImage']],
]);
const referenced = data => new Set([...slots(data).values()].map(([object, key]) => object[key]).filter(Boolean));

export async function serveSettingsImage(req, res) {
  const name = req.params.filename;
  if (!/^[a-f0-9-]{36}\.webp$/.test(name)) return res.status(404).end();
  const document = await current();
  if (!document || !referenced(document).has(`/uploads/settings/${name}`)) return res.status(404).end();
  res.set('Cache-Control', 'no-store');
  res.sendFile(name, { root: path.join(uploadRoot, 'settings'), dotfiles: 'deny', cacheControl: false }, error => {
    if (error && !res.headersSent) res.status(error.status === 404 ? 404 : 500).end();
  });
}

router.get('/settings', async (req, res) => {
  const data = await current();
  if (!data) return res.status(503).json({ message: 'Site settings are unavailable.' });
  res.set('Cache-Control', 'no-cache').json(settingsContent(data));
});

router.get('/admin/settings', requireAdmin, async (req, res) => {
  const data = await current();
  if (!data) return res.status(503).json({ message: 'Site settings are unavailable.' });
  res.set('Cache-Control', 'no-store').json(settingsContent(data, true));
});

router.put('/admin/settings', requireAdmin, upload.fields([{ name: 'logo', maxCount: 1 }, { name: 'ogImage', maxCount: 1 }]), async (req, res) => {
  const existing = await current();
  if (!existing) return res.status(503).json({ message: 'Site settings are unavailable.' });
  let incoming;
  try { incoming = JSON.parse(req.body.content); } catch { throw badRequest('Invalid settings content.'); }
  if (!incoming || !Number.isInteger(incoming.revision)) throw badRequest('A valid revision is required.');
  if (incoming.revision !== existing.revision) return res.status(409).json({ message: 'Settings were updated elsewhere. Reload before saving.' });
  const existingContent = settingsContent(existing);
  const fields = Object.fromEntries(sections.map(key => [key, incoming[key]]));
  // Older editors may omit the newly introduced fields. Preserve saved values.
  if (fields.whatsappContact === undefined) fields.whatsappContact = existingContent.whatsappContact;
  if (fields.emergencyContact && fields.emergencyContact.floatingEnabled === undefined) {
    fields.emergencyContact.floatingEnabled = existingContent.emergencyContact.floatingEnabled;
  }
  if (sections.some(key => key === 'socialLinks'
    ? !Array.isArray(fields[key])
    : !fields[key] || typeof fields[key] !== 'object' || Array.isArray(fields[key]))) {
    throw badRequest('All settings sections are required.');
  }
  // Only accept string leaves; do not let casting silently turn arbitrary values into text.
  function validateShape(template, value) {
    if (Array.isArray(template)) {
      if (!Array.isArray(value)) throw badRequest('Invalid settings fields.');
      const itemTemplate = template[0] || { platform: '', label: '', url: '', order: 0 };
      value.forEach(item => validateShape(itemTemplate, item));
      return;
    }
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw badRequest('Invalid settings fields.');
    for (const key of Object.keys(template)) {
      if (typeof template[key] === 'string') {
        if (typeof value[key] !== 'string') throw badRequest(`Invalid field: ${key}.`);
      } else if (typeof template[key] === 'number') {
        if (!Number.isInteger(value[key])) throw badRequest(`Invalid field: ${key}.`);
      } else if (typeof template[key] === 'boolean') {
        if (typeof value[key] !== 'boolean') throw badRequest(`Invalid field: ${key}.`);
      } else validateShape(template[key], value[key]);
    }
  }
  validateShape(settingsContent(existing), fields);
  if (fields.socialLinks.some((link, index) => link.order !== index)) {
    throw badRequest('Social link order must be sequential.');
  }
  const candidate = new SiteSettings({ ...fields, revision: incoming.revision });
  await candidate.validate();
  const clean = settingsContent(candidate.toObject());
  const nextSlots = slots(clean);
  const previousSlots = slots(existing);
  for (const [slot, [object, key]] of nextSlots) {
    const [oldObject, oldKey] = previousSlots.get(slot);
    if (object[key] && object[key] !== oldObject[oldKey]) throw badRequest('Use the upload control to replace an image.');
  }
  const created = [];
  let updateAttempted = false;
  try {
    for (const [slot, [object, key]] of nextSlots) {
      const file = req.files?.[slot]?.[0];
      if (!file) continue;
      const url = await storeImage(file, 'settings');
      created.push(url);
      object[key] = url;
    }
    updateAttempted = true;
    const saved = await SiteSettings.findOneAndUpdate({ key: 'settings', revision: existing.revision }, {
      $set: clean, $inc: { revision: 1 },
    }, { new: true, runValidators: true }).lean();
    if (!saved) {
      for (const url of created) await deleteImage(url, 'settings');
      return res.status(409).json({ message: 'Another administrator saved changes. Reload before saving again.' });
    }
    const retained = referenced(saved);
    for (const url of referenced(existing)) if (!retained.has(url)) await deleteImage(url, 'settings');
    res.set('Cache-Control', 'no-store').json(settingsContent(saved, true));
  } catch (error) {
    // If database commit outcome is uncertain, keep files rather than risk deleting live images.
    if (!updateAttempted) for (const url of created) await deleteImage(url, 'settings');
    throw error;
  }
});

export default router;
