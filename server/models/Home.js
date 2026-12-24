import mongoose from 'mongoose';

export const defaults = {
  banners: [
    { id: 'banner-1', file: '/images/home/banner-1.jpg', tag: 'Animal Rescue' },
    { id: 'banner-2', file: '/images/home/banner-2.jpg', tag: 'Animal Feeding' },
    { id: 'banner-3', file: '/images/home/banner-3.jpg', tag: 'Human Welfare' },
  ],
  actions: [
    { title: 'Report a Rescue', text: 'Tell us about an animal or person in need of rescue.' },
    { title: 'Request Help', text: 'Seek support for people in need.' },
    { title: 'Adopt', text: 'Give an animal a loving home.' },
    { title: 'Volunteer', text: 'Join our mission on the ground.' },
  ],
  introduction: {
    eyebrow: 'About Kind Pet Soul', heading: 'Kindness is', highlight: 'our purpose.',
    description: 'Kind Pet Soul is a community-driven initiative in {location}, dedicated to animal welfare, human welfare and helping lives in need through rescue and care.',
    description2: 'We believe compassion has no boundaries. From helping animals in need to supporting people affected by accidents and difficult circumstances, we aim to make a meaningful difference through care and community participation.',
    button: 'Discover Our Story', badge: 'Serving', image: '/images/home/about.jpg',
    imageAlt: 'A volunteer giving water to birds', inset: '/images/home/about-2.jpg', insetAlt: 'A volunteer holding two rabbits',
  },
  work: {
    eyebrow: 'Our Work', heading: 'Compassion in action.', description: 'Animal and human welfare, united by compassion.',
    button: 'Learn more',
    animalPanelImage: '/images/home/animal-welfare-panel.jpg',
    humanPanelImage: '/images/home/human-welfare-panel.jpg',
    cards: [
      { title: 'Animal Rescue & Care', text: 'Helping animals in need through rescue, care and rehabilitation.', image: '/images/home/animal-rescue.jpg' },
      { title: 'Animal Feeding', text: 'Supporting street animals with food and compassionate care.', image: '/images/home/animal-feeding.jpg' },
      { title: 'Human Welfare', text: 'Supporting individuals and families with food and essential assistance.', image: '/images/home/human-welfare.jpg' },
      { title: 'Human Rescue', text: 'Supporting people in need of rescue, including those affected by accidents, and helping connect them with appropriate assistance.', image: '/images/donation-human-support.jpg' },
    ],
  },
  featured: {
    animals: { eyebrow: 'Explore adoption', heading: 'A forever home awaits.', button: 'View All Adoptions', automatic: true, ids: [] },
    activities: { eyebrow: 'Explore our work', heading: 'Community care in action.', exampleHeading: 'Examples of community care.', button: 'All Activities', automatic: true, ids: [] },
    gallery: { eyebrow: 'Gallery', heading: 'Community care in pictures.', button: 'View Gallery', automatic: false, ids: ['photo-10', 'photo-8', 'photo-17', 'photo-4', 'photo-15'] },
  },
  involvement: {
    eyebrow: 'Get Involved', heading: 'There is more than one way to help.',
    cards: [
      { title: 'Volunteer', text: 'Give your time and be part of meaningful change.' },
      { title: 'Donate Supplies', text: 'Contribute food and essential supplies.' },
      { title: 'Donate Funds', text: 'Support our welfare initiatives.' },
    ],
  },
  homepage: { callLabel: "Call our team", figures: [{ value: "250+", label: "Animals rescued", verified: false }, { value: "800+", label: "People supported", verified: false }], animal: { title: "Animal Welfare", description: "", alt: "Animal welfare, representative image", labels: ["Report an Animal", "Volunteer", "Donate Supplies", "Rehome Your Pet", "Donate Funds"] }, human: { title: "Human Welfare", description: "", alt: "Human welfare, representative image", labels: ["Report a Human in Need", "Request Help", "Volunteer", "Donate Supplies", "Donate Funds"] }, adoptionImage: "/images/pet-fix.png", adoptionAlt: "Rottweiler sitting and smiling",
    adoptionDescription: 'Meet our lovely animals looking for a second chance at a happy life.',
    adoptionProfileButton: 'View Profile',
    adoptionSummaryFallback: 'Explore this animal’s profile and care information.',
    adoptionEmptyMessage: 'No featured animals at the moment. Visit our adoption page for updates.',
    adoptionUnavailableMessage: 'Featured animals are currently unavailable. Visit the adoption page to try again.',
  },
  metadata: {
    title: 'Kind Pet Soul | Animal & Human Welfare',
    description: 'Discover Kind Pet Soul and its work in animal rescue, human rescue, responsible adoption and community welfare in Rohtak, Haryana.',
    ogImage: '',
  },
};

