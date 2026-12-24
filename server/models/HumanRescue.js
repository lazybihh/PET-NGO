import mongoose from 'mongoose';

// Initial content is used only for a missing singleton, not for existing saved records.
const defaults = {
  "banner": {
    "image": "",
    "alt": "Human rescue banner"
  },
  "introduction": {
    "sectionLabel": "Human Rescue",
    "heading": "Every person deserves",
    "highlightedText": "care and dignity.",
    "description": "Kind Pet Soul supports people facing accidents, emergencies and difficult circumstances in Rohtak. We aim to connect people in need with appropriate assistance and qualified responders, according to available resources.",
    "buttonText": "Contact our team",
    "caption": "Compassion for every person"
  },
  "emergency": {
    "heading": "Someone in immediate danger?",
    "description": "For an accident or medical emergency, call 112 first. Do not wait for an NGO response."
  },
  "approach": {
    "sectionLabel": "01 / Our approach",
    "heading": "Support when it matters.",
    "description": "We believe timely, responsible assistance and respect for personal dignity are essential.",
    "cards": [
      {
        "title": "Emergency support",
        "text": "Help connect people affected by accidents or urgent situations with appropriate responders."
      },
      {
        "title": "Access to professional care",
        "text": "Encourage access to qualified medical and emergency services when needed."
      },
      {
        "title": "Continued support",
        "text": "Where resources allow, help people connect with suitable community welfare services."
      }
    ]
  },
  "journey": {
    "sectionLabel": "02 / The care journey",
    "heading": "From concern to support.",
    "description": "A responsible approach to connecting people with appropriate assistance.",
    "steps": [
      {
        "title": "Contact",
        "text": "Call emergency services first when there is immediate danger."
      },
      {
        "title": "Share information",
        "text": "Provide a location and brief description to appropriate responders."
      },
      {
        "title": "Coordinate",
        "text": "The team can review available support and coordinate where appropriate."
      },
      {
        "title": "Follow up",
        "text": "Where possible, connect people with suitable ongoing assistance."
      }
    ]
  },
  "awareness": {
    "sectionLabel": "03 / Awareness",
    "heading": "Compassion begins with",
    "description": "People experiencing emergencies or distress deserve respectful, timely assistance.",
    "observations": [
      "People affected by accidents",
      "People facing urgent distress",
      "People needing access to professional support"
    ],
    "buttonText": "Contact Kind Pet Soul",
    "caption": "Community awareness",
    "highlightedText": "responsible action.",
    "safetyText": "Keep yourself safe, call 112 in an emergency and follow the instructions of qualified responders. Respect personal privacy."
  },
  "involvement": {
    "sectionLabel": "04 / Get involved",
    "heading": "Small acts, meaningful help.",
    "description": "There are different ways to contribute to a more compassionate community.",
    "cards": [
      {
        "title": "Give your time",
        "text": "Explore supervised, age-appropriate volunteering opportunities in community welfare.",
        "action": "Become a volunteer"
      },
      {
        "title": "Give essential supplies",
        "text": "Ask about current needs before contributing clean, suitable supplies.",
        "action": "Donate supplies"
      },
      {
        "title": "Support human welfare",
        "text": "Learn about contributing to the organisation’s welfare mission.",
        "action": "Explore donations"
      }
    ]
  },
  "related": {
    "recordIds": [],
    "sectionLabel": "05 / Related activities",
    "heading": "Compassion in our community.",
    "buttonText": "All activities",
    "cardButtonText": "Explore activity"
  },
  "faq": {
    "sectionLabel": "Helpful information",
    "heading": "Frequently asked questions.",
    "items": [
      {
        "question": "What should I do in an immediate emergency?",
        "answer": "Call 112 and follow the instructions of emergency responders. Do not wait for an NGO response."
      },
      {
        "question": "How can I contact Kind Pet Soul?",
        "answer": "Use the Contact page for non-emergency enquiries about available support."
      },
      {
        "question": "Does the NGO guarantee emergency assistance?",
        "answer": "No. Assistance depends on availability, location and the situation. Contact emergency services for urgent needs."
      },
      {
        "question": "What information should I share?",
        "answer": "Share only the necessary location and situation details with appropriate responders. Avoid sharing private medical information or identifiable photographs publicly."
      },
      {
        "question": "How can I help?",
        "answer": "Explore volunteering, supplies and donation opportunities on our website."
      }
    ]
  },
  "photographs": {
    "photo1": {
      "src": "",
      "alt": "Human rescue and support",
      "caption": "Human rescue and support"
    },
    "photo2": {
      "src": "",
      "alt": "Emergency coordination",
      "caption": "Emergency coordination"
    },
    "photo3": {
      "src": "",
      "alt": "Access to professional care",
      "caption": "Access to professional care"
    },
    "photo4": {
      "src": "",
      "alt": "Community support",
      "caption": "Community support"
    },
    "photo5": {
      "src": "",
      "alt": "Community awareness",
      "caption": "Community awareness"
    }
  },
  "metadata": {
    "title": "Human Rescue | Kind Pet Soul",
    "description": "Learn about human rescue assistance and community support with Kind Pet Soul in Rohtak.",
    "ogImage": ""
  }
};

