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

import GetInvolved, {
  adminGetInvolvedContent, getInvolvedDefaults, getInvolvedImageUrls, pageKeys, publicGetInvolvedContent, validateGetInvolvedContent,
} from '../models/GetInvolved.js';
import InvolvementRequest, {
  allowedNextStatuses, canTransition, requestStatuses,
} from '../models/InvolvementRequest.js';

// A fresh random test database is used; the normal project database is never reset.
const uri = process.env.TEST_MONGODB_URI;
const origin = 'http://localhost:5173';

test('Get Involved defaults validate for all five pages and preserve existing content', () => {
  for (const type of pageKeys) {
    const content = getInvolvedDefaults[type];
    const allowed = new Set(getInvolvedImageUrls(content));
    const clean = validateGetInvolvedContent(type, content, allowed);
    assert.deepEqual(Object.keys(clean), ['banner', 'introduction', 'form', 'additional']);
    assert.ok(clean.banner.image);
    assert.ok(clean.banner.alt);
    assert.ok(clean.introduction.paragraphs.length >= 1);
    assert.ok(clean.additional.sidebar.length >= 1);
  }
  assert.equal(getInvolvedDefaults.volunteer.form.interests.length, 7);
  assert.equal(getInvolvedDefaults.volunteer.form.interests[0].id, 'animal-welfare');
  assert.ok(getInvolvedDefaults.volunteer.additional.faqs.items.length >= 2);
  assert.equal(getInvolvedDefaults['report-animal'].introduction.urgentHeading, 'Need urgent help?');
  assert.equal(getInvolvedDefaults['report-animal'].form.reportCategories.length, 4);
  assert.equal(getInvolvedDefaults['request-help'].form.assistanceTypes.length, 4);
  assert.equal(getInvolvedDefaults['request-help'].form.recipientOptions.some(item => item.id === 'someone-else'), true);
  assert.equal(getInvolvedDefaults['donate-supplies'].form.supplies.length, 12);
  assert.equal(getInvolvedDefaults['donate-supplies'].form.supplyGroups.length, 2);
  assert.ok(getInvolvedDefaults['donate-supplies'].form.units.some(item => item.id === 'kg'));
  assert.ok(getInvolvedDefaults['donate-supplies'].additional.faqs.items.length >= 2);
  assert.equal(getInvolvedDefaults['rehome-pet'].banner.title, 'Rehome Your Pet');
  assert.deepEqual(getInvolvedDefaults['rehome-pet'].form.animalTypes.map(item => item.id), ['dog', 'cat', 'other']);
  assert.deepEqual(getInvolvedDefaults['rehome-pet'].form.petGenders.map(item => item.id), ['male', 'female', 'unknown']);
  assert.equal(getInvolvedDefaults['rehome-pet'].form.vaccinations.length, 4);
  assert.ok(getInvolvedDefaults['rehome-pet'].form.consentText.includes('parent or guardian'));
});

test('Get Involved option validation enforces stable IDs, unique labels, active options and valid relationships', () => {
  const base = structuredClone(getInvolvedDefaults.volunteer);
  assert.doesNotThrow(() => validateGetInvolvedContent('volunteer', base));
  const emptyLabel = structuredClone(base);
  emptyLabel.form.interests[0].label = '   ';
  assert.throws(() => validateGetInvolvedContent('volunteer', emptyLabel), /label is required/);
  const duplicateLabel = structuredClone(base);
  duplicateLabel.form.interests[1].label = duplicateLabel.form.interests[0].label.toUpperCase();
  assert.throws(() => validateGetInvolvedContent('volunteer', duplicateLabel), /labels .* must be unique/);
  const badId = structuredClone(base);
  badId.form.interests[0].id = 'Bad ID!';
  assert.throws(() => validateGetInvolvedContent('volunteer', badId), /stable ID/);
  const duplicateId = structuredClone(base);
  duplicateId.form.interests[1].id = duplicateId.form.interests[0].id;
  assert.throws(() => validateGetInvolvedContent('volunteer', duplicateId), /IDs .* must be unique/);
  const noneActive = structuredClone(base);
  noneActive.form.availability.forEach(item => { item.active = false; });
  assert.throws(() => validateGetInvolvedContent('volunteer', noneActive), /at least one active option/);
  const renamed = structuredClone(base);
  renamed.form.interests[0].label = 'Animal rescue support';
  renamed.form.interests.reverse();
  renamed.form.interests[0].active = false;
  assert.doesNotThrow(() => validateGetInvolvedContent('volunteer', renamed));
  assert.equal(renamed.form.interests.at(-1).id, 'animal-welfare');

  const supplies = structuredClone(getInvolvedDefaults['donate-supplies']);
  supplies.form.supplies[0].groupId = 'unknown-group';
  assert.throws(() => validateGetInvolvedContent('donate-supplies', supplies), /valid category/);
  const badGroups = structuredClone(getInvolvedDefaults['donate-supplies']);
  badGroups.form.supplyGroups[0].id = 'changed';
  assert.throws(() => validateGetInvolvedContent('donate-supplies', badGroups), /fixed/);
  const noActiveSupply = structuredClone(getInvolvedDefaults['donate-supplies']);
  noActiveSupply.form.supplies.forEach(item => { item.active = false; });
  assert.throws(() => validateGetInvolvedContent('donate-supplies', noActiveSupply), /at least one active option/);
  const image = structuredClone(base);
  image.banner.image = 'https://evil.example/image.png';
  assert.throws(() => validateGetInvolvedContent('volunteer', image, new Set(getInvolvedImageUrls(getInvolvedDefaults.volunteer))), /upload control/);
});

