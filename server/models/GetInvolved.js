import mongoose from 'mongoose';

// Four independent page-content documents. Saved content is never overwritten on restart.
export const pageKeys = ['volunteer', 'report-animal', 'report-human', 'request-help', 'donate-supplies', 'rehome-pet'];
export const supplyGroupIds = ['animal', 'human'];
const ID_PATTERN = /^[a-z0-9-]{1,64}$/;

const option = (id, label, groupId) => ({ id, label, active: true, ...(groupId ? { groupId } : {}) });

const defaultSupplyUnits = {
  'animal-food': ['kg', 'packets', 'bags'],
  'feeding-bowls': ['pieces'], bedding: ['pieces'], 'clean-blankets': ['pieces'],
  'cleaning-supplies': ['pieces', 'packets', 'boxes', 'litres'],
  'other-animal-essentials': ['pieces', 'packets', 'boxes', 'bags'],
  'dry-groceries': ['kg', 'packets', 'bags'], clothing: ['pieces'], blankets: ['pieces'],
  'hygiene-items': ['pieces', 'packets', 'boxes', 'litres'], stationery: ['pieces', 'packets', 'boxes'],
  'other-human-essentials': ['pieces', 'packets', 'boxes', 'bags'],
};

export function supplyUnitIds(item, units) {
  const assigned = item.unitIds ?? defaultSupplyUnits[item.id] ?? ['pieces'];
  return assigned.filter(id => units.some(unit => unit.id === id));
}

