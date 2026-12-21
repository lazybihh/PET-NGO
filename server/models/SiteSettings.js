import mongoose from 'mongoose';

const defaults = {
  branding: { name: 'Kind Pet Soul', logo: '/images/branding/logo.webp', logoAlt: 'Kind Pet Soul emblem', tagline: 'Every Life Deserves Love' },
  contact: { phone: '+91 72062 02992', email: 'samsuhag143@gmail.com', city: 'Rohtak', state: 'Haryana', country: 'India', postalCode: '124001' },
  emergencyContact: { phone: '+917206202992', buttonLabel: 'Emergency Call', supportingText: 'Call our team for urgent animal or community assistance.', enabled: false, floatingEnabled: true },
  whatsappContact: { phone: '+917206202992', enabled: true, message: '' },
  socialLinks: [{ platform: 'facebook', label: 'Facebook', url: 'https://www.facebook.com/kindpetsoul/', order: 0 }],
  navbar: { missionLabel: 'ONE MISSION. EVERY LIFE.', missionLineOne: 'Compassion for animals.', missionLineTwo: 'Dignity for people.' },
  footer: { description: 'Compassion for animals. Dignity for people. A commitment to kindness in Rohtak and our community.', cta: { eyebrow: 'COMPASSION IN ACTION', heading: 'Kindness begins with you.', description: 'Help create a kinder world for animals and people in need.', buttonText: 'Support Our Mission' } },
  metadata: { title: 'Kind Pet Soul | Animal & Human Welfare', description: 'Discover Kind Pet Soul and its focus on animal welfare, responsible adoption and community care in Rohtak, Haryana.', ogImage: '' },
};

export const socialPlatformLabels = Object.freeze({
  facebook: 'Facebook',
  instagram: 'Instagram',
  youtube: 'YouTube',
  linkedin: 'LinkedIn',
  x: 'X',
  whatsapp: 'WhatsApp',
  telegram: 'Telegram',
  threads: 'Threads',
  pinterest: 'Pinterest',
  other: 'Other',
});

