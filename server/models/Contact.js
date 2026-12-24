import mongoose from 'mongoose';

// Contact page content and visitor enquiries share this file but use separate collections.
// Each collection starts from these defaults once; saved content is never overwritten on restart.
export const contactDefaults = {
  introduction: {
    label: 'Contact us',
    heading: 'We would love to',
    highlightedText: 'hear from you.',
    description: 'Whether you want to adopt, volunteer, donate supplies or simply ask a question, the {organization} team is here to help. Choose the way that suits you best.',
  },
  channels: {
    callLabel: 'Call us',
    callHint: 'For welfare enquiries and assistance',
    emailLabel: 'Email us',
    emailHint: 'For enquiries and partnerships',
    locationLabel: 'Our base',
    locationHint: 'Visits by prior arrangement',
    socialHint: 'Updates, stories and appeals',
  },
  form: {
    label: 'Send a message',
    heading: 'Send us a message',
    description: 'All fields are required.',
    nameLabel: 'Full name',
    nameHelp: 'Tell us how you would like us to address you.',
    emailLabel: 'Email',
    emailHelp: 'We will use this email address to reply to you.',
    phoneLabel: 'Mobile number',
    phoneHelp: '10 digits; +91 is optional.',
    topicLabel: 'Topic',
    topicHelp: 'Choose the subject that fits your message.',
    messageLabel: 'Your message',
    messageHelp: 'Write at least 10 characters. Maximum 1500 characters.',
    privacyNotice: 'We use your name and contact details only to reply to this enquiry. Read our',
    privacyLinkText: 'Privacy Policy',
    submitText: 'Send message',
    successMessage: 'Thank you. Your message has been received. The team will reply using the contact details you shared.',
    topics: [
      { id: 'general', label: 'General enquiry' },
      { id: 'adoption', label: 'Adoption' },
      { id: 'volunteering', label: 'Volunteering' },
      { id: 'donations-supplies', label: 'Donations and supplies' },
      { id: 'request-help', label: 'Request help' },
      { id: 'partnerships-media', label: 'Partnerships and media' },
      { id: 'something-else', label: 'Something else' },
    ],
  },
  help: {
    label: 'Looking for something specific?',
    heading: 'How can we help?',
    rehomeTitle: 'Rehome your pet',
    description: '',
    cards: [
      { key: 'report-animal', title: 'Report a rescue', description: 'Tell us about an animal or person in need of rescue.' },
      { key: 'request-help', title: 'Request help', description: 'Ask for support for a person or family.' },
      { key: 'volunteer', title: 'Become a volunteer', description: 'Give your time to rescue and feeding drives.' },
      { key: 'donate', title: 'Donate', description: 'Fund food, treatment and shelter.' },
    ],
  },
  urgent: {
    heading: 'Animal in danger right now?',
    message: 'Please call {phone} instead of writing. A call is the fastest way to reach us.',
  },
};

export const cardKeys = ['report-animal', 'request-help', 'volunteer', 'donate'];
export const enquiryStatuses = ['new', 'in_progress', 'resolved'];

const text = (maxlength = 180, required = true) => ({
  type: String,
  trim: true,
  maxlength,
  required,
  ...(required ? {} : { default: '' }),
});
const nested = fields => new mongoose.Schema(fields, { _id: false, strict: 'throw' });

const topicSchema = nested({
  id: { type: String, required: true, match: /^[a-z0-9-]{1,64}$/ },
  label: text(100),
});
const cardSchema = nested({
  key: { type: String, enum: cardKeys, required: true },
  title: text(120),
  description: text(500),
});

