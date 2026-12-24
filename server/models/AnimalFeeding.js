import mongoose from 'mongoose';

// Initial content is used only for a missing singleton, not for existing saved records.
const defaults = {
  "banner": {
    "image": "/images/banner-share.jpg",
    "alt": "Animal welfare banner"
  },
  "introduction": {
    "caption": "Food. Care. Compassion.",
    "sectionLabel": "Animal Feeding / Nourishing lives",
    "heading": "A little food.",
    "heading2": "A world of kindness.",
    "description": "Access to suitable food and clean water is fundamental to animal wellbeing. For community animals, everyday nourishment is an important part of a more compassionate environment.",
    "description2": "Kind Pet Soul encourages thoughtful welfare support that respects animals, people and shared spaces. Small contributions of time and resources can help support this purpose.",
    "buttonText": "Support feeding"
  },
  "benefits": {
    "sectionLabel": "01 / Why it matters",
    "heading": "More than a meal.",
    "cards": [
      {
        "title": "Nourishment",
        "text": "Suitable nutrition helps meet everyday needs and supports animal wellbeing."
      },
      {
        "title": "Hydration",
        "text": "Clean drinking water is essential throughout the year, especially in hot weather."
      },
      {
        "title": "Well-being",
        "text": "Consistent, considerate welfare support helps animals live more comfortably."
      }
    ]
  },
  "essentials": {
    "sectionLabel": "02 / The essentials of care",
    "heading": "Food, water and everyday care.",
    "description": "Three essential foundations of compassionate animal welfare.",
    "cards": [
      {
        "title": "Food assistance",
        "text": "Suitable nutrition and hygienic food preparation support everyday animal welfare and help reduce unnecessary waste."
      },
      {
        "title": "Water assistance",
        "text": "Fresh drinking water supports hydration and comfort, while clean water sources help protect animal wellbeing."
      },
      {
        "title": "Everyday wellbeing",
        "text": "Clean surroundings, suitable nourishment and comfortable resting spaces contribute to better everyday animal welfare."
      }
    ]
  },
  "responsible": {
    "sectionLabel": "03 / Responsible animal welfare",
    "heading": "Compassion and community go together.",
    "cards": [
      {
        "title": "Safety comes first",
        "text": "Keep a safe distance from unfamiliar animals and seek trained assistance when needed."
      },
      {
        "title": "Clean surroundings",
        "text": "Hygienic arrangements and responsible waste management benefit everyone."
      },
      {
        "title": "Community harmony",
        "text": "Respect residents, shared spaces and the needs of animals."
      },
      {
        "title": "Responsible coordination",
        "text": "Work with established welfare teams and follow applicable local requirements."
      }
    ]
  },
  "seasonal": {
    "caption": "Comfort and care in every season",
    "sectionLabel": "04 / Seasonal wellbeing",
    "heading": "Care through every season.",
    "cards": [
      {
        "title": "Summer",
        "text": "Access to clean water and shade is particularly important during hot weather."
      },
      {
        "title": "Monsoon",
        "text": "Wet conditions make hygiene and protection from contaminated food and water especially important."
      },
      {
        "title": "Winter",
        "text": "Appropriate nutrition, warmth and shelter can support animal comfort in colder weather."
      }
    ]
  },
  "involvement": {
    "sectionLabel": "05 / Get involved",
    "heading": "Be part of the kindness.",
    "cards": [
      {
        "title": "Donate food and supplies",
        "text": "Ask the team about suitable food and current supply needs."
      },
      {
        "title": "Volunteer with us",
        "text": "Explore organised, supervised opportunities to contribute."
      },
      {
        "title": "Support welfare initiatives",
        "text": "Explore ways to contribute to the organisation’s mission."
      }
    ]
  },
  "related": {
    "recordIds": ["activity-1"],
    "sectionLabel": "06 / Explore our work",
    "heading": "Feeding initiatives.",
    "buttonText": "All activities",
    "cardButtonText": "Explore activity"
  },
  "faq": {
    "sectionLabel": "Helpful information",
    "heading": "Frequently asked questions.",
    "items": [
      {
        "question": "Why is animal feeding important?",
        "answer": "Suitable food and clean water support everyday animal welfare. Responsible arrangements also consider hygiene, safety and shared spaces."
      },
      {
        "question": "What supplies can I contribute?",
        "answer": "Contact the team to confirm current needs and suitable supplies before donating."
      },
      {
        "question": "Can I support water assistance initiatives?",
        "answer": "Ask Kind Pet Soul about available opportunities to support hydration and other welfare needs."
      },
      {
        "question": "How can I volunteer with Kind Pet Soul?",
        "answer": "Visit the Volunteer page to express interest in organised, supervised opportunities."
      },
      {
        "question": "How can communities support responsible animal welfare?",
        "answer": "Communities can cooperate with established welfare teams, respect local requirements and promote clean, safe shared spaces."
      }
    ]
  },
  "photographs": {
    "photo1": {
      "src": "/images/about/our-story.jpg",
      "alt": "Person beside dogs eating from bowls",
      "caption": "Nourishment and kindness"
    },
    "photo2": {
      "src": "/images/home/animal-feeding.jpg",
      "alt": "Person setting out food bowls for dogs",
      "caption": "Food assistance"
    },
    "photo3": {
      "src": "/images/home/gallery-2.jpg",
      "alt": "People providing water to cattle",
      "caption": "Clean drinking water"
    },
    "photo4": {
      "src": "/images/home/gallery-1.jpg",
      "alt": "Cat resting outdoors",
      "caption": "Comfort through the seasons"
    },
    "photo5": {
      "src": "/images/home/gallery-4.jpg",
      "alt": "Cats resting on a blanket in a sheltered area",
      "caption": "Comfort and wellbeing"
    }
  },
  "metadata": {
    "title": "Animal Feeding | Kind Pet Soul",
    "description": "Learn about animal feeding and community welfare with Kind Pet Soul.",
    "ogImage": ""
  }
};