test('Public serialization includes only active options and never exposes revision or submitted records', () => {
  const content = structuredClone(getInvolvedDefaults.volunteer);
  content.form.interests[0].active = false;
  content.form.availability[0].active = false;
  const doc = { ...content, revision: 4, updatedAt: new Date() };
  const pub = publicGetInvolvedContent(doc);
  assert.equal(pub.form.interests.some(item => item.id === 'animal-welfare'), false);
  assert.equal(pub.form.interests.every(item => !Object.hasOwn(item, 'active')), true);
  assert.equal(pub.form.availability.some(item => item.id === 'weekdays'), false);
  assert.equal(Object.hasOwn(pub, 'revision'), false);
  assert.equal(Object.hasOwn(pub, 'updatedAt'), false);
  const admin = adminGetInvolvedContent(doc);
  assert.equal(admin.revision, 4);
  assert.equal(admin.form.interests.some(item => item.id === 'animal-welfare' && item.active === false), true);

  const supplyContent = structuredClone(getInvolvedDefaults['donate-supplies']);
  supplyContent.form.supplies[0].active = false;
  supplyContent.form.supplyGroups[1].active = false;
  const supplyPub = publicGetInvolvedContent({ ...supplyContent, revision: 0 });
  assert.equal(supplyPub.form.supplies.some(item => item.id === 'animal-food'), false);
  assert.equal(supplyPub.form.supplies.some(item => item.groupId === 'human'), false);
  assert.equal(supplyPub.form.supplyGroups.some(item => item.id === 'human'), false);
  assert.equal(supplyPub.form.supplies.some(item => Object.hasOwn(item, 'active')), false);
});

test('Supply units default by item and validate admin assignments', () => {
  const content = structuredClone(getInvolvedDefaults['donate-supplies']);
  const legacy = publicGetInvolvedContent(content).form.supplies;
  assert.deepEqual(legacy.find(item => item.id === 'feeding-bowls').unitIds, ['pieces']);
  assert.ok(legacy.find(item => item.id === 'animal-food').unitIds.includes('kg'));
  const bowl = content.form.supplies.find(item => item.id === 'feeding-bowls');
  bowl.unitIds = ['pieces', 'boxes'];
  assert.deepEqual(validateGetInvolvedContent('donate-supplies', content).form.supplies.find(item => item.id === bowl.id).unitIds, ['pieces', 'boxes']);
  content.form.units.find(unit => unit.id === 'boxes').active = false;
  assert.deepEqual(publicGetInvolvedContent(content).form.supplies.find(item => item.id === bowl.id).unitIds, ['pieces']);
  bowl.unitIds = ['unknown'];
  assert.throws(() => validateGetInvolvedContent('donate-supplies', content), /Unknown unit/);
  bowl.unitIds = ['boxes'];
  assert.throws(() => validateGetInvolvedContent('donate-supplies', content), /at least one active unit/);
});

test('Status workflows validate transitions per request type', () => {
  for (const type of pageKeys) {
    const statuses = requestStatuses[type];
    assert.ok(statuses.includes('new'));
    for (const status of statuses) {
      assert.equal(canTransition(type, status, status), true);
      assert.ok(allowedNextStatuses(type, status).includes(status));
    }
    assert.equal(canTransition(type, 'new', 'not-a-status'), false);
    assert.equal(canTransition('unknown', 'new', 'new'), false);
  }
  assert.equal(canTransition('volunteer', 'new', 'accepted'), false);
  assert.equal(canTransition('volunteer', 'reviewing', 'accepted'), true);
  assert.equal(canTransition('volunteer', 'accepted', 'new'), false);
  assert.equal(canTransition('report-animal', 'in_progress', 'resolved'), true);
  assert.equal(canTransition('report-animal', 'new', 'resolved'), false);
  assert.equal(canTransition('request-help', 'reviewing', 'completed'), true);
  assert.equal(canTransition('request-help', 'new', 'completed'), false);
  assert.equal(canTransition('donate-supplies', 'scheduled', 'received'), true);
  assert.equal(canTransition('donate-supplies', 'received', 'cancelled'), false);
});

test('InvolvementRequest schema validates type-specific fields and safeguards without a database', async () => {
  const common = {
    requestId: randomUUID(), reference: `VA-20261218-${randomUUID().slice(0, 6).toUpperCase()}`,
    name: 'Test User', phone: '9876543210', locality: 'Rohtak', status: 'new',
    statusHistory: [{ status: 'new', changedAt: new Date(), changedBy: 'Website submission' }], revision: 0,
  };
  const volunteer = new InvolvementRequest({
    ...common, type: 'volunteer',
    interests: [{ id: 'animal-welfare', label: 'Animal welfare' }],
    availabilityId: 'weekends', availabilityLabel: 'Weekends',
    ageGroupId: 'under-18', ageGroupLabel: 'Under 18', guardianConsent: true,
  });
  await volunteer.validate();
  assert.equal(volunteer.status, 'new');
  await assert.rejects(new InvolvementRequest({
    ...common, requestId: randomUUID(), type: 'volunteer',
    interests: [{ id: 'animal-welfare', label: 'Animal welfare' }],
    availabilityId: 'weekends', availabilityLabel: 'Weekends',
    ageGroupId: 'under-18', ageGroupLabel: 'Under 18', guardianConsent: false,
  }).validate(), /Guardian consent/);
  await assert.rejects(new InvolvementRequest({ ...common, requestId: randomUUID(), type: 'volunteer', status: 'approved' }).validate(), /Invalid request status/);

  const report = new InvolvementRequest({
    ...common, reference: `AR-20261218-ABC123`, type: 'report-animal',
    animalTypeId: 'dog', animalTypeLabel: 'Dog', reportCategoryId: 'injured-unwell', reportCategoryLabel: 'Injured or unwell animal',
    animalCount: 1, description: 'Injured dog near the market.', photoFilename: `${randomUUID()}.webp`,
  });
  await report.validate();
  await assert.rejects(new InvolvementRequest({
    ...common, requestId: randomUUID(), type: 'report-animal',
    animalTypeId: 'dog', animalTypeLabel: 'Dog', reportCategoryId: 'injured-unwell', reportCategoryLabel: 'Injured or unwell animal',
    description: 'short',
  }).validate(), /Describe the situation/);

  const help = new InvolvementRequest({
    ...common, reference: `HR-20261218-ABC123`, type: 'request-help',
    assistanceTypes: [{ id: 'food-assistance', label: 'Food assistance' }],
    recipientId: 'someone-else', recipientLabel: 'Someone else', permissionConfirmed: true,
    beneficiaryId: '2-4-people', beneficiaryLabel: '2–4 people',
    urgencyId: 'flexible', urgencyLabel: 'Flexible', description: 'Family needs essential food support.',
  });
  await help.validate();
  await assert.rejects(new InvolvementRequest({
    ...common, requestId: randomUUID(), type: 'request-help',
    assistanceTypes: [{ id: 'food-assistance', label: 'Food assistance' }],
    recipientId: 'someone-else', recipientLabel: 'Someone else', permissionConfirmed: false,
    beneficiaryId: '2-4-people', beneficiaryLabel: '2–4 people',
    urgencyId: 'flexible', urgencyLabel: 'Flexible', description: 'Family needs essential food support.',
  }).validate(), /Permission confirmation/);

  const supplies = new InvolvementRequest({
    ...common, reference: `SC-20261218-ABC123`, type: 'donate-supplies',
    items: [{ itemId: 'animal-food', itemLabel: 'Animal food', groupId: 'animal', groupLabel: 'Animal welfare', unitId: 'kg', unitLabel: 'kg', quantity: 5 }],
    handoverId: 'drop-off', handoverLabel: 'Drop-off by arrangement',
  });
  await supplies.validate();
  await assert.rejects(new InvolvementRequest({
    ...common, requestId: randomUUID(), type: 'donate-supplies', items: [], handoverId: 'drop-off', handoverLabel: 'Drop-off by arrangement',
  }).validate(), /at least one supply item/);
});

