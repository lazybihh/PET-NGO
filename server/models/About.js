import mongoose from 'mongoose';

// Initial page content lives here, not in a separate seed or metadata file.
export const defaults = {
  banner: { image: '/images/banner-share.jpg', alt: 'Animal welfare banner' },
  introduction: {
    eyebrow: 'Animal welfare',
    heading: 'Compassion for',
    highlightedText: 'every animal.',
    paragraphs: [
      'Kind Pet Soul works to support animals in need in Rohtak, Haryana. Our animal welfare efforts focus on rescue and care, street animal feeding and responsible adoption.',
      'We believe every animal deserves safety, nourishment and kindness. We encourage the community to report animals in need and support their welfare through volunteering and essential supplies.',
      'Together, we can help create a community where animals are treated with dignity and care.',
    ],
    image: '/images/about/about-intro.jpg',
    imageAlt: 'A caregiver with a dog and cat',
    caption: 'Care for every animal',
  },
  story: {
    eyebrow: 'Human welfare',
    heading: 'Standing with',
    highlightedText: 'people in need.',
    paragraphs: [
      'Our compassion extends to people facing difficult circumstances. Kind Pet Soul supports human welfare through practical assistance and community participation.',
      'Our work also includes helping people in need of rescue, including those affected by accidents, by supporting access to appropriate help.',
      'We believe every person deserves dignity and care, whether they need immediate assistance or support with everyday essentials.',
    ],
    image: '/images/home/human-welfare.jpg',
    imageAlt: 'Community welfare and essential assistance',
    buttonText: 'Explore human welfare',
  },
  purpose: {
    eyebrow: 'Our purpose',
    heading: 'Our mission & vision',
    mission: {
      title: 'Our mission',
      description: 'To support animals and people in need through rescue, compassionate care and community participation. We encourage responsible adoption, animal feeding and practical human welfare assistance.',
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
    description: 'Learn about Kind Pet Soul, our mission and commitment to animal rescue, human rescue and welfare in Rohtak, Haryana.',
    ogImage: '',
  },
};

// Carousel defaults match the approved public layout. Existing custom content is retained.
const carouselDefaults = {
  who: { eyebrow: 'Who We Are', heading: 'A community for', highlightedText: 'animal and human welfare', paragraphs: ['Kind Pet Soul is an animal and human welfare NGO. We work for animals that are hurt, abandoned or vulnerable, and for people who need practical help. Our focus is rescue and care, human support and community awareness. You can volunteer with us or get in touch to ask how to help.'], image: '/images/home/about.jpg', imageAlt: 'Representative image of animal care', caption: 'Representative image', buttonText: 'Volunteer with us', points: ['Rescue and care', 'Human support', 'Community awareness'] },
  introduction: { eyebrow: 'Animal Welfare', heading: 'Rescue, care and', highlightedText: 'a better life for animals', paragraphs: ['Our work for animals covers rescue, care and rehabilitation. You can help by contacting us about an animal in need, learning responsible animal care, and encouraging your neighbourhood to treat street and companion animals well.'], buttonText: 'Explore Animal Welfare', points: ['Animal rescue', 'Care', 'Rehabilitation'] },
  story: { eyebrow: 'Human Welfare', heading: 'Support and dignity', highlightedText: 'for people in need', paragraphs: ['We offer practical assistance to people in need, supported by awareness and community participation. You can help by volunteering your time, telling us about local needs, or joining our outreach.'], caption: '', points: ['Practical help', 'Awareness', 'Participation'] },
};
const previousDefaults = structuredClone(defaults);
const demoMembers = [
 ['Aarav Mehta','Animal Rescue Coordinator','Coordinates rescue requests and follow-up care.'],
 ['Priya Nair','Feeding Programme Lead','Plans feeding rounds with local volunteers.'],
 ['Rohan Verma','Human Welfare Coordinator','Organises practical support for people in need.'],
 ['Sneha Kapoor','Community Outreach Lead','Connects neighbourhoods with welfare activities.'],
 ['Vikram Singh','Volunteer Coordinator','Helps new volunteers find suitable roles.'],
 ['Ananya Sharma','Welfare Awareness Lead','Runs talks on responsible animal care.'],
 ['Kabir Malhotra','Rescue Support Associate','Assists with transport and supplies.'],
].map(([name, designation, description], i) => ({ id: `preview-${i+4}`, name, designation, description, image: `/images/about/team-${i+4}.jpg`, verified: false, demo: true, order: i+3 }));
defaults.team.members.push(...demoMembers);

Object.assign(defaults, { who: carouselDefaults.who });
Object.assign(defaults.introduction, carouselDefaults.introduction);
Object.assign(defaults.story, carouselDefaults.story);
const conciseValues = ['We respond to animals and people in need with patience and care.', 'Every person and animal deserves to be treated with respect.', 'We aim to act carefully, honestly and in the interest of those helped.', 'Lasting welfare grows when neighbours, volunteers and supporters take part together.'];
defaults.values.items.forEach((item, i) => { item.description = conciseValues[i]; });
defaults.purpose.mission.description = 'To protect and care for animals, support people in need, and encourage communities to take part in welfare work.';
defaults.purpose.vision.description = 'Communities where animals are safe and people in need are not left unsupported.';
defaults.team.description = 'Meet the people behind our animal and human welfare work.';

const text = (maxlength = 180, required = true) => ({ type: String, trim: true, maxlength, required, ...(required ? {} : { default: '' }) });
const image = () => ({ type: String, default: '', maxlength: 350 });
const nested = fields => new mongoose.Schema(fields, { _id: false, strict: 'throw' });
const sectionText = { eyebrow: text(80), heading: text(), highlightedText: text(180, false) };
const paragraphs = {
  type: [text(3000)],
  validate: { validator: items => items.length >= 1 && items.length <= 6, message: 'Provide 1–6 paragraphs.' },
};
const slideFields = { ...sectionText, paragraphs, image: image(), imageAlt: text(250), caption: text(180, false), buttonText: text(100), points: { type: [text(100)], validate: { validator: items => items.length === 3, message: 'Provide three service highlights.' } } };
const purposeItem = nested({ title: text(), description: text(3000) });
const valueKeys = ['compassion', 'dignity', 'responsibility', 'community'];
const valueItem = nested({ key: { type: String, enum: valueKeys, required: true }, title: text(), description: text(1000) });
const member = nested({
  id: { type: String, required: true, match: /^[a-zA-Z0-9-]{1,64}$/ },
  name: text(120, false),
  designation: text(120, false),
  image: image(),
  verified: { type: Boolean, default: false },
  demo: { type: Boolean, default: false },
  description: text(1000, false),
  order: { type: Number, required: true, min: 0, validate: Number.isInteger },
});

const aboutSchema = new mongoose.Schema({
  key: { type: String, enum: ['about'], default: 'about', unique: true, required: true, immutable: true },
  carouselApplied: Boolean,
  teamDefaultsApplied: Boolean,
  welfareSplitApplied: Boolean,
  welfareSplitRepairApplied: Boolean,
  revision: { type: Number, default: 0, min: 0, required: true },
  banner: { type: nested({ image: image(), alt: text(250) }), required: true },
  who: { type: nested(slideFields), required: true },
  introduction: { type: nested(slideFields), required: true },
  story: { type: nested(slideFields), required: true },
  purpose: { type: nested({ eyebrow: text(80), heading: text(), mission: { type: purposeItem, required: true }, vision: { type: purposeItem, required: true } }), required: true },
  values: { type: nested({ ...sectionText, description: text(1000), items: { type: [valueItem], validate: { validator: items => items.length === 4 && items.every((item, index) => item.key === valueKeys[index]), message: 'The four existing value icons and their order must be preserved.' } } }), required: true },
  team: { type: nested({ eyebrow: text(80), heading: text(), description: text(1000), members: { type: [member], validate: { validator: items => new Set(items.map(item => item.id)).size === items.length && items.every((item, index) => item.order === index && (!item.verified || (!item.demo && item.name && item.designation))), message: 'Team members must have unique IDs and valid order. Verified profiles require a name and designation.' } } }), required: true },
  metadata: { type: nested({ title: text(120), description: text(320), ogImage: image() }), required: true },
}, { timestamps: true, strict: 'throw' });

const About = mongoose.model('About', aboutSchema);
export const sections = Object.keys(defaults);

export function aboutContent(document, publicOnly = false) {
  const data = Object.fromEntries(sections.map(key => [key, document[key] ?? defaults[key]]));
  data.team = { ...data.team, members: publicOnly ? data.team.members.filter(item => ((!item.demo && item.verified) || (item.demo && process.env.NODE_ENV === "development")) && item.name && item.designation) : data.team.members };
  if (!publicOnly) {
    data.revision = document.revision;
    data.updatedAt = document.updatedAt;
  }
  return data;
}

// Upgrade untouched legacy fields once; do not overwrite administrator edits.
const legacyWelfare = {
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
  purpose: { mission: { description: 'To support animals and people in need through compassionate care and meaningful community participation. We aim to encourage responsible adoption, animal feeding and practical assistance while making it easier for people to contribute to welfare efforts.' } },
  metadata: { description: 'Learn about Kind Pet Soul, our mission, vision and commitment to animal welfare and community care in Rohtak, Haryana.' },
};

export function aboutWelfarePatch(doc) {
  if (doc.welfareSplitRepairApplied) return null;
  const changes = { welfareSplitApplied: true, welfareSplitRepairApplied: true };
  function visit(old, next, actual, prefix = '') {
    for (const [key, value] of Object.entries(old)) {
      const field = prefix ? prefix + '.' + key : key;
      if (value && typeof value === 'object' && !Array.isArray(value)) {
        visit(value, next[key], actual?.[key], field);
      } else if (JSON.stringify(actual?.[key]) === JSON.stringify(value) &&
                 JSON.stringify(next[key]) !== JSON.stringify(value)) {
        changes[field] = next[key];
      }
    }
  }
  visit(legacyWelfare, defaults, doc);
  // Never change the description of a custom photo or replace a photo with custom alt text.
  if (doc.story?.image !== legacyWelfare.story.image || doc.story?.imageAlt !== legacyWelfare.story.imageAlt) {
    delete changes['story.image'];
    delete changes['story.imageAlt'];
  }
  return changes;
}

export function aboutCarouselPatch(doc) {
  if (doc.carouselApplied) return null;
    const changes = { carouselApplied: true };
    function merge(next, old, actual, prefix) {
      for (const [key, value] of Object.entries(next)) {
        const field = `${prefix}.${key}`;
        if (actual?.[key] === undefined || (JSON.stringify(actual[key]) === JSON.stringify(old?.[key]) && JSON.stringify(value) !== JSON.stringify(old?.[key]))) changes[field] = value;
        else if (value && typeof value === 'object' && !Array.isArray(value)) merge(value, old?.[key], actual[key], field);
      }
    }
    if (!doc.who) changes.who = defaults.who;
    for (const key of ['introduction', 'story', 'purpose']) merge(defaults[key], previousDefaults[key], doc[key], key);
    if (doc.team.description === previousDefaults.team.description) changes['team.description'] = defaults.team.description;
    const members = doc.team.members || [];
    if (members.length) changes['team.members'] = [...members, ...demoMembers.filter(d => !members.some(m => m.id === d.id)).map((d, i) => ({ ...d, order: members.length + i }))];
    for (const [i, item] of defaults.values.items.entries()) if (doc.values?.items?.[i]?.description === previousDefaults.values.items[i].description) changes[`values.items.${i}.description`] = item.description;
  return changes;
}

export async function initializeAbout() {
  await About.init();
  await About.updateOne({ key: 'about' }, { $setOnInsert: { ...defaults, carouselApplied: true, teamDefaultsApplied: true, welfareSplitApplied: true, welfareSplitRepairApplied: true, key: 'about', revision: 0, createdAt: new Date(), updatedAt: new Date() } }, { upsert: true, runValidators: true, setDefaultsOnInsert: true, timestamps: false });
  // Migrate legacy pages once, so removing every member stays permanent.
  const legacy = { key: 'about', teamDefaultsApplied: { $ne: true } };
  await About.updateOne(
    { ...legacy, 'team.members': { $size: 0 } },
    { $set: { 'team.members': defaults.team.members, teamDefaultsApplied: true }, $inc: { revision: 1 } },
    { runValidators: true },
  );
  await About.updateOne(legacy, { $set: { teamDefaultsApplied: true } }, { timestamps: false });
  for (let attempt = 0; attempt < 5; attempt++) {
    const doc = await About.findOne({ key: 'about' }).lean();
    const patch = aboutWelfarePatch(doc);
    if (!patch) break;
    const result = await About.updateOne(
      { key: 'about', revision: doc.revision, welfareSplitRepairApplied: { $ne: true } },
      { $set: patch, $inc: { revision: 1 } },
      { runValidators: true },
    );
    if (result.matchedCount) break;
    if (attempt === 4) throw new Error("About welfare upgrade conflicted.");
  }
  for (let attempt = 0; attempt < 5; attempt++) {
    const doc = await About.findOne({ key: 'about' }).lean();
    if (doc.carouselApplied) return;
    const changes = aboutCarouselPatch(doc);
    const result = await About.updateOne({ key: 'about', revision: doc.revision, carouselApplied: { $ne: true } }, { $set: changes, $inc: { revision: 1 } }, { runValidators: true });
    if (result.matchedCount) return;
  }
  throw new Error('About carousel upgrade conflicted. Restart to retry.');

}

export default About;
