import mongoose from 'mongoose';

// Initial content is used only for a missing singleton, not for existing saved records.
const defaults = {
  "banner": {
    "image": "/images/banner-share.jpg",
    "alt": ""
  },
  "introduction": {
    "sectionLabel": "Compassion without boundaries",
    "heading": "Every person deserves dignity, care and hope.",
    "description": "Building a kinder community begins with listening to people and recognising their everyday needs. Food, essential supplies and thoughtful assistance can help bring comfort and opportunity.",
    "description2": "Kind Pet Soul believes compassion extends to people as well as animals, with dignity at the heart of welfare.",
    "buttonText": "Our support areas",
    "caption": "Compassion in action"
  },
  "assistance": {
    "sectionLabel": "01 / Meaningful assistance",
    "heading": "Supporting everyday needs.",
    "description": "Practical support for individuals and families, with a focus on comfort and community wellbeing.",
    "cards": [
      {
        "title": "Food assistance",
        "text": "Suitable meals and groceries can meet everyday nutritional needs while respecting individual preferences and circumstances."
      },
      {
        "title": "Essential supplies",
        "text": "Clean clothing, blankets and useful household essentials can offer practical comfort when matched to people’s needs."
      },
      {
        "title": "Community support",
        "text": "Listening, cooperation and respectful participation help communities connect people with appropriate assistance."
      }
    ]
  },
  "dignity": {
    "sectionLabel": "02 / Dignity first",
    "heading": "Helping people means respecting people.",
    "description": "Meaningful welfare begins with recognising every person’s dignity, individual needs and right to respectful treatment.",
    "cards": [
      {
        "title": "Respect & privacy",
        "text": "Protect personal information and seek consent."
      },
      {
        "title": "Compassionate care",
        "text": "Listen to individual needs without judgement."
      },
      {
        "title": "Equal treatment",
        "text": "Treat every person with fairness and respect."
      }
    ]
  },
  "request": {
    "sectionLabel": "03 / We are here to listen",
    "heading": "Looking for support?",
    "description": "Share your requirements through our assistance request page so the team can discuss available options.",
    "buttonText": "Request assistance",
    "steps": [
      {
        "title": "Share your requirements",
        "text": "Tell the team what support you are seeking."
      },
      {
        "title": "Allow the team to review",
        "text": "The team can consider your request."
      },
      {
        "title": "Discuss available support",
        "text": "Confirm what assistance may be possible."
      }
    ]
  },
  "giving": {
    "sectionLabel": "04 / Give with purpose",
    "heading": "Thoughtful giving makes a difference.",
    "description": "Check current requirements with the team before donating, so contributions can be useful and appropriate.",
    "buttonText": "Donate supplies",
    "buttonText2": "Volunteer with us",
    "supplies": [
      {
        "title": "Suitable food and groceries"
      },
      {
        "title": "Clean, usable clothing"
      },
      {
        "title": "Blankets and everyday essentials"
      },
      {
        "title": "Time and community participation"
      }
    ]
  },
  "related": {
    "recordIds": ["activity-3", "activity-7"],
    "sectionLabel": "05 / Explore our work",
    "heading": "Community initiatives.",
    "buttonText": "All activities",
    "cardButtonText": "Explore activity"
  },
  "faq": {
    "sectionLabel": "Helpful information",
    "heading": "Frequently asked questions.",
    "items": [
      {
        "question": "How can I request assistance?",
        "answer": "Visit the Request Assistance page to share your needs with the team. Availability depends on current resources and circumstances."
      },
      {
        "question": "What types of supplies can I contribute?",
        "answer": "Ask the team about current requirements before contributing food, clothing, blankets or other essentials."
      },
      {
        "question": "Can I volunteer for human welfare initiatives?",
        "answer": "Visit the Volunteer page to express interest in available, organised opportunities."
      },
      {
        "question": "How are assistance requests reviewed?",
        "answer": "Contact the team to discuss your requirements and the support that may be available. Submitting a request does not guarantee assistance."
      },
      {
        "question": "How can I contact the team?",
        "answer": "Call {{phone}} or use the Contact page to reach {{organisation}}."
      }
    ]
  },
  "photographs": {
    "photo1": {
      "src": "/images/home/gallery-5.jpg",
      "alt": "Volunteers preparing parcels of supplies",
      "caption": "Preparing essential supplies"
    },
    "photo2": {
      "src": "/images/home/human-welfare.jpg",
      "alt": "A volunteer offering a meal to an older person",
      "caption": "Food assistance"
    },
    "photo3": {
      "src": "/images/home/gallery-3.jpg",
      "alt": "A volunteer offering a blanket to an older woman",
      "caption": "Essential supplies"
    },
    "photo4": {
      "src": "/images/request-help-intro.jpg",
      "alt": "People sharing supplies at a community gathering",
      "caption": "Community support"
    },
    "photo5": {
      "src": "/images/donate-supplies-intro.jpg",
      "alt": "Volunteers sorting donated goods",
      "caption": "Thoughtful giving"
    }
  },
  "metadata": {
    "title": "Human Welfare | Kind Pet Soul",
    "description": "Learn about human welfare and community welfare with Kind Pet Soul.",
    "ogImage": ""
  }
};

