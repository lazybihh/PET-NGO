import mongoose from 'mongoose';

const defaults = {
  branding: { name: 'Kind Pet Soul', logo: '/images/branding/logo.webp', logoAlt: 'Kind Pet Soul emblem', tagline: 'Every Life Deserves Love' },
  contact: { phone: '+91 72062 02992', email: 'samsuhag143@gmail.com', city: 'Rohtak', state: 'Haryana', country: 'India', postalCode: '124001' },
  socialLinks: { facebook: 'https://www.facebook.com/kindpetsoul/', instagram: '', youtube: '', linkedin: '' },
  navbar: { missionLabel: 'ONE MISSION. EVERY LIFE.', missionLineOne: 'Compassion for animals.', missionLineTwo: 'Dignity for people.' },
  footer: { description: 'Compassion for animals. Dignity for people. A commitment to kindness in Rohtak and our community.', cta: { eyebrow: 'COMPASSION IN ACTION', heading: 'Kindness begins with you.', description: 'Help create a kinder world for animals and people in need.', buttonText: 'Support Our Mission' } },
  metadata: { title: 'Kind Pet Soul | Animal & Human Welfare', description: 'Discover Kind Pet Soul and its focus on animal welfare, responsible adoption and community care in Rohtak, Haryana.', ogImage: '' },
};

const text = (maxLength, required = true) => ({ type: String, trim: true, required, maxlength: maxLength, default: '' });
const nested = fields => new mongoose.Schema(fields, { _id: false, strict: 'throw' });
const image = () => ({ ...text(300, false), validate: value => !value || /^\/images\/[a-zA-Z0-9_./-]+$/.test(value) || /^\/uploads\/settings\/[a-f0-9-]{36}\.webp$/.test(value) });
const social = () => ({ ...text(500, false), validate: value => {
  if (!value) return true;
  try { const url = new URL(value); return url.protocol === 'https:' && !url.username && !url.password; } catch { return false; }
} });
const schema = new mongoose.Schema({
  key: { type: String, unique: true, enum: ['settings'], default: 'settings', required: true },
  revision: { type: Number, default: 0, min: 0, required: true },
  branding: { type: nested({ name: text(80), logo: image(), logoAlt: text(200), tagline: text(100) }), required: true },
  contact: { type: nested({
    phone: { ...text(30), validate: value => /^\+?[0-9][0-9 ()-]+$/.test(value) && /^\+?\d{7,15}$/.test(value.replace(/[ ()-]/g, '')) },
    email: { ...text(254), validate: value => /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(value) && !/[?&#%]/.test(value) },
    city: text(80), state: text(80), country: text(80), postalCode: text(20, false),
  }), required: true },
  socialLinks: { type: nested({ facebook: social(), instagram: social(), youtube: social(), linkedin: social() }), required: true },
  navbar: { type: nested({ missionLabel: text(80), missionLineOne: text(120), missionLineTwo: text(120) }), required: true },
  footer: { type: nested({ description: text(500), cta: { type: nested({ eyebrow: text(80), heading: text(150), description: text(500), buttonText: text(80) }), required: true } }), required: true },
  metadata: { type: nested({ title: text(120), description: text(320), ogImage: image() }), required: true },
}, { timestamps: true, strict: 'throw' });

const SiteSettings = mongoose.model('SiteSettings', schema);
export const sections = Object.keys(defaults);

export function settingsContent(document, admin = false) {
  const result = Object.fromEntries(sections.map(key => [key, document[key]]));
  if (admin) Object.assign(result, { revision: document.revision, updatedAt: document.updatedAt });
  return result;
}

export async function initializeSettings() {
  await SiteSettings.init();
  await SiteSettings.updateOne({ key: 'settings' }, {
    $setOnInsert: { ...defaults, key: 'settings', revision: 0, createdAt: new Date(), updatedAt: new Date() },
  }, { upsert: true, runValidators: true, setDefaultsOnInsert: true, timestamps: false });
}

export default SiteSettings;
