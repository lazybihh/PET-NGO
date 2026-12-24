import mongoose from 'mongoose';
import { animalProfileFields, publicProfileFields } from './adoptionProfileFields.js';

const text = (maxlength = 180, required = true) => ({ type: String, trim: true, maxlength, required, ...(required ? {} : { default: '' }) });
const nested = fields => new mongoose.Schema(fields, { _id: false, strict: 'throw' });
const image = () => text(350, false);
const bounded = (max, exact = false) => ({ validator: items => exact ? items.length === max : items.length <= max, message: 'Invalid number of items.' });

// Initialize only missing page content. Example profiles are isolated from live applications.
export const defaults = {
  banner: { image: '/images/banner-share.jpg', alt: 'Kind Pet Soul — Every life deserves love' },
  introduction: { eyebrow: 'A home for every soul', heading: 'Give a little love.', highlightedText: 'Change a life.', description: 'Adoption is the beginning of a lifelong commitment. A safe home, patient care and companionship can make a meaningful difference to an animal’s life. Take your time to find a companion whose needs fit your household.' },
  listing: { eyebrow: 'Find your companion', heading: 'Meet our little souls.' },
  process: { eyebrow: 'The adoption journey', heading: 'From rescue to forever.', steps: [
    { title: 'Find a companion', description: 'Read the profiles and consider the care each animal needs.' },
    { title: 'Express interest', description: 'Send an application for an available animal.' },
    { title: 'Meet and review', description: 'The team can discuss suitability and any further checks.' },
    { title: 'Welcome home', description: 'An approved adoption can proceed to an agreed handover.' },
  ], note: 'Contact the team to confirm screening and handover requirements.' },
  faq: { eyebrow: 'Helpful information', heading: 'Frequently asked questions.', items: [
    { question: 'Can I apply for an animal online?', answer: 'Yes. Open an available animal’s profile and complete the adoption application.' },
    { question: 'What should I prepare?', answer: 'Consider daily care, veterinary expenses, household agreement and a safe living environment.' },
    { question: 'Can I meet an animal first?', answer: 'Contact the team to discuss whether a meeting can be arranged.' },
    { question: 'Does applying reserve an animal?', answer: 'No. An application is not a reservation or approval.' },
  ] },
  metadata: { title: 'Adoption | Kind Pet Soul', description: 'Explore responsible animal adoption and find a companion through Kind Pet Soul.', ogImage: '' },
};
const defaultOptions = () => Object.fromEntries(['dogs', 'cats', 'children', 'specialCare'].map(key => [key, [
  { id: 'not-assessed', label: 'Not assessed', active: true, meaning: 'unknown', standard: true },
  { id: 'yes', label: 'Yes', active: true, meaning: 'yes', standard: true },
  { id: 'no', label: 'No', active: true, meaning: 'no', standard: true },
]]));
export const animalOptionDefaults = defaultOptions();
export const animalOptionFields = {
  dogs: 'Compatible with dogs',
  cats: 'Compatible with cats',
  children: 'Compatible with children',
  specialCare: 'Special care',
};
const animalOption = nested({
  id: { type: String, required: true, maxlength: 64 },
  label: text(100),
  active: { type: Boolean, required: true },
  meaning: { type: String, enum: ['yes', 'no', 'unknown'], required: true },
  standard: { type: Boolean, default: false },
});
const optionSetFields = Object.fromEntries(Object.keys(animalOptionFields).map(key => [key, { type: [animalOption], required: true }]));
const customOption = nested({
  id: { type: String, required: true, maxlength: 64 },
  label: text(100),
  active: { type: Boolean, required: true },
});
const customField = nested({
  id: { type: String, required: true, maxlength: 64 },
  label: text(100),
  type: { type: String, enum: ['dropdown', 'shortText', 'longText'], required: true },
  active: { type: Boolean, required: true },
  options: { type: [customOption], default: [] },
});
const profileField = nested({
  id: text(64), group: { type: String, enum: ['health','compatibility'], required: true },
  label: text(100), type: { type: String, enum: ['shortText','longText','dropdown'], required: true },
  options: { type: [nested({ id: text(64), label: text(100) })], default: [] },
  value: text(3000, false),
});
const schema = new mongoose.Schema({
  key: { type: String, enum: ['adoption'], default: 'adoption', unique: true, immutable: true },
  revision: { type: Number, default: 0, min: 0 },
  optionRevision: { type: Number, default: 0, min: 0 },
  animalRevision: { type: Number, default: 0, min: 0 },
  optionSets: { type: nested(optionSetFields), default: defaultOptions },
  fieldDefinitions: { type: [customField], default: () => [] },
  profileTemplates: { type: [profileField], default: undefined },
  banner: { type: nested({ image: image(), alt: text(250) }), required: true },
  introduction: { type: nested({ eyebrow: text(), heading: text(), highlightedText: text(180, false), description: text(3000) }), required: true },
  listing: { type: nested({ eyebrow: text(), heading: text() }), required: true },
  process: { type: nested({ eyebrow: text(), heading: text(), steps: { type: [nested({ title: text(), description: text(3000) })], validate: bounded(4, true) }, note: text(3000) }), required: true },
  faq: { type: nested({ eyebrow: text(), heading: text(), items: { type: [nested({ question: text(250), answer: text(3000) })], validate: bounded(30) } }), required: true },
  metadata: { type: nested({ title: text(120), description: text(320), ogImage: image() }), required: true },
}, { timestamps: true, strict: 'throw' });
export const Adoption = mongoose.model('Adoption', schema);
export const pageKeys = Object.keys(defaults);
export function pageContent(doc, admin = false) {
  const result = Object.fromEntries(pageKeys.map(key => [key, doc[key]]));
  return admin ? { ...result, revision: doc.revision } : result;
}

