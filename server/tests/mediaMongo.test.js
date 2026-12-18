import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import { Media, kinds, initializeMedia, editableMedia, applyCategories } from '../models/Media.js';

const uri = process.env.TEST_MONGODB_URI;

test('MongoDB: category deletion is an atomic revision-checked update, retained after reconnect', { skip: !uri, timeout: 60000 }, async () => {
  const dbName = `kps_media_${randomUUID().replaceAll('-', '').slice(0, 24)}`;
  await mongoose.connect(uri, { dbName, serverSelectionTimeoutMS: 10000 });
  try {
    await initializeMedia();
    const expected = {};
    for (const key of kinds) {
      const original = await Media.findOne({ key }).lean();
      const draft = editableMedia(original);
      applyCategories(draft, [{ id: 'other', label: 'Other' }]);
      delete draft.updatedAt;
      delete draft.revision;
      const update = { $set: draft, $inc: { revision: 1 } };
      const filter = { key, revision: original.revision };
      const results = await Promise.all([
        Media.findOneAndUpdate(filter, update, { new: true, runValidators: true }).lean(),
        Media.findOneAndUpdate(filter, update, { new: true, runValidators: true }).lean(),
      ]);
      assert.equal(results.filter(Boolean).length, 1);
      expected[key] = draft.records;
    }
    await mongoose.disconnect();
    await mongoose.connect(uri, { dbName, serverSelectionTimeoutMS: 10000 });
    await initializeMedia(); // initialization must not restore deleted categories or duplicate data
    for (const key of kinds) {
      const saved = await Media.findOne({ key }).lean();
      assert.deepEqual(saved.categories, [{ id: 'other', label: 'Other' }]);
      assert.deepEqual(saved.records, expected[key]);
      assert.equal(saved.revision, 1);
    }
  } finally {
    if (mongoose.connection.readyState === 1 && mongoose.connection.name === dbName) await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
});
