import { test } from 'node:test';
import assert from 'node:assert/strict';
import About, { defaults, aboutContent, aboutCarouselPatch } from '../models/About.js';
test('carousel defaults validate and development previews require no extra flag', async () => {
  await new About(defaults).validate();
  const old = process.env.NODE_ENV;
  try {
    process.env.NODE_ENV = 'development';
    assert.equal(aboutContent(defaults, true).team.members.length, 10);
    assert.equal(aboutContent(defaults).team.members.length, 10);
    delete process.env.NODE_ENV;
    assert.equal(aboutContent(defaults, true).team.members.length, 3);
  } finally { if (old === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = old; }
});
test('migration retains custom headings, paragraphs, images and deleted team', () => {
  const doc = structuredClone(defaults);
  delete doc.who; delete doc.introduction.points; doc.introduction.heading = 'Custom'; doc.introduction.paragraphs = ['Custom copy']; doc.introduction.image = '/uploads/about/custom.webp'; doc.team.members = [];
  const patch = aboutCarouselPatch(doc);
  assert.deepEqual(patch.who, defaults.who);
  assert.deepEqual(patch['introduction.points'], defaults.introduction.points);
  for (const key of ['introduction.heading','introduction.paragraphs','introduction.image','team.members']) assert.equal(patch[key], undefined);
  assert.equal(aboutCarouselPatch({...doc, carouselApplied: true}), null);
});
test('invalid highlight count rejected', async () => {
  const doc = structuredClone(defaults); doc.who.points = ['Only one'];
  await assert.rejects(new About(doc).validate());
});
test('demo profiles cannot be verified even through model validation', async () => {
  const doc = structuredClone(defaults); doc.team.members[3].verified = true;
  await assert.rejects(new About(doc).validate());
});
test('production excludes demo profiles without additional configuration', () => {
  const env = process.env.NODE_ENV;
  try {
    process.env.NODE_ENV = 'production';
    assert.equal(aboutContent(defaults, true).team.members.length, 3);
    process.env.NODE_ENV = 'development';
    assert.equal(aboutContent(defaults, true).team.members.length, 10);
  } finally {
    if (env === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = env;
  }
});
