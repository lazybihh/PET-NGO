import mongoose from 'mongoose';

const text = (maxlength, required = true) => ({ type: String, trim: true, maxlength, required, ...(required ? {} : { default: '' }) });
export const statuses = ['new', 'under_review', 'contacted', 'approved', 'rejected', 'withdrawn', 'completed', 'closed'];
export const activeStatuses = ['new', 'under_review', 'contacted', 'approved'];
export const transitions = {
  new: ['under_review', 'contacted', 'rejected', 'withdrawn'],
  under_review: ['contacted', 'approved', 'rejected', 'withdrawn'],
  contacted: ['under_review', 'approved', 'rejected', 'withdrawn'],
  approved: ['completed', 'rejected', 'withdrawn'],
  rejected: [], withdrawn: [], completed: [], closed: [],
};
const history = new mongoose.Schema({
  status: { type: String, enum: statuses, required: true },
  at: { type: Date, default: Date.now },
  by: { type: String, default: '' },
}, { _id: false });
const schema = new mongoose.Schema({
  requestId: { type: String, required: true, unique: true, maxlength: 36 },
  animal: { type: mongoose.Schema.Types.ObjectId, ref: 'Animal', required: true },
  animalName: text(100),
  animalSlug: text(100),
  fullName: text(100),
  phone: { type: String, required: true, match: /^[6-9]\d{9}$/ },
  email: { ...text(254, false), validate: value => !value || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) },
  locality: text(120),
  housing: { type: String, enum: ['Owned home', 'Rented home', 'Family home', 'Other'], required: true },
  experience: { type: String, enum: ['First-time adopter', 'Currently have pets', 'Previously had pets'], required: true },
  permission: { type: String, enum: ['', 'Confirmed', 'Not yet confirmed'], default: '', required: function () { return this.housing === 'Rented home'; } },
  existingPets: { ...text(300, false), required: function () { return this.experience === 'Currently have pets'; } },
  householdAgreement: { type: String, enum: ['Everyone agrees', 'Still discussing', 'Not sure yet'], required: true },
  reason: text(1500),
  adult: { type: Boolean, required: true, validate: value => value === true },
  consent: { type: Boolean, required: true, validate: value => value === true },
  status: { type: String, enum: statuses, default: 'new', index: true },
  notes: text(5000, false),
  history: { type: [history], default: () => [{ status: 'new', at: new Date() }] },
  revision: { type: Number, default: 0 },
}, { timestamps: true, strict: 'throw' });
schema.index({ animal: 1, status: 1 });
schema.index({ animal: 1 }, { unique: true, partialFilterExpression: { status: 'approved' }, name: 'animal_approved_unique' });
export default mongoose.model('AdoptionApplication', schema);