// Retain the original defaults to distinguish existing custom text from old seed copy.
export const legacyDefaults = structuredClone(defaults);
Object.assign(defaults.introduction, {
  "sectionLabel": "Feeding & Nutrition",
  "heading": "Every meal makes",
  "heading2": "a difference.",
  "description": "Kind Pet Soul cares about nourishment and clean water for vulnerable animals. Feeding done responsibly, with neighbours and volunteers taking part, supports their health while keeping shared spaces clean and considerate.",
  "buttonText": "Donate Supplies"
});
Object.assign(defaults.essentials, {
  "sectionLabel": "Essentials of care",
  "heading": "What every animal needs",
  "cards": [
    {
      "title": "Food and nutrition",
      "text": "Suitable, fresh food helps animals keep up strength, especially when they are weak or recovering."
    },
    {
      "title": "Clean drinking water",
      "text": "Clean, reachable water matters all year and most of all in hot weather."
    },
    {
      "title": "Safe surroundings",
      "text": "Calm, clean spaces let animals eat and rest with less stress and conflict."
    }
  ]
});
Object.assign(defaults.responsible, {
  "sectionLabel": "In the community",
  "heading": "Responsible feeding",
  "cards": [
    {
      "title": "Right place",
      "text": "Use spots arranged with your RWA or local body, away from schools, hospitals, stations and gates."
    },
    {
      "title": "Suitable food",
      "text": "Offer fresh food suited to the animal, in sensible portions."
    },
    {
      "title": "Clean up",
      "text": "Remove leftovers and wash bowls."
    },
    {
      "title": "Be considerate",
      "text": "Talk with neighbours and keep paths and play areas clear."
    }
  ]
});
Object.assign(defaults.seasonal, {
  "heading": "Care through the seasons",
  "cards": [
    {
      "title": "Summer",
      "text": "Refill clean water often and keep it in shade."
    },
    {
      "title": "Monsoon",
      "text": "Keep food dry and clear standing water."
    },
    {
      "title": "Winter",
      "text": "Help animals find dry, sheltered resting places."
    }
  ]
});
Object.assign(defaults.involvement, {
  "heading": "Support our feeding work",
  "description": "Help with supplies, time or funds for food and water."
});
Object.assign(defaults.related, {
  "sectionLabel": "On the ground",
  "heading": "Feeding activities",
  "buttonText": "View all activities"
});
Object.assign(defaults.faq, {
  "sectionLabel": "Good to know",
  "heading": "Frequently asked questions"
});
['Suitable nutrition', 'Clean drinking water', 'Community care'].forEach((title, i) => { defaults.benefits.cards[i].title = title; });
['Donate Supplies', 'Volunteer', 'Donate Funds'].forEach((title, i) => { defaults.involvement.cards[i].title = title; });

// Project legacy records into the current layout without writing to the database.
// After a successful admin save the marker prevents remapping deliberate edits.
function currentLayout(previous, next, actual, upgrade) {
  if (actual === undefined) return structuredClone(next);
  if (Array.isArray(next)) {
    // Fixed card slots are mapped by position; preserve existing custom content.
    if (!Array.isArray(actual) || !Array.isArray(previous) || next.length !== previous.length || actual.length !== next.length) return structuredClone(actual);
    return actual.map((item, i) => currentLayout(previous[i], next[i], item, upgrade));
  }
  if (next && typeof next === 'object') {
    if (!actual || typeof actual !== 'object' || Array.isArray(actual)) return actual;
    return Object.fromEntries(Object.entries(next).map(([key, value]) => [
      key,
      // Preserve list order and explicitly empty lists; do not reseed them.
      key === 'items' || key === 'recordIds'
        ? structuredClone(actual[key] ?? value)
        : currentLayout(previous?.[key], value, actual[key], upgrade)
    ]));
  }
  return upgrade && actual === previous ? next : actual;
}

const text = (maxlength = 180, required = true) => ({ type: String, trim: true, maxlength, required, ...(required ? {} : { default: '' }) });
const image = () => ({ type: String, default: '', maxlength: 350 });
const nested = fields => new mongoose.Schema(fields, { _id: false, strict: 'throw' });

