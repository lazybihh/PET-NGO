import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { access, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import net from 'node:net';
import { once } from 'node:events';

import Contact, { ContactEnquiry, contactDefaults } from '../models/Contact.js';
import { policyDefaults, publicPolicyContent, adminPolicyContent, validatePolicyContent } from '../models/Policies.js';
import { csvText, csvPhone, csvRow } from '../routes/contactRoutes.js';

// A fresh random test database is used; the normal project database is never reset.
const uri = process.env.TEST_MONGODB_URI;
const origin = 'http://localhost:5173';

test('CSV helpers: formula injection prefixes, whitespace, Unicode variants, quotes and phone text', () => {
  assert.equal(csvText('=HYPERLINK("http://evil","x")'), '"\'=HYPERLINK(""http://evil"",""x"")"');
  assert.equal(csvText('+SUM(1,2)'), '"\'+SUM(1,2)"');
  assert.equal(csvText('-1+1'), '"\'-1+1"');
  assert.equal(csvText('@SUM(A1)'), '"\'@SUM(A1)"');
  assert.equal(csvText('  =cmd'), '"\'  =cmd"');
  assert.equal(csvText('\t=cmd'), '"\'\t=cmd"');
  assert.equal(csvText('＝1+1'), '"\'＝1+1"');
  assert.equal(csvText('＋1'), '"\'＋1"');
  assert.equal(csvText('－1'), '"\'－1"');
  assert.equal(csvText('＠SUM'), '"\'＠SUM"');
  assert.equal(csvText('−1'), '"\'−1"');
  assert.equal(csvText('Line one, "quoted"\r\nLine two – café 测试'), '"Line one, ""quoted""\nLine two – café 测试"');
  assert.equal(csvText('Plain text'), '"Plain text"');
  assert.equal(csvText('a\u0000b\u0007c'), '"abc"');
  assert.equal(csvPhone('9876543210'), '="9876543210"');
  assert.equal(csvPhone(''), '""');
  assert.equal(csvRow(['a', 'b']), 'a,b\r\n');
});

test('Policy validation: structured plain text rules, stable IDs and document checks', () => {
  const privacy = validatePolicyContent('privacy', policyDefaults.privacy, []);
  assert.equal(privacy.sections[0].id, 'scope');
  const privacyText = JSON.stringify(privacy);
  for (const phrase of ['database', 'CSV', 'identity documents', 'medical records', 'photographs', 'Online payments', 'Cookies and browser storage', 'Retention and deletion', 'privacy requests', 'Children and photographs', 'Contact and updates']) {
    assert.ok(privacyText.includes(phrase), `Privacy draft should preserve: ${phrase}`);
  }
  const terms = validatePolicyContent('terms', policyDefaults.terms, []);
  const termsHeadings = terms.sections.map(section => section.heading);
  for (const heading of ['About these terms', 'Responsible website use', 'Welfare and assistance requests', 'Adoption and volunteering', 'Donations and supplies', 'Website information and imagery', 'External links', 'Changes and concerns', 'Contact']) {
    assert.ok(termsHeadings.includes(heading), `Terms draft should preserve: ${heading}`);
  }
  const transparency = validatePolicyContent('transparency', policyDefaults.transparency, []);
  assert.deepEqual(transparency.commitments.map(item => item.key), ['clarity', 'responsibility', 'dignity']);
  assert.throws(() => validatePolicyContent('privacy', { ...policyDefaults.privacy, html: '<b>x</b>' }, []), /Unknown fields/);
  assert.throws(() => validatePolicyContent('privacy', { ...policyDefaults.privacy, sections: [{ ...policyDefaults.privacy.sections[0], id: 'Bad ID!' }] }, []), /stable ID/);
  assert.throws(() => validatePolicyContent('privacy', { ...policyDefaults.privacy, sections: [{ ...policyDefaults.privacy.sections[0], paragraphs: [] }] }, []), /1–8 paragraphs/);
  assert.throws(() => validatePolicyContent('transparency', { ...policyDefaults.transparency, commitments: policyDefaults.transparency.commitments.slice(0, 2) }, []), /three commitment/);
  const withDoc = {
    ...policyDefaults.transparency,
    documents: [{ id: 'doc-one', title: 'Report', description: '', category: 'annual-report', year: '2025', fileUrl: '/uploads/policies/../../../secret.pdf', published: true, order: 0 }],
  };
  assert.throws(() => validatePolicyContent('transparency', withDoc, []), /Invalid document file reference/);
  assert.throws(() => validatePolicyContent('transparency', { ...withDoc, documents: [{ ...withDoc.documents[0], category: 'unknown' }] }, []), /valid document category/);
  assert.equal(validatePolicyContent('privacy', policyDefaults.privacy, []).sections.length > 5, true);
});

test('Policy public/admin serializers keep drafts separate and filter unpublished documents', () => {
  const draft = { label: 'Label', title: 'Title', introduction: 'Intro', sections: [], cta: { heading: 'H', description: 'D', buttonText: 'B' } };
  const draftDoc = { key: 'privacy', revision: 2, draft, published: null, publishedAt: null, publishedBy: '', publishedVersion: 0, updatedAt: new Date() };
  assert.equal(publicPolicyContent(draftDoc).content, null);
  assert.equal(adminPolicyContent(draftDoc).hasUnpublishedChanges, true);
  const published = { ...draftDoc, published: draft, publishedAt: new Date(), publishedBy: 'owner@example.test', publishedVersion: 1 };
  assert.deepEqual(publicPolicyContent(published).content, draft);
  const transparency = {
    key: 'transparency',
    published: {
      ...policyDefaults.transparency,
      documents: [
        { id: 'b', title: 'B', description: '', category: 'other', year: '', fileUrl: '/uploads/policies/b.pdf', published: true, order: 1 },
        { id: 'a', title: 'A', description: '', category: 'other', year: '', fileUrl: '/uploads/policies/a.pdf', published: true, order: 0 },
        { id: 'c', title: 'C', description: '', category: 'other', year: '', fileUrl: '/uploads/policies/c.pdf', published: false, order: 2 },
        { id: 'd', title: 'D', description: '', category: 'other', year: '', fileUrl: '', published: true, order: 3 },
      ],
    },
  };
  const result = publicPolicyContent(transparency);
  assert.deepEqual(result.content.documents.map(doc => doc.id), ['a', 'b']);
  assert.equal(Object.hasOwn(result.content.documents[0], 'published'), false);
});

test('Contact defaults validate without a database connection', async () => {
  const contact = new Contact({ ...contactDefaults, key: 'contact', revision: 0 });
  await contact.validate();
  assert.equal(contact.form.topics.length, 7);
  assert.equal(contact.help.cards.length, 4);
  await assert.rejects(
    new Contact({ ...contactDefaults, key: 'contact', revision: 0, form: { ...contactDefaults.form, topics: [] } }).validate(),
    /enquiry topics/,
  );
  await assert.rejects(
    new Contact({ ...contactDefaults, key: 'contact', revision: 0, help: { ...contactDefaults.help, cards: contactDefaults.help.cards.slice(0, 3) } }).validate(),
    /four help links/,
  );
  const enquiry = new ContactEnquiry({
    requestId: randomUUID(), reference: 'CE-20261218-ABC123', name: 'Test User', email: 'test@example.test', phone: '9876543210',
    topicId: 'general', topicLabel: 'General enquiry', message: 'This is a valid test message.',
  });
  await enquiry.validate();
  assert.equal(enquiry.status, 'new');
});

async function freePort() {
  const server = net.createServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address();
  await new Promise(resolve => server.close(resolve));
  return port;
}

test('Contact, enquiries, CSV export and policy APIs: persistence, access control and publication', { skip: !uri, timeout: 180000 }, async () => {
  const { default: mongoose } = await import('mongoose');
  const dbName = `kps_test_${randomUUID().replaceAll('-', '')}`;
  const directory = await mkdtemp(path.join(tmpdir(), 'kps-contact-policies-test-'));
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
    const text = await response.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch { data = text; }
    return { response, data };
  }

  function json(url, method, body) {
    return request(url, { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  }

  function enquiryBody(overrides = {}) {
    return {
      name: 'Visitor One',
      email: 'visitor@example.test',
      phone: '+91 98765 43210',
      topicId: 'adoption',
      message: 'I would like to ask about adopting an animal.',
      requestId: randomUUID(),
      website: '',
      ...overrides,
    };
  }

  const pdfBuffer = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n');
  function policyForm(content, revision, files = {}) {
    const form = new FormData();
    form.append('content', JSON.stringify({ content, revision }));
    Object.entries(files).forEach(([slot, file]) => form.append(slot, new Blob([file.data], { type: 'application/pdf' }), file.name));
    return form;
  }

  try {
    await start();

    // ---------- Initial state and access control ----------
    assert.equal((await request('/api/admin/contact')).response.status, 401);
    assert.equal((await json('/api/admin/contact', 'PUT', {})).response.status, 401);
    assert.equal((await request('/api/admin/contact/enquiries')).response.status, 401);
    assert.equal((await request('/api/admin/contact/enquiries/export?scope=all')).response.status, 401);
    assert.equal((await request('/api/admin/policies/privacy')).response.status, 401);
    assert.equal((await json('/api/admin/policies/privacy/publish', 'POST', { revision: 0 })).response.status, 401);
    assert.equal((await request('/api/policies/unknown')).response.status, 404);
    assert.equal((await request('/api/policies/privacy')).data.content, null);
    assert.equal((await request('/api/policies/terms')).data.content, null);
    const publicContact = await request('/api/contact');
    assert.equal(publicContact.response.status, 200);
    assert.equal(publicContact.data.introduction.heading, 'We would love to');
    assert.equal(publicContact.data.form.topics[1].label, 'Adoption');
    assert.equal(Object.hasOwn(publicContact.data, 'revision'), false);
    const publicTransparency = await request('/api/policies/transparency');
    assert.equal(publicTransparency.response.status, 200);
    assert.equal(publicTransparency.data.content.commitments.length, 3);
    assert.equal(publicTransparency.data.content.sections[0].heading, 'Our purpose');

    const login = await json('/api/auth/login', 'POST', { email, password });
    assert.equal(login.response.status, 200);
    cookie = login.response.headers.get('set-cookie').split(';')[0];

    // ---------- Public validation, idempotency, honeypot, rate limit ----------
    const invalidCases = [
      { email: '' },
      { phone: '' },
      { phone: '12345' },
      { email: 'not-an-email' },
      { message: 'short' },
      { topicId: 'no-such-topic' },
    ];
    for (const overrides of invalidCases) {
      const result = await json('/api/contact/enquiries', 'POST', enquiryBody(overrides));
      assert.equal(result.response.status, 400, JSON.stringify(result.data));
      assert.ok(result.data.errors);
    }
    const unknownField = await json('/api/contact/enquiries', 'POST', { ...enquiryBody(), extra: 'x' });
    assert.equal(unknownField.response.status, 400);
    const retryBody = enquiryBody({ requestId: randomUUID() });
    const created = await json('/api/contact/enquiries', 'POST', retryBody);
    assert.equal(created.response.status, 201, JSON.stringify(created.data));
    assert.match(created.data.reference, /^CE-\d{8}-[A-F0-9]{6}$/);
    const retried = await json('/api/contact/enquiries', 'POST', retryBody);
    assert.equal(retried.response.status, 201);
    assert.equal(retried.data.reference, created.data.reference);
    const matching = await request('/api/admin/contact/enquiries?q=' + encodeURIComponent(created.data.reference));
    assert.equal(matching.data.total, 1);
    const savedId = matching.data.items[0]._id;
    const original = await request(`/api/admin/contact/enquiries/${savedId}`);
    assert.equal(original.data.email, 'visitor@example.test');
    assert.equal(original.data.phone, '9876543210');
    assert.equal(original.data.topicId, 'adoption');
    assert.equal(original.data.topicLabel, 'Adoption');
    assert.equal(Object.hasOwn(original.data, 'requestId'), false);
    const honeypot = await json('/api/contact/enquiries', 'POST', enquiryBody({ website: 'spam-site.test' }));
    assert.equal(honeypot.response.status, 201);
    assert.equal(honeypot.data.reference, undefined);
    // Rate limit: ten submissions in this window already occurred; the next valid request is limited.
    const limited = await json('/api/contact/enquiries', 'POST', enquiryBody());
    assert.equal(limited.response.status, 429);
    await stop();
    await start();

    // ---------- Contact content editing, stable topics and historical data ----------
    const removedTopicRequestId = randomUUID();
    const deletedTopicEnquiry = await json('/api/contact/enquiries', 'POST', enquiryBody({ requestId: removedTopicRequestId, topicId: 'something-else', name: 'Deleted Topic User' }));
    assert.equal(deletedTopicEnquiry.response.status, 201);
    const adminContact = await request('/api/admin/contact');
    assert.equal(adminContact.response.status, 200);
    const draftContact = structuredClone(adminContact.data);
    draftContact.introduction.heading = 'Talk to us';
    draftContact.form.topics = draftContact.form.topics
      .map(topic => topic.id === 'adoption' ? { ...topic, label: 'Adoption and rescue' } : topic)
      .filter(topic => topic.id !== 'something-else');
    draftContact.form.topics.push({ id: 'volunteer-drives', label: 'Volunteer drives' });
    draftContact.form.topics.reverse();
    const badContact = structuredClone(draftContact);
    badContact.form.topics.push({ ...badContact.form.topics[0] });
    assert.equal((await json('/api/admin/contact', 'PUT', badContact)).response.status, 400);
    assert.equal((await json('/api/admin/contact', 'PUT', draftContact)).response.status, 409);
    const savedContact = await json('/api/admin/contact', 'PUT', { ...draftContact, revision: adminContact.data.revision });
    assert.equal(savedContact.response.status, 200, JSON.stringify(savedContact.data));
    assert.equal(savedContact.data.revision, adminContact.data.revision + 1);
    assert.equal(savedContact.data.form.topics[0].id, 'volunteer-drives');
    const refreshedContact = await request('/api/contact');
    assert.equal(refreshedContact.data.introduction.heading, 'Talk to us');
    assert.equal(refreshedContact.data.form.topics.some(topic => topic.id === 'something-else'), false);
    assert.equal(refreshedContact.data.form.topics.find(topic => topic.id === 'adoption').label, 'Adoption and rescue');
    // Historical enquiries keep their stored topic ID and label snapshot.
    const originalAgain = await request(`/api/admin/contact/enquiries/${savedId}`);
    assert.equal(originalAgain.data.topicId, 'adoption');
    assert.equal(originalAgain.data.topicLabel, 'Adoption');
    // Submissions after the edit store the new label; deleted topics are rejected.
    const renamedTopicEnquiry = await json('/api/contact/enquiries', 'POST', enquiryBody({ topicId: 'adoption', name: 'New Label User' }));
    assert.equal(renamedTopicEnquiry.response.status, 201);
    const newEnquiry = (await request('/api/admin/contact/enquiries?q=New%20Label%20User')).data.items[0];
    assert.equal(newEnquiry.topicId, 'adoption');
    assert.equal(newEnquiry.topicLabel, 'Adoption and rescue');
    // Retrying an already accepted submission succeeds even after its topic is removed.
    const retriedRemovedTopic = await json('/api/contact/enquiries', 'POST', enquiryBody({ requestId: removedTopicRequestId, topicId: 'something-else', name: 'Deleted Topic User' }));
    assert.equal(retriedRemovedTopic.response.status, 201, JSON.stringify(retriedRemovedTopic.data));
    assert.equal(retriedRemovedTopic.data.reference, deletedTopicEnquiry.data.reference);
    const removedTopicCount = await request('/api/admin/contact/enquiries?q=' + encodeURIComponent(deletedTopicEnquiry.data.reference));
    assert.equal(removedTopicCount.data.total, 1);
    const deletedTopic = await json('/api/contact/enquiries', 'POST', enquiryBody({ topicId: 'something-else' }));
    assert.equal(deletedTopic.response.status, 400);
    assert.ok(deletedTopic.data.errors.topicId);

    // ---------- Seed additional enquiries for filters, pagination and exports ----------
    const connection = await mongoose.createConnection(uri, { dbName, serverSelectionTimeoutMS: 5000 }).asPromise();
    seedConnection = connection;
    const SeedEnquiry = connection.model('ContactEnquiry', ContactEnquiry.schema);
    const seeds = Array.from({ length: 22 }, (_, i) => ({
      requestId: randomUUID(),
      reference: `CE-20260101-S${String(i).padStart(4, '0')}`,
      name: i === 0 ? '=HYPERLINK("http://evil","x")' : i === 1 ? ' +SUM(1,2)' : i === 2 ? '＝1+1' : i === 3 ? 'José, "Quote" – 测试' : `Seed User ${i}`,
      email: `seed${i}@example.test`,
      phone: `90000000${String(i).padStart(2, '0')}`,
      topicId: i % 2 === 0 ? 'general' : 'adoption',
      topicLabel: i % 2 === 0 ? 'General enquiry' : 'Adoption',
      message: i === 0 ? '+cmd|calc /C calc' : i === 3 ? 'Line one, with comma\nLine "two" – café 测试' : `Seed message number ${i} with ordinary text.`,
      status: i % 3 === 0 ? 'new' : i % 3 === 1 ? 'in_progress' : 'resolved',
      notes: `Secret internal note ${i}`,
      archived: i === 21,
      archivedAt: i === 21 ? new Date('2026-02-01T10:00:00.000Z') : null,
      resolvedAt: i % 3 === 2 ? new Date(Date.UTC(2026, 0, i + 1, 12, 0, 0)) : null,
      revision: 0,
      createdAt: new Date(Date.UTC(2026, 0, i + 1, 10, 0, 0)),
      updatedAt: new Date(Date.UTC(2026, 0, i + 1, 11, 0, 0)),
    }));
    const insertedSeeds = await SeedEnquiry.insertMany(seeds);
    const seedId = String(insertedSeeds[3]._id);

    // ---------- Admin list: search, filters, sorting, pagination and counts ----------
    const list = await request('/api/admin/contact/enquiries');
    assert.equal(list.response.status, 200);
    assert.equal(list.data.total, 24);
    assert.deepEqual(list.data.counts, { total: 24, new: 10, in_progress: 7, resolved: 7 });
    assert.equal(list.data.items.length, 20);
    assert.equal(list.data.items.some(item => item.reference === 'CE-20260101-S0020'), true);
    assert.equal(list.data.items.some(item => item.reference === created.data.reference), true);
    assert.equal(list.data.items.some(item => item.notes !== undefined), false);
    assert.equal(list.data.topics.some(topic => topic.id === 'something-else' && topic.label === 'Something else'), true);
    const pageTwo = await request('/api/admin/contact/enquiries?page=2');
    assert.equal(pageTwo.data.items.length, 4);
    const oldest = await request('/api/admin/contact/enquiries?sort=oldest');
    assert.equal(oldest.data.items[0].reference, 'CE-20260101-S0000');
    const byReference = await request('/api/admin/contact/enquiries?q=' + encodeURIComponent('CE-20260101-S0003'));
    assert.equal(byReference.data.total, 1);
    assert.equal(byReference.data.items[0].name, 'José, "Quote" – 测试');
    const byPhone = await request('/api/admin/contact/enquiries?q=' + encodeURIComponent('9000000002'));
    assert.equal(byPhone.data.items.some(item => item.reference === 'CE-20260101-S0002'), true);
    const byEmail = await request('/api/admin/contact/enquiries?q=' + encodeURIComponent('seed18@example.test'));
    assert.equal(byEmail.data.total, 1);
    const byStatus = await request('/api/admin/contact/enquiries?status=resolved&topicId=general');
    assert.deepEqual(byStatus.data.items.map(item => item.reference).sort(), ['CE-20260101-S0002', 'CE-20260101-S0008', 'CE-20260101-S0014', 'CE-20260101-S0020']);
    const byDeletedTopic = await request('/api/admin/contact/enquiries?topicId=something-else');
    assert.equal(byDeletedTopic.data.total, 1);
    assert.equal(byDeletedTopic.data.items[0].topicLabel, 'Something else');
    const byDate = await request('/api/admin/contact/enquiries?from=2026-01-01&to=2026-01-05&sort=oldest');
    assert.equal(byDate.data.total, 5);
    assert.equal(byDate.data.items[0].reference, 'CE-20260101-S0000');
    // Date boundaries follow Asia/Kolkata (UTC+05:30), not UTC.
    const boundaryDocs = await SeedEnquiry.insertMany([
      { requestId: randomUUID(), reference: 'CE-IST-END', name: 'IST End', email: 'ist-end@example.test', phone: '9111111111', topicId: 'general', topicLabel: 'General enquiry', message: 'Boundary end of day message.', status: 'new', notes: '', archived: false, archivedAt: null, resolvedAt: null, revision: 0, createdAt: new Date('2026-01-05T18:29:59.999Z'), updatedAt: new Date('2026-01-05T18:29:59.999Z') },
      { requestId: randomUUID(), reference: 'CE-IST-NEXT', name: 'IST Next', email: 'ist-next@example.test', phone: '9222222222', topicId: 'general', topicLabel: 'General enquiry', message: 'Boundary next day message.', status: 'new', notes: '', archived: false, archivedAt: null, resolvedAt: null, revision: 0, createdAt: new Date('2026-01-05T18:30:00.000Z'), updatedAt: new Date('2026-01-05T18:30:00.000Z') },
    ]);
    const istEnd = await request('/api/admin/contact/enquiries?q=CE-IST&from=2026-01-05&to=2026-01-05');
    assert.deepEqual(istEnd.data.items.map(item => item.reference), ['CE-IST-END']);
    const istNext = await request('/api/admin/contact/enquiries?q=CE-IST&from=2026-01-06&to=2026-01-06');
    assert.deepEqual(istNext.data.items.map(item => item.reference), ['CE-IST-NEXT']);
    await SeedEnquiry.deleteMany({ _id: { $in: boundaryDocs.map(doc => doc._id) } });
    const archivedOnly = await request('/api/admin/contact/enquiries?archived=true');
    assert.equal(archivedOnly.data.total, 1);
    assert.equal(archivedOnly.data.items[0].reference, 'CE-20260101-S0021');
    assert.equal((await request('/api/admin/contact/enquiries?from=bad-date')).response.status, 400);
    assert.equal((await request('/api/admin/contact/enquiries?from=2026-01-09&to=2026-01-02')).response.status, 400);

    // ---------- CSV exports ----------
    const exportMeta = async url => {
      const response = await fetch(`${base}${url}`, { headers: { origin, cookie } });
      const buffer = Buffer.from(await response.arrayBuffer());
      return { response, text: buffer.toString('utf8') };
    };
    const selectedIds = [savedId, seedId].join(',');
    const selectedExport = await exportMeta(`/api/admin/contact/enquiries/export?scope=selected&ids=${selectedIds}`);
    assert.equal(selectedExport.response.status, 200);
    assert.match(selectedExport.response.headers.get('content-type'), /^text\/csv; charset=utf-8/i);
    assert.match(selectedExport.response.headers.get('content-disposition'), /^attachment; filename="contact-enquiries-\d{4}-\d{2}-\d{2}\.csv"$/);
    assert.equal(selectedExport.text.charCodeAt(0), 0xFEFF);
    const selectedLines = selectedExport.text.trim().split('\r\n');
    assert.equal(selectedLines[0].replace('\uFEFF', ''), '"Enquiry Reference","Full Name","Email Address","Mobile Number","Topic","Message","Status","Archived","Received Date","Last Updated","Resolved Date"');
    assert.equal(selectedLines.length, 3);
    assert.ok(selectedExport.text.includes('"José, ""Quote"" – 测试"'));
    assert.ok(selectedExport.text.includes('"Line one, with comma\nLine ""two"" – café 测试"'));
    assert.ok(selectedExport.text.includes('="9000000003"'));
    assert.ok(selectedExport.text.includes('"New","No"'));
    assert.equal(selectedExport.text.includes('Secret internal note'), false);
    assert.equal((await request('/api/admin/contact/enquiries/export?scope=selected&ids=bad')).response.status, 400);
    assert.equal((await request('/api/admin/contact/enquiries/export?scope=selected')).response.status, 400);
    const tooManyIds = Array.from({ length: 501 }, (_, index) => `${'a'.repeat(20)}${String(index).padStart(4, '0')}`).join(',');
    const tooMany = await request(`/api/admin/contact/enquiries/export?scope=selected&ids=${tooManyIds}`);
    assert.equal(tooMany.response.status, 400);
    assert.match(tooMany.data.message, /500/);
    assert.equal((await request('/api/admin/contact/enquiries/export?scope=wrong')).response.status, 400);

    const filteredExport = await exportMeta('/api/admin/contact/enquiries/export?scope=filtered&sort=newest');
    assert.equal(filteredExport.response.status, 200);
    const filteredCount = filteredExport.text.replace('\uFEFF', '').trim().split('\r\n').length - 1;
    assert.equal(filteredCount, 24);
    assert.ok(filteredExport.text.includes('CE-20260101-S0000'));
    assert.ok(filteredExport.text.includes(`"'=HYPERLINK(""http://evil"",""x"")"`));
    assert.ok(filteredExport.text.includes(`"' +SUM(1,2)"`));
    assert.ok(filteredExport.text.includes(`"'＝1+1"`));
    assert.ok(filteredExport.text.includes(`"'+cmd|calc /C calc"`));
    assert.equal(filteredExport.text.includes('CE-20260101-S0021'), false);
    const narrowExport = await exportMeta('/api/admin/contact/enquiries/export?scope=filtered&status=resolved&topicId=general');
    assert.equal(narrowExport.text.replace('\uFEFF', '').trim().split('\r\n').length - 1, 4);
    const allExport = await exportMeta('/api/admin/contact/enquiries/export?scope=all');
    assert.equal(allExport.text.replace('\uFEFF', '').trim().split('\r\n').length - 1, 25);
    assert.ok(allExport.text.includes('CE-20260101-S0021'));
    assert.ok(allExport.text.includes('"New","Yes"'));
    assert.equal(filteredExport.text.includes('"New","Yes"'), false);
    assert.equal((await fetch(`${base}/api/admin/contact/enquiries/export?scope=all`, { headers: { origin } })).status, 401);

    // ---------- Enquiry detail, status, notes, archive and delete ----------
    const detail = await request(`/api/admin/contact/enquiries/${savedId}`);
    assert.equal(detail.response.status, 200);
    const messageBefore = detail.data.message;
    const notesEdit = await json(`/api/admin/contact/enquiries/${savedId}`, 'PATCH', { status: 'in_progress', notes: 'Called the visitor.', revision: detail.data.revision });
    assert.equal(notesEdit.response.status, 200);
    assert.equal(notesEdit.data.status, 'in_progress');
    assert.equal(notesEdit.data.notes, 'Called the visitor.');
    assert.equal(notesEdit.data.message, messageBefore);
    assert.equal(notesEdit.data.resolvedAt, null);
    assert.equal((await json(`/api/admin/contact/enquiries/${savedId}`, 'PATCH', { notes: 'Stale', revision: detail.data.revision })).response.status, 409);
    assert.equal((await json(`/api/admin/contact/enquiries/${savedId}`, 'PATCH', { message: 'Overwrite', revision: notesEdit.data.revision })).response.status, 400);
    const resolved = await json(`/api/admin/contact/enquiries/${savedId}`, 'PATCH', { status: 'resolved', notes: 'Called the visitor.', revision: notesEdit.data.revision });
    assert.equal(resolved.response.status, 200);
    assert.ok(resolved.data.resolvedAt);
    const reopened = await json(`/api/admin/contact/enquiries/${savedId}`, 'PATCH', { status: 'new', notes: 'Called the visitor.', revision: resolved.data.revision });
    assert.equal(reopened.data.resolvedAt, null);
    const archived = await json(`/api/admin/contact/enquiries/${savedId}`, 'PATCH', { archived: true, revision: reopened.data.revision });
    assert.equal(archived.response.status, 200);
    assert.equal(archived.data.archived, true);
    assert.equal(archived.data.status, 'new');
    assert.ok(archived.data.archivedAt);
    assert.equal((await request('/api/admin/contact/enquiries?q=' + encodeURIComponent(created.data.reference))).data.total, 0);
    assert.equal((await request('/api/admin/contact/enquiries?archived=true')).data.total, 2);
    assert.equal((await json(`/api/admin/contact/enquiries/${savedId}`, 'DELETE', { revision: reopened.data.revision })).response.status, 409);
    const deleted = await json(`/api/admin/contact/enquiries/${savedId}`, 'DELETE', { revision: archived.data.revision });
    assert.equal(deleted.response.status, 200);
    assert.equal((await request(`/api/admin/contact/enquiries/${savedId}`)).response.status, 404);

    // ---------- Policy editing, draft separation and publication ----------
    const adminPrivacy = await request('/api/admin/policies/privacy');
    assert.equal(adminPrivacy.response.status, 200);
    const privacyDraft = structuredClone(adminPrivacy.data.content);
    assert.ok(JSON.stringify(privacyDraft).includes('database'));
    assert.ok(JSON.stringify(privacyDraft).includes('CSV'));
    privacyDraft.label = 'Privacy and data';
    privacyDraft.title = 'Privacy policy';
    const movedSection = privacyDraft.sections.shift();
    movedSection.paragraphs.push('Additional approved paragraph.');
    movedSection.list = ['First list item', 'Second list item'];
    privacyDraft.sections.push(movedSection);
    privacyDraft.sections.push({ id: randomUUID(), heading: 'New section', paragraphs: ['New paragraph text.'], list: [] });
    assert.equal((await json('/api/admin/policies/privacy', 'PUT', { content: privacyDraft, revision: adminPrivacy.data.revision })).response.status, 409);
    assert.equal((await json('/api/admin/policies/privacy', 'PUT', { content: privacyDraft, revision: adminPrivacy.data.revision + 999 })).response.status, 409);
    const badPrivacy = structuredClone(privacyDraft);
    badPrivacy.sections[0].paragraphs = [];
    assert.equal((await json('/api/admin/policies/privacy', 'PUT', { content: badPrivacy, revision: adminPrivacy.data.revision })).response.status, 400);
    const savedPrivacy = await json('/api/admin/policies/privacy', 'PUT', { content: privacyDraft, revision: adminPrivacy.data.revision });
    assert.equal(savedPrivacy.response.status, 200, JSON.stringify(savedPrivacy.data));
    assert.equal(savedPrivacy.data.hasUnpublishedChanges, true);
    assert.equal(savedPrivacy.data.published, null);
    assert.equal((await request('/api/policies/privacy')).data.content, null);
    assert.equal((await json('/api/admin/policies/privacy/publish', 'POST', { revision: adminPrivacy.data.revision })).response.status, 409);
    const publishedPrivacy = await json('/api/admin/policies/privacy/publish', 'POST', { revision: savedPrivacy.data.revision });
    assert.equal(publishedPrivacy.response.status, 200, JSON.stringify(publishedPrivacy.data));
    assert.equal(publishedPrivacy.data.publishedBy, email);
    assert.equal(publishedPrivacy.data.publishedVersion, 1);
    assert.equal(publishedPrivacy.data.hasUnpublishedChanges, false);
    assert.ok(publishedPrivacy.data.publishedAt);
    const publicPrivacy = await request('/api/policies/privacy');
    assert.equal(publicPrivacy.data.content.title, 'Privacy policy');
    assert.equal(publicPrivacy.data.content.sections[0].heading, 'Information we collect');
    assert.equal(publicPrivacy.data.content.sections.at(-1).heading, 'New section');
    assert.deepEqual(publicPrivacy.data.content.sections.at(-2).list, ['First list item', 'Second list item']);
    assert.ok(publicPrivacy.data.publishedAt);
    // Later draft edits stay private until an explicit publish.
    const secondDraft = structuredClone(publishedPrivacy.data.content);
    secondDraft.introduction = 'Updated draft introduction that is not published yet.';
    const savedSecond = await json('/api/admin/policies/privacy', 'PUT', { content: secondDraft, revision: publishedPrivacy.data.revision });
    assert.equal(savedSecond.response.status, 200);
    assert.equal(savedSecond.data.hasUnpublishedChanges, true);
    assert.notEqual((await request('/api/policies/privacy')).data.content.introduction, secondDraft.introduction);
    const secondPublish = await json('/api/admin/policies/privacy/publish', 'POST', { revision: savedSecond.data.revision });
    assert.equal(secondPublish.response.status, 200);
    assert.equal(secondPublish.data.publishedVersion, 2);
    assert.equal((await request('/api/policies/privacy')).data.content.introduction, secondDraft.introduction);

    const adminTerms = await request('/api/admin/policies/terms');
    assert.equal(adminTerms.response.status, 200);
    const termsDraft = structuredClone(adminTerms.data.content);
    termsDraft.sections = termsDraft.sections.slice().reverse();
    termsDraft.sections[0].paragraphs.push('Terms list context.');
    termsDraft.sections[0].list = ['Term list item'];
    const savedTerms = await json('/api/admin/policies/terms', 'PUT', { content: termsDraft, revision: adminTerms.data.revision });
    assert.equal(savedTerms.response.status, 200);
    assert.equal((await request('/api/policies/terms')).data.content, null);
    const publishedTerms = await json('/api/admin/policies/terms/publish', 'POST', { revision: savedTerms.data.revision });
    assert.equal(publishedTerms.response.status, 200);
    const publicTerms = await request('/api/policies/terms');
    assert.equal(publicTerms.data.content.sections[0].heading, 'Contact');
    assert.deepEqual(publicTerms.data.content.sections[0].list, ['Term list item']);
    assert.equal(publicTerms.data.content.sections.some(section => section.heading === 'External links'), true);

    // ---------- Transparency editing and document management ----------
    const adminTransparency = await request('/api/admin/policies/transparency');
    assert.equal(adminTransparency.response.status, 200);
    const transparencyContent = structuredClone(adminTransparency.data.content);
    transparencyContent.title = 'Transparency and documents.';
    transparencyContent.introduction = 'Updated transparency introduction.';
    const transparencySection = transparencyContent.sections[0];
    transparencyContent.sections = transparencyContent.sections.slice(1).concat([{ ...transparencySection, paragraphs: [...transparencySection.paragraphs, 'Extra transparency paragraph.'], list: ['Transparency list item'] }]);
    transparencyContent.documents = [
      { id: 'doc-public', title: 'Registration certificate', description: 'Public description', category: 'registration', year: '2025', fileUrl: '', published: true, order: 0 },
      { id: 'doc-private', title: 'Draft annual report', description: 'Private description', category: 'annual-report', year: '2026', fileUrl: '', published: false, order: 1 },
    ];
    const noFile = await request('/api/admin/policies/transparency', { method: 'PUT', body: policyForm(transparencyContent, adminTransparency.data.revision) });
    assert.equal(noFile.response.status, 400);
    const badPdf = await request('/api/admin/policies/transparency', {
      method: 'PUT',
      body: policyForm(transparencyContent, adminTransparency.data.revision, { 'document:doc-public': { name: 'fake.pdf', data: Buffer.from('not a pdf') } }),
    });
    assert.equal(badPdf.response.status, 400);
    const invalidSlot = await request('/api/admin/policies/transparency', {
      method: 'PUT',
      body: policyForm(transparencyContent, adminTransparency.data.revision, { 'document:unknown': { name: 'x.pdf', data: pdfBuffer } }),
    });
    assert.equal(invalidSlot.response.status, 400);
    const savedTransparency = await request('/api/admin/policies/transparency', {
      method: 'PUT',
      body: policyForm(transparencyContent, adminTransparency.data.revision, { 'document:doc-public': { name: 'registration.pdf', data: pdfBuffer } }),
    });
    assert.equal(savedTransparency.response.status, 200, JSON.stringify(savedTransparency.data));
    const transparencyDoc = savedTransparency.data.content.documents.find(doc => doc.id === 'doc-public');
    const privateDoc = savedTransparency.data.content.documents.find(doc => doc.id === 'doc-private');
    assert.match(transparencyDoc.fileUrl, /^\/uploads\/policies\/[a-f0-9-]{36}\.pdf$/);
    assert.equal(privateDoc.fileUrl, '');
    const publicTransparencyAfter = await request('/api/policies/transparency');
    assert.equal(publicTransparencyAfter.data.content.title, 'Transparency and documents.');
    assert.deepEqual(publicTransparencyAfter.data.content.documents.map(doc => doc.id), ['doc-public']);
    assert.equal(Object.hasOwn(publicTransparencyAfter.data.content.documents[0], 'published'), false);
    assert.equal(Object.hasOwn(publicTransparency.data.content.documents.find(doc => doc.id === 'doc-private'), 'published'), true);
    const publicPdf = await fetch(`${base}${transparencyDoc.fileUrl}`);
    assert.equal(publicPdf.status, 200);
    assert.equal(publicPdf.headers.get('content-type'), 'application/pdf');
    assert.equal((await fetch(`${base}/uploads/policies/${'0'.repeat(8)}-0000-0000-0000-${'0'.repeat(12)}.pdf`)).status, 404);
    assert.equal((await fetch(`${base}/uploads/policies/not-a-file.pdf`)).status, 404);
    assert.equal((await fetch(`${base}/api/admin/policies/transparency/documents/${transparencyDoc.fileUrl.split('/').pop()}`)).status, 401);
    assert.equal((await fetch(`${base}/api/admin/policies/transparency/documents/${transparencyDoc.fileUrl.split('/').pop()}`, { headers: { cookie } })).status, 200);
    // Uploading an unpublished document does not expose it publicly.
    const withPrivateDoc = structuredClone(savedTransparency.data.content);
    const updatedPrivate = await request('/api/admin/policies/transparency', {
      method: 'PUT',
      body: policyForm(withPrivateDoc, savedTransparency.data.revision, { 'document:doc-private': { name: 'private.pdf', data: pdfBuffer } }),
    });
    assert.equal(updatedPrivate.response.status, 200);
    const privateUrl = updatedPrivate.data.content.documents.find(doc => doc.id === 'doc-private').fileUrl;
    assert.equal((await fetch(`${base}${privateUrl}`)).status, 404);
    assert.equal((await fetch(`${base}/api/admin/policies/transparency/documents/${privateUrl.split('/').pop()}`, { headers: { cookie } })).status, 200);
    // Replacing a PDF removes the old file.
    const replaceContent = structuredClone(updatedPrivate.data.content);
    const replaced = await request('/api/admin/policies/transparency', {
      method: 'PUT',
      body: policyForm(replaceContent, updatedPrivate.data.revision, { 'document:doc-public': { name: 'registration-v2.pdf', data: pdfBuffer } }),
    });
    assert.equal(replaced.response.status, 200);
    const newUrl = replaced.data.content.documents.find(doc => doc.id === 'doc-public').fileUrl;
    assert.notEqual(newUrl, transparencyDoc.fileUrl);
    await assert.rejects(access(path.join(directory, 'policies', transparencyDoc.fileUrl.split('/').pop())), { code: 'ENOENT' });
    assert.equal((await fetch(`${base}${newUrl}`)).status, 200);
    // Removing a document deletes its stored PDF.
    const removeContent = structuredClone(replaced.data.content);
    removeContent.documents = removeContent.documents.filter(doc => doc.id !== 'doc-public');
    const removed = await request('/api/admin/policies/transparency', { method: 'PUT', body: policyForm(removeContent, replaced.data.revision) });
    assert.equal(removed.response.status, 200);
    await assert.rejects(access(path.join(directory, 'policies', newUrl.split('/').pop())), { code: 'ENOENT' });
    assert.deepEqual((await request('/api/policies/transparency')).data.content.documents, []);
    assert.equal((await json('/api/admin/policies/transparency/publish', 'POST', { revision: removed.data.revision })).response.status, 400);
    assert.equal((await request('/api/admin/policies/transparency', { method: 'PUT', body: policyForm(removeContent, adminTransparency.data.revision) })).response.status, 409);

    // ---------- Restart persistence and existing module regression ----------
    await stop();
    await start();
    assert.equal((await request('/api/contact')).data.introduction.heading, 'Talk to us');
    assert.equal((await request('/api/policies/privacy')).data.content.introduction, secondDraft.introduction);
    assert.equal((await request('/api/policies/terms')).data.content.title, termsDraft.title);
    assert.equal((await request('/api/policies/transparency')).data.content.title, 'Transparency and documents.');
    assert.equal((await request('/api/about')).response.status, 200);
    assert.equal((await request('/api/settings')).response.status, 200);
    assert.equal((await request('/api/adoption')).response.status, 200);
    assert.equal((await request('/api/home')).response.status, 200);
    assert.equal((await request('/api/admin/contact')).response.status, 200);
    const signedOut = await request('/api/auth/logout', { method: 'POST' });
    assert.equal(signedOut.response.status, 200);
    assert.equal((await request('/api/admin/contact')).response.status, 401);
    assert.equal((await request('/api/admin/contact/enquiries/export?scope=all')).response.status, 401);
    cookie = '';
  } finally {
    await stop();
    if (seedConnection) await seedConnection.close().catch(() => {});
    const cleanup = await mongoose.createConnection(uri, { dbName, serverSelectionTimeoutMS: 5000 }).asPromise();
    try { await cleanup.dropDatabase(); }
    finally { await cleanup.close(); await rm(directory, { recursive: true, force: true }); }
  }
});
