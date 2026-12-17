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

test('Site Settings API: authentication, validation, uploads, persistence and About regression', { skip: !uri, timeout: 90000 }, async () => {
  const { default: mongoose } = await import('mongoose');
  const { default: sharp } = await import('sharp');
  const dbName = `kps_test_${randomUUID().replaceAll('-', '')}`;
  const directory = await mkdtemp(path.join(tmpdir(), 'kps-settings-test-'));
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

  function multipart(data, logo, ogImage) {
    const form = new FormData();
    form.append('content', JSON.stringify(data));
    if (logo) form.append('logo', new Blob([logo], { type: 'image/png' }), 'logo.png');
    if (ogImage) form.append('ogImage', new Blob([ogImage], { type: 'image/png' }), 'sharing.png');
    return form;
  }
  const update = (data, logo, ogImage) => request('/api/admin/settings', { method: 'PUT', body: multipart(data, logo, ogImage) });

  try {
    await start();
    assert.equal((await request('/api/admin/settings')).response.status, 401);
    assert.equal((await update({})).response.status, 401);
    const initial = await request('/api/settings');
    assert.equal(initial.response.status, 200);
    assert.equal(initial.data.branding.name, 'Kind Pet Soul');
    assert.equal(initial.data.revision, undefined);
    const aboutBefore = (await request('/api/about')).data;
    const login = await request('/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password }) });
    assert.equal(login.response.status, 200);
    cookie = login.response.headers.get('set-cookie').split(';')[0];
    const admin = await request('/api/admin/settings');
    assert.equal(admin.response.status, 200);
    const draft = structuredClone(admin.data);
    draft.branding.name = 'Test welfare organisation';
    draft.contact.phone = '+91 98765 43210';
    draft.contact.email = 'contact@example.test';
    draft.socialLinks.facebook = '';
    draft.socialLinks.instagram = 'https://www.instagram.com/example/';
    draft.metadata.title = 'Updated default title';
    const invalid = structuredClone(draft);
    invalid.socialLinks.facebook = 'javascript:alert(1)';
    assert.equal((await update(invalid)).response.status, 400);
    invalid.socialLinks.facebook = '';
    invalid.contact.phone = 'invalid';
    assert.equal((await update(invalid)).response.status, 400);
    const forbidden = await request('/api/admin/settings', { method: 'PUT', headers: { origin: 'https://other.invalid' }, body: multipart(draft) });
    assert.equal(forbidden.response.status, 403);
    assert.equal((await update(draft, Buffer.from('not an image'))).response.status, 400);
    const png = await sharp({ create: { width: 24, height: 12, channels: 3, background: '#063d28' } }).png().toBuffer();
    const saved = await update(draft, png, png);
    assert.equal(saved.response.status, 200);
    assert.equal(saved.data.revision, draft.revision + 1);
    assert.match(saved.data.branding.logo, /^\/uploads\/settings\/.+\.webp$/);
    const publicData = (await request('/api/settings')).data;
    assert.equal(publicData.contact.email, draft.contact.email);
    assert.equal(publicData.contact.phone, draft.contact.phone);
    assert.equal(publicData.metadata.title, draft.metadata.title);
    assert.equal(publicData.socialLinks.facebook, '');
    assert.equal(publicData.socialLinks.instagram, draft.socialLinks.instagram);
    const image = await fetch(`${base}${saved.data.branding.logo}`);
    assert.equal(image.status, 200);
    const dimensions = await sharp(Buffer.from(await image.arrayBuffer())).metadata();
    assert.equal(dimensions.width, 24);
    assert.equal(dimensions.height, 12);
    assert.equal((await update(draft)).response.status, 409);
    const replaced = await update(saved.data, png);
    assert.equal(replaced.response.status, 200);
    assert.notEqual(replaced.data.branding.logo, saved.data.branding.logo);
    assert.equal((await fetch(`${base}${saved.data.branding.logo}`)).status, 404);
    await assert.rejects(access(path.join(directory, 'settings', saved.data.branding.logo.split('/').pop())), { code: 'ENOENT' });
    assert.deepEqual((await request('/api/about')).data, aboutBefore);
    await stop();
    await start();
    const persisted = (await request('/api/settings')).data;
    assert.equal(persisted.branding.name, draft.branding.name);
    assert.equal(persisted.branding.logo, replaced.data.branding.logo);
    assert.equal(persisted.contact.email, draft.contact.email);
    assert.equal((await request('/api/auth/logout', { method: 'POST' })).response.status, 200);
    assert.equal((await request('/api/admin/settings')).response.status, 401);
  } finally {
    await stop();
    const connection = await mongoose.createConnection(uri, { dbName, serverSelectionTimeoutMS: 5000 }).asPromise();
    try { await connection.dropDatabase(); }
    finally { await connection.close(); await rm(directory, { recursive: true, force: true }); }
  }
});
