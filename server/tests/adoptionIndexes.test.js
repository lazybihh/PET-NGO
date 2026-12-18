import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import AdoptionApplication from '../models/AdoptionApplication.js';

const uri = process.env.TEST_MONGODB_URI;

test('Adoption application indexes initialize with a legacy animal_1 index', { skip: !uri, timeout: 30000 }, async () => {
  const dbName = `kps_idx_${randomUUID().replaceAll('-', '').slice(0, 24)}`;
  await mongoose.connect(uri, { dbName, serverSelectionTimeoutMS: 10000 });
  try {
    await mongoose.connection.collection('adoptionapplications').createIndex({ animal: 1 }, { name: 'animal_1' });
    await AdoptionApplication.init();

    const indexes = await mongoose.connection.collection('adoptionapplications').listIndexes().toArray();
    assert.ok(indexes.some(index => index.name === 'animal_1' && !index.unique));
    assert.ok(indexes.some(index =>
      index.name === 'animal_approved_unique'
      && index.unique
      && index.partialFilterExpression?.status === 'approved'
    ));
  } finally {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
});