const contactSchema = new mongoose.Schema({
  key: { type: String, enum: ['contact'], default: 'contact', unique: true, required: true, immutable: true },
  revision: { type: Number, default: 0, min: 0, required: true },
  introduction: {
    type: nested({
      label: text(80),
      heading: text(120),
      highlightedText: text(120, false),
      description: text(1000),
    }),
    required: true,
  },
  channels: {
    type: nested({
      callLabel: text(80),
      callHint: text(180),
      emailLabel: text(80),
      emailHint: text(180),
      locationLabel: text(80),
      locationHint: text(180),
      socialHint: text(180),
    }),
    required: true,
  },
  form: {
    type: nested({
      label: text(80),
      heading: text(120),
      description: text(1000),
      nameLabel: text(80),
      nameHelp: text(180, false),
      emailLabel: text(80),
      emailHelp: text(180, false),
      phoneLabel: text(80),
      phoneHelp: text(180, false),
      topicLabel: text(80),
      topicHelp: text(180, false),
      messageLabel: text(80),
      messageHelp: text(180, false),
      privacyNotice: text(300),
      privacyLinkText: text(60),
      submitText: text(60),
      successMessage: text(500),
      topics: {
        type: [topicSchema],
        validate: {
          validator: items => items.length >= 1 && items.length <= 20 && new Set(items.map(item => item.id)).size === items.length,
          message: 'Provide 1–20 enquiry topics with unique stable IDs.',
        },
      },
    }),
    required: true,
  },
  help: {
    type: nested({
      label: text(80),
      heading: text(120),
      rehomeTitle: { ...text(120), default: contactDefaults.help.rehomeTitle },
      description: text(1000, false),
      cards: {
        type: [cardSchema],
        validate: {
          validator: items => items.length === 4 && items.every((item, index) => item.key === cardKeys[index]),
          message: 'The four help links and their order must be preserved.',
        },
      },
    }),
    required: true,
  },
  urgent: {
    type: nested({
      heading: text(120),
      message: text(500),
    }),
    required: true,
  },
}, { timestamps: true, strict: 'throw' });

const Contact = mongoose.model('Contact', contactSchema);
export const contactSections = ['introduction', 'channels', 'form', 'help', 'urgent'];

export function contactContent(doc, admin = false) {
  const result = Object.fromEntries(contactSections.map(key => [key, doc[key]]));
  // The absent new link title identifies older documents. Map only the old stock
  // headings to the approved redesign; custom text and the stored record stay intact.
  if (result.help.rehomeTitle === undefined) {
    result.form = { ...result.form };
    result.help = { ...result.help, rehomeTitle: contactDefaults.help.rehomeTitle };
    if (result.form.heading === 'Tell us how we can help.') result.form.heading = contactDefaults.form.heading;
    if (result.form.description === 'Share a few details below and the {organization} team will get back to you by email or phone.') result.form.description = contactDefaults.form.description;
    if (result.help.heading === 'Go straight to the right place.') result.help.heading = contactDefaults.help.heading;
  }
  if (admin) Object.assign(result, { revision: doc.revision, updatedAt: doc.updatedAt });
  return result;
}

const enquirySchema = new mongoose.Schema({
  requestId: { type: String, required: true, unique: true, match: /^[a-f0-9-]{36}$/i, select: false },
  reference: { type: String, required: true, unique: true, maxlength: 40 },
  name: text(100),
  email: {
    type: String,
    trim: true,
    lowercase: true,
    required: true,
    maxlength: 254,
    validate: { validator: value => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value), message: 'Enter a valid email address.' },
  },
  phone: { type: String, required: true, match: /^[6-9]\d{9}$/ },
  topicId: { type: String, required: true, match: /^[a-z0-9-]{1,64}$/ },
  topicLabel: text(100),
  message: { type: String, required: true, trim: true, minlength: 10, maxlength: 1500 },
  status: { type: String, enum: enquiryStatuses, default: 'new', index: true },
  notes: { type: String, default: '', maxlength: 5000 },
  archived: { type: Boolean, default: false },
  archivedAt: { type: Date, default: null },
  resolvedAt: { type: Date, default: null },
  revision: { type: Number, default: 0, min: 0 },
}, { timestamps: true, strict: 'throw' });
enquirySchema.index({ archived: 1, status: 1, createdAt: -1 });
enquirySchema.index({ archived: 1, createdAt: -1 });

export const ContactEnquiry = mongoose.model('ContactEnquiry', enquirySchema);

export async function initializeContact() {
  await Promise.all([Contact.init(), ContactEnquiry.init()]);
  await Contact.updateOne(
    { key: 'contact' },
    { $setOnInsert: { ...contactDefaults, key: 'contact', revision: 0, createdAt: new Date(), updatedAt: new Date() } },
    { upsert: true, runValidators: true, setDefaultsOnInsert: true, timestamps: false },
  );
  const card = contactDefaults.help.cards.find(item => item.key === 'report-animal');
  await Contact.updateOne({ key: 'contact', 'help.cards': { $elemMatch: { key: 'report-animal', title: 'Report an animal in need', description: 'Injured, stray or abandoned animal? Tell us where.' } } }, { $set: { 'help.cards.$.title': card.title, 'help.cards.$.description': card.description }, $inc: { revision: 1 } }, { runValidators: true });
  await Contact.updateOne({ key: 'contact', 'channels.callHint': 'Best for urgent animal matters' }, { $set: { 'channels.callHint': contactDefaults.channels.callHint }, $inc: { revision: 1 } }, { runValidators: true });
}

export default Contact;