async function freePort() {
  const server = net.createServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address();
  await new Promise(resolve => server.close(resolve));
  return port;
}

test('Get Involved APIs: content, submissions, options, photos, workflows, CSV and access control', { skip: !uri, timeout: 240000 }, async () => {
  const { default: mongoose } = await import('mongoose');
  const dbName = `kps_t_${randomUUID().replaceAll('-', '').slice(0, 24)}`;
  const directory = await mkdtemp(path.join(tmpdir(), 'kps-get-involved-test-'));
  const port = await freePort();
  const base = `http://127.0.0.1:${port}`;
  const email = 'owner@example.test';
  const password = `Test-${randomUUID()}`;
  let child;
  let log = '';
  let cookie = '';
  let seedConnection = null;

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
  const editable = data => { const copy = structuredClone(data); delete copy.updatedAt; return copy; };
  const png = () => sharp({ create: { width: 24, height: 24, channels: 3, background: { r: 20, g: 100, b: 60 } } }).png().toBuffer();

  const baseVolunteer = {
    fullName: 'Asha Kumar', phone: '+91 98765 43210', email: 'asha@example.test', locality: 'Rohtak',
    interests: ['animal-welfare'], ageGroupId: 'adult', guardianConsent: false, availabilityId: 'weekends',
    experience: 'Helped at a local feeding drive.', consent: true, requestId: randomUUID(), website: '',
  };
  const baseReport = {
    fullName: 'Ravi Sharma', phone: '9876543210', locality: 'Sector 4, Rohtak', animalTypeId: 'dog', otherAnimal: '',
    reportCategoryId: 'injured-unwell', animalCount: '1', landmark: 'Near the park', locationDetails: 'https://maps.example/place',
    description: 'An injured dog is resting near the market entrance.', consent: true, requestId: randomUUID(), website: '',
  };
  const baseHelp = {
    fullName: 'Meena Devi', phone: '9123456780', email: 'meena@example.test', locality: 'Rohtak',
    assistanceTypes: ['food-assistance'], recipientId: 'myself', permissionConfirmed: false,
    beneficiaryId: '2-4-people', urgencyId: 'flexible', description: 'We need food support for our family this month.',
    consent: true, requestId: randomUUID(), website: '',
  };
  const baseSupplies = {
    fullName: 'Sunil Verma', phone: '9234567890', email: 'sunil@example.test', locality: 'Rohtak',
    items: [{ itemId: 'animal-food', unitId: 'kg', quantity: 5 }, { itemId: 'dry-groceries', unitId: 'packets', quantity: 3 }],
    handoverId: 'drop-off', supplyNotes: 'Sealed and unexpired items.', consent: true, requestId: randomUUID(), website: '',
  };

  try {
    await start();

    // ---------- Unauthorized access and initial public content ----------
    for (const type of pageKeys) {
      assert.equal((await request(`/api/admin/get-involved/${type}`)).response.status, 401);
      assert.equal((await json(`/api/admin/get-involved/${type}`, 'PUT', {})).response.status, 401);
      assert.equal((await request(`/api/admin/get-involved/${type}/requests`)).response.status, 401);
      assert.equal((await request(`/api/admin/get-involved/${type}/requests/export?scope=all`)).response.status, 401);
      assert.equal((await json(`/api/admin/get-involved/${type}/requests/000000000000000000000000`, 'PATCH', {})).response.status, 401);
      assert.equal((await json(`/api/admin/get-involved/${type}/requests/000000000000000000000000`, 'DELETE', {})).response.status, 401);
      const pub = await request(`/api/get-involved/${type}`);
      assert.equal(pub.response.status, 200);
      assert.equal(Object.hasOwn(pub.data, 'revision'), false);
      assert.equal(pub.data.form.interests ? Object.hasOwn(pub.data.form.interests[0], 'active') : false, false);
    }
    assert.equal((await request('/api/get-involved/unknown')).response.status, 404);
    assert.equal((await request('/api/admin/get-involved/photos/not-a-file.webp')).response.status, 401);
    const publicVolunteer = await request('/api/get-involved/volunteer');
    assert.equal(publicVolunteer.data.introduction.heading, 'Kindness begins with you.');
    assert.equal(publicVolunteer.data.form.interests.some(item => item.id === 'animal-welfare'), true);
    assert.equal(JSON.stringify(publicVolunteer.data).includes('requestId'), false);

    const login = await json('/api/auth/login', 'POST', { email, password });
    assert.equal(login.response.status, 200, JSON.stringify(login.data));
    cookie = login.response.headers.get('set-cookie').split(';')[0];

    // ---------- Content editing, option changes and historical snapshots ----------
    const adminVolunteer = await request('/api/admin/get-involved/volunteer');
    assert.equal(adminVolunteer.response.status, 200);
    assert.equal(adminVolunteer.data.revision, 0);
    assert.equal(adminVolunteer.data.form.interests.every(item => typeof item.active === 'boolean'), true);
    const edited = editable(adminVolunteer.data);
    edited.introduction.heading = 'Give your time.';
    edited.form.interests = edited.form.interests.filter(item => item.id !== 'digital-support');
    edited.form.interests.find(item => item.id === 'animal-welfare').label = 'Animal care and rescue';
    edited.form.interests.reverse();
    edited.form.interests.push({ id: 'event-support', label: 'Event support', active: true });
    edited.form.availability[0].active = false;
    const savedContent = await json('/api/admin/get-involved/volunteer', 'PUT', edited);
    assert.equal(savedContent.response.status, 200, JSON.stringify(savedContent.data));
    assert.equal(savedContent.data.revision, 1);
    assert.equal((await json('/api/admin/get-involved/volunteer', 'PUT', edited)).response.status, 409);
    const duplicateContent = editable(savedContent.data);
    duplicateContent.revision = 1;
    duplicateContent.form.interests.push({ id: 'another-duplicate', label: 'Animal care and rescue', active: true });
    assert.equal((await json('/api/admin/get-involved/volunteer', 'PUT', duplicateContent)).response.status, 400);
    const refreshed = await request('/api/get-involved/volunteer');
    assert.equal(refreshed.data.introduction.heading, 'Give your time.');
    assert.equal(refreshed.data.form.interests.some(item => item.id === 'digital-support'), false);
    assert.equal(refreshed.data.form.availability.some(item => item.id === 'weekdays'), false);
    assert.equal(refreshed.data.form.interests.at(-1).id, 'event-support');
    assert.equal(refreshed.data.form.interests[0].id, 'not-sure-yet');
    assert.equal(refreshed.data.form.interests.some(item => Object.hasOwn(item, 'active')), false);
    const reportMeta = await request('/api/admin/get-involved/report-animal');
    const editedMeta = editable(reportMeta.data);
    editedMeta.banner.image = 'https://evil.example/banner.png';
    assert.equal((await json('/api/admin/get-involved/report-animal', 'PUT', editedMeta)).response.status, 400);

    // Submit before removing an option, then retry after removal.
    const digitalBody = { ...baseVolunteer, requestId: randomUUID(), interests: ['digital-support'] };
    const beforeRemoval = await json('/api/get-involved/volunteer/requests', 'POST', { ...digitalBody, interests: ['animal-welfare'] });
    assert.equal(beforeRemoval.response.status, 201, JSON.stringify(beforeRemoval.data));
    assert.match(beforeRemoval.data.reference, /^VA-\d{8}-[A-F0-9]{6}$/);
    const snapshotRecord = (await request('/api/admin/get-involved/volunteer/requests?q=' + encodeURIComponent(beforeRemoval.data.reference))).data.items[0];
    const detailSnapshot = await request(`/api/admin/get-involved/volunteer/requests/${snapshotRecord._id}`);
    assert.equal(detailSnapshot.data.interests[0].label, 'Animal care and rescue');
    // Removing an option before retry: retry uses the same ID even though the option is gone.
    const removedOptionBody = { ...baseVolunteer, requestId: randomUUID(), interests: ['event-support'] };
    const removedFirst = await json('/api/get-involved/volunteer/requests', 'POST', removedOptionBody);
    assert.equal(removedFirst.response.status, 201, JSON.stringify(removedFirst.data));
    const removeAgain = editable(savedContent.data);
    removeAgain.revision = 1;
    removeAgain.form.interests = removeAgain.form.interests.filter(item => item.id !== 'event-support');
    const removeSaved = await json('/api/admin/get-involved/volunteer', 'PUT', removeAgain);
    assert.equal(removeSaved.response.status, 200, JSON.stringify(removeSaved.data));
    const retryAccepted = await json('/api/get-involved/volunteer/requests', 'POST', removedOptionBody);
    assert.equal(retryAccepted.response.status, 201, JSON.stringify(retryAccepted.data));
    assert.equal(retryAccepted.data.reference, removedFirst.data.reference);
    const newWithRemovedOption = await json('/api/get-involved/volunteer/requests', 'POST', { ...removedOptionBody, requestId: randomUUID() });
    assert.equal(newWithRemovedOption.response.status, 400);
    assert.ok(newWithRemovedOption.data.errors.interests);

    // ---------- Public validation and successful submissions ----------
    await stop(); await start(); // reset the in-memory submission rate limiter
    const invalidVolunteer = [
      [{ fullName: '' }, 'fullName'],
      [{ phone: '12345' }, 'phone'],
      [{ email: 'bad-email' }, 'email'],
      [{ interests: [] }, 'interests'],
      [{ interests: ['not-sure-yet', 'animal-welfare'] }, 'interests'],
      [{ ageGroupId: 'under-18', guardianConsent: false }, 'guardianConsent'],
      [{ availabilityId: 'weekdays' }, 'availabilityId'],
      [{ consent: false }, 'consent'],
    ];
    for (const [overrides, field] of invalidVolunteer) {
      const result = await json('/api/get-involved/volunteer/requests', 'POST', { ...baseVolunteer, requestId: randomUUID(), ...overrides });
      assert.equal(result.response.status, 400, JSON.stringify(result.data));
      assert.ok(result.data.errors[field], `Expected error for ${field}`);
    }
    assert.equal((await json('/api/get-involved/volunteer/requests', 'POST', { ...baseVolunteer, requestId: randomUUID(), extra: 'x' })).response.status, 400);
    assert.equal((await json('/api/get-involved/volunteer/requests', 'POST', { ...baseVolunteer, requestId: 'not-a-uuid' })).response.status, 400);
    await stop(); await start();
    const minor = await json('/api/get-involved/volunteer/requests', 'POST', {
      ...baseVolunteer, requestId: randomUUID(), fullName: 'Minor Volunteer', ageGroupId: 'under-18', guardianConsent: true,
    });
    assert.equal(minor.response.status, 201, JSON.stringify(minor.data));
    const minorRecord = (await request('/api/admin/get-involved/volunteer/requests?q=' + encodeURIComponent(minor.data.reference))).data.items[0];
    const minorDetail = await request(`/api/admin/get-involved/volunteer/requests/${minorRecord._id}`);
    assert.equal(minorDetail.data.ageGroupId, 'under-18');
    assert.equal(minorDetail.data.guardianConsent, true);
    assert.equal(minorDetail.data.status, 'new');
    const honeypot = await json('/api/get-involved/volunteer/requests', 'POST', { ...baseVolunteer, requestId: randomUUID(), website: 'spam.test' });
    assert.equal(honeypot.response.status, 201);
    assert.equal(honeypot.data.reference, undefined);

    await stop(); await start();
    const savedReport = await json('/api/get-involved/report-animal/requests', 'POST', baseReport);
    assert.equal(savedReport.response.status, 201, JSON.stringify(savedReport.data));
    assert.match(savedReport.data.reference, /^AR-\d{8}-[A-F0-9]{6}$/);
    assert.equal((await json('/api/get-involved/report-animal/requests', 'POST', { ...baseReport, requestId: randomUUID(), animalTypeId: 'other', otherAnimal: '' })).response.status, 400);
    assert.equal((await json('/api/get-involved/report-animal/requests', 'POST', { ...baseReport, requestId: randomUUID(), animalCount: '0' })).response.status, 400);
    assert.equal((await json('/api/get-involved/report-animal/requests', 'POST', { ...baseReport, requestId: randomUUID(), phone: '12345' })).response.status, 400);
    const savedHelp = await json('/api/get-involved/request-help/requests', 'POST', baseHelp);
    assert.equal(savedHelp.response.status, 201, JSON.stringify(savedHelp.data));
    assert.match(savedHelp.data.reference, /^HR-\d{8}-[A-F0-9]{6}$/);
    assert.equal((await json('/api/get-involved/request-help/requests', 'POST', { ...baseHelp, requestId: randomUUID(), recipientId: 'someone-else', permissionConfirmed: false })).response.status, 400);
    const helpForOther = await json('/api/get-involved/request-help/requests', 'POST', { ...baseHelp, requestId: randomUUID(), recipientId: 'someone-else', permissionConfirmed: true });
    assert.equal(helpForOther.response.status, 201, JSON.stringify(helpForOther.data));
    await stop(); await start();
    const savedSupplies = await json('/api/get-involved/donate-supplies/requests', 'POST', baseSupplies);
    assert.equal(savedSupplies.response.status, 201, JSON.stringify(savedSupplies.data));
    assert.match(savedSupplies.data.reference, /^SC-\d{8}-[A-F0-9]{6}$/);
    assert.equal((await json('/api/get-involved/donate-supplies/requests', 'POST', { ...baseSupplies, requestId: randomUUID(), items: [] })).response.status, 400);
    assert.equal((await json('/api/get-involved/donate-supplies/requests', 'POST', { ...baseSupplies, requestId: randomUUID(), items: [{ itemId: 'animal-food', unitId: 'kg', quantity: 0 }] })).response.status, 400);
    assert.equal((await json('/api/get-involved/donate-supplies/requests', 'POST', { ...baseSupplies, requestId: randomUUID(), items: [{ itemId: 'animal-food', unitId: 'unknown', quantity: 1 }] })).response.status, 400);
    assert.equal((await json('/api/get-involved/donate-supplies/requests', 'POST', { ...baseSupplies, requestId: randomUUID(), items: [{ itemId: 'feeding-bowls', unitId: 'kg', quantity: 1 }] })).response.status, 400);

    // Human rescue has independent content and request records; real MongoDB coverage.
    await stop(); await start();
    const humanBody = {
      fullName: 'Human Test Reporter', phone: '9876543210', locality: 'Test locality',
      reportCategoryId: 'road-accident', description: 'Synthetic human rescue report for testing.',
      consent: true, requestId: randomUUID(), website: '',
    };
    const humanSubmission = await json('/api/get-involved/report-human/requests', 'POST', humanBody);
    assert.equal(humanSubmission.response.status, 201, humanSubmission.text);
    assert.match(humanSubmission.data.reference, /^HRES-/);
    const animalBeforeHumanEdit = (await request('/api/admin/get-involved/report-animal')).data;
    const humanEdit = editable((await request('/api/admin/get-involved/report-human')).data);
    humanEdit.form.reportCategories = humanEdit.form.reportCategories.filter(option => option.id !== 'road-accident');
    humanEdit.form.reportCategories.unshift({ id: 'community-rescue', label: 'Community rescue', active: true });
    const humanSaved = await json('/api/admin/get-involved/report-human', 'PUT', humanEdit);
    assert.equal(humanSaved.response.status, 200, humanSaved.text);
    assert.deepEqual((await request('/api/admin/get-involved/report-animal')).data, animalBeforeHumanEdit);
    const humanList = (await request('/api/admin/get-involved/report-human/requests')).data;
    const humanRow = humanList.items.find(item => item.reference === humanSubmission.data.reference);
    assert.ok(humanRow);
    assert.equal(humanRow.reportCategoryLabel, 'Road accident');
    for (const key of ['name', 'phone', 'locality', 'description', 'locationDetails', 'notes']) assert.equal(Object.hasOwn(humanRow, key), false);
    assert.equal((await request('/api/admin/get-involved/report-animal/requests/' + humanRow._id)).response.status, 404);
    assert.equal((await json('/api/admin/get-involved/report-animal/requests/' + humanRow._id, 'DELETE', { revision: 0 })).response.status, 404);
    const humanDetail = (await request('/api/admin/get-involved/report-human/requests/' + humanRow._id)).data;
    assert.equal(humanDetail.name, humanBody.fullName);
    assert.equal((await json('/api/get-involved/report-human/requests', 'POST', humanBody)).data.reference, humanSubmission.data.reference);
    assert.equal((await json('/api/get-involved/report-human/requests', 'POST', { ...humanBody, requestId: randomUUID() })).response.status, 400);
    await stop(); await start();
    const persistedHuman = (await request('/api/get-involved/report-human')).data;
    assert.equal(persistedHuman.form.reportCategories[0].id, 'community-rescue');
    const persistedReport = (await request('/api/admin/get-involved/report-human/requests/' + humanRow._id)).data;
    assert.equal(persistedReport.reportCategoryLabel, 'Road accident');
    const humanCsv = await request('/api/admin/get-involved/report-human/requests/export?scope=all');
    assert.ok(humanCsv.text.includes(humanSubmission.data.reference));
    assert.ok(!humanCsv.text.includes(humanBody.fullName));
    assert.ok(!humanCsv.text.includes(savedReport.data.reference));

    // Historical supply labels survive admin category/item changes.
    const suppliesAdmin = await request('/api/admin/get-involved/donate-supplies');
    const suppliesEdit = editable(suppliesAdmin.data);
    suppliesEdit.form.supplies.find(item => item.id === 'animal-food').label = 'Packaged pet food';
    suppliesEdit.form.units.find(item => item.id === 'kg').label = 'kilograms';
    suppliesEdit.form.supplyGroups.find(group => group.id === 'animal').label = 'Animal care supplies';
    const suppliesSaved = await json('/api/admin/get-involved/donate-supplies', 'PUT', suppliesEdit);
    assert.equal(suppliesSaved.response.status, 200, JSON.stringify(suppliesSaved.data));
    const supplyRow = (await request('/api/admin/get-involved/donate-supplies/requests?q=' + encodeURIComponent(savedSupplies.data.reference))).data.items[0];
    const supplyDetail = await request(`/api/admin/get-involved/donate-supplies/requests/${supplyRow._id}`);
    assert.equal(supplyDetail.data.items[0].itemLabel, 'Animal food');
    assert.equal(supplyDetail.data.items[0].unitLabel, 'kg');
    assert.equal(supplyDetail.data.items[0].groupLabel, 'Animal welfare');
    assert.equal(JSON.stringify((await request('/api/admin/get-involved/donate-supplies/requests')).data.items).includes('Packaged pet food'), false);

    // ---------- Private photo upload, auth and cleanup ----------
    await stop(); await start();
    const photoForm = new FormData();
    Object.entries(baseReport).forEach(([key, value]) => photoForm.append(key, String(value)));
    photoForm.set('requestId', randomUUID());
    photoForm.append('photo', new Blob([await png()], { type: 'image/png' }), 'report.png');
    const withPhoto = await request('/api/get-involved/report-animal/requests', { method: 'POST', body: photoForm });
    assert.equal(withPhoto.response.status, 201, JSON.stringify(withPhoto.data));
    const photoRow = (await request('/api/admin/get-involved/report-animal/requests?q=' + encodeURIComponent(withPhoto.data.reference))).data.items[0];
    const photoDetail = await request(`/api/admin/get-involved/report-animal/requests/${photoRow._id}`);
    assert.ok(photoDetail.data.photoFilename);
    assert.match(photoDetail.data.photoFilename, /^[a-f0-9-]{36}\.webp$/);
    const photoUrl = `/api/admin/get-involved/photos/${photoDetail.data.photoFilename}`;
    const photoResponse = await fetch(`${base}${photoUrl}`, { headers: { cookie } });
    assert.equal(photoResponse.status, 200);
    assert.match(photoResponse.headers.get('content-type'), /image\/webp/);
    assert.equal((await fetch(`${base}${photoUrl}`, { headers: { origin } })).status, 401);
    assert.equal((await fetch(`${base}/uploads/private-involvement/${photoDetail.data.photoFilename}`)).status, 404);
    const privateFiles = await readdir(path.join(directory, 'private-involvement'));
    assert.deepEqual(privateFiles, [photoDetail.data.photoFilename]);
    // Invalid photo content is rejected and leaves no orphaned file.
    const badForm = new FormData();
    Object.entries(baseReport).forEach(([key, value]) => badForm.append(key, String(value)));
    badForm.set('requestId', randomUUID());
    badForm.append('photo', new Blob([Buffer.from('not an image')], { type: 'image/png' }), 'evil.png');
    const badPhoto = await request('/api/get-involved/report-animal/requests', { method: 'POST', body: badForm });
    assert.equal(badPhoto.response.status, 400);
    assert.ok(badPhoto.data.errors.photo);
    assert.deepEqual(await readdir(path.join(directory, 'private-involvement')), [photoDetail.data.photoFilename]);
    // Deleting the record removes its private photograph.
    assert.equal((await json(`/api/admin/get-involved/report-animal/requests/${photoRow._id}`, 'DELETE', { revision: 0 })).response.status, 200);
    assert.deepEqual(await readdir(path.join(directory, 'private-involvement')), []);

    // Three human rescue photos persist across restart, stay private and are
    // cleaned up on deletion. The previous test covers legacy single uploads.
    const humanPhotos = new FormData();
    Object.entries({ ...humanBody, requestId: randomUUID(), reportCategoryId: 'community-rescue' }).forEach(([key, value]) => humanPhotos.append(key, String(value)));
    for (let i = 0; i < 3; i++) humanPhotos.append('photo', new Blob([await png()], { type: 'image/png' }), `location-${i}.png`);
    const humanPhotoSubmit = await request('/api/get-involved/report-human/requests', { method: 'POST', body: humanPhotos });
    assert.equal(humanPhotoSubmit.response.status, 201, humanPhotoSubmit.text);
    await stop(); await start();
    const humanPhotoRow = (await request('/api/admin/get-involved/report-human/requests?q=' + encodeURIComponent(humanPhotoSubmit.data.reference))).data.items[0];
    assert.equal(Object.hasOwn(humanPhotoRow, 'photoFilenames'), false);
    const humanPhotoDetail = (await request('/api/admin/get-involved/report-human/requests/' + humanPhotoRow._id)).data;
    assert.equal(humanPhotoDetail.photoFilenames.length, 3);
    assert.equal(humanPhotoDetail.photoFilename, humanPhotoDetail.photoFilenames[0]);
    for (const filename of humanPhotoDetail.photoFilenames) {
      const url = '/api/admin/get-involved/photos/' + filename;
      assert.equal((await fetch(base + url)).status, 401);
      assert.equal((await fetch(base + url, { headers: { cookie } })).status, 200);
      assert.equal((await fetch(base + '/uploads/private-involvement/' + filename)).status, 404);
    }
    assert.equal((await json('/api/admin/get-involved/report-human/requests/' + humanPhotoRow._id, 'DELETE', { revision: 0 })).response.status, 200);
    assert.deepEqual(await readdir(path.join(directory, 'private-involvement')), []);

    // ---------- Admin list filters, IST boundaries, workflows, notes, archive and delete ----------
    const connection = await mongoose.createConnection(uri, { dbName, serverSelectionTimeoutMS: 5000 }).asPromise();
    seedConnection = connection;
    const SeedRequest = connection.model('InvolvementRequest', InvolvementRequest.schema);
    const boundaryDocs = await SeedRequest.insertMany([
      { type: 'report-animal', requestId: randomUUID(), reference: 'AR-IST-END', name: 'IST End', phone: '9111111111', locality: 'Rohtak', status: 'new', statusHistory: [{ status: 'new', changedAt: new Date(), changedBy: 'Website submission' }], revision: 0, animalTypeId: 'dog', animalTypeLabel: 'Dog', reportCategoryId: 'injured-unwell', reportCategoryLabel: 'Injured or unwell animal', animalCount: 1, description: 'Boundary end of day report.', archived: false, createdAt: new Date('2026-01-05T18:29:59.999Z'), updatedAt: new Date('2026-01-05T18:29:59.999Z') },
      { type: 'report-animal', requestId: randomUUID(), reference: 'AR-IST-NEXT', name: 'IST Next', phone: '9222222222', locality: 'Rohtak', status: 'new', statusHistory: [{ status: 'new', changedAt: new Date(), changedBy: 'Website submission' }], revision: 0, animalTypeId: 'cat', animalTypeLabel: 'Cat', reportCategoryId: 'in-distress', reportCategoryLabel: 'Animal in distress', animalCount: 1, description: 'Boundary next day report.', archived: false, createdAt: new Date('2026-01-05T18:30:00.000Z'), updatedAt: new Date('2026-01-05T18:30:00.000Z') },
    ]);
    const istEnd = await request('/api/admin/get-involved/report-animal/requests?q=AR-IST&from=2026-01-05&to=2026-01-05');
    assert.deepEqual(istEnd.data.items.map(item => item.reference), ['AR-IST-END']);
    const istNext = await request('/api/admin/get-involved/report-animal/requests?q=AR-IST&from=2026-01-06&to=2026-01-06');
    assert.deepEqual(istNext.data.items.map(item => item.reference), ['AR-IST-NEXT']);
    await SeedRequest.deleteMany({ _id: { $in: boundaryDocs.map(doc => doc._id) } });

    const volunteerList = await request('/api/admin/get-involved/volunteer/requests');
    assert.equal(volunteerList.response.status, 200);
    assert.ok(volunteerList.data.counts.total >= 1);
    assert.equal(volunteerList.data.statuses[0], 'new');
    assert.equal(volunteerList.data.statusLabels.new, 'New');
    assert.equal(volunteerList.data.categories.some(item => item.id === 'animal-welfare'), true);
    const searchByPhone = await request('/api/admin/get-involved/volunteer/requests?q=9876543210');
    assert.ok(searchByPhone.data.total >= 1);
    const categoryFilter = await request('/api/admin/get-involved/volunteer/requests?category=animal-welfare');
    assert.ok(categoryFilter.data.total >= 1);
    assert.equal((await request('/api/admin/get-involved/volunteer/requests?from=2026-01-09&to=2026-01-02')).response.status, 400);
    assert.equal((await request('/api/admin/get-involved/volunteer/requests?status=bogus')).response.status, 400);
    assert.equal((await request('/api/admin/get-involved/volunteer/requests?category=Bad!')).response.status, 400);

    const minorId = minorDetail.data._id;
    const stale = await json(`/api/admin/get-involved/volunteer/requests/${minorId}`, 'PATCH', { status: 'reviewing', revision: 99 });
    assert.equal(stale.response.status, 409);
    const invalidTransition = await json(`/api/admin/get-involved/volunteer/requests/${minorId}`, 'PATCH', { status: 'accepted', revision: 0 });
    assert.equal(invalidTransition.response.status, 400);
    const reviewing = await json(`/api/admin/get-involved/volunteer/requests/${minorId}`, 'PATCH', { status: 'reviewing', notes: 'Initial review complete.', revision: 0 });
    assert.equal(reviewing.response.status, 200, JSON.stringify(reviewing.data));
    assert.equal(reviewing.data.revision, 1);
    assert.equal(reviewing.data.statusHistory.at(-1).status, 'reviewing');
    assert.equal(reviewing.data.statusHistory.at(-1).changedBy, email);
    assert.equal(reviewing.data.notes, 'Initial review complete.');
    assert.equal(reviewing.data.allowedStatuses.includes('accepted'), true);
    const accepted = await json(`/api/admin/get-involved/volunteer/requests/${minorId}`, 'PATCH', { status: 'accepted', revision: 1 });
    assert.equal(accepted.response.status, 200);
    assert.equal(accepted.data.statusHistory.length, 3);
    assert.equal((await json(`/api/admin/get-involved/volunteer/requests/${minorId}`, 'PATCH', { notes: 'x'.repeat(5001), revision: 2 })).response.status, 400);
    const archived = await json(`/api/admin/get-involved/volunteer/requests/${minorId}`, 'PATCH', { archived: true, revision: 2 });
    assert.equal(archived.response.status, 200);
    assert.equal(archived.data.archived, true);
    assert.equal((await request('/api/admin/get-involved/volunteer/requests?q=' + encodeURIComponent(minor.data.reference))).data.total, 0);
    assert.equal((await request('/api/admin/get-involved/volunteer/requests?archived=true&q=' + encodeURIComponent(minor.data.reference))).data.total, 1);
    const restored = await json(`/api/admin/get-involved/volunteer/requests/${minorId}`, 'PATCH', { archived: false, revision: 3 });
    assert.equal(restored.response.status, 200);
    assert.equal(restored.data.archived, false);

    const deletable = await json('/api/get-involved/volunteer/requests', 'POST', { ...baseVolunteer, requestId: randomUUID(), fullName: '=HYPERLINK("http://evil","x")' });
    assert.equal(deletable.response.status, 201);
    const deletingRow = (await request('/api/admin/get-involved/volunteer/requests?q=' + encodeURIComponent(deletable.data.reference))).data.items[0];
    assert.equal((await request(`/api/admin/get-involved/volunteer/requests/${deletingRow._id}`, { method: 'DELETE', headers: { origin, 'content-type': 'application/json' }, body: JSON.stringify({ revision: 99 }) })).response.status, 409);
    assert.equal((await json(`/api/admin/get-involved/volunteer/requests/${deletingRow._id}`, 'DELETE', { revision: 0 })).response.status, 200);
    assert.equal((await request(`/api/admin/get-involved/volunteer/requests/${deletingRow._id}`)).response.status, 404);

    // ---------- CSV exports: scopes, headers, injection protection, privacy and limits ----------
    const exportMeta = async url => {
      const response = await fetch(`${base}${url}`, { headers: { origin, cookie } });
      const buffer = Buffer.from(await response.arrayBuffer());
      return { response, text: buffer.toString('utf8') };
    };
    for (const type of pageKeys) {
      const all = await exportMeta(`/api/admin/get-involved/${type}/requests/export?scope=all`);
      assert.equal(all.response.status, 200);
      assert.match(all.response.headers.get('content-type'), /^text\/csv; charset=utf-8/i);
      assert.equal(all.text.charCodeAt(0), 0xFEFF);
      const header = all.text.replace('\uFEFF', '').split('\r\n')[0];
      assert.ok(header.includes('"Archived"'));
      assert.ok(header.includes('"Status"'));
      assert.ok(header.includes('"Received Date"'));
      assert.equal(header.includes('Notes'), false);
    }
    const volunteerExport = await exportMeta('/api/admin/get-involved/volunteer/requests/export?scope=all');
    assert.ok(volunteerExport.text.includes('"Initial review complete."') === false);
    assert.ok(volunteerExport.text.includes('="9876543210"'));
    assert.ok(volunteerExport.text.includes('"Animal care and rescue"'));
    const archivedExport = await exportMeta('/api/admin/get-involved/volunteer/requests/export?scope=filtered&status=accepted');
    assert.ok(archivedExport.text.includes('"Accepted"'));
    const supplyExport = await exportMeta('/api/admin/get-involved/donate-supplies/requests/export?scope=all');
    assert.ok(supplyExport.text.includes('Animal food — 5 kg'));
    assert.ok(supplyExport.text.includes('Dry groceries — 3 packets'));
    assert.ok(supplyExport.text.includes('Animal welfare'));
    const reportExport = await exportMeta('/api/admin/get-involved/report-animal/requests/export?scope=all');
    assert.ok(reportExport.text.includes('AR-'));
    assert.ok(reportExport.text.includes('"Injured or unwell animal"'));
    const selectedIds = [snapshotRecord._id].join(',');
    const selectedExport = await exportMeta(`/api/admin/get-involved/volunteer/requests/export?scope=selected&ids=${selectedIds}`);
    assert.equal(selectedExport.response.status, 200);
    assert.ok(selectedExport.text.includes(beforeRemoval.data.reference));
    assert.equal(selectedExport.text.replace('\uFEFF', '').trim().split('\r\n').length, 2);
    const rangeExport = await exportMeta('/api/admin/get-involved/volunteer/requests/export?scope=range&from=2020-01-01&to=2030-01-01');
    assert.equal(rangeExport.response.status, 200);
    assert.equal((await request('/api/admin/get-involved/volunteer/requests/export?scope=range')).response.status, 400);
    const tooManyIds = Array.from({ length: 501 }, (_, index) => `${'a'.repeat(20)}${String(index).padStart(4, '0')}`).join(',');
    const tooMany = await request(`/api/admin/get-involved/volunteer/requests/export?scope=selected&ids=${tooManyIds}`);
    assert.equal(tooMany.response.status, 400);
    assert.match(tooMany.data.message, /500/);
  } finally {
    if (seedConnection) await seedConnection.close().catch(() => {});
    await stop();
    const { default: cleanupMongoose } = await import('mongoose');
    const cleanup = await cleanupMongoose.createConnection(uri, { dbName, serverSelectionTimeoutMS: 5000 }).asPromise();
    await cleanup.dropDatabase().catch(() => {});
    await cleanup.close().catch(() => {});
    await rm(directory, { recursive: true, force: true });
  }
});
