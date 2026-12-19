import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import express from 'express';
import GetInvolved, { getInvolvedDefaults } from '../models/GetInvolved.js';
import Request from '../models/InvolvementRequest.js';
import Admin from '../models/Admin.js';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import multer from 'multer';
import { requireTrustedOrigin } from '../middleware/auth.js';

// Exercise real Express routes, middleware and model validation with an in-memory
// query adapter. No production database or stored report is touched.
test('Rescue HTTP routes keep human and animal settings, records, exports and updates separate', async () => {
  const folder = await mkdtemp(path.join(tmpdir(), 'kps-rescue-photos-'));
  process.env.UPLOAD_DIR = folder;
  const { default: router } = await import('../routes/getInvolvedRoutes.js');
  const privateFolder = path.join(folder, 'private-involvement');
  const animal = 'report-animal';
  const human = 'report-human';
  const content = new Map([animal, human].map(type => [type, {
    ...structuredClone(getInvolvedDefaults[type]), key: type, revision: 0,
  }]));
  const rows = [];
  const matches = (row, filter) => Object.entries(filter).every(([key, value]) => {
    if (key === '$or') return value.some(part => matches(row, part));
    if (value && typeof value === 'object') {
      if ('$in' in value) return value.$in.includes(row[key]);
      if ('$regex' in value) return new RegExp(value.$regex, value.$options || '').test(row[key] || '');
      if ('$exists' in value) return (row[key] !== undefined) === value.$exists && row[key] !== value.$ne;
      if ('$gte' in value || '$lte' in value) return (!value.$gte || row[key] >= value.$gte) && (!value.$lte || row[key] <= value.$lte);
    }
    return Array.isArray(row[key]) ? row[key].includes(value) : row[key] === value;
  });
  function query(items, single = false) {
    let selection = '', offset = 0, max = Infinity;
    const project = row => {
      const fields = selection.split(' ').filter(Boolean);
      if (!fields.length) return structuredClone(row);
      if (fields[0].startsWith('-')) {
        const copy = structuredClone(row);
        fields.forEach(key => delete copy[key.slice(1)]);
        return copy;
      }
      return Object.fromEntries(Object.entries(row).filter(([key]) => key === '_id' || fields.includes(key)));
    };
    const result = () => items.slice(offset, offset + max).map(project);
    return {
      select(value) { selection = value; return this; },
      sort() { return this; },
      skip(value) { offset = value; return this; },
      limit(value) { max = value; return this; },
      lean() { return this; },
      then(resolve, reject) { return Promise.resolve(single ? result()[0] || null : result()).then(resolve, reject); },
      cursor() { return (async function* () { yield* result(); })(); },
    };
  }
  const methods = [
    [GetInvolved, 'findOne', ({ key }) => query(content.has(key) ? [content.get(key)] : [], true)],
    [GetInvolved, 'findOneAndUpdate', (filter, update) => {
      const old = content.get(filter.key);
      if (!old || old.revision !== filter.revision) return query([], true);
      const saved = { ...old, ...structuredClone(update.$set), revision: old.revision + 1 };
      content.set(filter.key, saved);
      return query([saved], true);
    }],
    [Admin, 'findOne', () => ({ select: async () => ({ email: 'test@example.invalid', role: 'admin' }) })],
    [Request, 'findOne', filter => query(rows.filter(row => matches(row, filter)), true)],
    [Request, 'find', filter => query(rows.filter(row => matches(row, filter)))],
    [Request, 'countDocuments', async filter => rows.filter(row => matches(row, filter)).length],
    [Request, 'aggregate', async pipeline => {
      const found = rows.filter(row => matches(row, pipeline[0].$match));
      if (pipeline[1].$group._id === '$status') return [...new Set(found.map(row => row.status))].map(status => ({ _id: status, count: found.filter(row => row.status === status).length }));
      return [...new Map(found.map(row => [row.reportCategoryId, { id: row.reportCategoryId, label: row.reportCategoryLabel }])).values()];
    }],
    [Request, 'create', async data => {
      const doc = new Request(data);
      await doc.validate();
      const row = { ...doc.toObject(), _id: String(doc._id), createdAt: new Date(), updatedAt: new Date() };
      rows.push(row);
      return row;
    }],
    [Request, 'findOneAndUpdate', (filter, update) => {
      const row = rows.find(item => matches(item, filter));
      if (!row) return query([], true);
      Object.assign(row, update.$set);
      row.revision += update.$inc.revision;
      if (update.$push) row.statusHistory.push(update.$push.statusHistory);
      return query([row], true);
    }],
    [Request, 'findOneAndDelete', filter => {
      const index = rows.findIndex(row => matches(row, filter));
      return query(index < 0 ? [] : rows.splice(index, 1), true);
    }],
    [Request, 'exists', async filter => rows.some(row => matches(row, filter))],
  ];
  const originals = methods.map(([model, key]) => model[key]);
  methods.forEach(([model, key, implementation]) => { model[key] = implementation; });
  const previousOrigin = process.env.CLIENT_ORIGIN;
  process.env.CLIENT_ORIGIN = 'http://localhost:5173';
  const app = express();
  app.use('/api', requireTrustedOrigin, express.json(), router);
  app.use((error, req, res, next) => res.status(error instanceof multer.MulterError ? 400 : error.status || 500).json({ message: error.message }));
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  const base = `http://127.0.0.1:${server.address().port}/api`;
  const headers = { origin: process.env.CLIENT_ORIGIN, cookie: `kps_admin_session=${'a'.repeat(64)}`, 'content-type': 'application/json' };
  async function call(url, method = 'GET', body, authenticated = true) {
    const response = await fetch(base + url, { method, headers: authenticated ? headers : { origin: headers.origin, 'content-type': 'application/json' }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
    const text = await response.text();
    let data;
    try { data = JSON.parse(text); } catch { data = text; }
    return { status: response.status, data, text, headers: response.headers };
  }
  const admin = type => '/admin/get-involved/' + type;
  const list = type => admin(type) + '/requests';
  const payload = (type, category) => ({
    requestId: randomUUID(), fullName: type === human ? 'Private Human Reporter' : 'Animal Reporter',
    phone: '9876543210', locality: 'Test locality', description: 'Synthetic report for testing only.',
    reportCategoryId: category, consent: true,
    ...(type === animal ? { animalTypeId: 'dog', animalCount: '1' } : {}),
  });
  const image = await sharp({ create: { width: 16, height: 12, channels: 3, background: '#dedede' } }).withMetadata({ exif: { IFD0: { Artist: 'private test metadata' } } }).jpeg().toBuffer();
  assert.ok((await sharp(image).metadata()).exif);
  const upload = async (type, body, buffers) => {
    const form = new FormData();
    Object.entries(body).forEach(([key, value]) => form.append(key, String(value)));
    buffers.forEach((buffer, i) => form.append('photo', new Blob([buffer], { type: 'image/jpeg' }), `private-name-${i}.jpg`));
    const response = await fetch(base + '/get-involved/' + type + '/requests', { method: 'POST', headers: { origin: headers.origin }, body: form });
    const text = await response.text();
    return { status: response.status, text, data: JSON.parse(text) };
  };
  try {
    for (const type of [animal, human]) {
      assert.equal((await call(admin(type), 'GET', undefined, false)).status, 401);
      assert.equal((await call(list(type), 'GET', undefined, false)).status, 401);
      assert.equal((await call(list(type) + '/export?scope=all', 'GET', undefined, false)).status, 401);
    }
    const originalAnimal = (await call(admin(animal))).data;
    const originalHuman = (await call(admin(human))).data;
    const humanPayload = payload(human, 'road-accident');
    const firstHuman = await upload(human, humanPayload, [image, image, image]);
    assert.equal(firstHuman.status, 201, firstHuman.text);
    assert.match(firstHuman.data.reference, /^HRES-/);
    const firstAnimal = await upload(animal, payload(animal, 'injured-unwell'), [image, image, image]);
    assert.equal(firstAnimal.status, 201, firstAnimal.text);
    assert.match(firstAnimal.data.reference, /^AR-/);

    const edited = structuredClone(originalHuman);
    delete edited.updatedAt;
    edited.form.reportCategories.shift();
    edited.form.reportCategories[0].active = false;
    edited.form.reportCategories.push({ id: 'new-human-option', label: 'New human category', active: true });
    edited.form.reportCategories.reverse();
    edited.form.heading = 'Updated independent human form';
    const updated = await call(admin(human), 'PUT', edited);
    assert.equal(updated.status, 200, updated.text);
    assert.equal(updated.data.revision, 1);
    assert.equal((await call(admin(human), 'PUT', edited)).status, 409);
    assert.deepEqual((await call(admin(animal))).data, originalAnimal);
    const publicHuman = (await call('/get-involved/' + human)).data;
    assert.equal(publicHuman.form.heading, edited.form.heading);
    assert.equal(publicHuman.form.reportCategories[0].id, 'new-human-option');
    assert.ok(!publicHuman.form.reportCategories.some(item => ['road-accident', 'medical-emergency'].includes(item.id)));
    assert.equal((await call('/get-involved/' + human + '/requests', 'POST', payload(human, 'road-accident'))).status, 400);
    assert.equal((await call('/get-involved/' + animal + '/requests', 'POST', payload(animal, 'new-human-option'))).status, 400);

    const humanList = (await call(list(human))).data;
    const animalList = (await call(list(animal))).data;
    assert.equal(humanList.total, 1);
    assert.equal(animalList.total, 1);
    assert.equal(humanList.items[0].reportCategoryLabel, 'Road accident');
    assert.equal(humanList.categories[0].id, 'road-accident');
    assert.equal(animalList.items[0].animalTypeLabel, 'Dog');
    for (const privateKey of ['name', 'phone', 'locality', 'landmark', 'locationDetails', 'description', 'notes', 'photoFilename', 'photoFilenames', 'photoOriginalName']) {
      assert.equal(Object.hasOwn(humanList.items[0], privateKey), false, privateKey);
    }
    const humanId = humanList.items[0]._id;
    const animalId = animalList.items[0]._id;
    assert.equal((await call(list(human) + '/' + animalId)).status, 404);
    assert.equal((await call(list(animal) + '/' + humanId)).status, 404);
    const detail = (await call(list(human) + '/' + humanId)).data;
    assert.equal(detail.name, 'Private Human Reporter');
    const animalDetail = (await call(list(animal) + '/' + animalId)).data;
    assert.equal(animalDetail.photoFilenames.length, 3);
    assert.equal(detail.photoFilenames.length, 3);
    assert.equal(detail.photoFilename, detail.photoFilenames[0]);
    assert.ok(!Object.hasOwn(animalList.items[0], 'photoFilenames'));
    const allPhotos = [...detail.photoFilenames, ...animalDetail.photoFilenames];
    assert.equal(new Set(allPhotos).size, 6);
    assert.deepEqual((await readdir(privateFolder)).sort(), allPhotos.sort());
    for (const name of allPhotos) {
      const url = '/admin/get-involved/photos/' + name;
      assert.equal((await fetch(base + url)).status, 401);
      const response = await fetch(base + url, { headers });
      assert.equal(response.status, 200);
      assert.match(response.headers.get('cache-control'), /no-store/);
      const meta = await sharp(Buffer.from(await response.arrayBuffer())).metadata();
      assert.equal(meta.format, 'webp');
      assert.equal(meta.exif, undefined);
      assert.equal(meta.xmp, undefined);
      assert.equal(meta.iptc, undefined);
    }
    assert.equal((await fetch(base.replace('/api', '') + '/uploads/private-involvement/' + allPhotos[0])).status, 404);
    // A repeated request after its category was removed must not duplicate files.
    const replay = await upload(human, humanPayload, [image, image, image]);
    assert.equal(replay.status, 201);
    assert.equal(replay.data.reference, firstHuman.data.reference);
    assert.equal((await readdir(privateFolder)).length, 6);
    assert.equal((await upload(human, payload(human, 'new-human-option'), [image, image, image, image])).status, 400);
    assert.equal((await upload(human, payload(human, 'new-human-option'), [image, Buffer.from('bad image')])).status, 400);
    assert.equal((await upload('volunteer', { requestId: randomUUID(), fullName: 'Test Volunteer', phone: '9876543210', locality: 'Test locality', consent: true }, [image])).status, 400);
    assert.equal((await readdir(privateFolder)).length, 6);
    assert.equal((await call(list(animal) + '/' + humanId, 'PATCH', { status: 'assigned', revision: 0 })).status, 404);
    assert.equal((await call(list(animal) + '/' + humanId, 'DELETE', { revision: 0 })).status, 404);
    assert.equal((await call(list(human) + '/' + humanId, 'PATCH', { status: 'resolved', revision: 0 })).status, 400);
    const saved = await call(list(human) + '/' + humanId, 'PATCH', { status: 'reviewing', notes: 'Internal test note', revision: 0 });
    assert.equal(saved.status, 200, saved.text);
    assert.equal(saved.data.statusHistory.at(-1).status, 'reviewing');
    assert.equal((await call(list(human) + '/' + humanId, 'PATCH', { status: 'assigned', revision: 0 })).status, 409);
    const csv = await call(list(human) + '/export?scope=selected&ids=' + humanId + ',' + animalId);
    assert.equal(csv.status, 200);
    assert.match(csv.headers.get('content-disposition'), /human-rescue-reports/);
    assert.ok(csv.text.includes(firstHuman.data.reference));
    for (const secret of ['Private Human Reporter', '9876543210', 'Synthetic report', 'Internal test note', firstAnimal.data.reference]) assert.ok(!csv.text.includes(secret), secret);
    const animalCsv = await call(list(animal) + '/export?scope=all');
    assert.ok(animalCsv.text.includes('Animal Reporter'));
    assert.ok(!animalCsv.text.includes(firstHuman.data.reference));
    assert.equal((await call(list(human) + '/' + humanId, 'PATCH', { archived: true, revision: 1 })).status, 200);
    assert.equal((await call(list(human))).data.total, 0);
    assert.equal((await call(list(human) + '?archived=true')).data.total, 1);
    assert.equal((await call(list(animal))).data.total, 1);
    assert.equal((await call(list(human) + '/' + humanId, 'PATCH', { archived: false, revision: 2 })).status, 200);
    assert.equal((await call(list(human))).data.total, 1);
    assert.equal((await readdir(privateFolder)).length, 6);
    assert.equal((await call(list(human) + '/' + humanId, 'DELETE', { revision: 3 })).status, 200);
    assert.equal((await readdir(privateFolder)).length, 3);
    for (const name of detail.photoFilenames) assert.equal((await fetch(base + '/admin/get-involved/photos/' + name, { headers })).status, 404);
    assert.equal((await call(list(animal) + '/' + animalId, 'DELETE', { revision: 0 })).status, 200);
    assert.deepEqual(await readdir(privateFolder), []);
    // The original single-file multipart API still works, and pre-array records
    // remain readable and deletable.
    const legacy = await upload(animal, payload(animal, 'injured-unwell'), [image]);
    assert.equal(legacy.status, 201);
    const legacyRow = rows.find(row => row.reference === legacy.data.reference);
    delete legacyRow.photoFilenames;
    assert.equal((await fetch(base + '/admin/get-involved/photos/' + legacyRow.photoFilename, { headers })).status, 200);
    assert.equal((await call(list(animal) + '/' + legacyRow._id, 'DELETE', { revision: 0 })).status, 200);
    assert.deepEqual(await readdir(privateFolder), []);
    const noPhoto = await call('/get-involved/' + human + '/requests', 'POST', payload(human, 'new-human-option'));
    assert.equal(noPhoto.status, 201, noPhoto.text);
    const noPhotoRow = rows.find(row => row.reference === noPhoto.data.reference);
    assert.ok(!noPhotoRow.photoFilenames?.length);
    assert.deepEqual(await readdir(privateFolder), []);
  } finally {
    methods.forEach(([model, key], index) => { model[key] = originals[index]; });
    if (previousOrigin === undefined) delete process.env.CLIENT_ORIGIN;
    else process.env.CLIENT_ORIGIN = previousOrigin;
    await new Promise(resolve => server.close(resolve));
    await rm(folder, { recursive: true, force: true });
  }
});
