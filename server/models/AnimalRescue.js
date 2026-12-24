import mongoose from 'mongoose';

// Initial content is used only for a missing singleton, not for existing saved records.
const defaults = {
  "banner": {
    "image": "/images/banner-share.jpg",
    "alt": "Animal welfare banner"
  },
  "introduction": {
    "sectionLabel": "Animal Rescue & Care",
    "heading": "Every life deserves",
    "highlightedText": "a second chance.",
    "description": "Compassion begins with noticing an animal in need. We believe vulnerable animals deserve protection, appropriate care and the opportunity to recover in comfort.",
    "buttonText": "Report an animal",
    "caption": "Every life matters."
  },
  "emergency": {
    "heading": "Found an animal in need?",
    "description": "Keep a safe distance and contact the team to discuss available assistance."
  },
  "approach": {
    "sectionLabel": "01 / Our approach",
    "heading": "Care beyond the rescue.",
    "description": "Animal welfare involves more than responding to immediate distress. Each stage of care deserves attention, patience and respect.",
    "cards": [
      {
        "title": "Rescue & protection",
        "text": "Recognising animals in distress is the first step towards helping them. Clear reports and coordination with appropriate responders can help vulnerable animals receive suitable assistance."
      },
      {
        "title": "Medical assistance",
        "text": "Animals experiencing illness or injury need qualified veterinary attention. Professional assessment helps determine appropriate treatment and the support required for their welfare."
      },
      {
        "title": "Recovery & rehabilitation",
        "text": "Care continues beyond immediate assistance. A quiet environment, appropriate nutrition and professional follow-up can support an animal’s comfort and longer-term wellbeing."
      }
    ]
  },
  "journey": {
    "sectionLabel": "02 / The care journey",
    "heading": "Small steps. Meaningful change.",
    "description": "A responsible approach to animal welfare, from the first report to ongoing care.",
    "steps": [
      {
        "title": "Report",
        "text": "Share the location and condition of the animal from a safe distance."
      },
      {
        "title": "Assess",
        "text": "The appropriate team can assess the situation and available support."
      },
      {
        "title": "Care",
        "text": "Seek qualified veterinary or animal welfare assistance as needed."
      },
      {
        "title": "Recover",
        "text": "Encourage appropriate follow-up and ongoing welfare."
      }
    ]
  },
  "awareness": {
    "sectionLabel": "03 / Awareness",
    "heading": "Compassion begins with",
    "description": "Animals cannot always communicate when something is wrong. Paying attention to their surroundings and behaviour can help us recognise when trained assistance may be needed.",
    "observations": [
      "Visible illness, injury or unusual distress",
      "Animals abandoned or in unsafe surroundings",
      "A situation requiring professional welfare assistance"
    ],
    "buttonText": "Learn how to report an animal",
    "caption": "Community awareness",
    "highlightedText": "noticing.",
    "safetyText": "Observe from a safe distance, avoid handling the animal and share relevant information with a qualified responder."
  },
  "involvement": {
    "sectionLabel": "04 / Get involved",
    "heading": "Small acts, meaningful help.",
    "description": "There are different ways to contribute to a more compassionate community.",
    "cards": [
      {
        "title": "Give your time",
        "text": "Explore opportunities to contribute your skills and time to animal welfare.",
        "action": "Become a volunteer"
      },
      {
        "title": "Give essential supplies",
        "text": "Ask about current needs before contributing clean, suitable supplies.",
        "action": "Donate supplies"
      },
      {
        "title": "Support animal care",
        "text": "Learn about contributing towards the organisation’s welfare mission.",
        "action": "Explore donations"
      }
    ]
  },
  "related": {
    "recordIds": ["story-1", "story-5"],
    "sectionLabel": "05 / Stories of care",
    "heading": "Explore the recovery journey.",
    "buttonText": "All success stories",
    "cardButtonText": "Read story"
  },
  "faq": {
    "sectionLabel": "Helpful information",
    "heading": "Frequently asked questions.",
    "items": [
      {
        "question": "How can I report an animal in need?",
        "answer": "Contact the team directly. The online form cannot send reports. Share clear information so the team can consider appropriate assistance."
      },
      {
        "question": "What information should I provide?",
        "answer": "Include the location, nearby landmarks and a brief description of the animal’s condition. A photograph can help if it is safe to take one."
      },
      {
        "question": "Should I approach an injured or frightened animal?",
        "answer": "Keep a safe distance and seek trained assistance. Do not attempt to restrain, move or treat an injured animal yourself."
      },
      {
        "question": "Is assistance available in my area?",
        "answer": "Contact Kind Pet Soul to confirm current coverage and availability. Assistance depends on the situation and available resources."
      },
      {
        "question": "How can I support animal welfare?",
        "answer": "Explore volunteering, donating supplies or financial contributions through the existing website pages."
      }
    ]
  },
  "photographs": {
    "photo1": {
      "src": "/images/about/about-intro.jpg",
      "alt": "Volunteer sitting beside a dog",
      "caption": "Compassion begins with care"
    },
    "photo2": {
      "src": "/images/home/activity-1.jpg",
      "alt": "Volunteers caring for a dog outdoors",
      "caption": "Rescue and protection"
    },
    "photo3": {
      "src": "/images/home/animal-rescue.jpg",
      "alt": "Veterinary professional examining a dog",
      "caption": "Professional medical assistance"
    },
    "photo4": {
      "src": "/images/home/gallery-4.jpg",
      "alt": "Cats resting in a sheltered space",
      "caption": "Comfort and recovery"
    },
    "photo5": {
      "src": "/images/home/activity-2.jpg",
      "alt": "Volunteer discussing animal welfare with a group",
      "caption": "Community awareness"
    }
  },
  "metadata": {
    "title": "Animal Rescue & Care | Kind Pet Soul",
    "description": "Learn about animal rescue & care and community welfare with Kind Pet Soul.",
    "ogImage": ""
  }
};