// The previous seed is retained so untouched copy can follow the approved redesign.
export const legacyDefaults = structuredClone(defaults);
Object.assign(defaults.banner, {
  "image": "/images/banner-share.jpg"
});
Object.assign(defaults.introduction, {
  "sectionLabel": "Human Rescue",
  "heading": "Support when",
  "highlightedText": "it matters.",
  "description": "Kind Pet Soul helps connect people in difficulty with suitable local support and care, according to available resources.",
  "buttonText": "Report a Human in Need",
  "caption": "Human rescue and support"
});
Object.assign(defaults.approach, {
  "sectionLabel": "How we help",
  "heading": "How we support people",
  "cards": [
    {
      "title": "Coordination and emergency support",
      "text": "We aim to understand the situation and point to the right local help."
    },
    {
      "title": "Access to professional care",
      "text": "We try to help people reach qualified medical or care services."
    },
    {
      "title": "Continued community support",
      "text": "Where possible, we follow up and connect people with community resources."
    }
  ]
});
Object.assign(defaults.journey, {
  "sectionLabel": "Reporting and assistance",
  "heading": "From report to support",
  "steps": [
    {
      "title": "Contact",
      "text": "Report through this website or call us."
    },
    {
      "title": "Share details",
      "text": "Give the location, a landmark and what you can see."
    },
    {
      "title": "Review and coordination",
      "text": "The information is reviewed and suitable help considered."
    },
    {
      "title": "Follow-up",
      "text": "We follow up where possible."
    }
  ]
});
Object.assign(defaults.awareness, {
  "guidance": [
    {
      "title": "Stay safe",
      "text": "Do not put yourself in danger. Leave medical care to professionals."
    },
    {
      "title": "Privacy and dignity",
      "text": "Ask before helping or photographing, and share details only with those who need them."
    }
  ]
});
Object.assign(defaults.involvement, {
  "sectionLabel": "Ways to help",
  "heading": "Make a meaningful difference"
});
Object.assign(defaults.faq, {
  "sectionLabel": "Good to know",
  "heading": "Frequently asked questions",
  "description": "Still unsure what to share or what happens next? Our team can help.",
  "buttonText": "Contact Our Team"
});
defaults.photographs.photo1 = {"src": "/images/report-human.jpg", "alt": "A volunteer offers a blanket to an elderly man", "caption": "Human rescue and support"};
defaults.photographs.photo2 = {"src": "/images/home-human-rescue.jpg", "alt": "A volunteer supports an elderly man as he walks", "caption": "Emergency coordination"};
defaults.photographs.photo3 = {"src": "/images/human-rescue-care.jpg", "alt": "A doctor talks with an elderly patient", "caption": "Access to professional care"};
defaults.photographs.photo4 = {"src": "/images/human-rescue-support.jpg", "alt": "A volunteer hands clothing to an elderly man", "caption": "Community support"};

const supportCards = [
  { title: 'Volunteer', text: 'Give your time and skills.' },
  { title: 'Donate supplies', text: 'Share essential items.' },
  { title: 'Donate funds', text: 'Support our welfare work.' },
];
supportCards.forEach((card, i) => Object.assign(defaults.involvement.cards[i], card));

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

