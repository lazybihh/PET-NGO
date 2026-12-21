import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import net from 'node:net';
import { once } from 'node:events';
import { animalContent, animalOptionDefaults, validateAnimalFieldDefinitions, validateAnimalOptionSets } from '../models/Adoption.js';

// A fresh random test database is used; the normal project database is never reset.
const uri = process.env.TEST_MONGODB_URI;
const origin = 'http://localhost:5173';

async function freePort() {
  const server = net.createServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address();
  await new Promise(resolve => server.close(resolve));
  return port;
}

test('Adoption option sets keep stable meanings and serialize custom and legacy profile values', () => {
  const options = structuredClone(animalOptionDefaults);
  options.dogs.unshift({ id: 'gentle-dogs', label: 'Dog-friendly', active: true, meaning: 'yes', standard: false });
  assert.deepEqual(validateAnimalOptionSets(options), options);

  const duplicate = structuredClone(options);
  duplicate.dogs[1].label = ' dog-friendly ';
  assert.throws(() => validateAnimalOptionSets(duplicate), /labels must be unique/);
  const missingStandard = structuredClone(options);
  missingStandard.cats = missingStandard.cats.filter(item => item.id !== 'yes');
  missingStandard.cats.push({ id: 'temporary-option', label: 'Temporary option', active: true, meaning: 'yes', standard: false });
  assert.throws(() => validateAnimalOptionSets(missingStandard), /Keep all standard/);
  const invalidMeaning = structuredClone(options);
  invalidMeaning.dogs.find(item => item.id === 'gentle-dogs').meaning = 'no';
  assert.doesNotThrow(() => validateAnimalOptionSets(invalidMeaning));
  invalidMeaning.dogs.find(item => item.id === 'yes').meaning = 'no';
  assert.throws(() => validateAnimalOptionSets(invalidMeaning), /standard compatibility meaning/);

  const fields = [
    { id: 'coat-notes', label: 'Coat notes', type: 'shortText', active: true, options: [] },
    { id: 'handling-style', label: 'Handling style', type: 'dropdown', active: true, options: [{ id: 'gentle', label: 'Gentle handling', active: true }] },
    { id: 'care-notes', label: 'Care notes', type: 'longText', active: false, options: [] },
  ];
  assert.deepEqual(validateAnimalFieldDefinitions(fields), fields);
  const duplicateField = structuredClone(fields);
  duplicateField[0].label = 'Vaccination';
  assert.throws(() => validateAnimalFieldDefinitions(duplicateField), /cannot replace predefined fields/);
  const noActiveOption = structuredClone(fields);
  noActiveOption[1].options[0].active = false;
  assert.throws(() => validateAnimalFieldDefinitions(noActiveOption), /at least one active option/);

  const animal = {
    _id: 'animal-id',
    compatibility: { dogs: 'gentle-dogs', cats: 'Yes', children: 'Not assessed' },
    specialCare: true,
    customFields: { 'coat-notes': 'Brown and white', 'handling-style': 'gentle', 'care-notes': 'Needs quiet introductions.' },
    sample: false,
  };
  const publicAnimal = animalContent(animal, false, options, fields);
  assert.equal(publicAnimal.compatibility.dogs, 'Yes');
  assert.equal(publicAnimal.compatibilityLabels.dogs, 'Dog-friendly');
  assert.equal(publicAnimal.compatibilityMeanings.dogs, 'yes');
  assert.equal(publicAnimal.compatibilityLabels.cats, 'Yes');
  assert.equal(publicAnimal.specialCare, true);
  assert.deepEqual(publicAnimal.customFields.map(field => [field.label, field.value]), [
    ['Coat notes', 'Brown and white'],
    ['Handling style', 'Gentle handling'],
    ['Care notes', 'Needs quiet introductions.'],
  ]);
  assert.deepEqual(animalContent({ ...animal, customFields: {} }, false, options, fields).customFields, []);
  assert.equal(animalContent(animal, true, options).compatibility.dogs, 'gentle-dogs');
});

