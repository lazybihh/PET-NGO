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

test('About Us API: authentication, persistence, uploads, team publishing and validation', { skip: !uri, timeout: 90000 }, async () => {
  const { default: mongoose } = await import('mongoose');
  const { default: sharp } = await import('sharp');
  const dbName = `kps_t_${randomUUID().replaceAll('-', '').slice(0, 24)}`;
  const directory = await mkdtemp(path.join(tmpdir(), 'kps-about-test-'));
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

  const multipart = (data, image, draftImage) => {
    const form = new FormData();
    form.append('content', JSON.stringify(data));
    if (image) form.append('banner', new Blob([image], { type: 'image/png' }), 'banner.png');
    if (draftImage) form.append('team:private-member', new Blob([draftImage], { type: 'image/png' }), 'draft.png');
    return form;
  };

  try {
    await start();
    assert.equal((await request('/api/admin/about')).response.status, 401);
    assert.equal((await request('/api/admin/about', { method: 'PUT', body: multipart({}) })).response.status, 401);
    const initial = await request('/api/about');
    assert.equal(initial.response.status, 200);
    assert.equal(initial.data.introduction.heading, 'Rescue, care and');
    assert.deepEqual(initial.data.team.members.map(member => member.image), [
      '/images/about/team-1.jpg', '/images/about/team-2.jpg', '/images/about/team-3.jpg',
    ]);
    const badLogin = await request('/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password: 'wrong-password' }) });
    assert.equal(badLogin.response.status, 401);
    const login = await request('/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password }) });
    assert.equal(login.response.status, 200);
    assert.equal(login.data.admin.role, 'owner');
    const setCookie = login.response.headers.get('set-cookie');
    assert.match(setCookie, /HttpOnly/i);
    assert.match(setCookie, /SameSite=Lax/i);
    cookie = setCookie.split(';')[0];
    assert.equal((await request('/api/auth/me')).response.status, 200);
    const admin = await request('/api/admin/about');
    assert.equal(admin.response.status, 200);
    const draft = structuredClone(admin.data);
    draft.introduction.heading = 'Updated introduction';
    draft.metadata.title = 'Updated About title';
    draft.team.members = [
      { id: 'public-member', name: 'Test Public Member', designation: 'Test role', image: '', verified: true, order: 0 },
      { id: 'private-member', name: 'Test Draft Member', designation: 'Test role', image: '', verified: false, order: 1 },
    ];
    const csrf = await request('/api/admin/about', { method: 'PUT', headers: { origin: 'https://other.invalid' }, body: multipart(draft) });
    assert.equal(csrf.response.status, 403);
    const invalid = structuredClone(draft);
    invalid.team.members[0].name = '';
    assert.equal((await request('/api/admin/about', { method: 'PUT', body: multipart(invalid) })).response.status, 400);
    const png = await sharp({ create: { width: 24, height: 12, channels: 3, background: '#063d28' } }).png().toBuffer();
    const corrupt = await request('/api/admin/about', { method: 'PUT', body: multipart(draft, Buffer.from('not an image')) });
    assert.equal(corrupt.response.status, 400);
    const saved = await request('/api/admin/about', { method: 'PUT', body: multipart(draft, png, png) });
    assert.equal(saved.response.status, 200, JSON.stringify(saved.data));
    assert.equal(saved.data.revision, draft.revision + 1);
    assert.match(saved.data.banner.image, /^\/uploads\/about\/.+\.webp$/);
    const asset = await fetch(`${base}${saved.data.banner.image}`);
    assert.equal(asset.status, 200);
    const dimensions = await sharp(Buffer.from(await asset.arrayBuffer())).metadata();
    assert.equal(dimensions.width, 24);
    assert.equal(dimensions.height, 12);
    const draftImage = saved.data.team.members[1].image;
    assert.equal((await fetch(`${base}${draftImage}`)).status, 404);
    assert.equal((await fetch(`${base}/api/admin/about/images/${draftImage.split('/').pop()}`, { headers: { cookie } })).status, 200);
    const publicPage = await request('/api/about');
    assert.equal(publicPage.data.introduction.heading, 'Updated introduction');
    assert.equal(publicPage.data.metadata.title, 'Updated About title');
    assert.deepEqual(publicPage.data.team.members.map(member => member.id), ['public-member']);
    assert.equal((await request('/api/admin/about', { method: 'PUT', body: multipart(draft) })).response.status, 409);
    const next = structuredClone(saved.data);
    const replaced = await request('/api/admin/about', { method: 'PUT', body: multipart(next, png) });
    assert.equal(replaced.response.status, 200);
    assert.notEqual(replaced.data.banner.image, saved.data.banner.image);
    assert.equal((await fetch(`${base}${saved.data.banner.image}`)).status, 404);
    await assert.rejects(access(path.join(directory, 'about', saved.data.banner.image.split('/').pop())), { code: 'ENOENT' });
    await stop();
    await start();
    assert.equal((await request('/api/about')).data.introduction.heading, 'Updated introduction');
    assert.equal((await request('/api/auth/me')).response.status, 200);
    const signedOut = await request('/api/auth/logout', { method: 'POST' });
    assert.equal(signedOut.response.status, 200);
    assert.equal((await request('/api/admin/about')).response.status, 401);
  } finally {
    await stop();
    const connection = await mongoose.createConnection(uri, { dbName, serverSelectionTimeoutMS: 5000 }).asPromise();
    try { await connection.dropDatabase(); }
    finally { await connection.close(); await rm(directory, { recursive: true, force: true }); }
  }
});
