import { test } from 'node:test';
import assert from 'node:assert/strict';
import About, { defaults as aboutDefaults, aboutWelfarePatch, aboutContent } from '../models/About.js';
import { Home, defaults as homeDefaults, homeWelfarePatch, validateHome, pageContent } from '../models/Home.js';

function applyPatch(doc, patch) {
  for (const [path, value] of Object.entries(patch)) {
    const parts = path.split('.');
    const target = parts.slice(0, -1).reduce((obj, key) => obj[key], doc);
    target[parts.at(-1)] = structuredClone(value);
  }
  return doc;
}

test('About welfare split updates old defaults and preserves customized content, photos and team', async () => {
  await new About(aboutDefaults).validate();
  const legacy = structuredClone(aboutDefaults);
  legacy.introduction.eyebrow = 'Who we are';
  legacy.introduction.heading = 'Compassion has';
  legacy.introduction.highlightedText = 'no boundaries.';
  legacy.introduction.paragraphs = ['Custom animal welfare copy'];
  legacy.story.eyebrow = 'Our story';
  legacy.story.heading = 'Built on';
  legacy.story.highlightedText = 'kindness.';
  legacy.story.image = '/uploads/about/custom.webp';
  legacy.story.imageAlt = 'Feeding dogs outdoors';
  legacy.team.members = [];
  const upgraded = applyPatch(legacy, aboutWelfarePatch(legacy));
  assert.equal(upgraded.introduction.heading, aboutDefaults.introduction.heading);
  assert.equal(upgraded.story.eyebrow, 'Human welfare');
  assert.deepEqual(upgraded.introduction.paragraphs, ['Custom animal welfare copy']);
  assert.equal(upgraded.story.image, '/uploads/about/custom.webp');
  assert.equal(upgraded.story.imageAlt, 'Feeding dogs outdoors');
  assert.deepEqual(upgraded.team.members, []);
  assert.equal(aboutWelfarePatch(upgraded), null);
  await new About(upgraded).validate();
  assert.equal('welfareSplitApplied' in aboutContent(upgraded), false);
});

test('About legacy story uses human welfare photo and caption only when both photo fields are original', () => {
  const legacy = structuredClone(aboutDefaults);
  legacy.story.image = '/images/about/our-story.jpg';
  legacy.story.imageAlt = 'Feeding dogs outdoors';
  legacy.story.buttonText = 'Explore our activities';
  const patch = aboutWelfarePatch(legacy);
  assert.equal(patch['story.image'], aboutDefaults.story.image);
  assert.equal(patch['story.imageAlt'], aboutDefaults.story.imageAlt);
  assert.equal(patch['story.buttonText'], 'Explore human welfare');
});

test('Home adds fourth card once, preserving old card positions, images, banners and stable selected IDs', async () => {
  const legacy = structuredClone(homeDefaults);
  legacy.work.cards.pop();
  legacy.work.cards[1].image = '/uploads/home/custom.webp';
  legacy.work.cards[1].title = 'Custom feeding title';
  legacy.introduction.description = 'Custom homepage copy';
  legacy.work.description = 'Different causes, united by one purpose.';
  legacy.featured.activities = {...legacy.featured.activities, automatic: false, ids: ['activity-2']};
  const original = structuredClone(legacy);
  const upgraded = applyPatch(legacy, homeWelfarePatch(legacy));
  assert.deepEqual(upgraded.work.cards.slice(0, 3), original.work.cards);
  assert.equal(upgraded.work.cards[3].title, 'Human Rescue');
  assert.deepEqual(upgraded.featured, original.featured);
  assert.deepEqual(upgraded.banners, original.banners);
  assert.equal(upgraded.introduction.description, original.introduction.description);
  assert.equal(upgraded.work.description, homeDefaults.work.description);
  assert.equal(homeWelfarePatch(upgraded), null);
  assert.equal(validateHome(pageContent(upgraded)), true);
  await new Home(upgraded).validate();
  assert.equal('welfareSplitApplied' in pageContent(upgraded), false);
});

 test('Repairs three-card Home even when an earlier migration flag exists', () => {
  const legacy = structuredClone(homeDefaults);
  legacy.work.cards.pop();
  legacy.welfareSplitApplied = true;
  const patch = homeWelfarePatch(legacy);
  assert.equal(patch['work.cards'].length, 4);
  assert.equal(homeWelfarePatch(applyPatch(legacy, patch)), null);
});
 test('Repairs original About headings even when earlier migration flag exists', () => {
  const legacy = structuredClone(aboutDefaults);
  legacy.welfareSplitApplied = true;
  legacy.story.heading = 'Built on';
  legacy.story.paragraphs = ['Custom text'];
  const patch = aboutWelfarePatch(legacy);
  assert.equal(patch['story.heading'], aboutDefaults.story.heading);
  assert.equal(patch['story.paragraphs'], undefined);
  assert.equal(aboutWelfarePatch(applyPatch(legacy, patch)), null);
});
