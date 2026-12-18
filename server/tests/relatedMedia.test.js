import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Media, defaults, applyCategories, publicMedia } from '../models/Media.js';
import AnimalRescue, * as rescue from '../models/AnimalRescue.js';
import AnimalFeeding, * as feeding from '../models/AnimalFeeding.js';
import HumanWelfare, * as welfare from '../models/HumanWelfare.js';

// Exercise the exact browser selection helper without loading React or Vite.
const source = await readFile(new URL('../../src/data/mediaData.js', import.meta.url), 'utf8');
const { selectRelatedRecords } = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
const modules = [
  [AnimalRescue, rescue, 'stories', ['story-1', 'story-5']],
  [AnimalFeeding, feeding, 'activities', ['activity-1']],
  [HumanWelfare, welfare, 'activities', ['activity-3', 'activity-7']],
];

// Derive complete existing defaults from the actual initializer without a database connection.
async function initialPage(Model, mod) {
  const init = Model.init;
  const updateOne = Model.updateOne;
  let defaults;
  Model.init = async () => Model;
  Model.updateOne = async (_, update) => { defaults = update.$setOnInsert; };
  try {
    const initialize = Object.entries(mod).find(([key]) => key.startsWith('initialize'))[1];
    await initialize();
    return defaults;
  } finally {
    Model.init = init;
    Model.updateOne = updateOne;
  }
}

for (const [Model, mod, kind, ids] of modules) {
  test(`${Model.modelName}: existing content, selection validation and category deletion`, async () => {
    const document = await initialPage(Model, mod);
    const original = mod.pageContent(document);
    assert.deepEqual(original.related.recordIds, ids);
    const legacy = structuredClone(document);
    delete legacy.related.recordIds;
    assert.deepEqual(mod.pageContent(legacy).related.recordIds, ids);
    assert.equal(mod.validatePageContent(mod.pageContent(legacy)), true);
    assert.equal(Object.hasOwn(legacy.related, 'recordIds'), false);
    for (const invalid of [[''], ['a', 'a'], ['a', 'b', 'c'], [123], ['A'], ['../bad'], null]) {
      const next = structuredClone(original);
      next.related.recordIds = invalid;
      assert.equal(mod.validatePageContent(next), false);
    }
    for (const valid of [[], ['custom-id'], [...ids].reverse()]) {
      const next = structuredClone(original);
      next.related.recordIds = valid;
      assert.equal(mod.validatePageContent(next), true);
      const candidate = new Model(next);
      await candidate.validate();
      assert.deepEqual(mod.pageContent(candidate.toObject()).related.recordIds, valid);
    }
    const media = new Media({ key: kind, ...structuredClone(defaults[kind]) }).toObject();
    const before = selectRelatedRecords(publicMedia(media, true).records, ids);
    assert.deepEqual(before.map(record => record.id), ids);
    applyCategories(media, [{ id: 'other', label: 'Other' }]);
    const after = selectRelatedRecords(publicMedia(media, true).records, ids);
    assert.deepEqual(after, before.map(record => ({ ...record, category: 'Other', categoryId: 'other' })));
    assert.deepEqual(selectRelatedRecords(publicMedia(media, true).records, [...ids].reverse()).map(record => record.id), [...ids].reverse());
    assert.deepEqual(selectRelatedRecords(publicMedia(media, false).records, ids), []);
    media.records.find(record => record.id === ids[0]).published = false;
    assert.deepEqual(selectRelatedRecords(publicMedia(media, true).records, ids).map(record => record.id), ids.slice(1));
    media.records = media.records.filter(record => !ids.includes(record.id));
    assert.deepEqual(selectRelatedRecords(publicMedia(media, true).records, ids), []);
  });
}
