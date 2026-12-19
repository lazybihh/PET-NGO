import mongoose from 'mongoose';

export const requestTypes = ['volunteer', 'report-animal', 'report-human', 'request-help', 'donate-supplies', 'rehome-pet'];

export const requestStatuses = {
  volunteer: ['new', 'reviewing', 'contacted', 'accepted', 'declined', 'withdrawn'],
  'report-animal': ['new', 'reviewing', 'assigned', 'in_progress', 'resolved', 'duplicate', 'unable_to_assist'],
  'request-help': ['new', 'reviewing', 'contacted', 'in_progress', 'completed', 'declined', 'unable_to_assist'],
  'donate-supplies': ['new', 'contacted', 'scheduled', 'received', 'cancelled', 'declined'],
};

export const statusLabels = {
  volunteer: { new: 'New', reviewing: 'Reviewing', contacted: 'Contacted', accepted: 'Accepted', declined: 'Declined', withdrawn: 'Withdrawn' },
  'report-animal': { new: 'New', reviewing: 'Reviewing', assigned: 'Assigned', in_progress: 'In Progress', resolved: 'Resolved', duplicate: 'Duplicate', unable_to_assist: 'Unable to Assist' },
  'request-help': { new: 'New', reviewing: 'Reviewing', contacted: 'Contacted', in_progress: 'In Progress', completed: 'Completed', declined: 'Declined', unable_to_assist: 'Unable to Assist' },
  'donate-supplies': { new: 'New', contacted: 'Contacted', scheduled: 'Scheduled', received: 'Received', cancelled: 'Cancelled', declined: 'Declined' },
};

const transitions = {
  volunteer: {
    new: ['reviewing', 'contacted', 'declined', 'withdrawn'],
    reviewing: ['contacted', 'accepted', 'declined', 'withdrawn'],
    contacted: ['accepted', 'declined', 'withdrawn'],
    accepted: ['withdrawn'],
    declined: ['reviewing'],
    withdrawn: ['reviewing'],
  },
  'report-animal': {
    new: ['reviewing', 'assigned', 'duplicate', 'unable_to_assist'],
    reviewing: ['assigned', 'in_progress', 'resolved', 'duplicate', 'unable_to_assist'],
    assigned: ['in_progress', 'resolved', 'duplicate', 'unable_to_assist'],
    in_progress: ['resolved', 'duplicate', 'unable_to_assist'],
    resolved: ['in_progress'],
    duplicate: ['reviewing'],
    unable_to_assist: ['reviewing'],
  },
  'request-help': {
    new: ['reviewing', 'contacted', 'declined', 'unable_to_assist'],
    reviewing: ['contacted', 'in_progress', 'completed', 'declined', 'unable_to_assist'],
    contacted: ['in_progress', 'completed', 'declined', 'unable_to_assist'],
    in_progress: ['completed', 'declined', 'unable_to_assist'],
    completed: ['in_progress'],
    declined: ['reviewing'],
    unable_to_assist: ['reviewing'],
  },
  'donate-supplies': {
    new: ['contacted', 'scheduled', 'cancelled', 'declined'],
    contacted: ['scheduled', 'received', 'cancelled', 'declined'],
    scheduled: ['received', 'cancelled', 'declined'],
    received: [],
    cancelled: ['contacted'],
    declined: ['contacted'],
  },
};

export const referencePrefixes = {
  volunteer: 'VA',
  'report-animal': 'AR',
  'request-help': 'HR',
  'donate-supplies': 'SC',
};

export const exportFileNames = {
  volunteer: 'volunteer-applications',
  'report-animal': 'animal-reports',
  'request-help': 'assistance-requests',
  'donate-supplies': 'supply-contributions',
};

requestStatuses['report-human'] = [...requestStatuses['report-animal']];
statusLabels['report-human'] = { ...statusLabels['report-animal'] };
transitions['report-human'] = structuredClone(transitions['report-animal']);
referencePrefixes['report-human'] = 'HRES';
exportFileNames['report-human'] = 'human-rescue-reports';