test('Adoption: example seed isolation, authenticated CRUD, application lifecycle and persistence', { skip: !uri, timeout: 120000 }, async () => {
  const { default: mongoose } = await import('mongoose');
  const { default: sharp } = await import('sharp');
  const dbName = `kps_t_${randomUUID().replaceAll('-', '').slice(0, 24)}`;
  const directory = await mkdtemp(path.join(tmpdir(), 'kps-adoption-test-'));
  const port = await freePort();
  const base = `http://127.0.0.1:${port}`;
  const email = 'owner@example.test';
  const password = `Test-${randomUUID()}`;
  let child;
  let log = '';
  let cookie = '';

  async function stop() {
    if (!child || child.exitCode !== null || child.signalCode !== null) return;
    child.kill();
    await once(child, 'exit');
  }

  async function start(demo = true) {
    child = spawn(process.execPath, ['server.js'], {
      cwd: new URL('../', import.meta.url),
      env: { ...process.env, NODE_ENV: 'test', ADOPTION_DEMO_MODE: String(demo), PORT: String(port), MONGODB_URI: uri, MONGODB_DB: dbName, CLIENT_ORIGIN: origin, OWNER_EMAIL: email, OWNER_PASSWORD: password, UPLOAD_DIR: directory },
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
    const data = await response.json();
    return { response, data };
  }

  function json(url, method, body) {
    return request(url, { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  }
  function multipart(url, method, content, file) {
    const form = new FormData();
    form.append('content', JSON.stringify(content));
    if (file) form.append('photo0', new Blob([file], { type: 'image/png' }), 'test.png');
    return request(url, { method, body: form });
  }
  function application(animalId, phone = '9000000001') {
    return { animalId, requestId: randomUUID(), fullName: 'Test Applicant', phone, email: 'applicant@example.test', locality: 'Test locality', housing: 'Owned home', experience: 'First-time adopter', permission: '', existingPets: '', householdAgreement: 'Everyone agrees', reason: 'Integration test', adult: true, consent: true };
  }
  try {
    await start();
    const examples = (await request('/api/animals')).data;
    assert.deepEqual(examples.map(a => a.slug), ['milo', 'luna', 'bruno', 'bella', 'oreo', 'daisy']);
    assert.ok(examples.every(a => a.sample === true && a.images.length === 3));
    assert.equal((await request('/api/animals?featured=true')).data.length, 4);
    assert.equal((await request('/api/animals/milo')).data.sample, true);
    assert.equal((await json('/api/adoption/applications', 'POST', application(examples[0].id))).response.status, 409);
    assert.equal((await request('/api/admin/adoption/applications')).response.status, 401);
    assert.equal((await request('/api/admin/adoption/options')).response.status, 401);
    assert.equal((await json('/api/admin/adoption/options', 'PUT', {})).response.status, 401);
    const login = await json('/api/auth/login', 'POST', { email, password });
    assert.equal(login.response.status, 200);
    cookie = login.response.headers.get('set-cookie').split(';')[0];
    const optionResponse = await request('/api/admin/adoption/options');
    assert.equal(optionResponse.response.status, 200);
    const optionDraft = structuredClone(optionResponse.data.optionSets);
    optionDraft.dogs.unshift({ id: 'gentle-dogs', label: 'Dog-friendly', active: true, meaning: 'yes', standard: false });
    optionDraft.dogs.push({ id: 'unused-choice', label: 'Unused custom choice', active: true, meaning: 'unknown', standard: false });
    optionDraft.cats.push({ id: 'cat-friendly', label: 'Comfortable with cats', active: true, meaning: 'yes', standard: false });
    optionDraft.children.push({ id: 'child-friendly', label: 'Comfortable with children', active: true, meaning: 'yes', standard: false });
    optionDraft.specialCare.push({ id: 'care-plan', label: 'Needs an individual care plan', active: true, meaning: 'yes', standard: false });
    const fieldDraft = [
      { id: 'exercise-level', label: 'Exercise preference', type: 'dropdown', active: true, options: [{ id: 'daily-walks', label: 'Daily walks', active: true }, { id: 'gentle-play', label: 'Gentle play', active: true }] },
      { id: 'favorite-toy', label: 'Favorite toy', type: 'shortText', active: true, options: [] },
      { id: 'care-notes', label: 'Additional care notes', type: 'longText', active: true, options: [] },
      { id: 'unused-note', label: 'Unused note', type: 'shortText', active: true, options: [] },
    ];
    const duplicateOptions = structuredClone(optionDraft);
    duplicateOptions.dogs[1].label = '  dog-friendly ';
    assert.equal((await json('/api/admin/adoption/options', 'PUT', { optionSets: duplicateOptions, fieldDefinitions: fieldDraft, revision: optionResponse.data.revision })).response.status, 400);
    const savedOptions = await json('/api/admin/adoption/options', 'PUT', { optionSets: optionDraft, fieldDefinitions: fieldDraft, revision: optionResponse.data.revision });
    assert.equal(savedOptions.response.status, 200, JSON.stringify(savedOptions.data));
    assert.equal(savedOptions.data.optionSets.dogs[0].id, 'gentle-dogs');
    assert.equal((await json('/api/admin/adoption/options', 'PUT', { optionSets: optionDraft, revision: optionResponse.data.revision })).response.status, 409);
    const listing = (await request('/api/admin/adoption')).data;
    listing.listing.heading = 'Updated adoption heading';
    assert.equal((await multipart('/api/admin/adoption', 'PUT', listing)).response.status, 200);
    const animal = { name: 'Integration test animal', species: 'Dog', age: 'Adult', gender: 'Male', breed: '', summary: 'Test record', description: '', careRequirements: '', health: {}, compatibility: { dogs: 'gentle-dogs', cats: 'cat-friendly', children: 'child-friendly' }, specialCare: 'care-plan', customFields: { 'exercise-level': 'daily-walks', 'favorite-toy': 'Rope toy', 'care-notes': 'Needs quiet introductions.' }, images: [''], published: true, featured: false };
    const png = await sharp({ create: { width: 24, height: 12, channels: 3, background: '#063d28' } }).png().toBuffer();
    const created = await multipart('/api/admin/animals', 'POST', animal, png);
    assert.equal(created.response.status, 201);
    assert.equal(created.data.sample, false);
    assert.equal((await fetch(`${base}${created.data.images[0]}`)).status, 200);
    const publicAnimal = (await request(`/api/animals/${created.data.slug}`)).data;
    assert.equal(publicAnimal.compatibility.dogs, 'Yes');
    assert.equal(publicAnimal.compatibilityLabels.dogs, 'Dog-friendly');
    assert.equal(publicAnimal.specialCare, true);
    assert.equal(publicAnimal.specialCareLabel, 'Needs an individual care plan');
    assert.deepEqual(publicAnimal.customFields.map(field => [field.label, field.value]), [
      ['Exercise preference', 'Daily walks'],
      ['Favorite toy', 'Rope toy'],
      ['Additional care notes', 'Needs quiet introductions.'],
    ]);
    const adminAnimal = (await request(`/api/admin/animals/${created.data.id}`)).data;
    assert.equal(adminAnimal.compatibility.dogs, 'gentle-dogs');
    assert.equal(adminAnimal.specialCare, 'care-plan');
    assert.equal(adminAnimal.customFields['favorite-toy'], 'Rope toy');
    assert.equal(optionResponse.data.optionSets.dogs[0].id, 'not-assessed');
    const currentOptions = (await request('/api/admin/adoption/options')).data;
    assert.equal(currentOptions.usage.dogs['gentle-dogs'], 1);
    assert.equal(currentOptions.fieldUsage['favorite-toy'], 1);
    const renamedOptions = structuredClone(savedOptions.data.optionSets);
    renamedOptions.dogs.find(item => item.id === 'gentle-dogs').label = 'Calm around dogs';
    renamedOptions.dogs.find(item => item.id === 'gentle-dogs').active = false;
    const renamedFields = structuredClone(savedOptions.data.fieldDefinitions);
    renamedFields.find(field => field.id === 'exercise-level').label = 'Exercise preference';
    renamedFields.find(field => field.id === 'exercise-level').options[0].label = 'Short daily walks';
    renamedFields.find(field => field.id === 'exercise-level').options.reverse();
    renamedFields.find(field => field.id === 'favorite-toy').active = false;
    renamedFields.unshift(renamedFields.pop());
    const savedRename = await json('/api/admin/adoption/options', 'PUT', { optionSets: renamedOptions, fieldDefinitions: renamedFields, revision: savedOptions.data.revision });
    assert.equal(savedRename.response.status, 200, JSON.stringify(savedRename.data));
    assert.equal(savedRename.data.fieldDefinitions[0].id, 'unused-note');
    assert.equal(savedRename.data.fieldDefinitions.find(field => field.id === 'exercise-level').options[0].id, 'gentle-play');
    const renamedAnimal = (await request(`/api/animals/${created.data.slug}`)).data;
    assert.equal(renamedAnimal.compatibilityLabels.dogs, 'Calm around dogs');
    assert.equal(renamedAnimal.compatibilityMeanings.dogs, 'yes');
    assert.deepEqual(renamedAnimal.customFields[0], { id: 'exercise-level', label: 'Exercise preference', type: 'dropdown', value: 'Short daily walks' });
    assert.equal(renamedAnimal.customFields.find(field => field.id === 'favorite-toy').value, 'Rope toy');
    const attemptedDelete = structuredClone(savedRename.data.optionSets);
    attemptedDelete.dogs = attemptedDelete.dogs.filter(item => item.id !== 'gentle-dogs');
    assert.equal((await json('/api/admin/adoption/options', 'PUT', { optionSets: attemptedDelete, revision: savedRename.data.revision })).response.status, 409);
    const attemptedFieldDelete = structuredClone(savedRename.data.fieldDefinitions).filter(field => field.id !== 'favorite-toy');
    assert.equal((await json('/api/admin/adoption/options', 'PUT', { optionSets: savedRename.data.optionSets, fieldDefinitions: attemptedFieldDelete, revision: savedRename.data.revision })).response.status, 409);
    const attemptedTypeChange = structuredClone(savedRename.data.fieldDefinitions);
    attemptedTypeChange.find(field => field.id === 'favorite-toy').type = 'longText';
    assert.equal((await json('/api/admin/adoption/options', 'PUT', { optionSets: savedRename.data.optionSets, fieldDefinitions: attemptedTypeChange, revision: savedRename.data.revision })).response.status, 409);
    const attemptedOptionDelete = structuredClone(savedRename.data.fieldDefinitions);
    attemptedOptionDelete.find(field => field.id === 'exercise-level').options = attemptedOptionDelete.find(field => field.id === 'exercise-level').options.filter(item => item.id !== 'daily-walks');
    assert.equal((await json('/api/admin/adoption/options', 'PUT', { optionSets: savedRename.data.optionSets, fieldDefinitions: attemptedOptionDelete, revision: savedRename.data.revision })).response.status, 409);
    const deleteUnused = structuredClone(savedRename.data.optionSets);
    deleteUnused.dogs = deleteUnused.dogs.filter(item => item.id !== 'unused-choice');
    const deleteUnusedFields = structuredClone(savedRename.data.fieldDefinitions).filter(field => field.id !== 'unused-note');
    const deletedUnused = await json('/api/admin/adoption/options', 'PUT', { optionSets: deleteUnused, fieldDefinitions: deleteUnusedFields, revision: savedRename.data.revision });
    assert.equal(deletedUnused.response.status, 200, JSON.stringify(deletedUnused.data));
    const inactiveOptionSelection = { ...animal, name: 'Inactive option test', images: [], compatibility: { ...animal.compatibility, dogs: 'yes' } };
    assert.equal((await multipart('/api/admin/animals', 'POST', inactiveOptionSelection)).response.status, 400);
    const inactiveSelection = { ...animal, name: 'Inactive field test', images: [], compatibility: { dogs: 'yes', cats: 'yes', children: 'yes' }, customFields: { 'favorite-toy': 'Rope toy' } };
    assert.equal((await multipart('/api/admin/animals', 'POST', inactiveSelection)).response.status, 400);
    const a = application(created.data.id);
    const b = application(created.data.id, '9000000002');
    assert.equal((await json('/api/adoption/applications', 'POST', a)).response.status, 201);
    assert.equal((await json('/api/adoption/applications', 'POST', a)).response.status, 201);
    assert.equal((await json('/api/adoption/applications', 'POST', b)).response.status, 201);
    const applications = (await request('/api/admin/adoption/applications')).data.items;
    assert.equal(applications.length, 2);
    const first = applications.find(item => item.animal === created.data.id);
    async function status(record, value) {
      const result = await json(`/api/admin/adoption/applications/${record._id}`, 'PATCH', { status: value, notes: 'Test note', revision: record.revision });
      assert.equal(result.response.status, 200, JSON.stringify(result.data));
      return result.data;
    }
    const review = await status(first, 'under_review');
    const approved = await status(review, 'approved');
    assert.equal((await request(`/api/animals/${created.data.slug}`)).data.status, 'pending');
    assert.equal((await json('/api/adoption/applications', 'POST', application(created.data.id, '9000000003'))).response.status, 409);
    await status(approved, 'completed');
    assert.equal((await request(`/api/animals/${created.data.slug}`)).response.status, 404);
    const other = applications.find(item => item._id !== first._id);
    assert.equal((await request(`/api/admin/adoption/applications/${other._id}`)).data.status, 'closed');
    // Regression: archiving an animal must work (the immutable sample flag must not block the update).
    const archiveCandidate = await multipart('/api/admin/animals', 'POST', { ...animal, name: 'Archive regression animal', compatibility: { dogs: 'yes', cats: 'yes', children: 'yes' }, specialCare: 'yes', customFields: {}, images: [] });
    assert.equal(archiveCandidate.response.status, 201);
    const archivedAnimal = await json(`/api/admin/animals/${archiveCandidate.data.id}`, 'DELETE', { revision: archiveCandidate.data.revision });
    assert.equal(archivedAnimal.response.status, 200, JSON.stringify(archivedAnimal.data));
    const archivedRecord = (await request(`/api/admin/animals/${archiveCandidate.data.id}`)).data;
    assert.equal(archivedRecord.archived, true);
    assert.equal(archivedRecord.published, false);
    // Restart with demo disabled: example records remain in MongoDB but never in public responses.
    await stop();
    await start(false);
    assert.equal((await request('/api/animals')).data.length, 0);
    assert.equal((await request('/api/animals/milo')).response.status, 404);
    assert.equal((await request('/api/admin/animals?status=sample')).data.total, 6);
    assert.equal((await request('/api/adoption')).data.listing.heading, 'Updated adoption heading');
    assert.equal((await request('/api/admin/adoption/options')).data.optionSets.dogs.find(item => item.id === 'gentle-dogs').label, 'Calm around dogs');
    const persistedFields = (await request('/api/admin/adoption/options')).data.fieldDefinitions;
    assert.equal(persistedFields.find(field => field.id === 'exercise-level').options[0].label, 'Short daily walks');
    assert.equal((await request(`/api/animals/${created.data.slug}`)).data.customFields.find(field => field.id === 'exercise-level').value, 'Short daily walks');
    await stop();
    await start(true);
    assert.deepEqual((await request('/api/animals')).data.map(a => a.id), examples.map(a => a.id));
  } finally {
    await stop();
    const connection = await mongoose.createConnection(uri, { dbName, serverSelectionTimeoutMS: 5000 }).asPromise();
    try { await connection.dropDatabase(); }
    finally { await connection.close(); await rm(directory, { recursive: true, force: true }); }
  }
});