export const getInvolvedDefaults = {
  volunteer: {
    banner: { image: '/images/banner-share.jpg', alt: 'Kind Pet Soul — Every life deserves love', title: 'Volunteer' },
    introduction: {
      label: 'GET INVOLVED / VOLUNTEER',
      heading: 'Kindness begins with you.',
      paragraphs: [
        'Give your time and skills to support animals and people. Whether you enjoy organising supplies, spreading awareness or supporting community initiatives, there are many meaningful ways to contribute.',
        'Volunteering is about showing up with patience, respect and a willingness to learn. You can offer practical help or contribute behind the scenes, depending on your skills and the opportunities available.',
      ],
      buttonText: 'Become a volunteer',
      image: '/images/volunteer-intro.jpg',
      imageAlt: 'Community volunteers working together',
    },
    form: {
      label: 'YOUR DETAILS',
      heading: 'Join our team',
      description: 'All fields are required unless marked optional. The team will review your application and contact you after submission. Submitting an application does not confirm a volunteering role.',
      interestsLabel: 'Volunteering interests',
      interestsPlaceholder: 'Select all that apply',
      fullNameLabel: 'Full name',
      phoneLabel: 'Phone number',
      phonePlaceholder: 'e.g. 98XXXXXXXX',
      phoneHelp: '10 digits starting with 6, 7, 8 or 9. +91 is optional.',
      emailLabel: 'Email (optional)',
      localityLabel: 'City / locality',
      ageGroupLabel: 'Age group',
      ageGroupPlaceholder: 'Select an option',
      guardianText: 'A parent or guardian has agreed to this application. Participation requires team approval and supervision.',
      availabilityLabel: 'Availability',
      availabilityPlaceholder: 'Select an option',
      experienceLabel: 'Skills or experience (optional)',
      consentText: 'I confirm that the information is accurate and agree to be contacted about this application.',
      privacyNotice: 'We use your details only to review this volunteer application. Read our',
      privacyLinkText: 'Privacy Policy',
      submitText: 'Submit application',
      successMessage: 'Thank you. Your volunteer application has been received. The team will review it and may contact you. This does not confirm a volunteering role.',
      interests: [
        option('animal-welfare', 'Animal welfare'), option('feeding-initiatives', 'Feeding initiatives'),
        option('human-welfare', 'Human welfare'), option('awareness', 'Awareness'),
        option('donation-drives', 'Donation drives'), option('digital-support', 'Digital support'),
        option('not-sure-yet', 'Not sure yet'),
      ],
      availability: [option('weekdays', 'Weekdays'), option('weekends', 'Weekends'), option('flexible', 'Flexible')],
      ageGroups: [option('under-18', 'Under 18'), option('adult', '18 or older')],
    },
    additional: {
      sidebar: [
        { id: 'before-you-apply', heading: 'Before you apply', text: 'Respect every life. Follow team guidance and participate only in suitable, supervised activities. Applicants under 18 require guardian consent and approved age-appropriate roles.', steps: [] },
        { id: 'after-contact', heading: 'After you contact the team', text: '', steps: ['Application review', 'Discussion of suitable roles', 'Orientation and supervised participation'] },
      ],
      faqs: {
        label: 'Helpful information',
        heading: 'Frequently asked questions.',
        items: [
          { id: 'experience', question: 'Do I need previous experience?', answer: 'Tell the team about your interests and experience. Suitable roles depend on availability.' },
          { id: 'students', question: 'Can students participate?', answer: 'Age-appropriate opportunities require team approval and guardian consent for minors.' },
        ],
      },
    },
  },
  'report-animal': {
    banner: { image: '/images/banner-share.jpg', alt: 'Kind Pet Soul — Every life deserves love', title: 'Report an Animal' },
    introduction: {
      label: 'GET INVOLVED / REPORT AN ANIMAL',
      heading: 'Help an animal in need.',
      paragraphs: ['Contact the team directly with the animal’s location and a description of the situation.'],
      buttonText: 'Report an animal',
      image: '',
      imageAlt: '',
      urgentHeading: 'Need urgent help?',
      urgentText: 'Contact the team directly. Response depends on availability. Keep a safe distance and leave animal handling to trained responders.',
    },
    form: {
      label: 'YOUR DETAILS',
      heading: 'Prepare an animal report',
      description: 'All fields are required unless marked optional. The team will review your report and may contact you. This is not an emergency service and a report does not guarantee an immediate response.',
      animalTypeLabel: 'Animal type',
      animalTypePlaceholder: 'Select an option',
      otherAnimalLabel: 'Specify animal',
      reportCategoryLabel: 'Report category',
      reportCategoryPlaceholder: 'Select an option',
      animalCountLabel: 'Number of animals (optional)',
      localityLabel: 'Locality',
      landmarkLabel: 'Nearest landmark (optional)',
      locationDetailsLabel: 'Location or Maps link (optional)',
      descriptionLabel: 'Describe the situation',
      photoLabel: 'Photographs (optional)',
      fullNameLabel: 'Full name',
      phoneLabel: 'Phone number',
      phonePlaceholder: 'e.g. 98XXXXXXXX',
      phoneHelp: '10 digits starting with 6, 7, 8 or 9. +91 is optional.',
      consentText: 'I confirm that the information is accurate and agree to be contacted about this report.',
      privacyNotice: 'We use your details only to review this animal report. Read our',
      privacyLinkText: 'Privacy Policy',
      submitText: 'Submit report',
      successMessage: 'Thank you. Your animal report has been received. Response depends on availability. This does not guarantee immediate rescue or assistance.',
      animalTypes: [option('dog', 'Dog'), option('cat', 'Cat'), option('other', 'Other')],
      reportCategories: [
        option('injured-unwell', 'Injured or unwell animal'), option('in-distress', 'Animal in distress'),
        option('suspected-cruelty', 'Suspected cruelty'), option('lost-abandoned', 'Lost or abandoned animal'),
      ],
    },
    additional: {
      sidebar: [
        { id: 'stay-safe', heading: 'Stay safe', text: 'Keep a safe distance from distressed animals. Do not attempt to restrain or treat them yourself. Contact trained responders.', steps: [] },
        { id: 'what-to-report', heading: 'What to report', text: 'Injured or unwell animals, animals in distress, suspected cruelty or abandoned animals.', steps: [] },
        { id: 'after-contact', heading: 'After you contact the team', text: '', steps: ['Share details', 'Assessment', 'Follow-up'] },
      ],
      faqs: { label: '', heading: '', items: [] },
    },
  },
  'request-help': {
    banner: { image: '/images/banner-share.jpg', alt: 'Kind Pet Soul — Every life deserves love', title: 'Request Assistance' },
    introduction: {
      label: 'GET INVOLVED / REQUEST ASSISTANCE',
      heading: 'Everyone deserves dignity.',
      paragraphs: [
        'If you or someone in your community needs essential support, tell us what would make a difference. Requests are reviewed according to available resources.',
        'You do not need to share identity documents or private financial information to describe your initial needs. Tell us what support would be useful in your own words.',
      ],
      buttonText: 'Request support',
      image: '/images/request-help-intro.jpg',
      imageAlt: 'Essential supplies for families',
    },
    form: {
      label: 'YOUR DETAILS',
      heading: 'Tell us what you need',
      description: 'All fields are required unless marked optional. The team will review your request and may contact you. Submitting a request does not guarantee assistance.',
      assistanceLabel: 'Assistance requested',
      assistancePlaceholder: 'Select all that apply',
      recipientLabel: 'Who needs assistance?',
      recipientPlaceholder: 'Select recipient',
      permissionText: 'I have permission to share relevant information about this person.',
      fullNameLabel: 'Full name',
      phoneLabel: 'Phone number',
      phonePlaceholder: 'e.g. 98XXXXXXXX',
      phoneHelp: '10 digits starting with 6, 7, 8 or 9. +91 is optional.',
      emailLabel: 'Email (optional)',
      localityLabel: 'City / locality',
      beneficiariesLabel: 'Approximate number of people',
      beneficiariesPlaceholder: 'Select number',
      urgencyLabel: 'Urgency',
      urgencyPlaceholder: 'Select an option',
      descriptionLabel: 'Describe the assistance needed (avoid sensitive details)',
      consentText: 'I confirm that the information is accurate and agree to be contacted about this request.',
      privacyNotice: 'We use your details only to review this assistance request. Read our',
      privacyLinkText: 'Privacy Policy',
      submitText: 'Submit request',
      successMessage: 'Thank you. Your assistance request has been received. The team will review it and may contact you. This does not guarantee assistance.',
      assistanceTypes: [
        option('food-assistance', 'Food assistance'), option('clothing-support', 'Clothing support'),
        option('essential-supplies', 'Essential supplies'), option('other-assistance', 'Other assistance'),
      ],
      recipientOptions: [option('myself', 'Myself'), option('family', 'My family'), option('someone-else', 'Someone else')],
      beneficiaryOptions: [
        option('1-person', '1 person'), option('2-4-people', '2–4 people'),
        option('5-10-people', '5–10 people'), option('more-than-10', 'More than 10'), option('not-sure', 'Not sure'),
      ],
      urgencyOptions: [option('urgent', 'As soon as possible'), option('flexible', 'Flexible')],
    },
    additional: {
      sidebar: [
        { id: 'before-you-apply', heading: 'Before you apply', text: 'Tell us what support would make a difference. You do not need to calculate exact supply quantities.', steps: [] },
        { id: 'after-contact', heading: 'After you contact the team', text: '', steps: ['Explain your request.', 'The team assesses your needs and available resources.', 'The team may contact you about suitable support.'] },
        { id: 'dignity', heading: 'Your dignity comes first', text: 'Share only information necessary for assessment. Avoid identity documents and private financial details.', steps: [] },
      ],
      faqs: { label: '', heading: '', items: [] },
    },
  },
  'donate-supplies': {
    banner: { image: '/images/banner-share.jpg', alt: 'Kind Pet Soul — Every life deserves love', title: 'Donate Supplies' },
    introduction: {
      label: 'GET INVOLVED / DONATE SUPPLIES',
      heading: 'Small gifts. Meaningful care.',
      paragraphs: [
        'Useful essentials can bring comfort to animals and people. Choose the supplies you would like to contribute and tell us how we can coordinate a handover.',
        'Thoughtfully chosen, clean and usable donations are easier to distribute. Please confirm current needs and handover arrangements with the team before bringing supplies.',
      ],
      buttonText: 'Contribute supplies',
      image: '/images/donate-supplies-intro.jpg',
      imageAlt: 'Donated supplies ready for distribution',
    },
    form: {
      label: 'YOUR DETAILS',
      heading: 'Plan your contribution',
      description: 'All fields are required unless marked optional. The team will review your contribution and contact you to confirm handover. Submitting this form does not confirm a handover.',
      supplyLabel: 'Supply type',
      supplyPlaceholder: 'Choose a supply',
      quantityLabel: 'Quantity',
      unitLabel: 'Unit',
      addButtonText: 'Add supply',
      fullNameLabel: 'Full name',
      phoneLabel: 'Phone number',
      phonePlaceholder: 'e.g. 98XXXXXXXX',
      phoneHelp: '10 digits starting with 6, 7, 8 or 9. +91 is optional.',
      emailLabel: 'Email (optional)',
      localityLabel: 'City / locality',
      handoverLabel: 'Preferred handover',
      handoverPlaceholder: 'Select an option',
      notesLabel: 'Item condition and additional information (optional)',
      consentText: 'I confirm that the information is accurate and agree to be contacted about this contribution.',
      privacyNotice: 'We use your details only to review this supply contribution. Read our',
      privacyLinkText: 'Privacy Policy',
      submitText: 'Submit contribution',
      successMessage: 'Thank you. Your supply contribution has been received. The team will contact you to confirm suitability and handover arrangements. This does not confirm a handover.',
      supplyGroups: [
        { id: 'animal', label: 'Animal welfare', active: true },
        { id: 'human', label: 'Human welfare', active: true },
      ],
      supplies: [
        option('animal-food', 'Animal food', 'animal'), option('feeding-bowls', 'Feeding bowls', 'animal'),
        option('bedding', 'Bedding', 'animal'), option('clean-blankets', 'Clean blankets', 'animal'),
        option('cleaning-supplies', 'Cleaning supplies', 'animal'), option('other-animal-essentials', 'Other animal essentials', 'animal'),
        option('dry-groceries', 'Dry groceries', 'human'), option('clothing', 'Clothing', 'human'),
        option('blankets', 'Blankets', 'human'), option('hygiene-items', 'Hygiene items', 'human'),
        option('stationery', 'Stationery', 'human'), option('other-human-essentials', 'Other human essentials', 'human'),
      ],
      units: [
        option('pieces', 'pieces'), option('kg', 'kg'), option('packets', 'packets'),
        option('boxes', 'boxes'), option('bags', 'bags'), option('litres', 'litres'),
      ],
      handoverOptions: [option('drop-off', 'Drop-off by arrangement'), option('request-pickup', 'Request pickup')],
    },
    additional: {
      sidebar: [
        { id: 'give-responsibly', heading: 'Give responsibly', text: 'Offer clean, usable supplies and sealed, unexpired food. Avoid damaged items and unsolicited medicines.', steps: [] },
        { id: 'handover', heading: 'Arrange your handover', text: 'Tell us your preferred method. Please wait for confirmation before travelling or arranging transport.', steps: [] },
        { id: 'after-contact', heading: 'After you contact the team', text: '', steps: ['Choose supplies', 'Discuss items', 'Confirmation', 'Handover'] },
      ],
      faqs: {
        label: 'Helpful information',
        heading: 'Frequently asked questions.',
        items: [
          { id: 'used-items', question: 'Can I donate used items?', answer: 'Clean, usable items may be considered. Confirm suitability with the team.' },
          { id: 'pickup', question: 'Is pickup available?', answer: 'You can request pickup, but arrangements must be confirmed.' },
        ],
      },
    },
  },
};