export const limits = { animals: 4, activities: 2, gallery: 5 };
export const sections = Object.keys(defaults);
const text = (max = 3000) => ({ type: String, maxlength: max, default: '' });
const nested = fields => new mongoose.Schema(fields, { _id: false, strict: 'throw' });
const card = nested({ title: text(200), text: text(), image: text(500) });
const simpleCard = nested({ title: text(200), text: text() });
const selection = extra => nested({ eyebrow: text(200), heading: text(200), button: text(200), automatic: Boolean, ids: [String], ...extra });
const schema = new mongoose.Schema({
  key: { type: String, unique: true, default: 'home', enum: ['home'] },
  revision: { type: Number, default: 0, min: 0 },
  welfareSplitApplied: Boolean,
  banners: [nested({ id: text(80), file: text(500), tag: text(200) })],
  actions: [simpleCard],
  introduction: nested({ eyebrow: text(200), heading: text(200), highlight: text(200), description: text(), description2: text(), button: text(200), badge: text(200), image: text(500), imageAlt: text(250), inset: text(500), insetAlt: text(250) }),
  work: nested({ eyebrow: text(200), heading: text(200), description: text(), button: text(200), animalPanelImage: { ...text(500), default: defaults.work.animalPanelImage }, humanPanelImage: { ...text(500), default: defaults.work.humanPanelImage }, cards: [card] }),
  featured: nested({ animals: selection(), activities: selection({ exampleHeading: text(200) }), gallery: selection() }),
  involvement: nested({ eyebrow: text(200), heading: text(200), cards: [simpleCard] }),
  homepage: nested({ callLabel: text(200), figures: [nested({ value: text(40), label: text(200), verified: Boolean })], animal: nested({ title: text(200), description: text(), alt: text(250), labels: [String] }), human: nested({ title: text(200), description: text(), alt: text(250), labels: [String] }), adoptionImage: text(500), adoptionAlt: text(250),
    adoptionDescription: { ...text(), default: defaults.homepage.adoptionDescription },
    adoptionProfileButton: { ...text(200), default: defaults.homepage.adoptionProfileButton },
    adoptionSummaryFallback: { ...text(), default: defaults.homepage.adoptionSummaryFallback },
    adoptionEmptyMessage: { ...text(), default: defaults.homepage.adoptionEmptyMessage },
    adoptionUnavailableMessage: { ...text(), default: defaults.homepage.adoptionUnavailableMessage },
  }),
  metadata: nested({ title: text(120), description: text(320), ogImage: text(500) }),
}, { timestamps: true, strict: 'throw' });

export const Home = mongoose.model('Home', schema);
export function homepageContent(doc) {
  const merge = (base, stored) => Object.fromEntries(Object.entries(base).map(([key, fallback]) => {
    const entry = stored?.[key];
    return [key, Array.isArray(fallback) ? (Array.isArray(entry) ? fallback.map((item, i) => typeof item === 'object' ? merge(item, entry[i]) : entry[i] ?? item) : structuredClone(fallback)) : typeof fallback === 'object' ? merge(fallback, entry) : entry ?? fallback];
  }));
  const value = merge(defaults.homepage, doc.homepage);
  if (doc.homepage?.adoptionImage == null && doc.introduction?.image?.startsWith('/uploads/home/')) {
    value.adoptionImage = doc.introduction.image;
    value.adoptionAlt = doc.introduction.imageAlt || value.adoptionAlt;
  }
  for (const [kind, index] of [['animal', 0], ['human', 2]]) {
    if (doc.homepage?.[kind]?.description == null) value[kind].description = doc.work?.cards?.[index]?.text ?? '';
  }
  return value;
}

export const pageContent = (doc, admin = false) => ({
  ...Object.fromEntries(sections.map(key => [key, doc[key]])),
  homepage: (() => { const value = homepageContent(doc); if (!admin) value.figures = value.figures.map(figure => figure.verified ? figure : { value: "", label: "", verified: false }); return value; })(),
  work: { ...doc.work, animalPanelImage: doc.work?.animalPanelImage ?? defaults.work.animalPanelImage, humanPanelImage: doc.work?.humanPanelImage ?? defaults.work.humanPanelImage },
  ...(admin ? { revision: doc.revision, updatedAt: doc.updatedAt } : {}),
});

