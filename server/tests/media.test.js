import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import express from 'express';
import sharp from 'sharp';
import { Media, defaults, kinds, validateMedia, applyCategories, publicMedia } from '../models/Media.js';

const normalized = key => new Media({ key, ...structuredClone(defaults[key]) }).toObject();

test('All original examples validate and each module has one protected Other category', async () => {
  const counts = { activities: 7, stories: 7, gallery: 21 };
  for (const key of kinds) {
    const data = normalized(key);
    await new Media(data).validate();
    validateMedia(data, key);
    assert.equal(data.records.length, counts[key]);
    assert.equal(data.categories.filter(category => category.id === 'other').length, 1);
    assert.equal(publicMedia(data, true).records.length, counts[key]);
    assert.equal(publicMedia(data, false).records.length, 0);
  }
});

test('Deleting categories preserves every record, publication state and image reference', () => {
  for (const key of kinds) {
    const data = normalized(key);
    data.records[0].published = false;
    const before = structuredClone(data.records);
    const deleted = data.categories.filter(category => category.id !== 'other').map(category => category.id);
    applyCategories(data, [{ id: 'other', label: 'Other' }]);
    assert.deepEqual(data.records, before.map(record => deleted.includes(record.categoryId) ? { ...record, categoryId: 'other' } : record));
  }
});

test('Rename, reorder, and add categories without rewriting record assignments', () => {
  const data = normalized('activities');
  const before = structuredClone(data.records);
  const categories = [...data.categories].reverse();
  const renamed = categories.find(category => category.id === 'animal-feeding');
  renamed.label = 'Food & Water';
  categories.push({ id: 'new-category', label: 'Outreach' });
  applyCategories(data, categories);
  assert.deepEqual(data.records, before);
  assert.equal(publicMedia(data, true).records.find(record => record.categoryId === 'animal-feeding').category, 'Food & Water');
  assert.equal(data.categories.at(-1).label, 'Outreach');
});

test('Other and unique non-reserved category names are enforced by the model helper', () => {
  const data = normalized('stories');
  for (const categories of [[], [{ id: 'other', label: 'Misc' }], [{ id: 'other', label: 'Other' }, { id: 'new', label: 'other' }], [{ id: 'other', label: 'Other' }, { id: 'all', label: 'All' }], [{ id: 'other', label: 'Other' }, { id: 'a', label: 'A' }, { id: 'b', label: 'a' }]]) {
    assert.throws(() => applyCategories(structuredClone(data), categories), { status: 400 });
  }
});