function validRecordIds(ids) {
  return Array.isArray(ids) && ids.length <= 2 &&
    ids.every(id => typeof id === 'string' && /^[a-z0-9-]{1,80}$/.test(id)) &&
    new Set(ids).size === ids.length;
}

const schema = new mongoose.Schema({
  key: { type: String, enum: ['animal-feeding'], default: 'animal-feeding', unique: true, required: true, immutable: true },
  revision: { type: Number, default: 0, min: 0, required: true },
  redesignApplied: { type: Boolean, default: false },
  banner: { type: nested({ image: image(), alt: text(250, true) }), required: true },
  introduction: { type: nested({ caption: text(180, true), sectionLabel: text(180, true), heading: text(180, true), heading2: text(180, true), description: text(3000, true), description2: text(3000, true), buttonText: text(180, true) }), required: true },
  benefits: { type: nested({ sectionLabel: text(180, true), heading: text(180, true), cards: { type: [nested({ title: text(180, true), text: text(3000, true) })], validate: { validator: items => items.length === 3, message: 'Keep the existing cards slots.' } } }), required: true },
  essentials: { type: nested({ sectionLabel: text(180, true), heading: text(180, true), description: text(3000, true), cards: { type: [nested({ title: text(180, true), text: text(3000, true) })], validate: { validator: items => items.length === 3, message: 'Keep the existing cards slots.' } } }), required: true },
  responsible: { type: nested({ sectionLabel: text(180, true), heading: text(180, true), cards: { type: [nested({ title: text(180, true), text: text(3000, true) })], validate: { validator: items => items.length === 4, message: 'Keep the existing cards slots.' } } }), required: true },
  seasonal: { type: nested({ caption: text(180, true), sectionLabel: text(180, true), heading: text(180, true), cards: { type: [nested({ title: text(180, true), text: text(3000, true) })], validate: { validator: items => items.length === 3, message: 'Keep the existing cards slots.' } } }), required: true },
  involvement: { type: nested({ sectionLabel: text(180, true), heading: text(180, true), description: { ...text(3000), default: defaults.involvement.description }, cards: { type: [nested({ title: text(180, true), text: text(3000, true) })], validate: { validator: items => items.length === 3, message: 'Keep the existing cards slots.' } } }), required: true },
  related: { type: nested({
    recordIds: {
      type: [String],
      default: () => [...defaults.related.recordIds],
      validate: { validator: validRecordIds, message: 'Select up to two distinct media records.' }
    },
    sectionLabel: text(180, true), heading: text(180, true), buttonText: text(180, true), cardButtonText: text(180, true) }), required: true },
  faq: { type: nested({ sectionLabel: text(180, true), heading: text(180, true), items: { type: [nested({ question: text(250), answer: text(3000) })], validate: { validator: items => items.length <= 30, message: 'Add no more than 30 FAQs.' } } }), required: true },
  photographs: { type: nested({ photo1: nested({ src: image(), alt: text(250, true), caption: text(180, true) }), photo2: nested({ src: image(), alt: text(250, true), caption: text(180, true) }), photo3: nested({ src: image(), alt: text(250, true), caption: text(180, true) }), photo4: nested({ src: image(), alt: text(250, true), caption: text(180, true) }), photo5: nested({ src: image(), alt: text(250, true), caption: text(180, true) }) }), required: true },
  metadata: { type: nested({ title: text(120), description: text(320), ogImage: image() }), required: true },
}, { timestamps: true, strict: 'throw' });

const AnimalFeeding = mongoose.model('AnimalFeeding', schema);
export const sections = Object.keys(defaults);

export function pageContent(document, admin = false) {
  const source = typeof document.toObject === 'function' ? document.toObject() : document;
  const data = Object.fromEntries(sections.map(key => [
    key, currentLayout(legacyDefaults[key], defaults[key], source[key], !source.redesignApplied)
  ]));
  if (admin) {
    data.revision = document.revision;
    data.updatedAt = document.updatedAt;
  }
  return data;
}

// Reject missing, unknown or incorrectly typed values before Mongoose casting.
export function validContent(template, value, key = '') {
  if (typeof template === 'string') return typeof value === 'string';
  if (key === 'recordIds') return validRecordIds(value);
  if (Array.isArray(template)) {
    if (!Array.isArray(value)) return false;
    if (key === 'items') return value.length <= 30 && value.every(item => validContent({ question: '', answer: '' }, item));
    return value.length === template.length && value.every((item, index) => validContent(template[index], item));
  }
  return Boolean(value && typeof value === 'object' && !Array.isArray(value) &&
    Object.keys(template).length === Object.keys(value).length &&
    Object.keys(template).every(field => Object.hasOwn(value, field) && validContent(template[field], value[field], field)));
}

export function validatePageContent(value) {
  return validContent(defaults, value);
}

export async function initializeAnimalFeeding() {
  await AnimalFeeding.init();
  await AnimalFeeding.updateOne({ key: 'animal-feeding' }, { $setOnInsert: { ...defaults, redesignApplied: true, key: 'animal-feeding', revision: 0, createdAt: new Date(), updatedAt: new Date() } }, { upsert: true, runValidators: true, setDefaultsOnInsert: true, timestamps: false });
}

export default AnimalFeeding;