export function validateHome(value) {
  function compatible(template, item) {
    if (typeof template === 'string') return typeof item === 'string';
    if (typeof template === 'boolean') return typeof item === 'boolean';
    if (Array.isArray(template)) return Array.isArray(item) && item.every(entry => compatible(template[0] ?? '', entry));
    return item && typeof item === 'object' && !Array.isArray(item)
      && Object.keys(item).length === Object.keys(template).length
      && Object.keys(template).every(key => compatible(template[key], item[key]));
  }
  if (!compatible(defaults, value)) return false;
  if (value.banners.length < 1 || value.banners.length > 8 ||
      new Set(value.banners.map(b => b.id)).size !== value.banners.length ||
      value.banners.some(b => !/^[a-zA-Z0-9-]{1,80}$/.test(b.id))) return false;
  if (value.actions.length !== 4 || value.work.cards.length !== 4 || value.involvement.cards.length !== 3) return false;
  if (value.homepage.figures.length !== 2 || value.homepage.animal.labels.length !== 5 || value.homepage.human.labels.length !== 5 || [value.homepage.animal, value.homepage.human].some(panel => panel.labels.some(label => !label.trim() || label.length > 200))) return false;
  if (!value.metadata.title.trim() || !value.metadata.description.trim() || !value.homepage.adoptionProfileButton.trim() || !value.homepage.adoptionEmptyMessage.trim() || !value.homepage.adoptionUnavailableMessage.trim()) return false;
  return Object.entries(limits).every(([kind, limit]) => {
    const { ids } = value.featured[kind];
    return ids.length <= limit && new Set(ids).size === ids.length
      && ids.every(id => kind === 'animals' ? /^[a-f0-9]{24}$/.test(id) : /^[a-zA-Z0-9_-]{1,100}$/.test(id));
  });
}

// Preserve customized content and the existing three positional image slots.
const legacyCopy = {
  'introduction.description': 'Kind Pet Soul is a community-driven initiative in {location}, dedicated to animal welfare and the well-being of people in need.',
  'introduction.description2': 'We believe compassion has no boundaries. Through care, support and community participation, we aim to make a meaningful difference in everyday lives.',
  'work.description': 'Different causes, united by one purpose.',
  'metadata.description': 'Discover Kind Pet Soul and its focus on animal welfare, responsible adoption and community care in Rohtak, Haryana.',
};

export function homeWelfarePatch(doc) {
  if (doc.welfareSplitApplied && doc.work?.cards?.length !== 3) return null;
  const changes = { welfareSplitApplied: true };
  for (const [field, old] of Object.entries(legacyCopy)) {
    const [section, key] = field.split('.');
    if (doc[section]?.[key] === old) changes[field] = defaults[section][key];
  }
  if (doc.work?.cards?.length === 3) {
    changes['work.cards'] = [...doc.work.cards, structuredClone(defaults.work.cards[3])];
  }
  return changes;
}

export async function initializeHome() {
  await Home.init();
  await Home.updateOne({ key: 'home' }, {
    $setOnInsert: { ...defaults, key: 'home', welfareSplitApplied: true, revision: 0, createdAt: new Date(), updatedAt: new Date() },
  }, { upsert: true, runValidators: true, timestamps: false });
  for (let attempt = 0; attempt < 5; attempt++) {
    const doc = await Home.findOne({ key: 'home' }).lean();
    const patch = homeWelfarePatch(doc);
    if (!patch) break;
    const result = await Home.updateOne(
      { key: 'home', revision: doc.revision, $or: [{ welfareSplitApplied: { $ne: true } }, { 'work.cards': { $size: 3 } }] },
      { $set: patch, $inc: { revision: 1 } },
      { runValidators: true },
    );
    if (result.matchedCount) break;
  }
  const current = await Home.findOne({ key: 'home' }).lean();
  if (homeWelfarePatch(current)) throw new Error('Home welfare upgrade conflicted with another update. Restart to retry.');
  await Home.updateOne({ key: 'home', 'actions.0.title': 'Report an Animal', 'actions.0.text': 'Inform us about an animal in need.' }, { $set: { 'actions.0.title': defaults.actions[0].title, 'actions.0.text': defaults.actions[0].text }, $inc: { revision: 1 } }, { runValidators: true });
}
