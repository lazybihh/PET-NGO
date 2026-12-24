import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import express from 'express';
import sharp from 'sharp';
import { Home, defaults, pageContent, validateHome } from '../models/Home.js';
import { Media, defaults as mediaDefaults, applyCategories, publicMedia } from '../models/Media.js';

test('Home defaults validate; malformed counts, duplicate IDs and invalid selections are rejected', async () => {
  assert.equal(validateHome(defaults), true);
  await new Home(defaults).validate();
  for (const mutate of [
    data => { data.banners = []; },
    data => { data.banners.push(data.banners[0]); },
    data => { data.work.cards.pop(); },
    data => { data.featured.activities.ids = ['activity-1', 'activity-1']; },
    data => { data.featured.gallery.ids = ['a', 'b', 'c', 'd', 'e', 'f']; },
    data => { data.featured.animals.ids = ['not-an-id']; },
    data => { data.metadata.title = ''; },
    data => { data.homepage.adoptionProfileButton = ' '; },
    data => { data.homepage.adoptionEmptyMessage = ''; },
    data => { data.actions[0].title = { text: 'bad' }; },
  ]) {
    const value = structuredClone(defaults);
    mutate(value);
    assert.equal(validateHome(value), false);
  }
});

test('Home stores stable IDs; category deletion preserves selected records and publication filters', () => {
  const home = structuredClone(defaults);
  home.featured.activities = { ...home.featured.activities, automatic: false, ids: ['activity-3', 'activity-1'] };
  assert.ok(validateHome(home));
  const media = new Media({ key: 'activities', ...mediaDefaults.activities }).toObject();
  applyCategories(media, [{ id: 'other', label: 'Other' }]);
  const records = publicMedia(media, true).records;
  assert.deepEqual(home.featured.activities.ids.map(id => records.find(record => record.id === id).category), ['Other', 'Other']);
  media.records.find(record => record.id === 'activity-3').published = false;
  assert.equal(publicMedia(media, true).records.some(record => record.id === 'activity-3'), false);
  assert.equal(publicMedia(media, false).records.length, 0);
});

