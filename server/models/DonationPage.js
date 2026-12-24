import mongoose from 'mongoose';

export const donationPageDefaults = {
  revision: 0,
  introduction: { eyebrow: 'Give with compassion', heading: 'Kindness begins', highlight: 'with you.', description: 'Help us care for animals and support people in need. Your contribution can help sustain the everyday work that makes compassion possible.', image: '' },
  form: { heading: 'Make a contribution', description: 'Choose a cause and make a difference.', amounts: [250, 500, 1000, 2500], minimum: 50, maximum: 1000000, purposes: [
    { id: 'general', label: 'Wherever needed most', active: true },
    { id: 'animal-rescue', label: 'Animal rescue & care', active: true },
    { id: 'animal-feeding', label: 'Animal feeding', active: true },
    { id: 'human-welfare', label: 'Human welfare', active: true },
  ] },
  impact: { heading: 'Your support in action.', description: 'Help sustain care and assistance across our welfare initiatives.', cards: [
    { id: 'rescue', title: 'Animal rescue & care', description: 'Support treatment, recovery and everyday care for animals in need.', image: '' },
    { id: 'feeding', title: 'Animal feeding', description: 'Help sustain feeding initiatives for street animals.', image: '' },
    { id: 'welfare', title: 'Human welfare', description: 'Support essential assistance for individuals and families.', image: '' },
  ] },
  supporting: { notice: 'Your contribution supports our animal and human welfare initiatives.', faqs: [
    { id: 'use', question: 'How will my contribution be used?', answer: 'Contributions are intended to support our animal and human welfare initiatives. Contact our team for information about current needs and allocation.' },
    { id: 'cause', question: 'Can I choose a cause?', answer: 'You can indicate your preferred cause in the form.' },
    { id: 'receipt', question: 'Will I receive a receipt?', answer: 'A receipt is available for confirmed payments.' },
  ] },
};
// Additional copy for the redesigned page. Payment status, consent, gateway
// selection, receipt eligibility and verification remain application-controlled.
export const donationFormCopy = {
  amountHeading: 'Choose an amount',
  customAmountLabel: 'Custom amount (₹)',
  customAmountPlaceholder: 'Enter another amount',
  purposeLabel: 'Donation purpose',
  detailsHeading: 'Your details',
  nameLabel: 'Full name',
  namePlaceholder: 'Enter your full name',
  phoneLabel: 'Mobile number',
  phonePlaceholder: '+91',
  emailLabel: 'Email',
  emailPlaceholder: 'Email address',
  reviewText: 'Review contribution',
};
export const donationSupportingCopy = {
  confirmationHeading: 'Payment confirmation',
  receiptHeading: 'Receipts and records',
  assistanceHeading: 'Need assistance?',
  otherWaysHeading: 'Other ways to give',
  suppliesTitle: 'Donate supplies',
  suppliesDescription: 'Offer food and essential items.',
  volunteerTitle: 'Volunteer',
  volunteerDescription: 'Give your time to meaningful work.',
  faqHeading: 'Frequently asked questions',
};
Object.assign(donationPageDefaults.form, donationFormCopy);
Object.assign(donationPageDefaults.supporting, donationSupportingCopy);
const legacyImpactDescription = donationPageDefaults.impact.description;
donationPageDefaults.impact.description = '';

export function donationPageContent(doc) {
  const supporting = { ...donationSupportingCopy, ...doc.supporting };
  const impact = { ...doc.impact };
  if (doc.supporting?.otherWaysHeading === undefined && impact.description === legacyImpactDescription) impact.description = '';
  return { ...doc, form: { ...donationFormCopy, ...doc.form }, impact, supporting };
}

// Older editor versions may omit newly introduced display fields. Preserve any
// existing custom values instead of resetting them to the original copy.
export function completeDonationPageCopy(body, current) {
  for (const [section, fields] of [['form', donationFormCopy], ['supporting', donationSupportingCopy]]) {
    for (const [key, fallback] of Object.entries(fields)) {
      if (body[section][key] === undefined) body[section][key] = current?.[section]?.[key] ?? fallback;
      const value = body[section][key];
      const limit = key.endsWith('Description') ? 500 : 120;
      if (typeof value !== 'string' || !value.trim() || value.length > limit) throw Object.assign(new Error(`Invalid donation display text: ${key}.`), { status: 400 });
      body[section][key] = value.trim();
    }
  }
  return body;
}
const schema = new mongoose.Schema({ key: { type: String, default: 'donation', unique: true, immutable: true }, revision: { type: Number, default: 0, min: 0 }, introduction: { type: mongoose.Schema.Types.Mixed, required: true }, form: { type: mongoose.Schema.Types.Mixed, required: true }, impact: { type: mongoose.Schema.Types.Mixed, required: true }, supporting: { type: mongoose.Schema.Types.Mixed, required: true } }, { timestamps: true, strict: 'throw' });
const DonationPage = mongoose.model('DonationPage', schema);
export async function initializeDonationPage() {
  await DonationPage.init();
  await DonationPage.updateOne({ key: 'donation' }, { $setOnInsert: { ...structuredClone(donationPageDefaults), key: 'donation' } }, { upsert: true, setDefaultsOnInsert: true });
}
export default DonationPage;