const animalDefaults = getInvolvedDefaults['report-animal'];
const humanForm = { ...animalDefaults.form };
for (const key of ['animalTypeLabel','animalTypePlaceholder','otherAnimalLabel','animalCountLabel','photoLabel','animalTypes']) delete humanForm[key];
getInvolvedDefaults['report-human'] = {
  banner: { ...animalDefaults.banner, title: 'Report Human Rescue' },
  introduction: { ...animalDefaults.introduction, label: 'GET INVOLVED / HUMAN RESCUE', heading: 'Help a person in need.', paragraphs: ['Share essential information so the NGO can review the situation. For immediate danger or medical emergencies, call 112 first.'], buttonText: 'Report human rescue', urgentHeading: 'Immediate emergency?', urgentText: 'Call 112. Do not wait for an NGO response.' },
  form: { ...humanForm, heading: 'Prepare a human rescue report', description: 'Share only essential information. This is not an emergency dispatch service.', privacyNotice: 'Your details are used to review this report. Do not include names of affected people, medical records or identifying photographs. Read our', successMessage: 'Your report has been received for review. This does not guarantee assistance. For emergencies call 112.', reportCategories: [option('road-accident','Road accident'),option('medical-emergency','Medical emergency'),option('person-in-distress','Person in distress'),option('other-emergency','Other urgent situation')] },
  additional: { sidebar: [{ id: 'stay-safe', heading: 'Prioritize safety', text: 'Call 112 for immediate danger. Follow professional responders’ guidance. Do not put yourself at risk.', steps: [] }], faqs: { label: '', heading: '', items: [] } },
};

