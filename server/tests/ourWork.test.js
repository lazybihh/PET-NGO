import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { access, mkdtemp, rm } from 'node:fs/promises';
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

test('Our Work: all four page APIs, protected updates, images, FAQ edits and persistence', { skip: !uri, timeout: 120000 }, async () => {
  const { default: mongoose } = await import('mongoose');
  const { default: sharp } = await import('sharp');
  const dbName = `kps_t_${randomUUID().replaceAll('-', '').slice(0, 24)}`;
  const directory = await mkdtemp(path.join(tmpdir(), 'kps-our-work-test-'));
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

  async function start() {
    child = spawn(process.execPath, ['server.js'], {
      cwd: new URL('../', import.meta.url),
      env: { ...process.env, NODE_ENV: 'test', PORT: String(port), MONGODB_URI: uri, MONGODB_DB: dbName, CLIENT_ORIGIN: origin, OWNER_EMAIL: email, OWNER_PASSWORD: password, UPLOAD_DIR: directory },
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

  const slugs = ['animal-rescue', 'animal-feeding', 'human-welfare', 'human-rescue'];
  function update(slug, data, images = {}, headers = {}) {
    const form = new FormData();
    form.append('content', JSON.stringify(data));
    for (const [slot, bytes] of Object.entries(images)) {
      form.append(slot, new Blob([bytes], { type: 'image/png' }), 'test.png');
    }
    return request(`/api/admin/${slug}`, { method: 'PUT', body: form, headers });
  }

  try {
    await start();
    const before = {};
    for (const slug of slugs) {
      const result = await request(`/api/${slug}`);
      assert.equal(result.response.status, 200);
      assert.equal(result.data.revision, undefined);
      assert.equal(Object.keys(result.data.photographs).length, 5);
      assert.ok(result.data.faq.items.length);
      before[slug] = result.data;
      assert.equal((await request(`/api/admin/${slug}`)).response.status, 401);
      assert.equal((await update(slug, {})).response.status, 401);
    }
    const about = (await request('/api/about')).data;
    const settings = (await request('/api/settings')).data;
    const login = await request('/api/auth/login', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    assert.equal(login.response.status, 200);
    cookie = login.response.headers.get('set-cookie').split(';')[0];
    const png = await sharp({ create: { width: 24, height: 12, channels: 3, background: '#063d28' } }).png().toBuffer();
    const persisted = {};
    for (const slug of slugs) {
      const admin = await request(`/api/admin/${slug}`);
      assert.equal(admin.response.status, 200);
      const draft = structuredClone(admin.data);
      draft.introduction.heading = `Updated ${slug}`;
      draft.metadata.title = `New title: ${slug}`;
      draft.faq.items = [
        { question: 'Second question?', answer: 'Second answer.' },
        { question: 'First question?', answer: 'First answer.' },
      ];
      const missing = structuredClone(draft);
      delete missing.introduction.heading;
      assert.equal((await update(slug, missing)).response.status, 400);
      const wrong = structuredClone(draft);
      wrong.faq.items[0].answer = 123;
      assert.equal((await update(slug, wrong)).response.status, 400);
      const invalidImage = structuredClone(draft);
      invalidImage.photographs.photo1.src = '/uploads/other/invalid.webp';
      assert.equal((await update(slug, invalidImage)).response.status, 400);
      assert.equal((await update(slug, draft, { banner: Buffer.from('not an image') })).response.status, 400);
      assert.equal((await update(slug, draft, {}, { origin: 'https://other.invalid' })).response.status, 403);
      assert.deepEqual((await request(`/api/${slug}`)).data, before[slug]);
      const saved = await update(slug, draft, { banner: png, photo1: png, ogImage: png });
      assert.equal(saved.response.status, 200, JSON.stringify(saved.data));
      assert.equal(saved.data.revision, draft.revision + 1);
      assert.equal(saved.data.introduction.heading, draft.introduction.heading);
      assert.deepEqual(saved.data.faq.items, draft.faq.items);
      assert.equal(saved.data.photographs.photo2.src, before[slug].photographs.photo2.src);
      assert.equal((await update(slug, draft)).response.status, 409);
      const publicData = (await request(`/api/${slug}`)).data;
      assert.deepEqual(publicData.faq.items, draft.faq.items);
      assert.equal(publicData.metadata.title, draft.metadata.title);
      const image = await fetch(`${base}${publicData.photographs.photo1.src}`);
      assert.equal(image.status, 200);
      const dimensions = await sharp(Buffer.from(await image.arrayBuffer())).metadata();
      assert.equal(dimensions.width, 24);
      assert.equal(dimensions.height, 12);
      const oldPhoto = saved.data.photographs.photo1.src;
      const replacement = await update(slug, saved.data, { photo1: png });
      assert.equal(replacement.response.status, 200);
      assert.notEqual(replacement.data.photographs.photo1.src, oldPhoto);
      assert.equal((await fetch(`${base}${oldPhoto}`)).status, 404);
      await assert.rejects(access(path.join(directory, slug, oldPhoto.split('/').pop())), { code: 'ENOENT' });
      persisted[slug] = (await request(`/api/${slug}`)).data;
      for (const other of slugs.filter(item => item !== slug)) {
        assert.deepEqual((await request(`/api/${other}`)).data, persisted[other] || before[other]);
      }
    }
    assert.deepEqual((await request('/api/about')).data, about);
    assert.deepEqual((await request('/api/settings')).data, settings);
    await stop();
    await start();
    for (const slug of slugs) assert.deepEqual((await request(`/api/${slug}`)).data, persisted[slug]);
    assert.equal((await request('/api/auth/logout', { method: 'POST' })).response.status, 200);
    for (const slug of slugs) assert.equal((await request(`/api/admin/${slug}`)).response.status, 401);
  } finally {
    await stop();
    const connection = await mongoose.createConnection(uri, { dbName, serverSelectionTimeoutMS: 5000 }).asPromise();
    try { await connection.dropDatabase(); }
    finally { await connection.close(); await rm(directory, { recursive: true, force: true }); }
  }
});
