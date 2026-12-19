import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import net from 'node:net';
import { once } from 'node:events';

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

test('Adoption: example seed isolation, authenticated CRUD, application lifecycle and persistence', { skip: !uri, timeout: 120000 }, async () => {
  const { default: mongoose } = await import('mongoose');
  const { default: sharp } = await import('sharp');
  const dbName = `kps_t_${randomUUID().replaceAll('-', '').slice(0, 24)}`;
  const directory = await mkdtemp(path.join(tmpdir(), 'kps-adoption-test-'));
  const port = await freePort();
  const base = `http://127.0.0.1:${port}`;
  const email = 'owner@example.test';
  const password = `Test-${randomUUID()}`;
  let child;
  let log = '';
  let cookie = '';

  async function stop() {
    if (!child || child.exitCode !== null || child.signalCode !== null) return;
    child.kill();
    await once(child, 'exit');
  }

  async function start(demo = true) {
    child = spawn(process.execPath, ['server.js'], {
      cwd: new URL('../', import.meta.url),
      env: { ...process.env, NODE_ENV: 'test', ADOPTION_DEMO_MODE: String(demo), PORT: String(port), MONGODB_URI: uri, MONGODB_DB: dbName, CLIENT_ORIGIN: origin, OWNER_EMAIL: email, OWNER_PASSWORD: password, UPLOAD_DIR: directory },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    child.stdout.on('data', chunk => { log += chunk; });
    child.stderr.on('data', chunk => { log += chunk; });
    for (let attempt = 0; attempt < 80; attempt++) {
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
    const data = await response.json();
    return { response, data };
  }

  function json(url, method, body) {
    return request(url, { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  }
  function multipart(url, method, content, file) {
    const form = new FormData();
    form.append('content', JSON.stringify(content));
    if (file) form.append('photo0', new Blob([file], { type: 'image/png' }), 'test.png');
    return request(url, { method, body: form });
  }
  function application(animalId, phone = '9000000001') {
    return { animalId, requestId: randomUUID(), fullName: 'Test Applicant', phone, email: 'applicant@example.test', locality: 'Test locality', housing: 'Owned home', experience: 'First-time adopter', permission: '', existingPets: '', householdAgreement: 'Everyone agrees', reason: 'Integration test', adult: true, consent: true };
  }
  try {
    await start();
    const examples = (await request('/api/animals')).data;
    assert.deepEqual(examples.map(a => a.slug), ['milo', 'luna', 'bruno', 'bella', 'oreo', 'daisy']);
    assert.ok(examples.every(a => a.sample === true && a.images.length === 3));
    assert.equal((await request('/api/animals?featured=true')).data.length, 4);
    assert.equal((await request('/api/animals/milo')).data.sample, true);
    assert.equal((await json('/api/adoption/applications', 'POST', application(examples[0].id))).response.status, 409);
    assert.equal((await request('/api/admin/adoption/applications')).response.status, 401);
    const login = await json('/api/auth/login', 'POST', { email, password });
    assert.equal(login.response.status, 200);
    cookie = login.response.headers.get('set-cookie').split(';')[0];
    const listing = (await request('/api/admin/adoption')).data;
    listing.listing.heading = 'Updated adoption heading';
    assert.equal((await multipart('/api/admin/adoption', 'PUT', listing)).response.status, 200);
    const animal = { name: 'Integration test animal', species: 'Dog', age: 'Adult', gender: 'Male', breed: '', summary: 'Test record', description: '', careRequirements: '', health: {}, compatibility: {}, specialCare: null, images: [''], published: true, featured: false };
    const png = await sharp({ create: { width: 24, height: 12, channels: 3, background: '#063d28' } }).png().toBuffer();
    const created = await multipart('/api/admin/animals', 'POST', animal, png);
    assert.equal(created.response.status, 201);
    assert.equal(created.data.sample, false);
    assert.equal((await fetch(`${base}${created.data.images[0]}`)).status, 200);
    const a = application(created.data.id);
    const b = application(created.data.id, '9000000002');
    assert.equal((await json('/api/adoption/applications', 'POST', a)).response.status, 201);
    assert.equal((await json('/api/adoption/applications', 'POST', a)).response.status, 201);
    assert.equal((await json('/api/adoption/applications', 'POST', b)).response.status, 201);
    const applications = (await request('/api/admin/adoption/applications')).data.items;
    assert.equal(applications.length, 2);
    const first = applications.find(item => item.animal === created.data.id);
    async function status(record, value) {
      const result = await json(`/api/admin/adoption/applications/${record._id}`, 'PATCH', { status: value, notes: 'Test note', revision: record.revision });
      assert.equal(result.response.status, 200, JSON.stringify(result.data));
      return result.data;
    }
    const review = await status(first, 'under_review');
    const approved = await status(review, 'approved');
    assert.equal((await request(`/api/animals/${created.data.slug}`)).data.status, 'pending');
    assert.equal((await json('/api/adoption/applications', 'POST', application(created.data.id, '9000000003'))).response.status, 409);
    await status(approved, 'completed');
    assert.equal((await request(`/api/animals/${created.data.slug}`)).response.status, 404);
    const other = applications.find(item => item._id !== first._id);
    assert.equal((await request(`/api/admin/adoption/applications/${other._id}`)).data.status, 'closed');
    // Regression: archiving an animal must work (the immutable sample flag must not block the update).
    const archiveCandidate = await multipart('/api/admin/animals', 'POST', { ...animal, name: 'Archive regression animal', images: [] });
    assert.equal(archiveCandidate.response.status, 201);
    const archivedAnimal = await json(`/api/admin/animals/${archiveCandidate.data.id}`, 'DELETE', { revision: archiveCandidate.data.revision });
    assert.equal(archivedAnimal.response.status, 200, JSON.stringify(archivedAnimal.data));
    const archivedRecord = (await request(`/api/admin/animals/${archiveCandidate.data.id}`)).data;
    assert.equal(archivedRecord.archived, true);
    assert.equal(archivedRecord.published, false);
    // Restart with demo disabled: example records remain in MongoDB but never in public responses.
    await stop();
    await start(false);
    assert.equal((await request('/api/animals')).data.length, 0);
    assert.equal((await request('/api/animals/milo')).response.status, 404);
    assert.equal((await request('/api/admin/animals?status=sample')).data.total, 6);
    assert.equal((await request('/api/adoption')).data.listing.heading, 'Updated adoption heading');
    await stop();
    await start(true);
    assert.deepEqual((await request('/api/animals')).data.map(a => a.id), examples.map(a => a.id));
  } finally {
    await stop();
    const connection = await mongoose.createConnection(uri, { dbName, serverSelectionTimeoutMS: 5000 }).asPromise();
    try { await connection.dropDatabase(); }
    finally { await connection.close(); await rm(directory, { recursive: true, force: true }); }
  }
});
