import mongoose from 'mongoose';

// Initial page content lives here, not in a separate seed or metadata file.
const defaults = {
  banner: { image: '/images/banner-share.jpg', alt: 'Animal welfare banner' },
  introduction: {
    eyebrow: 'Who we are',
    heading: 'Compassion has',
    highlightedText: 'no boundaries.',
    paragraphs: [
      'Kind Pet Soul is a community-driven initiative in Rohtak, Haryana, dedicated to animal welfare and the well-being of people in need.',
      'Our focus includes animal rescue and care, feeding street animals, encouraging responsible adoption and supporting people in need. We believe that access to care and a sense of dignity should not depend on whether a life is human or animal.',
      'Through community participation, we aim to connect people who want to help with opportunities to make a difference. Whether through volunteering, sharing concerns about animals in need or contributing essential supplies, everyday acts of kindness can help build a more caring Rohtak.',
    ],
    image: '/images/about/about-intro.jpg',
    imageAlt: 'A caregiver with a dog and cat',
    caption: 'Care for every life',
  },
  story: {
    eyebrow: 'Our story',
    heading: 'Built on',
    highlightedText: 'kindness.',
    paragraphs: [
      'The idea behind Kind Pet Soul is simple: kindness should extend to every life. Street animals need food, safety and care, while people facing difficult circumstances deserve understanding and practical support. These needs are different, but both call for compassion.',
      'Our purpose is to encourage a culture where helping others becomes part of everyday life, rather than an occasional gesture. By bringing animal welfare and human welfare together, we hope to inspire greater awareness, responsible action and lasting community involvement.',
      'We welcome people who share this belief and want to contribute in whatever way they can.',
    ],
    image: '/images/about/our-story.jpg',
    imageAlt: 'Feeding dogs outdoors',
    buttonText: 'Explore our activities',
  },
  purpose: {
    eyebrow: 'Our purpose',
    heading: 'Our mission & vision',
    mission: {
      title: 'Our mission',
      description: 'To support animals and people in need through compassionate care and meaningful community participation. We aim to encourage responsible adoption, animal feeding and practical assistance while making it easier for people to contribute to welfare efforts.',
    },
    vision: {
      title: 'Our vision',
      description: 'A kinder community where animals are treated with care and every person is respected and valued. We envision a future in which awareness, empathy and shared responsibility make compassion a natural part of everyday life.',
    },
  },
  values: {
    eyebrow: 'Our core values',
    heading: 'What we',
    highlightedText: 'believe in.',
    description: 'The principles that guide our care for every life.',
    items: [
      { key: 'compassion', title: 'Compassion', description: 'Respond to every life with kindness, care and empathy.' },
      { key: 'dignity', title: 'Dignity', description: 'Respect animals and people without judgement or discrimination.' },
      { key: 'responsibility', title: 'Responsibility', description: 'Act thoughtfully and make decisions that protect vulnerable lives.' },
      { key: 'community', title: 'Community', description: 'Bring people together through kindness and shared responsibility.' },
    ],
  },
  team: {
    eyebrow: 'Our people',
    heading: 'The people behind the purpose',
    description: 'The people who bring kindness and community care together.',
    members: [
      { id: 'rescue', name: 'Animal Rescue', designation: 'Rescue and recovery', image: '/images/about/team-1.jpg', verified: true, order: 0 },
      { id: 'outreach', name: 'Community Outreach', designation: 'Family support and awareness', image: '/images/about/team-2.jpg', verified: true, order: 1 },
      { id: 'volunteers', name: 'Volunteer Team', designation: 'Feeding and donation drives', image: '/images/about/team-3.jpg', verified: true, order: 2 },
    ],
  },
  metadata: {
    title: 'About Us | Kind Pet Soul',
    description: 'Learn about Kind Pet Soul, our mission, vision and commitment to animal welfare and community care in Rohtak, Haryana.',
    ogImage: '',
  },
};