requestStatuses['rehome-pet'] = ['new', 'reviewing', 'contacted', 'assessment_scheduled', 'accepted', 'unable_to_accept', 'withdrawn'];
statusLabels['rehome-pet'] = { new: 'New', reviewing: 'Reviewing', contacted: 'Contacted', assessment_scheduled: 'Assessment scheduled', accepted: 'Accepted', unable_to_accept: 'Unable to accept', withdrawn: 'Withdrawn' };
transitions['rehome-pet'] = {
  new: ['reviewing','withdrawn'], reviewing: ['contacted','unable_to_accept','withdrawn'],
  contacted: ['assessment_scheduled','unable_to_accept','withdrawn'],
  assessment_scheduled: ['accepted','unable_to_accept','withdrawn','contacted'],
  accepted: ['withdrawn'], unable_to_accept: ['reviewing'], withdrawn: ['reviewing'],
};
referencePrefixes['rehome-pet'] = 'RP';
exportFileNames['rehome-pet'] = 'rehoming-requests';

export function canTransition(type, from, to) {
  if (!requestStatuses[type]?.includes(to)) return false;
  if (from === to) return true;
  return Boolean(transitions[type]?.[from]?.includes(to));
}

export function allowedNextStatuses(type, status) {
  return [status, ...(transitions[type]?.[status] || [])];
}

const text = (maxlength, required = true) => ({
  type: String,
  trim: true,
  maxlength,
  required,
  ...(required ? {} : { default: '' }),
});
const nested = fields => new mongoose.Schema(fields, { _id: false, strict: 'throw' });

const optionSnapshot = nested({
  id: { type: String, required: true, match: /^[a-z0-9-]{1,64}$/ },
  label: text(100),
});
const supplyItemSnapshot = nested({
  itemId: { type: String, required: true, match: /^[a-z0-9-]{1,64}$/ },
  itemLabel: text(100),
  groupId: { type: String, required: true, enum: ['animal', 'human'] },
  groupLabel: text(100),
  unitId: { type: String, required: true, match: /^[a-z0-9-]{1,64}$/ },
  unitLabel: text(100),
  quantity: { type: Number, required: true, min: 0.01, max: 1000000 },
});
const historyEntry = nested({
  status: { type: String, required: true },
  changedAt: { type: Date, required: true },
  changedBy: { type: String, maxlength: 254, default: '' },
});

const requestSchema = new mongoose.Schema({
  type: { type: String, enum: requestTypes, required: true, immutable: true, index: true },
  requestId: { type: String, required: true, unique: true, match: /^[a-f0-9-]{36}$/i, select: false },
  reference: { type: String, required: true, unique: true, maxlength: 40 },
  name: text(100),
  phone: { type: String, required: true, match: /^[6-9]\d{9}$/ },
  email: {
    type: String,
    trim: true,
    lowercase: true,
    default: '',
    maxlength: 254,
  },
  locality: text(150),
  status: { type: String, required: true, default: 'new' },
  notes: { type: String, default: '', maxlength: 5000 },
  statusHistory: { type: [historyEntry], default: [] },
  archived: { type: Boolean, default: false },
  archivedAt: { type: Date, default: null },
  revision: { type: Number, default: 0, min: 0, required: true },

  // Volunteer application
  interests: { type: [optionSnapshot], default: undefined },
  availabilityId: { type: String, match: /^[a-z0-9-]{1,64}$/ },
  availabilityLabel: text(100, false),
  ageGroupId: { type: String, match: /^[a-z0-9-]{1,64}$/ },
  ageGroupLabel: text(100, false),
  guardianConsent: { type: Boolean, default: false },
  experience: text(1500, false),

  // Animal report
  animalTypeId: { type: String, match: /^[a-z0-9-]{1,64}$/ },
  animalTypeLabel: text(100, false),
  otherAnimal: text(120, false),
  reportCategoryId: { type: String, match: /^[a-z0-9-]{1,64}$/ },
  reportCategoryLabel: text(100, false),
  animalCount: { type: Number, min: 1, max: 1000 },
  landmark: text(200, false),
  locationDetails: text(500, false),
  description: text(2000, false),
  photoFilename: { type: String, default: '', match: /^$|^[a-f0-9-]{36}\.webp$/ },
  photoFilenames: {
    type: [{ type: String, match: /^[a-f0-9-]{36}\.webp$/ }],
    default: undefined,
    validate: { validator: names => !names || (names.length <= 3 && new Set(names).size === names.length), message: 'Select up to three distinct photographs.' },
  },
  photoOriginalName: { type: String, default: '', maxlength: 200 },

  // Pet rehoming
  petName: text(100, false),
  breed: text(120, false),
  petAge: text(100, false),
  petGenderId: text(64, false),
  petGenderLabel: text(100, false),
  vaccinationId: text(64, false),
  vaccinationLabel: text(100, false),
  careRequirements: text(2000, false),
  ownershipConsent: { type: Boolean, default: false },

  // Assistance request
  assistanceTypes: { type: [optionSnapshot], default: undefined },
  recipientId: { type: String, match: /^[a-z0-9-]{1,64}$/ },
  recipientLabel: text(100, false),
  permissionConfirmed: { type: Boolean, default: false },
  beneficiaryId: { type: String, match: /^[a-z0-9-]{1,64}$/ },
  beneficiaryLabel: text(100, false),
  urgencyId: { type: String, match: /^[a-z0-9-]{1,64}$/ },
  urgencyLabel: text(100, false),

  // Supply contribution
  items: { type: [supplyItemSnapshot], default: undefined },
  handoverId: { type: String, match: /^[a-z0-9-]{1,64}$/ },
  handoverLabel: text(100, false),
  supplyNotes: text(1000, false),
}, { timestamps: true, strict: 'throw' });