// Existing demonstration profiles. Seed only in demonstration mode; never overwrite edits.
const sampleAnimals = [
  {
    slug: 'milo',
    name: 'Milo',
    species: 'Dog',
    age: 'Young',
    gender: 'Male',
    breed: 'Indie',
    status: 'available',
    published: true,
    featured: true,
    sample: true,

    images: [
      '/images/adoption-1.jpg',
      '/images/adoption-1-2.jpg',
      '/images/adoption-1-3.jpg',
    ],

    summary:
      'A tan and white dog with a bright smile.',

    description:
      'Meet Milo, a young tan Indie dog with a warm expression and beautiful white markings.',

    careRequirements: '',
    health: {},
    compatibility: {},
    specialCare: null,
  },

  {
    slug: 'luna',
    name: 'Luna',
    species: 'Cat',
    age: 'Young',
    gender: 'Female',
    breed: 'Domestic Shorthair',
    status: 'available',
    published: true,
    featured: true,
    sample: true,

    images: [
      '/images/adoption-2.jpg',
      '/images/adoption-2-2.jpg',
      '/images/adoption-2-3.jpg',
    ],

    summary:
      'A beautiful ginger and white feline companion.',

    description:
      'Luna is a young cat with lovely ginger and white markings and expressive eyes.',

    careRequirements: '',
    health: {},
    compatibility: {},
    specialCare: null,
  },

  {
    slug: 'bruno',
    name: 'Bruno',
    species: 'Dog',
    age: 'Adult',
    gender: 'Male',
    breed: 'Indie',
    status: 'available',
    published: true,
    featured: true,
    sample: true,

    images: [
      '/images/adoption-3.jpg',
      '/images/adoption-3-2.jpg',
      '/images/adoption-3-3.jpg',
    ],

    summary:
      'A handsome black and tan companion with a lovely smile.',

    description:
      'Bruno is an adult Indie dog with distinctive black and tan markings.',

    careRequirements: '',
    health: {},
    compatibility: {},
    specialCare: null,
  },

  {
    slug: 'bella',
    name: 'Bella',
    species: 'Dog',
    age: 'Young',
    gender: 'Female',
    breed: 'Indie',
    status: 'available',
    published: true,
    featured: true,
    sample: true,

    images: [
      '/images/adoption-4.jpg',
      '/images/adoption-4-2.jpg',
      '/images/adoption-4-3.jpg',
    ],

    summary:
      'A lovely young soul with beautiful brown and white markings.',

    description:
      'Bella is a young Indie dog with a white coat, warm brown patches and an expressive face.',

    careRequirements: '',
    health: {},
    compatibility: {},
    specialCare: null,
  },

  {
    slug: 'oreo',
    name: 'Oreo',
    species: 'Cat',
    age: 'Adult',
    gender: 'Male',
    breed: 'Domestic Shorthair',
    status: 'available',
    published: true,
    featured: false,
    sample: true,

    images: [
      '/images/adoption-5.jpg',
      '/images/adoption-5-2.jpg',
      '/images/adoption-5-3.jpg',
    ],

    summary:
      'A striking black and white cat with expressive green eyes.',

    description:
      'Oreo is an adult cat with a distinctive black and white coat.',

    careRequirements: '',
    health: {},
    compatibility: {},
    specialCare: null,
  },

  {
    slug: 'daisy',
    name: 'Daisy',
    species: 'Dog',
    age: 'Adult',
    gender: 'Female',
    breed: 'Indie',
    status: 'available',
    published: true,
    featured: false,
    sample: true,

    images: [
      '/images/adoption-6.jpg',
      '/images/adoption-6-2.jpg',
      '/images/adoption-6-3.jpg',
    ],

    summary:
      'A golden-brown dog with a warm expression.',

    description:
      'Daisy is an adult dog with a beautiful golden-brown coat.',

    careRequirements: '',
    health: {},
    compatibility: {},
    specialCare: null,
  },
];

