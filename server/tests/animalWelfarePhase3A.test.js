import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, access, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import express from 'express';
import multer from 'multer';
import sharp from 'sharp';
import Admin from '../models/Admin.js';
import Rescue, * as rescue from '../models/AnimalRescue.js';
import Feeding, * as feeding from '../models/AnimalFeeding.js';
import { requireTrustedOrigin } from '../middleware/auth.js';

const modules = [
  { slug: 'animal-rescue', Model: Rescue, mod: rescue, cards: 'approach' },
  { slug: 'animal-feeding', Model: Feeding, mod: feeding, cards: 'essentials' },
];
const legacy = ({ slug, mod }) => ({ ...structuredClone(mod.legacyDefaults), key: slug, revision: 4 });
const asFields = (mod, body) => Object.fromEntries(mod.sections.map(key => [key, body[key]]));

for (const item of modules) {
  const { Model, mod, cards, slug } = item;
  test(`${slug}: legacy defaults follow the approved design; custom records are retained`, async () => {
    const old = legacy(item);
    const original = structuredClone(old);
    const projected = mod.pageContent(old);
    assert.equal(projected.introduction.heading, slug === 'animal-rescue' ? 'Every animal deserves' : 'Every meal makes');
    assert.equal(projected[cards].cards[0].title, slug === 'animal-rescue' ? 'Rescue' : 'Food and nutrition');
    assert.equal(mod.validatePageContent(projected), true);
    await new Model(projected).validate();
    assert.deepEqual(old, original, 'Reading does not mutate stored records.');

    old.introduction.heading = 'Custom introductory heading';
    old[cards].cards[1].text = 'Previously saved care information.';
    old.photographs.photo1.src = '/uploads/' + slug + '/11111111-1111-1111-1111-111111111111.webp';
    old.banner.image = '/images/custom-banner.jpg';
    old.metadata.title = 'Custom SEO title';
    old.faq.items = [];
    old.related.recordIds = [];
    const upgraded = mod.pageContent(old, true);
    assert.equal(upgraded.introduction.heading, old.introduction.heading);
    assert.equal(upgraded[cards].cards[1].text, old[cards].cards[1].text);
    assert.deepEqual(upgraded.photographs, old.photographs);
    assert.deepEqual(upgraded.banner, old.banner);
    assert.deepEqual(upgraded.metadata, old.metadata);
    assert.deepEqual(upgraded.faq.items, []);
    assert.deepEqual(upgraded.related.recordIds, []);
    assert.equal(upgraded.revision, 4);
    assert.equal('redesignApplied' in upgraded, false);
    assert.equal(mod.validatePageContent(asFields(mod, upgraded)), true);
    const saved = { ...asFields(mod, upgraded), redesignApplied: true };
    // Admin can deliberately reuse old wording without automatic remapping after saving.
    saved.introduction.heading = mod.legacyDefaults.introduction.heading;
    assert.equal(mod.pageContent(saved).introduction.heading, saved.introduction.heading);
  });

  test(`${slug}: new shape and text limits validate`, async () => {
    const content = mod.pageContent(legacy(item));
    const invalid = structuredClone(content);
    invalid[cards].cards.pop();
    assert.equal(mod.validatePageContent(invalid), false);
    if (slug === 'animal-rescue') {
      assert.equal(content.introduction.highlights.length, 3);
      assert.equal(content.awareness.guidance.length, 3);
      const missing = structuredClone(content);
      delete missing.awareness.callLabel;
      assert.equal(mod.validatePageContent(missing), false);
      const wrong = structuredClone(content);
      wrong.awareness.guidance[0].text = 123;
      assert.equal(mod.validatePageContent(wrong), false);
      const long = structuredClone(content);
      long.introduction.highlights[0] = 'x'.repeat(181);
      await assert.rejects(new Model(long).validate(), /maxlength|longer/i);
    } else {
      assert.ok(content.involvement.description);
      const missing = structuredClone(content);
      delete missing.involvement.description;
      assert.equal(mod.validatePageContent(missing), false);
      const long = structuredClone(content);
      long.involvement.description = 'x'.repeat(3001);
      await assert.rejects(new Model(long).validate(), /maxlength|longer/i);
    }
    const extra = structuredClone(content);
    extra.introduction.unknown = 'Not a field';
    assert.equal(mod.validatePageContent(extra), false);
    await new Model(content).validate();
  });
}