requestSchema.index({ type: 1, archived: 1, status: 1, createdAt: -1 });
requestSchema.index({ type: 1, archived: 1, createdAt: -1 });
requestSchema.index({ type: 1, phone: 1 });

// Enforce type-specific invariants even if a document is created outside the HTTP route.
requestSchema.pre('validate', function validateTypeFields(next) {
  const fail = message => next(new Error(message));
  for (const field of ['name', 'locality', 'status']) {
    if (typeof this[field] !== 'string' || !this[field].trim()) return fail(`A ${field} value is required.`);
  }
  if (!requestStatuses[this.type]?.includes(this.status)) return fail('Invalid request status.');
  const photoNames = new Set([...(this.photoFilenames || []), this.photoFilename].filter(Boolean));
  if (photoNames.size > 3) return fail('Select up to three photographs.');
  if (photoNames.size && !['report-animal', 'report-human', 'rehome-pet'].includes(this.type)) return fail('Photographs are only accepted for rescue and rehoming requests.');
  if (this.type === 'volunteer') {
    if (!this.interests?.length) return fail('Select at least one volunteering interest.');
    if (!this.availabilityId || !this.availabilityLabel) return fail('Availability is required.');
    if (!this.ageGroupId || !this.ageGroupLabel) return fail('Age group is required.');
    if (this.ageGroupId === 'under-18' && !this.guardianConsent) return fail('Guardian consent is required for applicants under 18.');
  } else if (this.type === 'report-animal') {
    if (!this.animalTypeId || !this.animalTypeLabel) return fail('Animal type is required.');
    if (!this.reportCategoryId || !this.reportCategoryLabel) return fail('Report category is required.');
    if (!this.description || this.description.length < 10) return fail('Describe the situation.');
    if (!Number.isInteger(this.animalCount) || this.animalCount < 1 || this.animalCount > 1000) return fail('Invalid number of animals.');
  } else if (this.type === 'report-human') {
    if (!this.reportCategoryId || !this.reportCategoryLabel || !this.description || this.description.length < 10) return fail('Category and situation are required.');
    if (this.animalTypeId || this.animalCount != null) return fail('Animal fields are not accepted for human reports.');
  } else if (this.type === 'rehome-pet') {
    if (!this.ownershipConsent || !['petName','petAge','animalTypeId','animalTypeLabel','petGenderId','petGenderLabel','vaccinationId','vaccinationLabel'].every(key => this[key]) || !this.description || this.description.trim().length < 10) return fail('Pet details, reason and ownership consent are required.');
  } else if (this.type === 'request-help') {
    if (!this.assistanceTypes?.length) return fail('Select at least one assistance type.');
    if (!this.recipientId || !this.recipientLabel) return fail('Recipient is required.');
    if (this.recipientId === 'someone-else' && !this.permissionConfirmed) return fail('Permission confirmation is required.');
    if (!this.beneficiaryId || !this.beneficiaryLabel) return fail('Number of people is required.');
    if (!this.urgencyId || !this.urgencyLabel) return fail('Urgency is required.');
    if (!this.description || this.description.length < 10) return fail('Describe the assistance needed.');
  } else if (this.type === 'donate-supplies') {
    if (!this.items?.length) return fail('Add at least one supply item.');
    if (!this.handoverId || !this.handoverLabel) return fail('Handover preference is required.');
  }
  next();
});

const InvolvementRequest = mongoose.model('InvolvementRequest', requestSchema);
export default InvolvementRequest;

export async function initializeInvolvementRequests() {
  await InvolvementRequest.init();
}
