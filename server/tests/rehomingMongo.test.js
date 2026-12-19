import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import net from 'node:net';
import { once } from 'node:events';
import sharp from 'sharp';

// A fresh random test database is used; the normal project database is never reset.
const uri = process.env.TEST_MONGODB_URI;
const origin = 'http://localhost:5173';

async function freePort() {
  const server = net.createServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address();
  await new Promise(resolve => server.close(resolve));
  return port;
}

test('Rehoming MongoDB: persistence, private photos, workflow, privacy and concurrent adoption conversion', { skip: !uri, timeout: 240000 }, async () => {
  const { default: mongoose } = await import('mongoose');
  const dbName = `kps_t_${randomUUID().replaceAll('-', '').slice(0, 24)}`;
  const directory = await mkdtemp(path.join(tmpdir(), 'kps-rehoming-test-'));
  const port = await freePort();
  const base = `http://127.0.0.1:${port}`;
  const email = 'owner@example.test';
  const password = `Test-${randomUUID()}`;
  let child;
  let log = '';
  let cookie = '';
  let dbConnection = null;

  async function stop() {
    if (!child || child.exitCode !== null || child.signalCode !== null) return;
    child.kill();
    await once(child, 'exit');
  }
  async function start() {
    child = spawn(process.execPath, ['server.js'], {
      cwd: new URL('../', import.meta.url),
      env: { ...process.env, NODE_ENV: 'test', ADOPTION_DEMO_MODE: 'false', PORT: String(port), MONGODB_URI: uri, MONGODB_DB: dbName, CLIENT_ORIGIN: origin, OWNER_EMAIL: email, OWNER_PASSWORD: password, UPLOAD_DIR: directory },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    child.stdout.on('data', chunk => { log += chunk; });
    child.stderr.on('data', chunk => { log += chunk; });
    for (let attempt = 0; attempt < 240; attempt++) {
      if (child.exitCode !== null) throw new Error(log);
      try {
        if ((await fetch(`${base}/api/health`, { signal: AbortSignal.timeout(1000) })).ok) return;
      } catch { /* Wait for database and server startup. */ }
      await new Promise(resolve => setTimeout(resolve, 250));
    }
    throw new Error(`Server did not start:\n${log}`);
  }
  async function request(url, options = {}) {
    const headers = { origin, ...(cookie ? { cookie } : {}), ...options.headers };
    const response = await fetch(`${base}${url}`, { ...options, headers });
    const text = await response.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch { data = text; }
    return { response, data, text };
  }
  const json = (url, method, body) => request(url, { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const same = value => JSON.stringify(value);

  const payload = {
    requestId: randomUUID(), fullName: 'Private Owner', phone: '9876543210', email: 'owner@example.invalid',
    locality: 'Private locality', petName: 'Milo', animalTypeId: 'dog', breed: 'Mixed', petAge: '2 years',
    petGenderId: 'male', vaccinationId: 'up-to-date', description: 'Private reason for rehoming',
    careRequirements: 'Private care notes', consent: true, website: '',
  };
  const exifImage = await sharp({ create: { width: 16, height: 12, channels: 3, background: '#dedede' } })
    .withMetadata({ exif: { IFD0: { Artist: 'private test metadata' } } }).jpeg().toBuffer();
  assert.ok((await sharp(exifImage).metadata()).exif);

  async function upload(body, buffers) {
    const form = new FormData();
    Object.entries(body).forEach(([key, value]) => form.append(key, String(value)));
    buffers.forEach((buffer, index) => form.append('photo', new Blob([buffer], { type: 'image/jpeg' }), `private-name-${index}.jpg`));
    const response = await fetch(`${base}/api/get-involved/rehome-pet/requests`, { method: 'POST', headers: { origin }, body: form });
    const text = await response.text();
    return { status: response.status, text, data: JSON.parse(text) };
  }
  async function exportText(url) {
    const response = await fetch(`${base}${url}`, { headers: { origin, cookie } });
    const buffer = Buffer.from(await response.arrayBuffer());
    return { response, text: buffer.toString('utf8') };
  }
  async function advance(detailUrl, statuses, startRevision = 0) {
    let revision = startRevision;
    for (const status of statuses) {
      const result = await json(detailUrl, 'PATCH', { revision, status });
      assert.equal(result.response.status, 200, result.text);
      revision += 1;
    }
    return revision;
  }

  try {
    await start();
    dbConnection = await mongoose.createConnection(uri, { dbName, serverSelectionTimeoutMS: 5000 }).asPromise();
    const animalsCollection = dbConnection.collection('animals');
    const requestsCollection = dbConnection.collection('involvementrequests');

    const animalBefore = same((await request('/api/get-involved/report-animal')).data);
    const humanBefore = same((await request('/api/get-involved/report-human')).data);
    const publicRehome = await request('/api/get-involved/rehome-pet');
    assert.equal(publicRehome.response.status, 200);
    assert.equal(publicRehome.data.banner.title, 'Rehome Your Pet');
    assert.deepEqual(publicRehome.data.form.animalTypes.map(item => item.id), ['dog', 'cat', 'other']);
    assert.equal(Object.hasOwn(publicRehome.data, 'revision'), false);
    assert.equal((await request('/api/admin/get-involved/rehome-pet')).response.status, 401);
    assert.equal((await request('/api/admin/get-involved/rehome-pet/requests')).response.status, 401);

    const login = await json('/api/auth/login', 'POST', { email, password });
    assert.equal(login.response.status, 200, login.text);
    cookie = login.response.headers.get('set-cookie').split(';')[0];

    // Public validation, photo limits and cleanup before any record is stored.
    const badConsent = await json('/api/get-involved/rehome-pet/requests', 'POST', { ...payload, requestId: randomUUID(), consent: false });
    assert.equal(badConsent.response.status, 400);
    assert.equal((await upload({ ...payload, requestId: randomUUID() }, [exifImage, exifImage, exifImage, exifImage])).status, 400);
    assert.equal((await upload({ ...payload, requestId: randomUUID() }, [Buffer.alloc(5 * 1024 * 1024 + 1)])).status, 400);
    const mixed = await upload({ ...payload, requestId: randomUUID() }, [exifImage, Buffer.from('invalid image')]);
    assert.equal(mixed.status, 400);
    assert.ok(mixed.data.errors.photo);
    assert.deepEqual(await readdir(path.join(directory, 'private-involvement')), []);

    const created = await upload(payload, [exifImage, exifImage, exifImage]);
    assert.equal(created.status, 201, created.text);
    assert.match(created.data.reference, /^RP-\d{8}-[A-F0-9]{6}$/);
    const privateFolder = path.join(directory, 'private-involvement');
    assert.equal((await readdir(privateFolder)).length, 3);

    const replay = await upload(payload, [exifImage, exifImage, exifImage]);
    assert.equal(replay.status, 201, replay.text);
    assert.equal(replay.data.reference, created.data.reference);
    assert.equal((await readdir(privateFolder)).length, 3);

    // Independent page content and dynamic options.
    const adminRehome = (await request('/api/admin/get-involved/rehome-pet')).data;
    assert.equal(adminRehome.revision, 0);
    const editedContent = structuredClone(adminRehome);
    delete editedContent.updatedAt;
    editedContent.form.animalTypes.find(item => item.id === 'dog').active = false;
    editedContent.form.vaccinations.push({ id: 'verified-new', label: 'Verified by team', active: true });
    editedContent.introduction.heading = 'Rehoming with care.';
    const savedContent = await json('/api/admin/get-involved/rehome-pet', 'PUT', editedContent);
    assert.equal(savedContent.response.status, 200, savedContent.text);
    assert.equal(savedContent.data.revision, 1);
    assert.equal((await json('/api/admin/get-involved/rehome-pet', 'PUT', editedContent)).response.status, 409);
    assert.equal(same((await request('/api/get-involved/report-animal')).data), animalBefore);
    assert.equal(same((await request('/api/get-involved/report-human')).data), humanBefore);
    const updatedPublic = (await request('/api/get-involved/rehome-pet')).data;
    assert.equal(updatedPublic.introduction.heading, 'Rehoming with care.');
    assert.equal(updatedPublic.form.animalTypes.some(item => item.id === 'dog'), false);
    assert.equal(updatedPublic.form.vaccinations.some(item => item.id === 'verified-new'), true);

    // List privacy, search, category/status filters, detail and CSV.
    const listUrl = '/api/admin/get-involved/rehome-pet/requests';
    const searched = await request(`${listUrl}?q=Milo&category=dog&status=new`);
    assert.equal(searched.response.status, 200);
    assert.equal(searched.data.total, 1);
    const row = searched.data.items[0];
    for (const privateKey of ['name', 'phone', 'email', 'locality', 'description', 'careRequirements', 'notes', 'photoFilename', 'photoFilenames']) {
      assert.equal(Object.hasOwn(row, privateKey), false, privateKey);
    }
    const requestId = row._id;
    const detailUrl = `${listUrl}/${requestId}`;
    assert.equal((await request(`/api/admin/get-involved/report-animal/requests/${requestId}`)).response.status, 404);
    const detail = (await request(detailUrl)).data;
    assert.equal(detail.name, payload.fullName);
    assert.equal(detail.email, payload.email);
    assert.equal(detail.description, payload.description);
    assert.equal(detail.ownershipConsent, true);
    assert.equal(detail.photoFilenames.length, 3);
    assert.equal(Object.hasOwn(detail, 'requestId'), false);
    for (const filename of detail.photoFilenames) {
      const photoUrl = `/api/admin/get-involved/photos/${filename}`;
      assert.equal((await fetch(`${base}${photoUrl}`)).status, 401);
      const response = await fetch(`${base}${photoUrl}`, { headers: { cookie } });
      assert.equal(response.status, 200);
      const meta = await sharp(Buffer.from(await response.arrayBuffer())).metadata();
      assert.equal(meta.format, 'webp');
      assert.equal(meta.exif, undefined);
      assert.equal(meta.xmp, undefined);
      assert.equal(meta.iptc, undefined);
    }
    assert.equal((await fetch(`${base}/uploads/private-involvement/${detail.photoFilenames[0]}`)).status, 404);
    const csv = await exportText(`${listUrl}/export?scope=all`);
    assert.equal(csv.response.status, 200);
    assert.ok(csv.text.includes(created.data.reference));
    assert.ok(csv.text.includes('Milo'));
    for (const secret of [payload.fullName, payload.phone, payload.email, payload.locality, payload.description, payload.careRequirements]) {
      assert.equal(csv.text.includes(secret), false, secret);
    }

    // Status workflow, notes, history and revision control.
    assert.equal((await json(detailUrl, 'PATCH', { status: 'accepted', revision: 0 })).response.status, 400);
    const draftUrl = `${detailUrl}/adoption-draft`;
    const draft = { revision: 4, species: 'Dog', age: 'Adult', gender: 'Male', photos: [detail.photoFilenames[0]], confirmed: true };
    assert.equal((await json(draftUrl, 'POST', draft)).response.status, 409);
    const reviewed = await json(detailUrl, 'PATCH', { status: 'reviewing', notes: 'Private internal note', revision: 0 });
    assert.equal(reviewed.response.status, 200, reviewed.text);
    let revision = await advance(detailUrl, ['contacted', 'assessment_scheduled', 'accepted'], 1);
    assert.equal(revision, 4);
    const accepted = (await request(detailUrl)).data;
    assert.equal(accepted.status, 'accepted');
    assert.equal(accepted.notes, 'Private internal note');
    assert.deepEqual(accepted.statusHistory.map(entry => entry.status), ['new', 'reviewing', 'contacted', 'assessment_scheduled', 'accepted']);
    assert.equal(accepted.statusHistory.at(-1).changedBy, email);
    assert.equal((await request(detailUrl)).data.allowedStatuses.includes('withdrawn'), true);

    // Explicit conversion confirmation and request-bound photo selection.
    assert.equal((await json(draftUrl, 'POST', { ...draft, confirmed: false })).response.status, 400);
    assert.equal((await json(draftUrl, 'POST', { ...draft, photos: [`${randomUUID()}.webp`] })).response.status, 400);
    assert.equal((await json(draftUrl, 'POST', { ...draft, species: 'Cat' })).response.status, 400);
    assert.equal((await json(draftUrl, 'POST', { ...draft, revision: 3 })).response.status, 409);

    const converted = await json(draftUrl, 'POST', draft);
    assert.equal(converted.response.status, 201, converted.text);
    const animal = converted.data.animal;
    assert.equal(animal.id, requestId);
    assert.equal(animal.name, 'Milo');
    assert.equal(animal.species, 'Dog');
    assert.equal(animal.breed, 'Mixed');
    assert.equal(animal.published, false);
    assert.equal(animal.featured, false);
    assert.equal(animal.sample, false);
    assert.equal(animal.images.length, 1);
    assert.equal((await request(detailUrl)).data.adoptionDraftId, requestId);

    // Raw stored draft must never contain owner details, surrender reason or private notes.
    const rawAnimal = await animalsCollection.findOne({ _id: new mongoose.Types.ObjectId(requestId) });
    assert.ok(rawAnimal);
    for (const secret of [payload.fullName, payload.phone, payload.email, payload.locality, payload.description, payload.careRequirements, 'Private internal note']) {
      assert.equal(JSON.stringify(rawAnimal).includes(secret), false, secret);
    }
    assert.equal(rawAnimal.published, false);
    assert.equal((await request('/api/animals')).data.some(item => item.id === requestId), false);
    assert.equal((await request(`/api/animals/rehome-${requestId}`)).response.status, 404);
    const adoptionFolder = path.join(directory, 'adoption');
    const copiedPhotos = await readdir(adoptionFolder);
    assert.equal(copiedPhotos.length, 1);
    assert.ok(!detail.photoFilenames.includes(copiedPhotos[0]));
    assert.equal((await fetch(`${base}/uploads/adoption/${copiedPhotos[0]}`)).status, 404);
    assert.equal((await fetch(`${base}/api/admin/adoption/images/${copiedPhotos[0]}`)).status, 401);
    assert.equal((await fetch(`${base}/api/admin/adoption/images/${copiedPhotos[0]}`, { headers: { cookie } })).status, 200);
    assert.equal((await readdir(privateFolder)).length, 3);

    // Repeated conversion returns the existing draft and creates no duplicate.
    const repeated = await json(draftUrl, 'POST', draft);
    assert.equal(repeated.response.status, 200, repeated.text);
    assert.equal(repeated.data.existing, true);
    assert.equal(repeated.data.animal.id, requestId);
    const dogDrafts = await request('/api/admin/animals?status=draft&q=Milo');
    assert.equal(dogDrafts.data.items.filter(item => item.id === requestId).length, 1);
    assert.equal(await animalsCollection.countDocuments({ _id: new mongoose.Types.ObjectId(requestId) }), 1);
    assert.equal((await readdir(adoptionFolder)).length, 1);

    // Concurrent conversion of a second accepted request yields one draft and one copied photo.
    const catPayload = { ...payload, requestId: randomUUID(), petName: 'Luna', animalTypeId: 'cat', petGenderId: 'female' };
    const catCreated = await upload(catPayload, [exifImage]);
    assert.equal(catCreated.status, 201, catCreated.text);
    const catRow = (await request(`${listUrl}?q=Luna`)).data.items[0];
    const catDetailUrl = `${listUrl}/${catRow._id}`;
    const catDetail = (await request(catDetailUrl)).data;
    await advance(catDetailUrl, ['reviewing', 'contacted', 'assessment_scheduled', 'accepted']);
    const catDraft = { revision: 4, species: 'Cat', age: 'Young', gender: 'Female', photos: [catDetail.photoFilenames[0]], confirmed: true };
    const concurrent = await Promise.all([
      json(`${catDetailUrl}/adoption-draft`, 'POST', catDraft),
      json(`${catDetailUrl}/adoption-draft`, 'POST', catDraft),
    ]);
    assert.deepEqual(concurrent.map(result => result.response.status).sort(), [200, 201]);
    assert.equal(concurrent.every(result => result.data.animal.id === catRow._id), true);
    assert.deepEqual(concurrent.map(result => result.data.existing).sort(), [false, true]);
    assert.equal(await animalsCollection.countDocuments({ _id: new mongoose.Types.ObjectId(catRow._id) }), 1);
    assert.equal((await readdir(adoptionFolder)).length, 2);

    // Archived requests cannot be converted. Non-dog/cat requests are not accepted by the adoption module.
    const otherPayload = { ...payload, requestId: randomUUID(), petName: 'Tiny', animalTypeId: 'other', breed: '', petGenderId: 'unknown' };
    const otherCreated = await upload(otherPayload, []);
    assert.equal(otherCreated.status, 201, otherCreated.text);
    const otherRow = (await request(`${listUrl}?q=Tiny`)).data.items[0];
    const otherDetailUrl = `${listUrl}/${otherRow._id}`;
    await advance(otherDetailUrl, ['reviewing', 'contacted', 'assessment_scheduled', 'accepted']);
    const otherDraft = { revision: 4, species: 'Dog', age: 'Adult', gender: 'Male', photos: [], confirmed: true };
    const archived = await json(otherDetailUrl, 'PATCH', { archived: true, revision: 4 });
    assert.equal(archived.response.status, 200, archived.text);
    assert.equal((await request(`${listUrl}?q=Tiny`)).data.total, 0);
    assert.equal((await request(`${listUrl}?q=Tiny&archived=true`)).data.total, 1);
    assert.equal((await json(`${otherDetailUrl}/adoption-draft`, 'POST', otherDraft)).response.status, 409);
    const restored = await json(otherDetailUrl, 'PATCH', { archived: false, revision: 5 });
    assert.equal(restored.response.status, 200, restored.text);
    const unsupported = await json(`${otherDetailUrl}/adoption-draft`, 'POST', { ...otherDraft, revision: restored.data.revision });
    assert.equal(unsupported.response.status, 400);
    assert.equal(await animalsCollection.countDocuments({ _id: new mongoose.Types.ObjectId(otherRow._id) }), 0);

    // Deleting the original request removes only its private photos; the adoption copy survives.
    assert.equal((await request(detailUrl, { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ revision: 4 }) })).response.status, 200);
    assert.equal((await request(detailUrl)).response.status, 404);
    assert.equal(await requestsCollection.countDocuments({ _id: new mongoose.Types.ObjectId(requestId) }), 0);
    assert.deepEqual(await readdir(privateFolder), [catDetail.photoFilenames[0]]);
    assert.equal((await readdir(adoptionFolder)).length, 2);
    assert.equal((await request(`/api/admin/animals/${requestId}`)).response.status, 200);
    assert.equal((await fetch(`${base}/api/admin/adoption/images/${copiedPhotos[0]}`, { headers: { cookie } })).status, 200);
    assert.equal((await request(catDetailUrl, { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ revision: 4 }) })).response.status, 200);
    assert.deepEqual(await readdir(privateFolder), []);
    assert.equal((await readdir(adoptionFolder)).length, 2);
  } finally {
    await stop();
    if (dbConnection) await dbConnection.close().catch(() => {});
    const cleanup = await mongoose.createConnection(uri, { dbName, serverSelectionTimeoutMS: 5000 }).asPromise();
    try { await cleanup.dropDatabase(); }
    finally { await cleanup.close(); await rm(directory, { recursive: true, force: true }); }
  }
});
