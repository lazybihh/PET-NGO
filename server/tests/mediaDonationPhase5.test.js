import { test } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { Media, defaults, kinds, mediaPageCopyDefaults, editableMedia, publicMedia, validateMediaPageCopy } from '../models/Media.js';
import DonationPage, { donationPageDefaults, donationFormCopy, donationSupportingCopy, donationPageContent, completeDonationPageCopy } from '../models/DonationPage.js';
import mediaRoutes from '../routes/mediaRoutes.js';
import donationRoutes from '../routes/donationRoutes.js';
import Admin from '../models/Admin.js';
import { requireTrustedOrigin } from '../middleware/auth.js';

const legacyIntros = {
  activities: 'Explore how neighbours and volunteers can support animals and families in Rohtak.',
  stories: 'Explore stories of animal care, adoption and community support.',
  gallery: 'Explore the many ways care, companionship and community support can make a difference for animals and people.',
};
function oldMedia(kind) {
  const doc = new Media({ key: kind, ...structuredClone(defaults[kind]) }).toObject();
  delete doc.pageCopy;
  doc.intro = legacyIntros[kind];
  if (kind === 'stories') doc.heading = 'Success Stories';
  return structuredClone(doc);
}
function oldDonation() {
  const doc = { key: 'donation', ...structuredClone(donationPageDefaults) };
  for (const key of Object.keys(donationFormCopy)) delete doc.form[key];
  for (const key of Object.keys(donationSupportingCopy)) delete doc.supporting[key];
  doc.impact.description = 'Help sustain care and assistance across our welfare initiatives.';
  doc.introduction.image = '/uploads/donation/retained-introduction.webp';
  doc.impact.cards[0].image = '/uploads/donation/retained-impact.webp';
  return doc;
}

test('Media legacy page copy is projected without changing records, categories, metadata or saved custom text', () => {
  for (const kind of kinds) {
    const doc = oldMedia(kind);
    const before = structuredClone(doc);
    const admin = editableMedia(doc), pub = publicMedia(doc, true);
    assert.equal(admin.intro, '');
    assert.deepEqual(admin.pageCopy, mediaPageCopyDefaults[kind]);
    assert.deepEqual(admin.records, before.records);
    assert.deepEqual(admin.categories, before.categories);
    assert.deepEqual(admin.metadata, before.metadata);
    assert.deepEqual(doc, before);
    assert.deepEqual(pub.pageCopy, admin.pageCopy);
    assert.equal(publicMedia(doc, false).records.length, 0);
    doc.intro = 'Existing custom introduction';
    doc.heading = 'Existing custom heading';
    assert.equal(publicMedia(doc, true).intro, doc.intro);
    assert.equal(editableMedia(doc).heading, doc.heading);
    const key = Object.keys(admin.pageCopy)[0];
    const saved = validateMediaPageCopy(kind, { [key]: 'Custom text' }, admin.pageCopy);
    assert.equal(validateMediaPageCopy(kind, undefined, saved)[key], 'Custom text');
    assert.throws(() => validateMediaPageCopy(kind, { [key]: '   ' }), { status: 400 });
    assert.throws(() => validateMediaPageCopy(kind, { unknown: 'text' }), { status: 400 });
    assert.throws(() => validateMediaPageCopy(kind, { [key]: 'x'.repeat(121) }), { status: 400 });
  }
  assert.equal(editableMedia(oldMedia('stories')).heading, 'Every life has a story.');
});

test('Donation display defaults preserve amounts, purposes, existing images and saved custom copy', () => {
  const doc = oldDonation(), before = structuredClone(doc);
  const adapted = donationPageContent(doc);
  assert.deepEqual(doc, before);
  assert.equal(adapted.impact.description, '');
  assert.deepEqual(adapted.form.amounts, doc.form.amounts);
  assert.deepEqual(adapted.form.purposes, doc.form.purposes);
  assert.deepEqual(adapted.introduction, doc.introduction);
  assert.deepEqual(adapted.impact.cards, doc.impact.cards);
  assert.equal(adapted.form.amountHeading, donationFormCopy.amountHeading);
  assert.equal(adapted.supporting.faqHeading, donationSupportingCopy.faqHeading);
  doc.impact.description = 'Existing custom impact introduction';
  assert.equal(donationPageContent(doc).impact.description, doc.impact.description);
  const saved = structuredClone(adapted);
  saved.form.nameLabel = 'Donor name';
  saved.supporting.faqHeading = 'Answers for donors';
  const oldClient = oldDonation();
  completeDonationPageCopy(oldClient, saved);
  assert.equal(oldClient.form.nameLabel, 'Donor name');
  assert.equal(oldClient.supporting.faqHeading, 'Answers for donors');
  oldClient.form.reviewText = ' ';
  assert.throws(() => completeDonationPageCopy(oldClient, saved), { status: 400 });
});

