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
const schema = new mongoose.Schema({ key: { type: String, default: 'donation', unique: true, immutable: true }, revision: { type: Number, default: 0, min: 0 }, introduction: { type: mongoose.Schema.Types.Mixed, required: true }, form: { type: mongoose.Schema.Types.Mixed, required: true }, impact: { type: mongoose.Schema.Types.Mixed, required: true }, supporting: { type: mongoose.Schema.Types.Mixed, required: true } }, { timestamps: true, strict: 'throw' });
const DonationPage = mongoose.model('DonationPage', schema);
export async function initializeDonationPage() {
  await DonationPage.init();
  await DonationPage.updateOne({ key: 'donation' }, { $setOnInsert: { ...structuredClone(donationPageDefaults), key: 'donation' } }, { upsert: true, setDefaultsOnInsert: true });
}
export default DonationPage;
