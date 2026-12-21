import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { access, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import net from 'node:net';
import { once } from 'node:events';
import SiteSettings, { migrateLegacySocialLinks } from '../models/SiteSettings.js';

// A fresh random test database is used; the normal project database is never reset.
const uri = process.env.TEST_MONGODB_URI;
const origin = 'http://localhost:5173';

test('migrates saved fixed social links without losing populated URLs', () => {
  assert.deepEqual(migrateLegacySocialLinks({
    facebook: 'https://facebook.com/example',
    instagram: '',
    youtube: 'https://youtube.com/@example',
    linkedin: 'https://linkedin.com/company/example',
  }), [
    { platform: 'facebook', label: 'Facebook', url: 'https://facebook.com/example', order: 0 },
    { platform: 'youtube', label: 'YouTube', url: 'https://youtube.com/@example', order: 1 },
    { platform: 'linkedin', label: 'LinkedIn', url: 'https://linkedin.com/company/example', order: 2 },
  ]);
});

test('emergency contact accepts dialable numbers and rejects invalid phone values', () => {
  const valid = new SiteSettings({ emergencyContact: { phone: '+91 (98765) 43210' } });
  assert.equal(valid.validateSync()?.errors['emergencyContact.phone'], undefined);
  assert.equal(valid.emergencyContact.buttonLabel, 'Emergency Call');
  assert.equal(valid.emergencyContact.enabled, false);
  assert.equal(valid.emergencyContact.floatingEnabled, true);
  assert.equal(valid.emergencyContact.phone, '+919876543210');
  assert.equal(valid.whatsappContact.enabled, true);

  const invalid = new SiteSettings({ emergencyContact: { phone: 'tel:112' } });
  assert.ok(invalid.validateSync()?.errors['emergencyContact.phone']);
});

test('quick contact normalizes and validates WhatsApp numbers independently', () => {
  const valid = new SiteSettings({
    emergencyContact: { phone: '+91 98765 43210', floatingEnabled: false },
    whatsappContact: { phone: '+91 (98765) 43210', enabled: true, message: 'Hello!' },
  });
  assert.equal(valid.whatsappContact.phone, '+919876543210');
  assert.equal(valid.validateSync()?.errors['whatsappContact.phone'], undefined);
  assert.equal(valid.emergencyContact.floatingEnabled, false);
  assert.equal(valid.whatsappContact.enabled, true);
  for (const phone of ['javascript:alert(1)', '0123456789', '+12', '+1234567890123456']) {
    const invalid = new SiteSettings({ whatsappContact: { phone } });
    assert.ok(invalid.validateSync()?.errors['whatsappContact.phone']);
  }
});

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
  const dbName = `kps_t_${randomUUID().replaceAll('-', '').slice(0, 24)}`;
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
    assert.deepEqual(initial.data.emergencyContact, {
      phone: '+917206202992',
      buttonLabel: 'Emergency Call',
      supportingText: 'Call our team for urgent animal or community assistance.',
      enabled: false,
      floatingEnabled: true,
    });
    assert.deepEqual(initial.data.whatsappContact, { phone: '+917206202992', enabled: true, message: '' });
    assert.deepEqual(initial.data.socialLinks, [
      { platform: 'facebook', label: 'Facebook', url: 'https://www.facebook.com/kindpetsoul/', order: 0 },
    ]);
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
    draft.emergencyContact = {
      phone: '+919876543210',
      buttonLabel: 'Call for urgent help',
      supportingText: 'Call us if an animal or person needs urgent assistance.',
      enabled: true,
      floatingEnabled: false,
    };
    draft.whatsappContact = { phone: '+919876543210', enabled: true, message: 'Hello Kind Pet Soul!' };
    draft.socialLinks = [
      { platform: 'instagram', label: 'Instagram', url: 'https://www.instagram.com/example/', order: 0 },
      { platform: 'other', label: 'Volunteer updates', url: 'https://example.test/social', order: 1 },
      { platform: 'facebook', label: 'Facebook', url: 'https://www.facebook.com/example/', order: 2 },
    ];
    draft.metadata.title = 'Updated default title';
    const invalid = structuredClone(draft);
    invalid.socialLinks[0].url = 'javascript:alert(1)';
    assert.equal((await update(invalid)).response.status, 400);
    invalid.socialLinks[0].url = 'https://www.instagram.com/example/';
    invalid.socialLinks[0].platform = 'unsupported';
    assert.equal((await update(invalid)).response.status, 400);
    invalid.socialLinks[0].platform = 'instagram';
    invalid.socialLinks[1].label = ' ';
    assert.equal((await update(invalid)).response.status, 400);
    invalid.socialLinks[1].label = 'Volunteer updates';
    invalid.socialLinks[0].order = 1;
    assert.equal((await update(invalid)).response.status, 400);
    invalid.socialLinks[0].order = 0;
    invalid.contact.phone = 'invalid';
    assert.equal((await update(invalid)).response.status, 400);
    invalid.contact.phone = '+91 98765 43210';
    invalid.emergencyContact.phone = 'javascript:alert(1)';
    assert.equal((await update(invalid)).response.status, 400);
    invalid.emergencyContact.phone = '+91 (98765) 43210';
    invalid.emergencyContact.enabled = 'yes';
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
    assert.deepEqual(publicData.emergencyContact, draft.emergencyContact);
    assert.deepEqual(publicData.whatsappContact, draft.whatsappContact);
    assert.equal(publicData.metadata.title, draft.metadata.title);
    assert.deepEqual(publicData.socialLinks, draft.socialLinks);
    const edited = structuredClone(saved.data);
    edited.socialLinks = [
      { ...edited.socialLinks[2], order: 0 },
      { ...edited.socialLinks[0], url: 'https://www.instagram.com/edited/', order: 1 },
    ];
    const updated = await update(edited);
    assert.equal(updated.response.status, 200);
    assert.deepEqual((await request('/api/settings')).data.socialLinks, edited.socialLinks);
    const image = await fetch(`${base}${saved.data.branding.logo}`);
    assert.equal(image.status, 200);
    const dimensions = await sharp(Buffer.from(await image.arrayBuffer())).metadata();
    assert.equal(dimensions.width, 24);
    assert.equal(dimensions.height, 12);
    assert.equal((await update(draft)).response.status, 409);
    const replaced = await update(updated.data, png);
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
    assert.deepEqual(persisted.emergencyContact, draft.emergencyContact);
    assert.deepEqual(persisted.whatsappContact, draft.whatsappContact);
    assert.deepEqual(persisted.socialLinks, edited.socialLinks);
    await stop();
    const migrationConnection = await mongoose.createConnection(uri, { dbName, serverSelectionTimeoutMS: 5000 }).asPromise();
    try {
      await migrationConnection.collection('sitesettings').updateOne({ key: 'settings' }, {
        $set: {
          socialLinks: {
            facebook: 'https://www.facebook.com/migrated/',
            instagram: '',
            youtube: 'https://www.youtube.com/@migrated',
            linkedin: 'https://www.linkedin.com/company/migrated/',
          },
        },
      });
    } finally {
      await migrationConnection.close();
    }
    await start();
    assert.deepEqual((await request('/api/settings')).data.socialLinks, [
      { platform: 'facebook', label: 'Facebook', url: 'https://www.facebook.com/migrated/', order: 0 },
      { platform: 'youtube', label: 'YouTube', url: 'https://www.youtube.com/@migrated', order: 1 },
      { platform: 'linkedin', label: 'LinkedIn', url: 'https://www.linkedin.com/company/migrated/', order: 2 },
    ]);
    assert.equal((await request('/api/auth/logout', { method: 'POST' })).response.status, 200);
    assert.equal((await request('/api/admin/settings')).response.status, 401);
  } finally {
    await stop();
    const connection = await mongoose.createConnection(uri, { dbName, serverSelectionTimeoutMS: 5000 }).asPromise();
    try { await connection.dropDatabase(); }
    finally { await connection.close(); await rm(directory, { recursive: true, force: true }); }
  }
});