const text = (maxlength = 180, required = true) => ({ type: String, trim: true, maxlength, required, ...(required ? {} : { default: '' }) });
const image = () => ({ type: String, default: '', maxlength: 350 });
const nested = fields => new mongoose.Schema(fields, { _id: false, strict: 'throw' });
const sectionText = { eyebrow: text(80), heading: text(), highlightedText: text(180, false) };
const paragraphs = {
  type: [text(3000)],
  validate: { validator: items => items.length >= 1 && items.length <= 6, message: 'Provide 1–6 paragraphs.' },
};
const purposeItem = nested({ title: text(), description: text(3000) });
const valueKeys = ['compassion', 'dignity', 'responsibility', 'community'];
const valueItem = nested({ key: { type: String, enum: valueKeys, required: true }, title: text(), description: text(1000) });
const member = nested({
  id: { type: String, required: true, match: /^[a-zA-Z0-9-]{1,64}$/ },
  name: text(120, false),
  designation: text(120, false),
  image: image(),
  verified: { type: Boolean, default: false },
  order: { type: Number, required: true, min: 0, max: 11, validate: Number.isInteger },
});

const aboutSchema = new mongoose.Schema({
  key: { type: String, enum: ['about'], default: 'about', unique: true, required: true, immutable: true },
  teamDefaultsApplied: Boolean,
  revision: { type: Number, default: 0, min: 0, required: true },
  banner: { type: nested({ image: image(), alt: text(250) }), required: true },
  introduction: { type: nested({ ...sectionText, paragraphs, image: image(), imageAlt: text(250), caption: text(180, false) }), required: true },
  story: { type: nested({ ...sectionText, paragraphs, image: image(), imageAlt: text(250), buttonText: text(100) }), required: true },
  purpose: { type: nested({ eyebrow: text(80), heading: text(), mission: { type: purposeItem, required: true }, vision: { type: purposeItem, required: true } }), required: true },
  values: { type: nested({ ...sectionText, description: text(1000), items: { type: [valueItem], validate: { validator: items => items.length === 4 && items.every((item, index) => item.key === valueKeys[index]), message: 'The four existing value icons and their order must be preserved.' } } }), required: true },
  team: { type: nested({ eyebrow: text(80), heading: text(), description: text(1000), members: { type: [member], validate: { validator: items => items.length <= 12 && new Set(items.map(item => item.id)).size === items.length && items.every((item, index) => item.order === index && (!item.verified || (item.name && item.designation))), message: 'Team members must have unique IDs and valid order. Verified profiles require a name and designation.' } } }), required: true },
  metadata: { type: nested({ title: text(120), description: text(320), ogImage: image() }), required: true },
}, { timestamps: true, strict: 'throw' });

const About = mongoose.model('About', aboutSchema);
export const sections = Object.keys(defaults);

export function aboutContent(document, publicOnly = false) {
  const data = Object.fromEntries(sections.map(key => [key, document[key]]));
  data.team = { ...data.team, members: publicOnly ? data.team.members.filter(item => item.verified && item.name && item.designation) : data.team.members };
  if (!publicOnly) {
    data.revision = document.revision;
    data.updatedAt = document.updatedAt;
  }
  return data;
}

export async function initializeAbout() {
  await About.init();
  await About.updateOne({ key: 'about' }, { $setOnInsert: { ...defaults, teamDefaultsApplied: true, key: 'about', revision: 0, createdAt: new Date(), updatedAt: new Date() } }, { upsert: true, runValidators: true, setDefaultsOnInsert: true, timestamps: false });
  // Migrate legacy pages once, so removing every member stays permanent.
  const legacy = { key: 'about', teamDefaultsApplied: { $ne: true } };
  await About.updateOne(
    { ...legacy, 'team.members': { $size: 0 } },
    { $set: { 'team.members': defaults.team.members, teamDefaultsApplied: true }, $inc: { revision: 1 } },
    { runValidators: true },
  );
  await About.updateOne(legacy, { $set: { teamDefaultsApplied: true } }, { timestamps: false });
}

export default About;