const { urgentHeading, urgentText, ...rehomeIntro } = animalDefaults.introduction;
const rehomeLabels = { emailLabel: 'Email (optional)', petNameLabel: 'Pet name', animalTypeLabel: 'Species', breedLabel: 'Breed (optional)', petAgeLabel: 'Age (approximate)', petGenderLabel: 'Gender', vaccinationLabel: 'Vaccination status', descriptionLabel: 'Reason for rehoming', careLabel: 'Health, behaviour and care needs (optional)', photoLabel: 'Pet photographs (optional)' };
getInvolvedDefaults['rehome-pet'] = {
  banner: { ...animalDefaults.banner, title: 'Rehome Your Pet' },
  introduction: { ...rehomeIntro, label: 'GET INVOLVED / REHOME YOUR PET', heading: 'Find a responsible next home.', paragraphs: ['If you can no longer care for your pet, tell us about their needs. Our team will assess your request and contact you about possible next steps.', 'Keep your pet safe and cared for until a confirmed arrangement is made. Submitting a request does not guarantee acceptance or a place at the NGO.'], buttonText: 'Request rehoming' },
  form: {
    ...Object.fromEntries(Object.entries(humanForm).filter(([key]) => ['label','heading','description','fullNameLabel','phoneLabel','phonePlaceholder','phoneHelp','localityLabel','consentText','privacyNotice','privacyLinkText','submitText','successMessage'].includes(key))),
    ...rehomeLabels, heading: 'Tell us about your pet', description: 'Provide accurate information so our team can assess your request. Fields marked optional may be left blank.',
    consentText: 'I confirm I am the owner or authorised guardian of this pet and agree to be contacted about this request. If under 18, ask a parent or guardian to submit this request.',
    privacyNotice: 'Your contact information, request details and photographs are private and used for assessment. Read our',
    submitText: 'Submit rehoming request', successMessage: 'Your rehoming request has been received for review. Please continue caring for your pet until an arrangement is confirmed.',
    animalTypes: [option('dog','Dog'), option('cat','Cat'), option('other','Other')],
    petGenders: [option('male','Male'), option('female','Female'), option('unknown','Unknown')],
    vaccinations: [option('up-to-date','Up to date'), option('partial','Partially vaccinated'), option('not-vaccinated','Not vaccinated'), option('unknown','Unknown')],
  },
  additional: { sidebar: [{ id: 'responsible-care', heading: 'Responsible rehoming', text: 'Keep your pet safe and cared for. Never abandon a pet. The team will assess the information and contact you when possible.', steps: [] }], faqs: { label: '', heading: '', items: [] } },
};

