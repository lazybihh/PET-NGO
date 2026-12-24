import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import express from 'express';
import GetInvolved, { getInvolvedDefaults } from '../models/GetInvolved.js';
import Request from '../models/InvolvementRequest.js';
import Admin from '../models/Admin.js';
import { Adoption, Animal, publicFilter } from '../models/Adoption.js';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import multer from 'multer';
import { requireTrustedOrigin } from '../middleware/auth.js';

// Exercise real Express routes, middleware and model validation with an in-memory
// query adapter. No production database or stored report is touched.
test('Rehoming HTTP: independent content, private photos, workflow, minimal export and draft conversion', async () => {
  const folder = await mkdtemp(path.join(tmpdir(), 'kps-rescue-photos-'));
  process.env.UPLOAD_DIR = folder;
  const { default: router } = await import('../routes/getInvolvedRoutes.js');
  const { default: adoptionRoutes, serveAdoptionImage } = await import('../routes/adoptionRoutes.js');
  const privateFolder = path.join(folder, 'private-involvement');
  const animal = 'report-animal';
  const human = 'report-human';
  const rehome = 'rehome-pet';
  const content = new Map([animal, human, rehome].map(type => [type, {
    ...structuredClone(getInvolvedDefaults[type]), key: type, revision: 0,
  }]));
  const rows = [];
  const animals = [];
  const matches = (row, filter) => Object.entries(filter).every(([key, value]) => {
    if (key === '$or') return value.some(part => matches(row, part));
    if (value && typeof value === 'object') {
      if ('$ne' in value && !('$exists' in value)) return row[key] !== value.$ne;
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
      const key = pipeline[1].$group._id.slice(1);
      const label = pipeline[1].$group.label.$first.slice(1);
      return [...new Map(found.map(row => [row[key], { id: row[key], label: row[label] }])).values()];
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
    [Adoption, 'exists', async () => null],
    [Adoption, 'findOne', () => query([{key:'adoption',profileTemplates:[{id:'test-health',group:'health',label:'Test health',type:'shortText',options:[],value:''}]}],true)],
    [Animal, 'exists', async filter => { const row = animals.find(item => matches(item, filter)); return row ? { _id: row._id } : null; }],
    [Animal, 'findById', id => query(animals.filter(row => row._id === id), true)],
    [Animal, 'create', async data => {
      if (animals.some(row => row._id === data._id)) throw Object.assign(new Error('duplicate'), { code: 11000 });
      const doc = new Animal(data); await doc.validate();
      const row = { ...doc.toObject(), _id: String(doc._id) }; animals.push(row); return row;
    }],
  ];
  const originals = methods.map(([model, key]) => model[key]);
  methods.forEach(([model, key, implementation]) => { model[key] = implementation; });
  const previousOrigin = process.env.CLIENT_ORIGIN;
  process.env.CLIENT_ORIGIN = 'http://localhost:5173';
  const app = express();
  app.get('/uploads/adoption/:filename', serveAdoptionImage);
  app.use('/api', requireTrustedOrigin, express.json(), router, adoptionRoutes);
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
  const rescuePayload = (type, category) => ({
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

  const payload = { requestId: randomUUID(), fullName: 'Private Owner', phone: '9876543210', email: 'owner@example.invalid', locality: 'Test locality', petName: 'Milo', animalTypeId: 'dog', breed: 'Mixed', petAge: '2 years', petGenderId: 'male', vaccinationId: 'up-to-date', description: 'Private reason for rehoming', careRequirements: 'Private care notes', consent: true };
  try {
    const originalAnimal = (await call(admin(animal))).data;
    const originalHuman = (await call(admin(human))).data;
    assert.equal((await call(admin(rehome), 'GET', undefined, false)).status, 401);
    assert.equal((await call(list(rehome), 'GET', undefined, false)).status, 401);
    assert.equal((await call('/get-involved/' + rehome + '/requests', 'POST', { ...payload, consent: false })).status, 400);
    assert.equal((await upload(rehome, payload, [image,image,image,image])).status, 400);
    const invalid = await upload(rehome, payload, [image,Buffer.from('invalid image')]);
    assert.equal(invalid.status,400);
    assert.deepEqual(await readdir(privateFolder),[]);
    const created = await upload(rehome, payload, [image,image,image]);
    assert.equal(created.status, 201, created.text);
    assert.match(created.data.reference, /^RP-/);
    const original = (await call(admin(rehome))).data;
    const edited = structuredClone(original);
    delete edited.updatedAt;
    edited.form.animalTypes[0].active = false;
    edited.form.vaccinations.push({ id: 'verified-new', label: 'Verified', active: true });
    assert.equal((await call(admin(rehome), 'PUT', edited)).status, 200);
    assert.deepEqual((await call(admin(animal))).data, originalAnimal);
    assert.deepEqual((await call(admin(human))).data, originalHuman);
    assert.ok(!(await call('/get-involved/' + rehome)).data.form.animalTypes.some(item => item.id === 'dog'));
    const replay = await upload(rehome,payload,[image,image,image]);
    assert.equal(replay.data.reference, created.data.reference);
    assert.equal((await readdir(privateFolder)).length, 3);
    assert.equal((await call('/get-involved/' + rehome + '/requests', 'POST', { ...payload, requestId: randomUUID() })).status, 400);
    const row = (await call(list(rehome))).data.items[0];
    assert.equal(row.petName, 'Milo');
    assert.equal(row.name, undefined);
    assert.equal(row.phone, undefined);
    assert.equal(row.description, undefined);
    assert.equal(row.photoFilenames, undefined);
    const id = row._id;
    const detailUrl = list(rehome) + '/' + id;
    assert.equal((await call(list(human) + '/' + id)).status, 404);
    assert.equal((await call(list(animal) + '/' + id)).status, 404);
    const detail = (await call(detailUrl)).data;
    assert.equal(detail.animalTypeLabel, 'Dog');
    assert.equal(detail.photoFilenames.length, 3);
    for (const name of detail.photoFilenames) {
      const url = '/admin/get-involved/photos/' + name;
      assert.equal((await fetch(base + url)).status, 401);
      const response = await fetch(base + url, { headers });
      assert.equal(response.status, 200);
      const meta = await sharp(Buffer.from(await response.arrayBuffer())).metadata();
      assert.equal(meta.exif, undefined);
      assert.equal(meta.format, 'webp');
    }
    assert.equal((await call(detailUrl, 'PATCH', {status:'accepted',revision:0})).status,400);
    const draftUrl = detailUrl + '/adoption-draft';
    const draft = { revision: 0, species:'Dog', age:'Adult', gender:'Male', photos:[detail.photoFilenames[0]], confirmed:true };
    assert.equal((await call(draftUrl,'POST',draft,false)).status,401);
    assert.equal((await call(draftUrl,'POST',draft)).status,409);
    for (const [revision,status] of ['reviewing','contacted','assessment_scheduled','accepted'].entries()) {
      const result = await call(detailUrl,'PATCH',{revision,status});
      assert.equal(result.status,200,result.text);
    }
    draft.revision = 4;
    assert.equal((await call(draftUrl,'POST',{...draft,confirmed:false})).status,400);
    assert.equal((await call(draftUrl,'POST',{...draft,photos:['../../invalid.webp']})).status,400);
    assert.equal((await call(draftUrl,'POST',{...draft,revision:3})).status,409);
    const converted = await call(draftUrl,'POST',draft);
    assert.equal(converted.status,201,converted.text);
    assert.equal(converted.data.animal.published,false);
    assert.equal(converted.data.animal.name,'Milo');
    assert.equal(converted.data.animal.images.length,1);
    assert.equal(converted.data.animal.profileFields[0].id,'test-health');
    assert.equal(animals.length,1);
    assert.ok(!matches(animals[0],publicFilter));
    assert.ok(!JSON.stringify(animals[0]).includes('Private Owner'));
    assert.ok(!JSON.stringify(animals[0]).includes(payload.email));
    assert.ok(!JSON.stringify(animals[0]).includes(payload.description));
    assert.ok(!JSON.stringify(animals[0]).includes(payload.careRequirements));
    const copied = await readdir(path.join(folder,'adoption'));
    assert.equal(copied.length,1);
    assert.ok(!detail.photoFilenames.includes(copied[0]));
    assert.equal((await fetch(base.replace('/api','') + '/uploads/adoption/' + copied[0])).status,404);
    assert.equal((await fetch(base + '/admin/adoption/images/' + copied[0])).status,401);
    assert.equal((await fetch(base + '/admin/adoption/images/' + copied[0], { headers })).status,200);
    assert.equal((await call(draftUrl,'POST',draft)).data.existing,true);
    assert.equal(animals.length,1);
    assert.equal((await call(detailUrl)).data.adoptionDraftId,id);
    assert.equal((await call(list(rehome) + '/export?scope=all')).status,200);
    const csv = (await call(list(rehome) + '/export?scope=all')).text;
    assert.ok(csv.includes('Milo'));
    assert.ok(!csv.includes(payload.fullName));
    assert.ok(!csv.includes(payload.phone));
    assert.ok(!csv.includes(payload.description));
    assert.equal((await call(detailUrl,'PATCH',{revision:4,archived:true})).status,200);
    assert.equal((await call(list(rehome))).data.total,0);
    assert.equal((await call(list(rehome)+'?archived=true')).data.total,1);
    assert.equal((await call(detailUrl,'PATCH',{revision:5,archived:false})).status,200);
    assert.equal((await call(detailUrl,'DELETE',{revision:6})).status,200);
    assert.deepEqual(await readdir(privateFolder),[]);
    assert.deepEqual(await readdir(path.join(folder,'adoption')),copied);
    assert.equal(animals.length,1);
    assert.equal((await call(detailUrl)).status,404);
    const noPhotos = await call('/get-involved/' + rehome + '/requests','POST',{ ...payload, requestId:randomUUID(), animalTypeId:'cat' });
    assert.equal(noPhotos.status,201,noPhotos.text);
    assert.deepEqual(await readdir(privateFolder),[]);
    assert.equal((await call(list(rehome))).data.total,1);
  } finally {
    methods.forEach(([model, key], index) => { model[key] = originals[index]; });
    if (previousOrigin === undefined) delete process.env.CLIENT_ORIGIN;
    else process.env.CLIENT_ORIGIN = previousOrigin;
    await new Promise(resolve => server.close(resolve));
    await rm(folder, { recursive: true, force: true });
  }
});
