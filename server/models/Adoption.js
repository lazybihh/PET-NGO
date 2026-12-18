import mongoose from 'mongoose';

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
const schema = new mongoose.Schema({
  key: { type: String, enum: ['adoption'], default: 'adoption', unique: true, immutable: true },
  revision: { type: Number, default: 0, min: 0 },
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
  compatibility: { type: nested(Object.fromEntries(['dogs', 'cats', 'children'].map(key => [key, { type: String, enum: ['Yes', 'No', 'Not assessed'], default: 'Not assessed' }]))), default: () => ({}) },
  specialCare: { type: Boolean, default: null },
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
export const animalFields = ['name', 'species', 'age', 'gender', 'breed', 'summary', 'description', 'careRequirements', 'health', 'compatibility', 'specialCare', 'images', 'published', 'featured'];
export function animalContent(doc, admin = false) {
  const fields = [...animalFields, 'slug', 'status', 'sample'];
  if (admin) fields.push('archived', 'revision', 'createdAt', 'updatedAt', 'approvedApplication');
  return { id: String(doc._id), ...Object.fromEntries(fields.map(key => [key, doc[key]])), sample: doc.sample === true };
}
export async function initializeAdoption() {
  await Promise.all([Adoption.init(), Animal.init()]);
  await Adoption.updateOne({ key: 'adoption' }, { $setOnInsert: { ...defaults, key: 'adoption', revision: 0, createdAt: new Date(), updatedAt: new Date() } }, { upsert: true, runValidators: true, timestamps: false });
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
