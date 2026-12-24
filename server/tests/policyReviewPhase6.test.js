import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, access } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { once } from 'node:events';
import express from 'express';
import Policy, { policyDefaults, policyKeys, refreshLegacyPaymentDraft, initializePolicies, publicPolicyContent, adminPolicyContent, validatePolicyContent } from '../models/Policies.js';
import Admin from '../models/Admin.js';

const legacy = {
  transparency: ['responsible-contributions', 'Contributions should be matched to current welfare needs. Contact the team before donating supplies or arranging assistance. Online payments are unavailable. Ask the team about receipts before donating.'],
  privacy: ['payments-external', 'Online payments are unavailable on this website. External websites linked from this site have their own privacy notices. Details of any hosting, messaging, analytics or payment providers and their data practices are not listed here; contact the team for current information.'],
  terms: ['donations-supplies', 'Confirm current needs and accepted items before contributing supplies. Online payments are unavailable. Confirm receipt and refund arrangements with the team before donating. No tax deduction or exemption is promised by this page.'],
};
const clone = structuredClone;
function oldDraft(key) {
  const draft = clone(policyDefaults[key]);
  draft.sections.find(section => section.id === legacy[key][0]).paragraphs[0] = legacy[key][1];
  return draft;
}
function records() {
  return Object.fromEntries(policyKeys.map(key => {
    const draft = oldDraft(key);
    draft.title = 'Existing customized title ' + key;
    return [key, { key, draft, published: clone(draft), revision: 4, publishedBy: 'previous@example.test', publishedVersion: 2, publishedAt: new Date('2025-01-01'), updatedAt: new Date('2025-01-01') }];
  }));
}

test('Payment wording reflects enabled checkout and test mode, without replacing customized paragraphs', () => {
  for (const key of policyKeys) {
    const previous = oldDraft(key);
    const section = previous.sections.find(item => item.id === legacy[key][0]);
    section.paragraphs.push('Custom clarification.', legacy[key][1] + ' Customized.');
    const before = clone(previous);
    const next = refreshLegacyPaymentDraft(key, previous);
    assert.deepEqual(previous, before);
    const result = next.sections.find(item => item.id === legacy[key][0]);
    assert.equal(result.paragraphs[0], policyDefaults[key].sections.find(item => item.id === legacy[key][0]).paragraphs[0]);
    assert.deepEqual(result.paragraphs.slice(1), section.paragraphs.slice(1));
    assert.equal(refreshLegacyPaymentDraft(key, next), next);
    assert.doesNotThrow(() => validatePolicyContent(key, next, []));
    assert.ok(result.paragraphs[0].includes('do not transfer real money'));
    assert.ok(!result.paragraphs[0].includes('payments are unavailable'));
    for (const item of before.sections.filter(item => item.id !== legacy[key][0])) {
      assert.deepEqual(next.sections.find(section => section.id === item.id), item);
    }
  }
});

test('Policy initialization refreshes exact stock drafts once without changing published snapshots or approvals', async t => {
  const docs = records();
  const before = clone(docs);
  // Preserve a previously uploaded document and a deliberately customized payment paragraph.
  const pdf = { id: 'report', title: 'Report', description: '', category: 'annual-report', year: '2025', fileUrl: '/uploads/policies/12345678-1234-1234-1234-123456789abc.pdf', published: true, order: 0 };
  docs.transparency.draft.documents.push(pdf);
  docs.terms.draft.sections.find(sec => sec.id === legacy.terms[0]).paragraphs[0] += ' Contact our office.';
  const customTerms = clone(docs.terms);
  t.mock.method(Policy, 'init', async () => {});
  t.mock.method(Policy, 'findOne', ({key}) => ({ lean: async () => clone(docs[key]) }));
  let updates = 0;
  t.mock.method(Policy, 'updateOne', async (filter, update) => {
    if (update.$setOnInsert) return { modifiedCount: 0 };
    assert.equal(filter.revision, docs[filter.key].revision);
    assert.deepEqual(Object.keys(update.$set), ['draft']);
    docs[filter.key].draft = clone(update.$set.draft);
    docs[filter.key].revision += update.$inc.revision;
    updates++;
    return { modifiedCount: 1 };
  });
  await initializePolicies();
  assert.equal(updates, 2);
  for (const key of ['transparency','privacy']) {
    assert.equal(docs[key].revision, 5);
    assert.equal(docs[key].draft.title, before[key].draft.title);
    assert.deepEqual(publicPolicyContent(docs[key]), publicPolicyContent(before[key]));
    assert.equal(docs[key].publishedBy, before[key].publishedBy);
    assert.equal(adminPolicyContent(docs[key]).hasUnpublishedChanges, true);
  }
  assert.deepEqual(docs.transparency.draft.documents, [pdf]);
  assert.deepEqual(docs.terms, customTerms);
  await initializePolicies();
  assert.equal(updates, 2);
});