test('Home HTTP routes enforce sessions, origin, validation, revisions and uploaded-image lifecycle', async () => {
  const folder = await mkdtemp(path.join(os.tmpdir(), 'kps-home-'));
  process.env.UPLOAD_DIR = folder;
  process.env.CLIENT_ORIGIN = 'http://localhost:5173';
  const { default: router, serveHomeImage } = await import('../routes/homeRoutes.js');
  const { default: Admin } = await import('../models/Admin.js');
  const { requireTrustedOrigin } = await import('../middleware/auth.js');
  let data = new Home({ ...defaults, revision: 0 }).toObject();
  // Simulate an existing database saved before these five copy fields existed.
  const adoptionCopyKeys = ['adoptionDescription','adoptionProfileButton','adoptionSummaryFallback','adoptionEmptyMessage','adoptionUnavailableMessage'];
  for (const key of adoptionCopyKeys) delete data.homepage[key];
  const originals = [Home.findOne, Home.findOneAndUpdate, Admin.findOne];
  Home.findOne = () => ({ lean: async () => structuredClone(data) });
  Home.findOneAndUpdate = (filter, update) => ({ lean: async () => {
    if (filter.revision !== data.revision) return null;
    data = { ...data, ...structuredClone(update.$set), revision: data.revision + 1 };
    return structuredClone(data);
  } });
  Admin.findOne = () => ({ select: async () => ({ email: 'test@example.invalid', role: 'owner' }) });
  const app = express();
  app.get('/uploads/home/:filename', serveHomeImage);
  app.use('/api', requireTrustedOrigin, express.json(), router);
  app.use((error, req, res, next) => res.status(error.status || (error.name === 'ValidationError' ? 400 : 500)).json({ message: error.message }));
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const headers = { origin: process.env.CLIENT_ORIGIN, cookie: `kps_admin_session=${'a'.repeat(64)}` };
  const image = await sharp({ create: { width: 12, height: 8, channels: 3, background: 'green' } }).png().toBuffer();
  async function put(content, files = {}, auth = headers) {
    const body = new FormData();
    body.append('content', JSON.stringify(content));
    for (const [slot, file] of Object.entries(files)) body.append(slot, new Blob([file], { type: 'image/png' }), 'test.png');
    return fetch(base + '/api/admin/home', { method: 'PUT', headers: auth, body });
  }
  try {
    assert.equal((await fetch(base + '/api/admin/home')).status, 401);
    const initialResponse = await fetch(base + '/api/admin/home', { headers });
    assert.equal(initialResponse.status, 200);
    const initial = await initialResponse.json();
    assert.deepEqual(initial.banners, defaults.banners);
    for (const key of adoptionCopyKeys) assert.equal(initial.homepage[key], defaults.homepage[key]);
    assert.equal((await put(initial, {}, { origin: headers.origin })).status, 401);
    assert.equal((await put(initial, {}, { ...headers, origin: 'https://example.invalid' })).status, 403);
    const invalid = structuredClone(initial);
    invalid.banners[0].file = 'https://example.invalid/evil.png';
    assert.equal((await put(invalid)).status, 400);
    invalid.banners[0].file = '';
    assert.equal((await put(invalid)).status, 400);
    const edited = structuredClone(initial);
    edited.introduction.heading = 'A new heading';
    for (const key of adoptionCopyKeys) edited.homepage[key] = 'Custom ' + key;
    edited.banners.reverse();
    edited.banners.push({ id: 'new-banner', file: '', tag: 'New banner' });
    edited.featured.activities = { ...edited.featured.activities, automatic: false, ids: ['activity-3', 'activity-1'] };
    const savedResponse = await put(edited, { banner3: image, intro: image, ogImage: image, work3: image, animalPanel: image, humanPanel: image });
    assert.equal(savedResponse.status, 200, await savedResponse.clone().text());
    const saved = await savedResponse.json();
    assert.equal(saved.revision, 1);
    assert.equal(saved.work.cards[3].title, 'Human Rescue');
    assert.match(saved.work.cards[3].image, /^\/uploads\/home\//);
    assert.equal((await fetch(base + saved.work.cards[3].image)).status, 200);
    assert.equal(saved.banners[0].id, 'banner-3');
    assert.match(saved.banners[3].file, /^\/uploads\/home\//);
    assert.equal((await fetch(base + saved.banners[3].file)).status, 200);
    const publicData = await (await fetch(base + '/api/home')).json();
    assert.equal(publicData.introduction.heading, 'A new heading');
    for (const key of adoptionCopyKeys) assert.equal(publicData.homepage[key], edited.homepage[key]);
    assert.deepEqual(publicData.featured.activities.ids, ['activity-3', 'activity-1']);
    assert.equal(publicData.revision, undefined);
    assert.equal((await put(initial)).status, 409);
    assert.match(saved.work.animalPanelImage, /^\/uploads\/home\//);
    assert.equal((await fetch(base + saved.work.humanPanelImage)).status, 200);
    const removedPanel = saved.work.animalPanelImage;
    saved.work.animalPanelImage = '';
    const originalPhoto = saved.banners[3].file;
    const originalIntro = saved.introduction.image;
    saved.banners.pop();
    const replacement = await put(saved, { intro: image });
    assert.equal(replacement.status, 200, await replacement.clone().text());
    const replaced = await replacement.json();
    assert.notEqual(replaced.introduction.image, originalIntro);
    assert.equal(replaced.work.animalPanelImage, '');
    assert.equal((await fetch(base + removedPanel)).status, 404);
    assert.equal(replaced.work.humanPanelImage, saved.work.humanPanelImage);
    for (const key of adoptionCopyKeys) assert.equal(replaced.homepage[key], edited.homepage[key]);
    assert.equal((await fetch(base + originalPhoto)).status, 404);
    assert.equal((await fetch(base + originalIntro)).status, 404);
    await assert.rejects(readFile(path.join(folder, 'home', originalPhoto.split('/').pop())), { code: 'ENOENT' });
    await assert.rejects(readFile(path.join(folder, 'home', originalIntro.split('/').pop())), { code: 'ENOENT' });
    assert.deepEqual(pageContent(data).featured.activities.ids, ['activity-3', 'activity-1']);
  } finally {
    [Home.findOne, Home.findOneAndUpdate, Admin.findOne] = originals;
    await new Promise(resolve => server.close(resolve));
    await rm(folder, { recursive: true, force: true });
  }
});

test('Legacy home records receive dedicated panel defaults without overwriting explicit removals', () => {
  const old = structuredClone(defaults);
  delete old.work.animalPanelImage;
  old.work.humanPanelImage = '';
  const result = pageContent(old);
  assert.equal(result.work.animalPanelImage, defaults.work.animalPanelImage);
  assert.equal(result.work.humanPanelImage, '');
  assert.ok(validateHome(result));
});

test('Home adoption copy fallback preserves old records, images, intentional blank optional text and stored selections', () => {
  const old = structuredClone(defaults);
  old.homepage.adoptionImage = '/uploads/home/12345678-1234-1234-1234-123456789abc.webp';
  old.homepage.adoptionDescription = '';
  old.homepage.adoptionProfileButton = 'Meet this animal';
  delete old.homepage.adoptionSummaryFallback;
  old.featured.animals = {...old.featured.animals,automatic:false,ids:['507f1f77bcf86cd799439011']};
  const before = structuredClone(old);
  const result = pageContent(old,true);
  assert.deepEqual(old,before);
  assert.equal(result.homepage.adoptionImage,old.homepage.adoptionImage);
  assert.equal(result.homepage.adoptionDescription,'');
  assert.equal(result.homepage.adoptionProfileButton,'Meet this animal');
  assert.equal(result.homepage.adoptionSummaryFallback,defaults.homepage.adoptionSummaryFallback);
  assert.deepEqual(result.featured.animals,old.featured.animals);
  const {revision,updatedAt,...content}=result;
  assert.ok(validateHome(content));
});