// Content introduced by the redesigned enquiry layouts. Existing page documents
// receive only missing fields at read time; existing text, images and options remain intact.
const reportSectionFields = {
  locationHeading: 'Location and situation', photosHeading: 'Photographs', contactHeading: 'Contact details',
};
const enquiryFormDefaults = {
  'report-animal': { ...reportSectionFields, detailsHeading: 'Animal details' },
  'report-human': { ...reportSectionFields, detailsHeading: 'Report details', photoLabel: 'Location photographs (optional)' },
  'rehome-pet': { detailsHeading: 'Pet details', careHeading: 'Health and behaviour', photosHeading: 'Photographs', contactHeading: 'Contact details' },
  'donate-supplies': { categoryLabel: 'Supply category', categoryPlaceholder: 'Choose a category', unitPlaceholder: 'Choose a unit', categoryRequiredPlaceholder: 'Choose a category first', supplyRequiredPlaceholder: 'Choose a supply first' },
};
const reportFeatured = human => [
  { id: 'safety', heading: 'Stay safe', text: human ? 'Keep yourself safe. In immediate danger, call 112.' : 'Keep your distance. Do not handle or treat a distressed animal.', steps: [] },
  { id: 'report', heading: 'What to report', text: human ? 'A person who may need support.' : 'An injured, sick or at-risk animal.', steps: [] },
  { id: 'share', heading: 'What to share', text: 'The exact place, a landmark, what you saw and your mobile number.', steps: [] },
  { id: 'next', heading: 'After you submit', text: 'Keep your reference number. Sending a report does not guarantee a response or rescue.', steps: [] },
];
const enquiryFeaturedDefaults = {
  'report-animal': reportFeatured(false),
  'report-human': reportFeatured(true),
  'rehome-pet': [{ id: 'next', heading: 'What happens next', text: '', steps: ['Send your pet’s details', 'The team reviews your request', 'We may discuss possible arrangements'] }],
};
for (const [type, fields] of Object.entries(enquiryFormDefaults)) Object.assign(getInvolvedDefaults[type].form, fields);
for (const [type, blocks] of Object.entries(enquiryFeaturedDefaults)) getInvolvedDefaults[type].additional.featured = structuredClone(blocks);

function completeEnquiryContent(doc, type = doc.key) {
  const content = {
    banner: doc.banner,
    introduction: doc.introduction,
    form: { ...enquiryFormDefaults[type], ...doc.form },
    additional: { ...doc.additional },
  };
  if (enquiryFeaturedDefaults[type] && content.additional.featured === undefined) {
    content.additional.featured = structuredClone(enquiryFeaturedDefaults[type]);
  }
  return content;
}

const getInvolvedSchema = new mongoose.Schema({
  key: { type: String, enum: pageKeys, required: true, unique: true, immutable: true },
  revision: { type: Number, default: 0, min: 0, required: true },
  banner: { type: mongoose.Schema.Types.Mixed, required: true },
  introduction: { type: mongoose.Schema.Types.Mixed, required: true },
  form: { type: mongoose.Schema.Types.Mixed, required: true },
  additional: { type: mongoose.Schema.Types.Mixed, required: true },
}, { timestamps: true, strict: 'throw' });

const GetInvolved = mongoose.model('GetInvolved', getInvolvedSchema);
export default GetInvolved;

const invalid = message => Object.assign(new Error(message), { status: 400 });

function readKeys(value, allowed, label) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw invalid(`${label} is invalid.`);
  if (Object.keys(value).some(key => !allowed.includes(key))) throw invalid(`Unknown fields in ${label}.`);
}

function readString(value, label, max, required = true) {
  if (typeof value !== 'string') throw invalid(`${label} is invalid.`);
  const text = value.trim();
  if (required && !text) throw invalid(`${label} is required.`);
  if (text.length > max) throw invalid(`${label} must be ${max} characters or fewer.`);
  return text;
}

function readParagraphs(value, label, maxCount = 4) {
  if (!Array.isArray(value) || value.length < 1 || value.length > maxCount) throw invalid(`${label} needs 1–${maxCount} paragraphs.`);
  return value.map((item, index) => readString(item, `${label} paragraph ${index + 1}`, 1500));
}

function readOptions(value, label, { max = 30, groupIds = null } = {}) {
  if (!Array.isArray(value) || value.length < 1 || value.length > max) throw invalid(`${label} needs 1–${max} options.`);
  const ids = new Set();
  const labels = new Set();
  const items = value.map((item, index) => {
    readKeys(item, groupIds ? ['id', 'label', 'active', 'groupId', 'unitIds'] : ['id', 'label', 'active'], `${label} option ${index + 1}`);
    if (typeof item.id !== 'string' || !ID_PATTERN.test(item.id)) throw invalid(`Each option in ${label} needs a stable ID.`);
    if (ids.has(item.id)) throw invalid(`Option IDs in ${label} must be unique.`);
    ids.add(item.id);
    const text = readString(item.label, `${label} option ${index + 1} label`, 100);
    const key = text.toLocaleLowerCase('en-IN');
    if (labels.has(key)) throw invalid(`Option labels in ${label} must be unique.`);
    labels.add(key);
    if (typeof item.active !== 'boolean') throw invalid(`Each option in ${label} needs an active status.`);
    if (groupIds) {
      if (typeof item.groupId !== 'string' || !groupIds.includes(item.groupId)) throw invalid(`Each option in ${label} must belong to a valid category.`);
      if (item.unitIds !== undefined && (!Array.isArray(item.unitIds) || item.unitIds.some(id => typeof id !== 'string') || new Set(item.unitIds).size !== item.unitIds.length)) throw invalid('Supply units must be a list of unique unit IDs.');
      return { id: item.id, label: text, active: item.active, groupId: item.groupId, ...(item.unitIds !== undefined ? { unitIds: item.unitIds } : {}) };
    }
    return { id: item.id, label: text, active: item.active };
  });
  if (!items.some(item => item.active)) throw invalid(`${label} needs at least one active option.`);
  return items;
}