test('Policy HTTP routes enforce authentication, revision, explicit approval and PDF publication status', async t => {
  const uploadDir = await mkdtemp(path.join(tmpdir(), 'kps-policy-review-'));
  process.env.UPLOAD_DIR = uploadDir;
  const { default: router, servePolicyDocument } = await import('../routes/policyRoutes.js');
  const { requireTrustedOrigin } = await import('../middleware/auth.js');
  const docs = records();
  const token = 'a'.repeat(64);
  process.env.CLIENT_ORIGIN = 'http://localhost:5173';
  t.mock.method(Admin, 'findOne', () => ({ select: async () => ({ email: 'review@example.test', role: 'owner' }) }));
  t.mock.method(Policy, 'findOne', ({key}) => {
    const query = { lean: async () => docs[key] ? clone(docs[key]) : null, select: () => query };
    return query;
  });
  t.mock.method(Policy, 'findOneAndUpdate', (filter, update) => ({
    lean: async () => {
      const doc = docs[filter.key];
      if (!doc || filter.revision !== doc.revision) return null;
      Object.assign(doc, clone(update.$set));
      doc.revision += update.$inc.revision;
      return clone(doc);
    },
  }));
  const app = express();
  app.use('/api', requireTrustedOrigin, express.json(), router);
  app.get('/uploads/policies/:filename', servePolicyDocument);
  app.use((err, req, res, next) => res.status(err.status || 500).json({ message: err.message }));
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => { await new Promise(resolve => server.close(resolve)); await rm(uploadDir,{recursive:true,force:true}); });
  const base = 'http://127.0.0.1:' + server.address().port;
  async function request(url, method='GET', body, auth=true, origin=process.env.CLIENT_ORIGIN) {
    const headers = { origin };
    if (auth) headers.cookie = 'kps_admin_session=' + token;
    if (body && !(body instanceof FormData)) { headers['content-type'] = 'application/json'; body = JSON.stringify(body); }
    return fetch(base + url, { method, headers, body });
  }
  for (const key of ['privacy','terms']) {
    const route = '/api/admin/policies/' + key;
    assert.equal((await request(route,'GET',undefined,false)).status,401);
    const original = await (await request('/api/policies/'+key)).json();
    const content = refreshLegacyPaymentDraft(key,docs[key].draft);
    content.title += ' edited';
    assert.equal((await request(route,'PUT',{content, revision:4},true,'https://untrusted.invalid')).status,403);
    const saved = await request(route,'PUT',{ content, revision:4 });
    assert.equal(saved.status,200);
    const draft = await saved.json();
    assert.equal(draft.hasUnpublishedChanges,true);
    assert.deepEqual(await (await request('/api/policies/'+key)).json(),original);
    assert.equal((await request(route+'/publish','POST',{revision:4})).status,409);
    assert.equal((await request(route+'/publish','POST',{revision:5},false)).status,401);
    const published = await (await request(route+'/publish','POST',{revision:5})).json();
    assert.equal(published.publishedBy,'review@example.test');
    assert.equal(published.publishedVersion,3);
    assert.equal(published.hasUnpublishedChanges,false);
    assert.equal((await (await request('/api/policies/'+key)).json()).content.title,content.title);
  }
  const route = '/api/admin/policies/transparency';
  const draft = refreshLegacyPaymentDraft('transparency',docs.transparency.draft);
  draft.documents.push({id:'test-report',title:'Test report',description:'',category:'other',year:'2025',fileUrl:'',published:false,order:0});
  const pdf = Buffer.from('%PDF-1.4\n%Test only\n%%EOF');
  const form = (content, revision, bytes=pdf) => {
    const data = new FormData();
    data.append('content',JSON.stringify({content,revision}));
    data.append('document:test-report',new Blob([bytes],{type:'application/pdf'}),'test.pdf');
    return data;
  };
  assert.equal((await request(route,'PUT',form(draft,4,Buffer.from('invalid')))).status,400);
  const saved = await request(route,'PUT',form(draft,4));
  assert.equal(saved.status,200);
  let rec = await saved.json(), doc = rec.content.documents[0], url = doc.fileUrl;
  assert.equal((await request(url)).status,404);
  assert.equal((await request(route+'/documents/'+path.basename(url),'GET',undefined,false)).status,401);
  assert.deepEqual(Buffer.from(await (await request(route+'/documents/'+path.basename(url))).arrayBuffer()),pdf);
  assert.equal((await (await request('/api/policies/transparency')).json()).content.documents.length,0);
  doc.published = true;
  rec = await (await request(route,'PUT',{content:rec.content,revision:rec.revision})).json();
  assert.equal((await request(url,'GET',undefined,false)).status,200);
  assert.equal((await (await request('/api/policies/transparency')).json()).content.documents.length,1);
  const replacement = Buffer.from('%PDF-1.4\n%Replacement\n%%EOF');
  rec = await (await request(route,'PUT',form(rec.content,rec.revision,replacement))).json();
  assert.equal((await request(url)).status,404);
  await assert.rejects(access(path.join(uploadDir,'policies',path.basename(url))));
  url = rec.content.documents[0].fileUrl;
  assert.deepEqual(Buffer.from(await (await request(url)).arrayBuffer()),replacement);
  rec.content.documents = [];
  assert.equal((await request(route,'PUT',{content:rec.content,revision:rec.revision})).status,200);
  assert.equal((await request(url)).status,404);
  await assert.rejects(access(path.join(uploadDir,'policies',path.basename(url))));
});