test('Phase 3A HTTP: legacy reads, protected content updates, media, FAQ, images and stale revisions', async () => {
  const folder = await mkdtemp(path.join(tmpdir(), 'kps-phase3a-'));
  const previousUpload = process.env.UPLOAD_DIR;
  const previousOrigin = process.env.CLIENT_ORIGIN;
  process.env.UPLOAD_DIR = folder;
  process.env.CLIENT_ORIGIN = 'http://localhost:5173';
  const { default: rescueRouter, serveAnimalRescueImage } = await import('../routes/animalRescueRoutes.js');
  const { default: feedingRouter, serveAnimalFeedingImage } = await import('../routes/animalFeedingRoutes.js');
  const docs = new Map(modules.map(item => [item.slug, legacy(item)]));
  const methods = [[Admin, 'findOne', () => ({ select: async () => ({ role: 'admin', email: 'test@example.invalid' }) })]];
  for (const { Model, slug } of modules) {
    methods.push(
      [Model, 'findOne', filter => ({ lean: async () => filter.key === slug ? structuredClone(docs.get(slug)) : null })],
      [Model, 'findOneAndUpdate', (filter, update) => ({ lean: async () => {
        const old = docs.get(slug);
        if (filter.key !== slug || old.revision !== filter.revision) return null;
        const next = { ...old, ...structuredClone(update.$set), revision: old.revision + update.$inc.revision };
        await new Model(next).validate();
        docs.set(slug, next);
        return structuredClone(next);
      } })]
    );
  }
  const originals = methods.map(([model, key]) => model[key]);
  methods.forEach(([model, key, replacement]) => { model[key] = replacement; });
  const app = express();
  app.use('/api', requireTrustedOrigin, rescueRouter, feedingRouter);
  app.get('/uploads/animal-rescue/:filename', serveAnimalRescueImage);
  app.get('/uploads/animal-feeding/:filename', serveAnimalFeedingImage);
  app.use((error, req, res, next) => res.status(error instanceof multer.MulterError || error.name === 'ValidationError' ? 400 : error.status || 500).json({ message: error.message }));
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const headers = { origin: process.env.CLIENT_ORIGIN, cookie: `kps_admin_session=${'a'.repeat(64)}` };
  const png = await sharp({ create: { width: 24, height: 12, channels: 3, background: '#063d28' } }).png().toBuffer();
  const request = (slug, admin = false, auth = true) => fetch(`${base}/api/${admin ? 'admin/' : ''}${slug}`, { headers: auth ? headers : {} });
  const update = (slug, body, image, authHeaders = headers) => {
    const form = new FormData();
    form.append('content', JSON.stringify(body));
    if (image) form.append('photo1', new Blob([image], { type: 'image/png' }), 'test.png');
    return fetch(`${base}/api/admin/${slug}`, { method: 'PUT', body: form, headers: authHeaders });
  };
  try {
    for (const { slug, mod, cards } of modules) {
      const other = modules.find(item => item.slug !== slug).slug;
      const otherBefore = structuredClone(docs.get(other));
      assert.equal((await request(slug, true, false)).status, 401);
      const draft = await (await request(slug, true)).json();
      const original = await (await request(slug)).json();
      assert.equal('redesignApplied' in original, false);
      assert.equal('revision' in original, false);
      draft.introduction.heading = 'Custom heading saved through HTTP';
      draft[cards].cards[2].text = 'Updated card description';
      draft.related.recordIds = [];
      draft.faq.items = [{ question: 'Updated question?', answer: 'Updated answer.' }];
      draft.involvement.description = 'Updated support description';
      if (slug === 'animal-rescue') {
        draft.introduction.highlights[1] = 'Updated highlight';
        draft.awareness.guidance[1].text = 'Updated reporting guidance';
        draft.involvement.cards[0].action = 'Join our volunteer team';
      } else {
        draft.benefits.cards[1].title = 'Updated highlight';
        draft.seasonal.cards[2].text = 'Updated seasonal guidance';
        draft.involvement.cards[0].title = 'Contribute supplies';
      }
      assert.equal((await update(slug, draft, null, {})).status, 403);
      assert.equal((await update(slug, draft, null, { origin: headers.origin })).status, 401);
      const invalid = structuredClone(draft);
      invalid[cards].cards.pop();
      assert.equal((await update(slug, invalid)).status, 400);
      const replacedUrl = structuredClone(draft);
      replacedUrl.photographs.photo1.src = '/uploads/other/not-owned.webp';
      assert.equal((await update(slug, replacedUrl)).status, 400);
      const injected = { ...draft, redesignApplied: false };
      assert.equal((await update(slug, injected)).status, 400);
      assert.deepEqual(await (await request(slug)).json(), original);
      const response = await update(slug, draft, png);
      assert.equal(response.status, 200, await response.clone().text());
      const saved = await response.json();
      const current = await (await request(slug)).json();
      assert.deepEqual(current, asFields(mod, saved));
      assert.equal(saved.revision, draft.revision + 1);
      assert.equal(docs.get(slug).redesignApplied, true);
      for (const key of mod.sections.filter(key => key !== 'photographs')) assert.deepEqual(saved[key], draft[key]);
      assert.deepEqual(saved.photographs.photo2, draft.photographs.photo2);
      assert.equal((await fetch(base + saved.photographs.photo1.src)).status, 200);
      assert.equal((await update(slug, draft)).status, 409);
      // Reusing the original heading after marker is saved must remain a deliberate edit.
      saved.introduction.heading = mod.legacyDefaults.introduction.heading;
      const firstUrl = saved.photographs.photo1.src;
      const second = await update(slug, saved, png);
      assert.equal(second.status, 200, await second.clone().text());
      const latest = await (await request(slug)).json();
      assert.equal(latest.introduction.heading, saved.introduction.heading);
      assert.notEqual(latest.photographs.photo1.src, firstUrl);
      assert.equal((await fetch(base + firstUrl)).status, 404);
      await assert.rejects(access(path.join(folder, slug, firstUrl.split('/').pop())), { code: 'ENOENT' });
      assert.deepEqual(docs.get(other), otherBefore);
    }
  } finally {
    methods.forEach(([model, key], i) => { model[key] = originals[i]; });
    await new Promise(resolve => server.close(resolve));
    await rm(folder, { recursive: true, force: true });
    if (previousOrigin === undefined) delete process.env.CLIENT_ORIGIN; else process.env.CLIENT_ORIGIN = previousOrigin;
    if (previousUpload === undefined) delete process.env.UPLOAD_DIR; else process.env.UPLOAD_DIR = previousUpload;
  }
});
