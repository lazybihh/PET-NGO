import { Router } from 'express';
import path from 'node:path';
import Policy, { adminPolicyContent, policyKeys, publicPolicyContent, validatePolicyContent } from '../models/Policies.js';
import { requireAdmin } from '../middleware/auth.js';
import { pdfUpload, storePolicyPdf, deletePolicyPdf, uploadRoot } from '../middleware/upload.js';

const router = Router();
const noStore = res => res.set('Cache-Control', 'no-store');
const badRequest = message => Object.assign(new Error(message), { status: 400 });
const conflict = message => Object.assign(new Error(message), { status: 409 });
const missing = message => Object.assign(new Error(message), { status: 404 });
const validPolicy = key => policyKeys.includes(key);
const validPdfName = name => /^[a-f0-9-]{36}\.pdf$/.test(name || '');
const current = key => Policy.findOne({ key }).lean();

function sendPdf(res, name) {
  res.set({
    'Content-Type': 'application/pdf',
    'Content-Disposition': `inline; filename="${name}"`,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  res.sendFile(name, { root: path.join(uploadRoot, 'policies'), dotfiles: 'deny', cacheControl: false }, error => {
    if (error && !res.headersSent) res.status(error.status === 404 ? 404 : 500).end();
  });
}

// Public document route: only documents published on the Transparency page are served.
export async function servePolicyDocument(req, res) {
  const name = req.params.filename;
  if (!validPdfName(name)) return res.status(404).end();
  const url = `/uploads/policies/${name}`;
  const doc = await Policy.findOne({ key: 'transparency' }).select('published').lean();
  const listed = (doc?.published?.documents || []).some(item => item.published === true && item.fileUrl === url);
  if (!listed) return res.status(404).end();
  sendPdf(res, name);
}

// Admin document route: lets authenticated administrators preview unpublished drafts.
router.get('/admin/policies/transparency/documents/:filename', requireAdmin, async (req, res) => {
  const name = req.params.filename;
  if (!validPdfName(name)) return res.status(404).end();
  const url = `/uploads/policies/${name}`;
  const doc = await Policy.findOne({ key: 'transparency' }).select('draft').lean();
  const listed = (doc?.draft?.documents || []).some(item => item.fileUrl === url);
  if (!listed) return res.status(404).end();
  sendPdf(res, name);
});

router.get('/policies/:key', async (req, res) => {
  const key = req.params.key;
  if (!validPolicy(key)) throw missing('Policy page not found.');
  const doc = await Policy.findOne({ key }).lean();
  if (!doc) return res.status(503).json({ message: 'This page is unavailable.' });
  res.set('Cache-Control', 'no-cache').json(publicPolicyContent(doc));
});

router.get('/admin/policies/:key', requireAdmin, async (req, res) => {
  const key = req.params.key;
  if (!validPolicy(key)) throw missing('Policy page not found.');
  const doc = await current(key);
  if (!doc) return res.status(503).json({ message: 'This page is unavailable.' });
  noStore(res).json(adminPolicyContent(doc));
});

router.put('/admin/policies/:key', requireAdmin, pdfUpload.any(), async (req, res) => {
  const key = req.params.key;
  if (!validPolicy(key)) throw missing('Policy page not found.');
  const existing = await current(key);
  if (!existing) return res.status(503).json({ message: 'This page is unavailable.' });
  let incoming;
  if (req.is('multipart/form-data')) {
    try { incoming = JSON.parse(req.body.content); } catch { throw badRequest('Invalid page content.'); }
  } else {
    incoming = req.body;
  }
  if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming)) throw badRequest('Invalid page content.');
  if (Object.keys(incoming).some(field => !['content', 'revision'].includes(field)) || !Number.isInteger(incoming.revision)) {
    throw badRequest('A valid content revision is required.');
  }
  if (incoming.revision !== existing.revision) {
    throw conflict('This page was updated elsewhere. Reload before saving.');
  }
  const files = req.files || [];
  if (key !== 'transparency' && files.length) throw badRequest('File uploads are only supported for Transparency documents.');
  const allowedUrls = key === 'transparency' ? (existing.draft?.documents || []).map(doc => doc.fileUrl).filter(Boolean) : [];
  const clean = validatePolicyContent(key, incoming.content, allowedUrls);
  const uploads = new Map();
  for (const file of files) {
    const match = /^document:([a-z0-9-]{1,64})$/.exec(file.fieldname || '');
    if (key !== 'transparency' || !match) throw badRequest('Invalid document upload field.');
    const documentId = match[1];
    if (uploads.has(documentId)) throw badRequest('Duplicate document upload.');
    if (!clean.documents.some(doc => doc.id === documentId)) throw badRequest('The uploaded document is not part of the saved content.');
    uploads.set(documentId, file);
  }
  for (const doc of clean.documents || []) {
    if (doc.published && !doc.fileUrl && !uploads.has(doc.id)) throw badRequest('Every published document needs a PDF file.');
  }
  const created = [];
  let committed = false;
  let updateAttempted = false;
  try {
    for (const doc of clean.documents || []) {
      const file = uploads.get(doc.id);
      if (file) {
        const url = await storePolicyPdf(file);
        created.push(url);
        doc.fileUrl = url;
      }
    }
    const set = key === 'transparency'
      ? { draft: clean, published: clean, publishedAt: new Date(), publishedVersion: (existing.publishedVersion || 0) + 1 }
      : { draft: clean };
    updateAttempted = true;
    const saved = await Policy.findOneAndUpdate(
      { key, revision: existing.revision },
      { $set: set, $inc: { revision: 1 } },
      { new: true, runValidators: true },
    ).lean();
    if (!saved) {
      updateAttempted = false;
      throw conflict('Another administrator saved changes. Reload before trying again.');
    }
    committed = true;
    if (key === 'transparency') {
      const retained = new Set(clean.documents.map(doc => doc.fileUrl).filter(Boolean));
      const oldUrls = (existing.draft?.documents || []).map(doc => doc.fileUrl).filter(Boolean);
      for (const url of new Set(oldUrls)) {
        if (!retained.has(url)) await deletePolicyPdf(url);
      }
    }
    noStore(res).json(adminPolicyContent(saved));
  } catch (error) {
    if (!committed && !updateAttempted) {
      for (const url of created) await deletePolicyPdf(url);
    }
    throw error;
  }
});

// Explicit, authenticated approval for Privacy Policy and Terms & Conditions.
router.post('/admin/policies/:key/publish', requireAdmin, async (req, res) => {
  const key = req.params.key;
  if (!validPolicy(key)) throw missing('Policy page not found.');
  if (key === 'transparency') throw badRequest('Transparency changes are published when you save.');
  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).some(field => field !== 'revision') || !Number.isInteger(body.revision)) {
    throw badRequest('A valid revision is required.');
  }
  const existing = await current(key);
  if (!existing) return res.status(503).json({ message: 'This page is unavailable.' });
  if (body.revision !== existing.revision) {
    throw conflict('This page was updated elsewhere. Reload before publishing.');
  }
  const saved = await Policy.findOneAndUpdate(
    { key, revision: existing.revision },
    {
      $set: {
        published: existing.draft,
        publishedAt: new Date(),
        publishedBy: req.admin.email,
        publishedVersion: (existing.publishedVersion || 0) + 1,
      },
      $inc: { revision: 1 },
    },
    { new: true, runValidators: true },
  ).lean();
  if (!saved) throw conflict('Another administrator saved changes. Reload before publishing.');
  noStore(res).json(adminPolicyContent(saved));
});

export default router;