test('HTTP media routes: authenticated changes, fallback reassignment, uploads, publication and revision conflicts', async () => {
  const folder = await mkdtemp(path.join(os.tmpdir(), 'kps-media-'));
  process.env.UPLOAD_DIR = folder;
  process.env.MEDIA_DEMO_MODE = 'true';
  process.env.CLIENT_ORIGIN = 'http://localhost:5173';
  const { default: router, serveMediaImage } = await import('../routes/mediaRoutes.js');
  const { default: Admin } = await import('../models/Admin.js');
  const { requireTrustedOrigin } = await import('../middleware/auth.js');
  const data = new Map(kinds.map(key => [key, normalized(key)]));
  // Actual Express handlers and Mongoose validation, with a deterministic in-memory persistence adapter.
  // This test never connects to the user's database.
  const originalFind = Media.findOne;
  const originalUpdate = Media.findOneAndUpdate;
  const originalAdmin = Admin.findOne;
  Media.findOne = ({ key }) => ({ lean: async () => structuredClone(data.get(key)) });
  Media.findOneAndUpdate = (filter, update) => ({ lean: async () => {
    const old = data.get(filter.key);
    if (old.revision !== filter.revision) return null;
    const next = { ...old, ...structuredClone(update.$set), revision: old.revision + 1 };
    data.set(filter.key, next);
    return structuredClone(next);
  } });
  Admin.findOne = () => ({ select: async () => ({ email: 'test@example.invalid', role: 'owner' }) });
  const app = express();
  app.get('/uploads/media-:kind/:filename', serveMediaImage);
  app.use('/api', requireTrustedOrigin, express.json(), router);
  app.use((error, req, res, next) => res.status(error.status || (error.name === 'ValidationError' ? 400 : 500)).json({ message: error.message }));
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  const url = `http://127.0.0.1:${server.address().port}`;
  const headers = { cookie: `kps_admin_session=${'a'.repeat(64)}`, origin: process.env.CLIENT_ORIGIN };
  const request = async (kind, payload, files = {}, authenticated = true) => {
    const form = new FormData();
    form.append('content', JSON.stringify(payload));
    for (const [key, file] of Object.entries(files)) form.append(key, new Blob([file], { type: 'image/png' }), 'test.png');
    return fetch(`${url}/api/admin/media/${kind}`, { method: 'PUT', body: form, headers: authenticated ? headers : { origin: process.env.CLIENT_ORIGIN } });
  };
  try {
    assert.equal((await fetch(`${url}/api/admin/media/gallery`)).status, 401);
    assert.equal((await request('gallery', { action: 'categories', revision: 0, categories: [] }, {}, false)).status, 401);
    for (const kind of kinds) {
      const old = structuredClone(data.get(kind));
      const categories = [{ id: 'other', label: 'Other' }];
      const response = await request(kind, { action: 'categories', revision: 0, categories });
      assert.equal(response.status, 200, await response.clone().text());
      const saved = await response.json();
      assert.equal(saved.records.length, old.records.length);
      assert.deepEqual(saved.records, old.records.map(record => ({ ...record, categoryId: 'other' })));
      const pub = await (await fetch(`${url}/api/media/${kind}`)).json();
      assert.ok(pub.records.every(record => record.category === 'Other'));
      assert.equal(pub.records.length, old.records.length);
      assert.equal((await request(kind, { action: 'categories', revision: 0, categories })).status, 409);
      assert.equal((await request(kind, { action: 'categories', revision: 1, categories: [] })).status, 400);
    }
    const image = await sharp({ create: { width: 12, height: 8, channels: 3, background: 'green' } }).png().toBuffer();
    const old = data.get('gallery').records[0];
    const { id, slug, ...fields } = old;
    const draft = { ...fields, id: '', slug: '', title: 'New gallery photo', sample: false, published: false, src: '' };
    const result = await request('gallery', { action: 'record', revision: 1, record: draft }, { src: image });
    assert.equal(result.status, 200, await result.clone().text());
    let record = (await result.json()).records[0];
    const first = record.src;
    assert.match(first, /^\/uploads\/media-gallery\//);
    assert.equal((await fetch(url + first)).status, 404);
    const adminImage = `/api/admin/media/gallery/images/${first.split('/').pop()}`;
    assert.equal((await fetch(url + adminImage, { headers })).status, 200);
    assert.equal((await fetch(url + adminImage)).status, 401);
    assert.equal((await request('gallery', { action: 'record', revision: 2, record: { ...record, src: 'https://example.invalid/image.png' } })).status, 400);
    const publish = await request('gallery', { action: 'record', revision: 2, record: { ...record, published: true } }, { src: image });
    assert.equal(publish.status, 200, await publish.clone().text());
    record = (await publish.json()).records[0];
    assert.notEqual(record.src, first);
    assert.equal((await fetch(url + record.src)).status, 200);
    await assert.rejects(readFile(path.join(folder, 'media-gallery', first.split('/').pop())), { code: 'ENOENT' });
    process.env.MEDIA_DEMO_MODE = 'false';
    const live = await (await fetch(`${url}/api/media/gallery`)).json();
    assert.equal(live.records.length, 1);
    assert.equal(live.records[0].id, record.id);
    assert.equal((await request('gallery', { action: 'delete', revision: 3, id: record.id })).status, 200);
    assert.equal((await fetch(url + record.src)).status, 404);
    assert.equal(data.get('gallery').records.length, 21);
  } finally {
    Media.findOne = originalFind;
    Media.findOneAndUpdate = originalUpdate;
    Admin.findOne = originalAdmin;
    await new Promise(resolve => server.close(resolve));
    await rm(folder, { recursive: true, force: true });
  }
});