const text = (maxLength, required = true) => ({ type: String, trim: true, required, maxlength: maxLength, default: '' });
const nested = fields => new mongoose.Schema(fields, { _id: false, strict: 'throw' });
const image = () => ({ ...text(300, false), validate: value => !value || /^\/images\/[a-zA-Z0-9_./-]+$/.test(value) || /^\/uploads\/settings\/[a-f0-9-]{36}\.webp$/.test(value) });
const validPhone = value => {
  if (!value) return true;
  const normalized = value.replace(/[ ()-]/g, '');
  return /^\+?[0-9][0-9 ()-]*$/.test(value) && /^\+?\d{7,15}$/.test(normalized);
};
const normalizePhone = value => typeof value === 'string' && validPhone(value.trim()) ? value.trim().replace(/[ ()-]/g, '') : value;
const validWhatsApp = value => !value || /^\+?[1-9]\d{6,14}$/.test(value);
const socialUrl = value => {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && Boolean(url.hostname) && !url.username && !url.password;
  } catch {
    return false;
  }
};
const socialLink = nested({
  platform: { type: String, required: true, enum: Object.keys(socialPlatformLabels) },
  label: {
    ...text(80),
    validate(value) {
      return typeof value === 'string' && (this.platform === 'other'
        ? Boolean(value.trim())
        : value === socialPlatformLabels[this.platform]);
    },
  },
  url: { ...text(500), validate: socialUrl },
  order: { type: Number, required: true, min: 0, validate: Number.isInteger },
});
const schema = new mongoose.Schema({
  key: { type: String, unique: true, enum: ['settings'], default: 'settings', required: true },
  revision: { type: Number, default: 0, min: 0, required: true },
  branding: { type: nested({ name: text(80), logo: image(), logoAlt: text(200), tagline: text(100) }), required: true },
  contact: { type: nested({
    phone: { ...text(30), validate: value => /^\+?[0-9][0-9 ()-]+$/.test(value) && /^\+?\d{7,15}$/.test(value.replace(/[ ()-]/g, '')) },
    email: { ...text(254), validate: value => /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(value) && !/[?&#%]/.test(value) },
    city: text(80), state: text(80), country: text(80), postalCode: text(20, false),
  }), required: true },
  emergencyContact: { type: nested({
    phone: { ...text(30, false), set: normalizePhone, validate: validPhone },
    buttonLabel: { ...text(40), default: 'Emergency Call' },
    supportingText: { ...text(200), default: 'Call our team for urgent animal or community assistance.' },
    enabled: { type: Boolean, default: false, required: true },
    floatingEnabled: { type: Boolean, default: true, required: true },
  }), required: true },
  whatsappContact: { type: nested({
    phone: { ...text(30, false), set: normalizePhone, validate: validWhatsApp },
    enabled: { type: Boolean, default: true, required: true },
    message: text(500, false),
  }), default: () => ({ ...defaults.whatsappContact }) },
  socialLinks: { type: [socialLink], default: [] },
  navbar: { type: nested({ missionLabel: text(80), missionLineOne: text(120), missionLineTwo: text(120) }), required: true },
  footer: { type: nested({ description: text(500), cta: { type: nested({ eyebrow: text(80), heading: text(150), description: text(500), buttonText: text(80) }), required: true } }), required: true },
  metadata: { type: nested({ title: text(120), description: text(320), ogImage: image() }), required: true },
}, { timestamps: true, strict: 'throw' });

const SiteSettings = mongoose.model('SiteSettings', schema);
export const sections = Object.keys(defaults);

export function settingsContent(document, admin = false) {
  const result = Object.fromEntries(sections.map(key => [key, document[key]]));
  const contactPhone = normalizePhone(document.contact?.phone || '');
  const defaultPhone = validPhone(contactPhone) ? contactPhone : '';
  const emergency = document.emergencyContact || {};
  result.emergencyContact = {
    ...defaults.emergencyContact,
    ...emergency,
    phone: emergency.floatingEnabled === undefined ? emergency.phone || defaultPhone : emergency.phone,
  };
  result.whatsappContact = {
    ...defaults.whatsappContact,
    phone: validWhatsApp(defaultPhone) ? defaultPhone : '',
    ...document.whatsappContact,
  };
  if (admin) Object.assign(result, { revision: document.revision, updatedAt: document.updatedAt });
  return result;
}

export async function initializeSettings() {
  await SiteSettings.init();
  const existing = await SiteSettings.collection.findOne({ key: 'settings' });
  if (existing && !Array.isArray(existing.socialLinks)) {
    await SiteSettings.collection.updateOne(
      { _id: existing._id },
      { $set: { socialLinks: migrateLegacySocialLinks(existing.socialLinks) } },
    );
  }
  await SiteSettings.updateOne({ key: 'settings' }, {
    $setOnInsert: { ...defaults, key: 'settings', revision: 0, createdAt: new Date(), updatedAt: new Date() },
  }, { upsert: true, runValidators: true, setDefaultsOnInsert: true, timestamps: false });
  const stored = await SiteSettings.findOne({ key: 'settings' }).lean();
  if (stored) {
    const content = settingsContent(stored);
    await SiteSettings.updateOne({ key: 'settings', 'emergencyContact.floatingEnabled': { $exists: false } }, {
      $set: { emergencyContact: content.emergencyContact },
    }, { runValidators: true });
    await SiteSettings.updateOne({ key: 'settings', whatsappContact: { $exists: false } }, {
      $set: { whatsappContact: content.whatsappContact },
    }, { runValidators: true });
  }
}

export function migrateLegacySocialLinks(legacy) {
  const entries = legacy && typeof legacy === 'object' && !Array.isArray(legacy)
    ? Object.entries(legacy)
    : [];
  return entries.flatMap(([key, value]) => {
    if (typeof value !== 'string' || !value.trim()) return [];
    const normalized = key.toLowerCase();
    const platform = normalized === 'twitter'
      ? 'x'
      : Object.hasOwn(socialPlatformLabels, normalized) && normalized !== 'other'
        ? normalized
        : 'other';
    const label = platform === 'other' ? key : socialPlatformLabels[platform];
    return [{ platform, label, url: value.trim(), order: 0 }];
  }).map((link, order) => ({ ...link, order }));
}

export default SiteSettings;