// Retain the original defaults to distinguish existing custom text from old seed copy.
export const legacyDefaults = structuredClone(defaults);
Object.assign(defaults.introduction, {
  "sectionLabel": "Animal Rescue & Recovery",
  "heading": "Every animal deserves",
  "highlightedText": "a second chance.",
  "description": "Kind Pet Soul works for animals that are hurt, abandoned or vulnerable. Our focus is rescue, care and recovery, with neighbours and volunteers helping animals in need get attention and a safer path forward.",
  "buttonText": "Report an Animal",
  "highlights": [
    "Animal rescue",
    "Care and rehabilitation",
    "Recovery support"
  ]
});
Object.assign(defaults.approach, {
  "sectionLabel": "How we help",
  "heading": "Rescue, care and recovery",
  "cards": [
    {
      "title": "Rescue",
      "text": "Responding to reports of animals that are injured, abandoned or at risk."
    },
    {
      "title": "Care",
      "text": "Gentle handling and attention suited to each animal’s condition."
    },
    {
      "title": "Recovery",
      "text": "Rehabilitation support that helps an animal rebuild strength and trust."
    }
  ]
});
Object.assign(defaults.journey, {
  "steps": [
    {
      "title": "Report",
      "text": "Share the location and what you can see."
    },
    {
      "title": "Assessment",
      "text": "The condition and next step are reviewed."
    },
    {
      "title": "Care",
      "text": "Suitable help is arranged as resources allow."
    },
    {
      "title": "Recovery",
      "text": "Support continues while the animal regains strength."
    }
  ]
});
Object.assign(defaults.awareness, {
  "sectionLabel": "Report and get help",
  "heading": "Found an animal",
  "highlightedText": "in need?",
  "description": "Keep a safe distance from a frightened or injured animal and contact trained rescuers.",
  "buttonText": "Report an Animal",
  "callLabel": "Call us",
  "guidance": [
    {
      "title": "Where",
      "text": "Exact location and a nearby landmark."
    },
    {
      "title": "What you see",
      "text": "Type of animal and its visible condition."
    },
    {
      "title": "Photo or video",
      "text": "Only if you can take it from a safe distance."
    }
  ]
});
Object.assign(defaults.involvement, {
  "heading": "Support our rescue work",
  "description": "Your time, supplies or contribution helps animals on the way to recovery."
});
Object.assign(defaults.related, {
  "sectionLabel": "Stories",
  "heading": "Recovery stories",
  "buttonText": "View all stories"
});
Object.assign(defaults.faq, {
  "sectionLabel": "Good to know",
  "heading": "Frequently asked questions"
});
['Volunteer', 'Donate Supplies', 'Donate Funds'].forEach((action, i) => { defaults.involvement.cards[i].action = action; });
defaults.faq.items[0].answer = 'Use the Report an Animal form or contact the team directly. Share clear information so the team can consider appropriate assistance.';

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
  key: { type: String, enum: ['animal-rescue'], default: 'animal-rescue', unique: true, required: true, immutable: true },
  revision: { type: Number, default: 0, min: 0, required: true },
  redesignApplied: { type: Boolean, default: false },
  banner: { type: nested({ image: image(), alt: text(250, true) }), required: true },
  introduction: { type: nested({ sectionLabel: text(180, true), heading: text(180, true), highlightedText: text(180, true), description: text(3000, true), buttonText: text(180, true), caption: text(180, true), highlights: { type: [text(180)], default: () => [...defaults.introduction.highlights], validate: { validator: items => items.length === 3, message: 'Provide three highlights.' } } }), required: true },
  emergency: { type: nested({ heading: text(180, true), description: text(3000, true) }), required: true },
  approach: { type: nested({ sectionLabel: text(180, true), heading: text(180, true), description: text(3000, true), cards: { type: [nested({ title: text(180, true), text: text(3000, true) })], validate: { validator: items => items.length === 3, message: 'Keep the existing cards slots.' } } }), required: true },
  journey: { type: nested({ sectionLabel: text(180, true), heading: text(180, true), description: text(3000, true), steps: { type: [nested({ title: text(180, true), text: text(3000, true) })], validate: { validator: items => items.length === 4, message: 'Keep the existing steps slots.' } } }), required: true },
  awareness: { type: nested({ sectionLabel: text(180, true), heading: text(180, true), description: text(3000, true), observations: { type: [text(180, true)], validate: { validator: items => items.length === 3, message: 'Keep the existing observations slots.' } }, buttonText: text(180, true), caption: text(180, true), highlightedText: text(180, true), safetyText: text(3000, true), callLabel: { ...text(), default: defaults.awareness.callLabel }, guidance: { type: [nested({ title: text(), text: text(3000) })], default: () => structuredClone(defaults.awareness.guidance), validate: { validator: items => items.length === 3, message: 'Provide three reporting guidance rows.' } } }), required: true },
  involvement: { type: nested({ sectionLabel: text(180, true), heading: text(180, true), description: text(3000, true), cards: { type: [nested({ title: text(180, true), text: text(3000, true), action: text(180, true) })], validate: { validator: items => items.length === 3, message: 'Keep the existing cards slots.' } } }), required: true },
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

const AnimalRescue = mongoose.model('AnimalRescue', schema);
export const sections = Object.keys(defaults);

export function pageContent(document, admin = false) {
  const source = typeof document.toObject === 'function' ? document.toObject() : document;
  const data = Object.fromEntries(sections.map(key => [
    key, currentLayout(legacyDefaults[key], defaults[key], source[key], !source.redesignApplied)
  ]));
  // Correct the obsolete seed FAQ only when its exact original question and answer still exist.
  if (!source.redesignApplied) {
    const original = legacyDefaults.faq.items[0];
    data.faq.items = data.faq.items.map(item =>
      item.question === original.question && item.answer === original.answer
        ? { ...item, answer: defaults.faq.items[0].answer } : item);
  }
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

export async function initializeAnimalRescue() {
  await AnimalRescue.init();
  await AnimalRescue.updateOne({ key: 'animal-rescue' }, { $setOnInsert: { ...defaults, redesignApplied: true, key: 'animal-rescue', revision: 0, createdAt: new Date(), updatedAt: new Date() } }, { upsert: true, runValidators: true, setDefaultsOnInsert: true, timestamps: false });
}

export default AnimalRescue;
