import { test } from 'node:test';
import assert from 'node:assert/strict';
import HumanRescue, { initializeHumanRescue, validatePageContent, pageContent } from '../models/HumanRescue.js';
import AnimalRescue from '../models/AnimalRescue.js';

test('Human Rescue initializes independent, valid content without overwriting existing data', async () => {
  const init = HumanRescue.init, update = HumanRescue.updateOne;
  let defaults;
  try {
    HumanRescue.init = async () => {};
    HumanRescue.updateOne = async (filter, change, options) => {
      assert.deepEqual(filter, { key: 'human-rescue' });
      assert.deepEqual(Object.keys(change), ['$setOnInsert']);
      assert.equal(options.upsert, true);
      defaults = change.$setOnInsert;
    };
    await initializeHumanRescue();
  } finally { HumanRescue.init = init; HumanRescue.updateOne = update; }
  const {createdAt, updatedAt, ...fields} = defaults;
  const doc = new HumanRescue(fields);
  await doc.validate();
  const content = pageContent(doc.toObject());
  assert.equal(validatePageContent(content), true);
  assert.equal(content.related.recordIds.length, 0);
  assert.equal(content.emergency.description.includes('112'), true);
  assert.notEqual(HumanRescue.collection.name, AnimalRescue.collection.name);
  assert.equal(validatePageContent({...content, unknown: true}), false);
  assert.equal(validatePageContent({...content, related: {...content.related, recordIds: ['a','a']}}), false);
});