// The old public view used different bundled defaults. Update only untouched image slots;
// never replace an uploaded/custom source, and retain any administrator-authored captions.
function currentPhotographs(source, upgrade) {
  const photographs = currentLayout(legacyDefaults.photographs, defaults.photographs, source, false);
  if (!upgrade) return photographs;
  for (const key of Object.keys(defaults.photographs)) {
    const actual = source?.[key];
    const previous = legacyDefaults.photographs[key];
    const next = defaults.photographs[key];
    if (!actual) continue;
    if (key !== 'photo5' && (!actual.src || (actual.src === previous.src && actual.alt === previous.alt))) {
      photographs[key] = {
        src: next.src,
        alt: actual.alt === previous.alt ? next.alt : actual.alt,
        caption: actual.caption === previous.caption ? next.caption : actual.caption,
      };
    }
  }
  return photographs;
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
  key: { type: String, enum: ['human-rescue'], default: 'human-rescue', unique: true, required: true, immutable: true },
  revision: { type: Number, default: 0, min: 0, required: true },
  redesignApplied: { type: Boolean, default: false },
  banner: { type: nested({ image: image(), alt: text(250, true) }), required: true },
  introduction: { type: nested({ sectionLabel: text(180, true), heading: text(180, true), highlightedText: text(180, true), description: text(3000, true), buttonText: text(180, true), caption: text(180, true) }), required: true },
  emergency: { type: nested({ heading: text(180, true), description: text(3000, true) }), required: true },
  approach: { type: nested({ sectionLabel: text(180, true), heading: text(180, true), description: text(3000, true), cards: { type: [nested({ title: text(180, true), text: text(3000, true) })], validate: { validator: items => items.length === 3, message: 'Keep the existing cards slots.' } } }), required: true },
  journey: { type: nested({ sectionLabel: text(180, true), heading: text(180, true), description: text(3000, true), steps: { type: [nested({ title: text(180, true), text: text(3000, true) })], validate: { validator: items => items.length === 4, message: 'Keep the existing steps slots.' } } }), required: true },
  awareness: { type: nested({ sectionLabel: text(180, true), heading: text(180, true), description: text(3000, true), observations: { type: [text(180, true)], validate: { validator: items => items.length === 3, message: 'Keep the existing observations slots.' } }, buttonText: text(180, true), caption: text(180, true), highlightedText: text(180, true), safetyText: text(3000, true), guidance: { type: [nested({ title: text(), text: text(3000) })], default: () => structuredClone(defaults.awareness.guidance), validate: { validator: items => items.length === 2, message: 'Provide two guidance rows.' } } }), required: true },
  involvement: { type: nested({ sectionLabel: text(180, true), heading: text(180, true), description: text(3000, true), cards: { type: [nested({ title: text(180, true), text: text(3000, true), action: text(180, true) })], validate: { validator: items => items.length === 3, message: 'Keep the existing cards slots.' } } }), required: true },
  related: { type: nested({
    recordIds: {
      type: [String],
      default: () => [...defaults.related.recordIds],
      validate: { validator: validRecordIds, message: 'Select up to two distinct media records.' }
    },
    sectionLabel: text(180, true), heading: text(180, true), buttonText: text(180, true), cardButtonText: text(180, true) }), required: true },
  faq: { type: nested({ sectionLabel: text(180, true), heading: text(180, true), description: { ...text(3000), default: defaults.faq.description }, buttonText: { ...text(180), default: defaults.faq.buttonText }, items: { type: [nested({ question: text(250), answer: text(3000) })], validate: { validator: items => items.length <= 30, message: 'Add no more than 30 FAQs.' } } }), required: true },
  photographs: { type: nested({ photo1: nested({ src: image(), alt: text(250, true), caption: text(180, true) }), photo2: nested({ src: image(), alt: text(250, true), caption: text(180, true) }), photo3: nested({ src: image(), alt: text(250, true), caption: text(180, true) }), photo4: nested({ src: image(), alt: text(250, true), caption: text(180, true) }), photo5: nested({ src: image(), alt: text(250, true), caption: text(180, true) }) }), required: true },
  metadata: { type: nested({ title: text(120), description: text(320), ogImage: image() }), required: true },
}, { timestamps: true, strict: 'throw' });

const HumanRescue = mongoose.model('HumanRescue', schema);
export const sections = Object.keys(defaults);

export function pageContent(document, admin = false) {
  const source = typeof document.toObject === 'function' ? document.toObject() : document;
  const upgrade = !source.redesignApplied;
  const data = Object.fromEntries(sections.map(key => [
    key, currentLayout(legacyDefaults[key], defaults[key], source[key], upgrade)
  ]));
  data.photographs = currentPhotographs(source.photographs, upgrade);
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

export async function initializeHumanRescue() {
  await HumanRescue.init();
  await HumanRescue.updateOne({ key: 'human-rescue' }, { $setOnInsert: { ...defaults, redesignApplied: true, key: 'human-rescue', revision: 0, createdAt: new Date(), updatedAt: new Date() } }, { upsert: true, runValidators: true, setDefaultsOnInsert: true, timestamps: false });
}

export default HumanRescue;