const text = (maxlength = 180, required = true) => ({ type: String, trim: true, maxlength, required, ...(required ? {} : { default: '' }) });
const image = () => ({ type: String, default: '', maxlength: 350 });
const nested = fields => new mongoose.Schema(fields, { _id: false, strict: 'throw' });

function validRecordIds(ids) {
  return Array.isArray(ids) && ids.length <= 2 &&
    ids.every(id => typeof id === 'string' && /^[a-z0-9-]{1,80}$/.test(id)) &&
    new Set(ids).size === ids.length;
}

const schema = new mongoose.Schema({
  key: { type: String, enum: ['human-welfare'], default: 'human-welfare', unique: true, required: true, immutable: true },
  revision: { type: Number, default: 0, min: 0, required: true },
  banner: { type: nested({ image: image(), alt: text(250, false) }), required: true },
  introduction: { type: nested({ sectionLabel: text(180, true), heading: text(180, true), description: text(3000, true), description2: text(3000, true), buttonText: text(180, true), caption: text(180, true) }), required: true },
  assistance: { type: nested({ sectionLabel: text(180, true), heading: text(180, true), description: text(3000, true), cards: { type: [nested({ title: text(180, true), text: text(3000, true) })], validate: { validator: items => items.length === 3, message: 'Keep the existing cards slots.' } } }), required: true },
  dignity: { type: nested({ sectionLabel: text(180, true), heading: text(180, true), description: text(3000, true), cards: { type: [nested({ title: text(180, true), text: text(3000, true) })], validate: { validator: items => items.length === 3, message: 'Keep the existing cards slots.' } } }), required: true },
  request: { type: nested({ sectionLabel: text(180, true), heading: text(180, true), description: text(3000, true), buttonText: text(180, true), steps: { type: [nested({ title: text(180, true), text: text(3000, true) })], validate: { validator: items => items.length === 3, message: 'Keep the existing steps slots.' } } }), required: true },
  giving: { type: nested({ sectionLabel: text(180, true), heading: text(180, true), description: text(3000, true), buttonText: text(180, true), buttonText2: text(180, true), supplies: { type: [nested({ title: text(180, true) })], validate: { validator: items => items.length === 4, message: 'Keep the existing supplies slots.' } } }), required: true },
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

const HumanWelfare = mongoose.model('HumanWelfare', schema);
export const sections = Object.keys(defaults);

export function pageContent(document, admin = false) {
  const data = Object.fromEntries(sections.map(key => [key, document[key]]));
  // Existing documents predate this field. Preserve the original cards without reseeding content.
  data.related = { ...data.related, recordIds: data.related?.recordIds ?? [...defaults.related.recordIds] };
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

export async function initializeHumanWelfare() {
  await HumanWelfare.init();
  await HumanWelfare.updateOne({ key: 'human-welfare' }, { $setOnInsert: { ...defaults, key: 'human-welfare', revision: 0, createdAt: new Date(), updatedAt: new Date() } }, { upsert: true, runValidators: true, setDefaultsOnInsert: true, timestamps: false });
}

export default HumanWelfare;