test('Real content routes save new copy, retain legacy fields, protect revisions and reject invalid changes', async t => {
  const media = new Map(kinds.map(kind => [kind, oldMedia(kind)]));
  let donation = oldDonation();
  t.mock.method(Admin, 'findOne', () => ({ select: async () => ({ email: 'test@example.invalid', role: 'owner' }) }));
  t.mock.method(Media, 'findOne', ({key}) => ({ lean: async () => structuredClone(media.get(key)) }));
  t.mock.method(Media, 'findOneAndUpdate', (filter, update) => ({ lean: async () => {
    const old = media.get(filter.key);
    if (old.revision !== filter.revision) return null;
    const saved = { ...old, ...structuredClone(update.$set), revision: old.revision + 1 };
    media.set(filter.key, saved);
    return structuredClone(saved);
  } }));
  t.mock.method(DonationPage, 'findOne', () => ({ lean: async () => structuredClone(donation) }));
  t.mock.method(DonationPage, 'findOneAndUpdate', (filter, update) => ({ lean: async () => {
    if (donation.revision !== filter.revision) return null;
    donation = { ...donation, ...structuredClone(update.$set), revision: donation.revision + 1 };
    return structuredClone(donation);
  } }));
  const origin = 'http://localhost:5173';
  process.env.CLIENT_ORIGIN = origin;
  process.env.MEDIA_DEMO_MODE = 'true';
  const app = express();
  app.use('/api', requireTrustedOrigin, express.json(), mediaRoutes, donationRoutes);
  app.use((error, req, res, next) => res.status(error.status || (error.name === 'ValidationError' ? 400 : 500)).json({ message: error.message }));
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  const base = 'http://127.0.0.1:' + server.address().port + '/api';
  const headers = { cookie: 'kps_admin_session=' + 'a'.repeat(64), origin };
  async function put(path, body, auth = true) {
    const form = new FormData(); form.append('content', JSON.stringify(body));
    return fetch(base + path, {method:'PUT',headers:auth ? headers : {origin},body:form});
  }
  try {
    for (const kind of kinds) {
      const before = structuredClone(media.get(kind));
      const get = await fetch(base+'/admin/media/'+kind,{headers});
      const page = await get.json();
      const key = Object.keys(page.pageCopy)[0];
      const body={action:'page',revision:page.revision,heading:'Custom heading',intro:'Custom introduction',metadata:{...page.metadata,title:'Custom metadata'},pageCopy:{...page.pageCopy,[key]:'New label'}};
      assert.equal((await put('/admin/media/'+kind,body,false)).status,401);
      const saved=await put('/admin/media/'+kind,body);
      assert.equal(saved.status,200,await saved.clone().text());
      const result=await saved.json();
      assert.deepEqual(result.records,before.records);
      assert.deepEqual(result.categories,before.categories);
      const pub=await (await fetch(base+'/media/'+kind)).json();
      assert.equal(pub.intro,'Custom introduction');
      assert.equal(pub.pageCopy[key],'New label');
      assert.equal(pub.metadata.title,'Custom metadata');
      assert.equal((await put('/admin/media/'+kind,body)).status,409);
      const legacy={...body,revision:result.revision}; delete legacy.pageCopy;
      assert.equal((await put('/admin/media/'+kind,legacy)).status,200);
      assert.equal(media.get(kind).pageCopy[key],'New label');
      assert.equal((await put('/admin/media/'+kind,{...body,revision:result.revision+1,pageCopy:{invalid:'unknown'}})).status,400);
    }
    const before=structuredClone(donation);
    const get=await fetch(base+'/admin/donation',{headers});
    const { revision,introduction,form,impact,supporting }=await get.json();
    const body={revision,introduction,form:{...form,nameLabel:'Donor name'},impact,supporting:{...supporting,faqHeading:'Donor FAQs'}};
    assert.equal((await put('/admin/donation',body,false)).status,401);
    const saved=await put('/admin/donation',body);
    assert.equal(saved.status,200,await saved.clone().text());
    assert.deepEqual(donation.form.amounts,before.form.amounts);
    assert.deepEqual(donation.form.purposes,before.form.purposes);
    assert.deepEqual(donation.introduction,before.introduction);
    assert.deepEqual(donation.impact.cards,before.impact.cards);
    const pub=await (await fetch(base+'/donation')).json();
    assert.equal(pub.form.nameLabel,'Donor name');
    assert.equal(pub.supporting.faqHeading,'Donor FAQs');
    assert.equal(pub.revision,undefined);
    assert.equal((await put('/admin/donation',body)).status,409);
    const oldClient=oldDonation(); delete oldClient.key; oldClient.revision=donation.revision;
    assert.equal((await put('/admin/donation',oldClient)).status,200);
    assert.equal(donation.form.nameLabel,'Donor name');
    assert.equal(donation.supporting.faqHeading,'Donor FAQs');
    const invalid={...body,revision:donation.revision,form:{...body.form,reviewText:' '}};
    assert.equal((await put('/admin/donation',invalid)).status,400);
    assert.equal((await put('/admin/donation',{...body,revision:donation.revision,form:{...body.form,minimum:0}})).status,400);
  } finally { await new Promise(resolve=>server.close(resolve)); }
});