function readSupplyGroups(value) {
  if (!Array.isArray(value) || value.length !== supplyGroupIds.length) throw invalid('The two supply categories must be preserved.');
  const ids = new Set();
  const labels = new Set();
  const groups = value.map((group, index) => {
    readKeys(group, ['id', 'label', 'active'], `supply category ${index + 1}`);
    if (!supplyGroupIds.includes(group.id) || ids.has(group.id)) throw invalid('Supply category IDs must be unique and fixed.');
    ids.add(group.id);
    const label = readString(group.label, `Supply category ${index + 1} label`, 100);
    const key = label.toLocaleLowerCase('en-IN');
    if (labels.has(key)) throw invalid('Supply category labels must be unique.');
    labels.add(key);
    if (typeof group.active !== 'boolean') throw invalid('Each supply category needs an active status.');
    return { id: group.id, label, active: group.active };
  });
  if (!groups.some(group => group.active)) throw invalid('Keep at least one supply category active.');
  return groups;
}

function readSidebar(value) {
  if (!Array.isArray(value) || value.length < 1 || value.length > 8) throw invalid('Provide 1–8 sidebar blocks.');
  const ids = new Set();
  return value.map((block, index) => {
    readKeys(block, ['id', 'heading', 'text', 'steps'], `sidebar block ${index + 1}`);
    if (typeof block.id !== 'string' || !ID_PATTERN.test(block.id)) throw invalid('Each sidebar block needs a stable ID.');
    if (ids.has(block.id)) throw invalid('Sidebar block IDs must be unique.');
    ids.add(block.id);
    const heading = readString(block.heading, `Sidebar block ${index + 1} heading`, 120);
    const text = readString(block.text ?? '', `Sidebar block ${index + 1} text`, 1000, false);
    if (!Array.isArray(block.steps) || block.steps.length > 10) throw invalid(`Sidebar block ${index + 1} can have up to 10 steps.`);
    const steps = block.steps.map((step, i) => readString(step, `Sidebar block ${index + 1} step ${i + 1}`, 300));
    if (!text && !steps.length) throw invalid(`Sidebar block ${index + 1} needs text or steps.`);
    return { id: block.id, heading, text, steps };
  });
}

function readFaqs(value) {
  readKeys(value, ['label', 'heading', 'items'], 'FAQ content');
  const label = readString(value.label ?? '', 'FAQ section label', 80, false);
  const heading = readString(value.heading ?? '', 'FAQ heading', 120, false);
  if (!Array.isArray(value.items) || value.items.length > 20) throw invalid('Provide up to 20 FAQ items.');
  const ids = new Set();
  const items = value.items.map((item, index) => {
    readKeys(item, ['id', 'question', 'answer'], `FAQ item ${index + 1}`);
    if (typeof item.id !== 'string' || !ID_PATTERN.test(item.id)) throw invalid('Each FAQ item needs a stable ID.');
    if (ids.has(item.id)) throw invalid('FAQ item IDs must be unique.');
    ids.add(item.id);
    return {
      id: item.id,
      question: readString(item.question, `FAQ item ${index + 1} question`, 200),
      answer: readString(item.answer, `FAQ item ${index + 1} answer`, 1000),
    };
  });
  if (items.length && !heading) throw invalid('Add a heading when FAQ items are present.');
  return { label, heading, items };
}

function readImage(value, label, allowedImages, required = false) {
  if (typeof value !== 'string') throw invalid(`${label} is invalid.`);
  const url = value.trim();
  if (required && !url) throw invalid(`${label} is required.`);
  if (!url) return '';
  if (!allowedImages.has(url)) throw invalid('Use the upload control to choose images.');
  return url;
}

