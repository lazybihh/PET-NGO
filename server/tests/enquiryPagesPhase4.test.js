import { test } from 'node:test';
import assert from 'node:assert/strict';
import Contact, { contactContent, contactDefaults } from '../models/Contact.js';
import { adminGetInvolvedContent, getInvolvedDefaults, getInvolvedImageUrls, pageKeys, publicGetInvolvedContent, validateGetInvolvedContent } from '../models/GetInvolved.js';

const newFields = {
  'report-animal': ['detailsHeading', 'locationHeading', 'photosHeading', 'contactHeading'],
  'report-human': ['detailsHeading', 'locationHeading', 'photosHeading', 'contactHeading', 'photoLabel'],
  'rehome-pet': ['detailsHeading', 'careHeading', 'photosHeading', 'contactHeading'],
  'donate-supplies': ['categoryLabel', 'categoryPlaceholder', 'unitPlaceholder', 'categoryRequiredPlaceholder', 'supplyRequiredPlaceholder'],
};
const featuredTypes = ['report-animal', 'report-human', 'rehome-pet'];
function legacy(type) {
  const doc = { key: type, ...structuredClone(getInvolvedDefaults[type]), revision: 12 };
  for (const key of newFields[type] || []) delete doc.form[key];
  delete doc.additional.featured;
  doc.banner.image = '/uploads/get-involved/retained.webp';
  doc.introduction.heading = 'Existing customised content';
  return doc;
}

test('Existing enquiry pages receive only missing redesign fields, without rewriting documents or media', () => {
  for (const type of pageKeys) {
    const doc = legacy(type);
    const original = structuredClone(doc);
    const admin = adminGetInvolvedContent(doc);
    const pub = publicGetInvolvedContent(doc);
    assert.deepEqual(doc, original);
    assert.equal(admin.revision, 12);
    assert.equal(pub.revision, undefined);
    for (const result of [admin, pub]) {
      assert.equal(result.banner.image, original.banner.image);
      assert.equal(result.introduction.heading, original.introduction.heading);
      assert.deepEqual(result.additional.sidebar, original.additional.sidebar);
      assert.deepEqual(result.additional.faqs, original.additional.faqs);
      for (const key of newFields[type] || []) assert.equal(result.form[key], getInvolvedDefaults[type].form[key]);
      if (featuredTypes.includes(type)) assert.deepEqual(result.additional.featured, getInvolvedDefaults[type].additional.featured);
    }
    const { revision, updatedAt, ...editable } = admin;
    const clean = validateGetInvolvedContent(type, editable, new Set(getInvolvedImageUrls(doc)));
    assert.deepEqual(clean.banner, doc.banner);
    assert.deepEqual(clean.introduction, doc.introduction);
    assert.deepEqual(clean.additional.sidebar, doc.additional.sidebar);
  }
});

test('New labels and guidance survive saved edits, and old clients cannot erase them', () => {
  for (const type of Object.keys(newFields)) {
    const doc = legacy(type);
    const { revision, updatedAt, ...editable } = adminGetInvolvedContent(doc);
    const changed = newFields[type][0];
    editable.form[changed] = 'Custom wording';
    if (featuredTypes.includes(type)) {
      editable.additional.featured[0].heading = 'Custom guidance';
      editable.additional.featured[0].steps = ['A new step'];
    }
    const allowed = new Set(getInvolvedImageUrls(doc));
    const saved = validateGetInvolvedContent(type, editable, allowed);
    const result = publicGetInvolvedContent({ key: type, ...saved });
    assert.equal(result.form[changed], 'Custom wording');
    if (featuredTypes.includes(type)) assert.equal(result.additional.featured[0].heading, 'Custom guidance');
    const { key, revision: ignored, ...oldPayload } = legacy(type);
    assert.deepEqual(validateGetInvolvedContent(type, oldPayload, allowed, saved).form, saved.form);
    assert.deepEqual(validateGetInvolvedContent(type, oldPayload, allowed, saved).additional, saved.additional);
    editable.form[changed] = ' '.repeat(3);
    assert.throws(() => validateGetInvolvedContent(type, editable, allowed), /required/);
    editable.form[changed] = 'Valid wording';
    if (featuredTypes.includes(type)) {
      editable.additional.featured[0].steps = ['x'.repeat(301)];
      assert.throws(() => validateGetInvolvedContent(type, editable, allowed), /300 characters/);
    }
  }
});

test('Contact new link title defaults safely and custom heading, topics and links are preserved', async () => {
  const doc = { ...structuredClone(contactDefaults), revision: 4 };
  delete doc.help.rehomeTitle;
  doc.form.heading = 'Custom form heading';
  doc.form.description = 'Share a few details below and the {organization} team will get back to you by email or phone.';
  doc.help.heading = 'Go straight to the right place.';
  doc.form.topics[0].label = 'Custom topic';
  const pub = contactContent(doc);
  assert.equal(pub.help.rehomeTitle, 'Rehome your pet');
  assert.equal(pub.form.heading, 'Custom form heading');
  assert.equal(pub.form.description, 'All fields are required.');
  assert.equal(pub.help.heading, 'How can we help?');
  assert.equal(doc.help.heading, 'Go straight to the right place.');
  assert.equal(pub.form.topics[0].label, 'Custom topic');
  assert.equal(pub.revision, undefined);
  assert.equal(doc.help.rehomeTitle, undefined);
  const admin = contactContent(doc, true);
  admin.help.rehomeTitle = 'Find a new home';
  const candidate = new Contact({ ...admin, key: 'contact' });
  await candidate.validate();
  assert.equal(contactContent(candidate.toObject()).help.rehomeTitle, 'Find a new home');
  assert.deepEqual(contactContent(candidate.toObject()).form.topics, doc.form.topics);
});