const animalSchema = new mongoose.Schema({
  slug: { type: String, required: true, unique: true, immutable: true, match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/, maxlength: 100 },
  name: text(100),
  species: { type: String, enum: ['Dog', 'Cat'], required: true },
  age: { type: String, enum: ['Young', 'Adult', 'Senior'], required: true },
  gender: { type: String, enum: ['Male', 'Female'], required: true },
  breed: text(120, false),
  summary: text(300, false),
  description: text(6000, false),
  careRequirements: text(3000, false),
  health: { type: nested({ vaccination: text(250, false), sterilisation: text(250, false), deworming: text(250, false), medicalNeeds: text(1500, false) }), default: () => ({}) },
  compatibility: { type: nested(Object.fromEntries(['dogs', 'cats', 'children'].map(key => [key, { type: String, default: 'not-assessed' }]))), default: () => ({}) },
  specialCare: { type: String, default: 'not-assessed' },
  customFields: { type: mongoose.Schema.Types.Mixed, default: () => ({}) },
  profileFields: { type: [profileField], default: undefined },
  images: { type: [image()], validate: bounded(5), default: [] },
  sample: { type: Boolean, default: false, immutable: true },
  published: { type: Boolean, default: false },
  featured: { type: Boolean, default: false },
  status: { type: String, enum: ['available', 'pending', 'adopted'], default: 'available', index: true },
  archived: { type: Boolean, default: false },
  approvedApplication: { type: mongoose.Schema.Types.ObjectId, ref: 'AdoptionApplication', default: null },
  revision: { type: Number, default: 0, min: 0 },
}, { timestamps: true, strict: 'throw' });
animalSchema.index({ published: 1, archived: 1, status: 1, createdAt: -1 });
export const Animal = mongoose.model('Animal', animalSchema);
export const demoMode = process.env.ADOPTION_DEMO_MODE === undefined
  ? process.env.NODE_ENV !== 'production'
  : process.env.ADOPTION_DEMO_MODE === 'true';