const commonFormFields = {
  label: 80, heading: 120, description: 1500, fullNameLabel: 80, phoneLabel: 80,
  phonePlaceholder: 100, phoneHelp: 300, localityLabel: 80, consentText: 500,
  privacyNotice: 500, privacyLinkText: 80, submitText: 80, successMessage: 800,
};
const optionalFormFields = new Set(['phonePlaceholder', 'phoneHelp']);
const formSpecs = {
  'rehome-pet': { ...commonFormFields, ...Object.fromEntries(Object.keys(rehomeLabels).map(key => [key, 100])) },
  volunteer: {
    ...commonFormFields,
    interestsLabel: 100, interestsPlaceholder: 100, emailLabel: 80, ageGroupLabel: 80,
    ageGroupPlaceholder: 100, guardianText: 500, availabilityLabel: 80,
    availabilityPlaceholder: 100, experienceLabel: 100,
  },
  'report-animal': {
    ...commonFormFields,
    animalTypeLabel: 80, animalTypePlaceholder: 100, otherAnimalLabel: 80,
    reportCategoryLabel: 80, reportCategoryPlaceholder: 100, animalCountLabel: 100,
    landmarkLabel: 100, locationDetailsLabel: 100, descriptionLabel: 100, photoLabel: 300,
  },
  'report-human': { ...commonFormFields, reportCategoryLabel: 80, reportCategoryPlaceholder: 100, landmarkLabel: 100, locationDetailsLabel: 100, descriptionLabel: 100 },
  'request-help': {
    ...commonFormFields,
    assistanceLabel: 100, assistancePlaceholder: 100, recipientLabel: 100, recipientPlaceholder: 100,
    permissionText: 400, emailLabel: 80, beneficiariesLabel: 100, beneficiariesPlaceholder: 100,
    urgencyLabel: 80, urgencyPlaceholder: 100, descriptionLabel: 120,
  },
  'donate-supplies': {
    ...commonFormFields,
    supplyLabel: 80, supplyPlaceholder: 100, quantityLabel: 80, unitLabel: 80, addButtonText: 80,
    emailLabel: 80, handoverLabel: 80, handoverPlaceholder: 100, notesLabel: 120,
  },
};

// Strict structured plain-text validation. No HTML or arbitrary fields are accepted.
export function validateGetInvolvedContent(type, input, allowedImages = new Set(getInvolvedImageUrls(getInvolvedDefaults[type])), existing = null) {
  if (!pageKeys.includes(type)) throw invalid('Unknown Get Involved page.');
  readKeys(input, ['banner', 'introduction', 'form', 'additional'], 'page content');

  readKeys(input.banner, ['image', 'alt', 'title'], 'banner');
  const banner = {
    image: readImage(input.banner.image, 'Banner image', allowedImages, true),
    alt: readString(input.banner.alt, 'Banner alt text', 300),
    title: readString(input.banner.title, 'Page title', 100),
  };

  const introKeys = ['report-animal', 'report-human'].includes(type)
    ? ['label', 'heading', 'paragraphs', 'buttonText', 'image', 'imageAlt', 'urgentHeading', 'urgentText']
    : ['label', 'heading', 'paragraphs', 'buttonText', 'image', 'imageAlt'];
  readKeys(input.introduction, introKeys, 'introduction');
  const image = readImage(input.introduction.image ?? '', 'Introduction image', allowedImages);
  const imageAlt = readString(input.introduction.imageAlt ?? '', 'Introduction image alt text', 300, Boolean(image));
  if (image && !imageAlt) throw invalid('Introduction image alt text is required.');
  const introduction = {
    label: readString(input.introduction.label, 'Introduction label', 100),
    heading: readString(input.introduction.heading, 'Introduction heading', 150),
    paragraphs: readParagraphs(input.introduction.paragraphs, 'Introduction', 4),
    buttonText: readString(input.introduction.buttonText, 'Introduction button text', 80),
    image,
    imageAlt,
  };
  if (['report-animal', 'report-human'].includes(type)) {
    introduction.urgentHeading = readString(input.introduction.urgentHeading, 'Urgent card heading', 120);
    introduction.urgentText = readString(input.introduction.urgentText, 'Urgent card text', 600);
  }

  const optionFields = {
    volunteer: ['interests', 'availability', 'ageGroups'],
    'report-animal': ['animalTypes', 'reportCategories'],
    'report-human': ['reportCategories'],
    'rehome-pet': ['animalTypes', 'petGenders', 'vaccinations'],
    'request-help': ['assistanceTypes', 'recipientOptions', 'beneficiaryOptions', 'urgencyOptions'],
    'donate-supplies': ['supplyGroups', 'supplies', 'units', 'handoverOptions'],
  };
  const addedFields = Object.fromEntries(Object.keys(enquiryFormDefaults[type] || {}).map(key => [key, 100]));
  const fields = { ...formSpecs[type], ...addedFields };
  const allowedFormKeys = [...Object.keys(fields), ...optionFields[type]];
  readKeys(input.form, allowedFormKeys, 'form');
  const form = {};
  for (const [key, max] of Object.entries(fields)) {
    const value = Object.hasOwn(addedFields, key) && input.form[key] === undefined
      ? existing?.form?.[key] ?? enquiryFormDefaults[type][key]
      : input.form[key];
    form[key] = readString(value, `${key} field`, max, !optionalFormFields.has(key));
  }
  if (type === 'volunteer') {
    form.interests = readOptions(input.form.interests, 'Volunteering interests');
    form.availability = readOptions(input.form.availability, 'Availability');
    form.ageGroups = readOptions(input.form.ageGroups, 'Age groups', { max: 10 });
  } else if (type === 'report-animal') {
    form.animalTypes = readOptions(input.form.animalTypes, 'Animal types');
    form.reportCategories = readOptions(input.form.reportCategories, 'Report categories');
  } else if (type === 'rehome-pet') {
    for (const key of ['animalTypes', 'petGenders', 'vaccinations']) form[key] = readOptions(input.form[key], key);
  } else if (type === 'report-human') {
    form.reportCategories = readOptions(input.form.reportCategories, 'Report categories');
  } else if (type === 'request-help') {
    form.assistanceTypes = readOptions(input.form.assistanceTypes, 'Assistance types');
    form.recipientOptions = readOptions(input.form.recipientOptions, 'Recipient options');
    form.beneficiaryOptions = readOptions(input.form.beneficiaryOptions, 'Beneficiary options');
    form.urgencyOptions = readOptions(input.form.urgencyOptions, 'Urgency options');
  } else if (type === 'donate-supplies') {
    form.supplyGroups = readSupplyGroups(input.form.supplyGroups);
    form.supplies = readOptions(input.form.supplies, 'Supply options', { groupIds: supplyGroupIds });
    form.units = readOptions(input.form.units, 'Units');
    form.supplies = form.supplies.map(item => {
      const unitIds = supplyUnitIds(item, form.units);
      if (item.unitIds && unitIds.length !== item.unitIds.length) throw invalid(`Unknown unit assigned to ${item.label}.`);
      if (item.active && !unitIds.some(id => form.units.some(unit => unit.id === id && unit.active))) throw invalid(`Choose at least one active unit for ${item.label}.`);
      return { ...item, unitIds };
    });
    form.handoverOptions = readOptions(input.form.handoverOptions, 'Handover options');
    const activeGroups = new Set(form.supplyGroups.filter(group => group.active).map(group => group.id));
    if (!form.supplies.some(item => item.active && activeGroups.has(item.groupId))) {
      throw invalid('Keep at least one active supply item in an active category.');
    }
  }

  readKeys(input.additional, ['sidebar', 'faqs', ...(enquiryFeaturedDefaults[type] ? ['featured'] : [])], 'additional content');
  const additional = {
    sidebar: readSidebar(input.additional.sidebar),
    faqs: readFaqs(input.additional.faqs),
  };
  if (enquiryFeaturedDefaults[type]) {
    const blocks = input.additional.featured === undefined
      ? existing?.additional?.featured ?? enquiryFeaturedDefaults[type]
      : input.additional.featured;
    additional.featured = readSidebar(blocks);
  }
  return { banner, introduction, form, additional };
}