export const publicFilter = {
  published: true,
  archived: false,
  status: { $in: ['available', 'pending'] },
  ...(demoMode ? {} : { sample: { $ne: true } }),
};
export const animalFields = ['name', 'species', 'age', 'gender', 'breed', 'summary', 'description', 'careRequirements', 'health', 'compatibility', 'specialCare', 'customFields', 'images', 'published', 'featured'];
const optionIdPattern = /^[a-z0-9-]{1,64}$/;
const standardOptionIds = new Set(['yes', 'no', 'not-assessed']);
const fixedFieldIds = new Set([...Object.keys(animalOptionFields), 'vaccination', 'sterilisation', 'deworming', 'medical-needs', 'care-requirements']);
const fixedCareLabels = new Set([
  'vaccination', 'sterilisation', 'deworming', 'medical needs', 'compatible with dogs',
  'compatible with cats', 'compatible with children', 'special care', 'care requirements',
]);
function invalidOptions(message) {
  throw Object.assign(new Error(message), { status: 400 });
}
export function validateAnimalOptionSets(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input) || Object.keys(input).length !== Object.keys(animalOptionFields).length
    || Object.keys(input).some(key => !Object.hasOwn(animalOptionFields, key))) {
    invalidOptions('Choose a valid set of adoption options.');
  }
  const result = {};
  for (const [key, label] of Object.entries(animalOptionFields)) {
    const items = input[key];
    if (!Array.isArray(items) || items.length < 3 || items.length > 30) {
      invalidOptions(`${label} needs 3–30 options.`);
    }
    const ids = new Set();
    const labels = new Set();
    result[key] = items.map((item, index) => {
      if (!item || typeof item !== 'object' || Array.isArray(item)
        || Object.keys(item).some(name => !['id', 'label', 'active', 'meaning', 'standard'].includes(name))) {
        invalidOptions(`Invalid ${label.toLowerCase()} option ${index + 1}.`);
      }
      if (typeof item.id !== 'string' || !optionIdPattern.test(item.id) || ids.has(item.id)) {
        invalidOptions(`${label} options need unique stable IDs.`);
      }
      ids.add(item.id);
      const optionLabel = typeof item.label === 'string' ? item.label.trim() : '';
      if (!optionLabel || optionLabel.length > 100) {
        invalidOptions(`${label} option labels must contain 1–100 characters.`);
      }
      const normalizedLabel = optionLabel.toLocaleLowerCase('en-IN');
      if (labels.has(normalizedLabel)) {
        invalidOptions(`${label} option labels must be unique.`);
      }
      labels.add(normalizedLabel);
      const expectedMeaning = item.id === 'yes' ? 'yes' : item.id === 'no' ? 'no' : item.id === 'not-assessed' ? 'unknown' : null;
      if (!['yes', 'no', 'unknown'].includes(item.meaning) || (expectedMeaning && item.meaning !== expectedMeaning)) {
        invalidOptions(`${label} options must retain their standard compatibility meaning.`);
      }
      if (typeof item.active !== 'boolean') {
        invalidOptions(`${label} options need an active status.`);
      }
      const standard = standardOptionIds.has(item.id);
      if (item.standard !== undefined && item.standard !== standard) {
        invalidOptions('Standard options cannot be removed or changed.');
      }
      return { id: item.id, label: optionLabel, active: item.active, meaning: item.meaning, standard };
    });
    if ([...standardOptionIds].some(id => !ids.has(id))) {
      invalidOptions('Keep all standard adoption options.');
    }
    if (['yes', 'no', 'unknown'].some(meaning => !result[key].some(item => item.active && item.meaning === meaning))) {
      invalidOptions(`${label} needs an active option for each standard meaning.`);
    }
  }
  return result;
}
export function validateAnimalFieldDefinitions(input) {
  if (!Array.isArray(input) || input.length > 20) invalidOptions('Custom fields are limited to 20.');
  const ids = new Set();
  const labels = new Set(fixedCareLabels);
  return input.map((field, index) => {
    if (!field || typeof field !== 'object' || Array.isArray(field)
      || Object.keys(field).some(key => !['id', 'label', 'type', 'active', 'options'].includes(key))) {
      invalidOptions(`Invalid custom field ${index + 1}.`);
    }
    if (typeof field.id !== 'string' || !optionIdPattern.test(field.id) || fixedFieldIds.has(field.id) || ids.has(field.id)) {
      invalidOptions('Custom fields need unique stable IDs.');
    }
    ids.add(field.id);
    const label = typeof field.label === 'string' ? field.label.trim() : '';
    if (!label || label.length > 100) invalidOptions('Custom field labels must contain 1–100 characters.');
    const normalizedLabel = label.toLocaleLowerCase('en-IN');
    if (labels.has(normalizedLabel)) invalidOptions('Custom field labels must be unique and cannot replace predefined fields.');
    labels.add(normalizedLabel);
    if (!['dropdown', 'shortText', 'longText'].includes(field.type) || typeof field.active !== 'boolean') {
      invalidOptions('Choose a valid custom field type and active status.');
    }
    const options = field.options ?? [];
    if (!Array.isArray(options) || (field.type !== 'dropdown' && options.length)) {
      invalidOptions(`Only dropdown fields can contain options.`);
    }
    const seenIds = new Set();
    const seenLabels = new Set();
    const cleanOptions = options.map((option, optionIndex) => {
      if (!option || typeof option !== 'object' || Array.isArray(option)
        || Object.keys(option).some(key => !['id', 'label', 'active'].includes(key))) {
        invalidOptions(`Invalid option ${optionIndex + 1} for ${label}.`);
      }
      if (typeof option.id !== 'string' || !optionIdPattern.test(option.id) || seenIds.has(option.id)) {
        invalidOptions(`Options for ${label} need unique stable IDs.`);
      }
      seenIds.add(option.id);
      const optionLabel = typeof option.label === 'string' ? option.label.trim() : '';
      if (!optionLabel || optionLabel.length > 100) invalidOptions(`Option labels for ${label} must contain 1–100 characters.`);
      const normalizedOptionLabel = optionLabel.toLocaleLowerCase('en-IN');
      if (seenLabels.has(normalizedOptionLabel)) invalidOptions(`Option labels for ${label} must be unique.`);
      seenLabels.add(normalizedOptionLabel);
      if (typeof option.active !== 'boolean') invalidOptions(`Options for ${label} need an active status.`);
      return { id: option.id, label: optionLabel, active: option.active };
    });
    if (field.type === 'dropdown' && (!cleanOptions.length || !cleanOptions.some(option => option.active))) {
      invalidOptions(`Keep at least one active option for ${label}.`);
    }
    return { id: field.id, label, type: field.type, active: field.active, options: cleanOptions };
  });
}
function optionForValue(field, value, options) {
  let meaning;
  if (field === 'specialCare' && typeof value === 'boolean') meaning = value ? 'yes' : 'no';
  else if (value == null || value === '') meaning = 'unknown';
  else {
    const textValue = String(value).trim();
    const exact = options.find(option => option.id === textValue);
    if (exact) return exact;
    meaning = ({ yes: 'yes', no: 'no', 'not assessed': 'unknown', 'not-assessed': 'unknown' })[textValue.toLowerCase()];
  }
  return options.find(option => option.standard && option.meaning === meaning) || options.find(option => option.meaning === meaning) || null;
}
export function animalContent(doc, admin = false, optionSets = animalOptionDefaults, fieldDefinitions = []) {
  const fields = [...animalFields, 'slug', 'status', 'sample'];
  if (admin) fields.push('archived', 'revision', 'createdAt', 'updatedAt', 'approvedApplication');
  const content = { id: String(doc._id), ...Object.fromEntries(fields.map(key => [key, doc[key]])), sample: doc.sample === true };
  // A saved snapshot is authoritative, including an empty array. Never expose
  // historical fixed values that the administrator has removed from the profile.
  if (Array.isArray(doc.profileFields)) {
    for (const key of ['health','compatibility','specialCare','customFields','careRequirements']) delete content[key];
    const snapshot = animalProfileFields(doc, optionSets, fieldDefinitions);
    content.profileFields = admin ? snapshot : publicProfileFields(snapshot);
    return content;
  }
  const selected = Object.fromEntries(['dogs', 'cats', 'children'].map(key => [key, optionForValue(key, doc.compatibility?.[key], optionSets[key] || animalOptionDefaults[key])]));
  const careOption = optionForValue('specialCare', doc.specialCare, optionSets.specialCare || animalOptionDefaults.specialCare);
  if (admin) {
    content.compatibility = Object.fromEntries(Object.entries(selected).map(([key, option]) => [key, option?.id || 'not-assessed']));
    content.specialCare = careOption?.id || 'not-assessed';
    content.customFields = doc.customFields || {};
  } else {
    content.compatibility = Object.fromEntries(Object.entries(selected).map(([key, option]) => {
      const meaning = option?.meaning || 'unknown';
      return [key, meaning === 'yes' ? 'Yes' : meaning === 'no' ? 'No' : 'Not assessed'];
    }));
    content.compatibilityLabels = Object.fromEntries(Object.entries(selected).map(([key, option]) => [key, option?.label || 'Not assessed']));
    content.compatibilityMeanings = Object.fromEntries(Object.entries(selected).map(([key, option]) => [key, option?.meaning || 'unknown']));
    content.specialCare = careOption?.meaning === 'yes' ? true : careOption?.meaning === 'no' ? false : null;
    content.specialCareLabel = careOption?.label || 'Not assessed';
    content.specialCareMeaning = careOption?.meaning || 'unknown';
    content.customFields = fieldDefinitions.flatMap(field => {
      const value = doc.customFields?.[field.id];
      if (typeof value !== 'string' || !value.trim()) return [];
      const displayValue = field.type === 'dropdown'
        ? field.options.find(option => option.id === value)?.label || value
        : value;
      return [{ id: field.id, label: field.label, type: field.type, value: displayValue }];
    });
  }
  const snapshot = animalProfileFields(doc, optionSets, fieldDefinitions);
  const fixed = new Set(['vaccination','sterilisation','deworming','medical-needs','dogs','cats','children','special-care','care-requirements']);
  content.profileFields = admin ? snapshot : publicProfileFields(snapshot.filter(field=>fixed.has(field.id) || field.value));
  return content;
}
export async function initializeAdoption() {
  await Promise.all([Adoption.init(), Animal.init()]);
  await Adoption.updateOne({ key: 'adoption' }, { $setOnInsert: { ...defaults, key: 'adoption', revision: 0, createdAt: new Date(), updatedAt: new Date() } }, { upsert: true, runValidators: true, timestamps: false });
  await Adoption.updateOne({ key: 'adoption', optionSets: { $exists: false } }, { $set: { optionSets: animalOptionDefaults } }, { runValidators: true });
  await Adoption.updateOne({ key: 'adoption', fieldDefinitions: { $exists: false } }, { $set: { fieldDefinitions: [] } }, { runValidators: true });
  await Adoption.updateOne({ key: 'adoption', optionRevision: { $exists: false } }, { $set: { optionRevision: 0 } });
  await Adoption.updateOne({ key: 'adoption', animalRevision: { $exists: false } }, { $set: { animalRevision: 0 } });
  if (demoMode) {
    const seededAt = Date.now();
    for (const [index, profile] of sampleAnimals.entries()) {
      await Animal.updateOne(
        { slug: profile.slug },
        { $setOnInsert: { ...profile, createdAt: new Date(seededAt - index), updatedAt: new Date(seededAt - index) } },
        { upsert: true, runValidators: true, timestamps: false }
      );
    }
  }
}
export default Adoption;