export function getInvolvedImageUrls(content) {
  return [content?.banner?.image, content?.introduction?.image].filter(Boolean);
}

export function adminGetInvolvedContent(doc) {
  const content = completeEnquiryContent(doc);
  if (Array.isArray(content.form.supplyGroups)) {
    content.form.supplies = content.form.supplies.map(item => ({ ...item, unitIds: supplyUnitIds(item, content.form.units) }));
  }
  return {
    ...content,
    revision: doc.revision,
    updatedAt: doc.updatedAt,
  };
}

export function publicGetInvolvedContent(doc) {
  const content = structuredClone(completeEnquiryContent(doc));
  const publishOptions = items => (items || []).filter(item => item.active).map(({ id, label, groupId }) => ({ id, label, ...(groupId ? { groupId } : {}) }));
  for (const key of ['interests', 'availability', 'ageGroups', 'animalTypes', 'reportCategories', 'assistanceTypes', 'recipientOptions', 'beneficiaryOptions', 'urgencyOptions', 'units', 'handoverOptions', 'petGenders', 'vaccinations']) {
    if (Array.isArray(content.form[key])) content.form[key] = publishOptions(content.form[key]);
  }
  if (Array.isArray(content.form.supplyGroups)) {
    const activeGroups = content.form.supplyGroups.filter(group => group.active);
    const activeIds = new Set(activeGroups.map(group => group.id));
    content.form.supplyGroups = activeGroups.map(({ id, label }) => ({ id, label }));
    content.form.supplies = (content.form.supplies || [])
      .filter(item => item.active && activeIds.has(item.groupId))
      .map(item => ({ id: item.id, label: item.label, groupId: item.groupId, unitIds: supplyUnitIds(item, content.form.units) }))
      .filter(item => item.unitIds.length > 0);
  }
  return content;
}

export async function initializeGetInvolved() {
  await GetInvolved.init();
  for (const key of pageKeys) {
    await GetInvolved.updateOne(
      { key },
      {
        $setOnInsert: {
          key,
          revision: 0,
          ...getInvolvedDefaults[key],
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      },
      { upsert: true, runValidators: true, setDefaultsOnInsert: true, timestamps: false },
    );
  }
}
