import mongoose from 'mongoose';

// Three independent page documents: Transparency, Privacy Policy and Terms & Conditions.
// Privacy Policy and Terms default to an unpublished draft until an administrator
// explicitly approves and publishes a version. Transparency publishes when saved.
export const policyKeys = ['transparency', 'privacy', 'terms'];

export const documentCategories = ['registration', 'annual-report', 'financial-statement', 'other'];
export const commitmentKeys = ['clarity', 'responsibility', 'dignity'];

// Replace only the exact obsolete stock paragraph, never custom policy wording.
const legacyPaymentCopy = {
  transparency: { sectionId: 'responsible-contributions', previous: 'Contributions should be matched to current welfare needs. Contact the team before donating supplies or arranging assistance. Online payments are unavailable. Ask the team about receipts before donating.', replacement: 'Contributions should be matched to current welfare needs. Contact the team before donating supplies or arranging assistance. When live online payments are enabled, use the Donate page and check its payment confirmation for receipt information. Demo and test payments do not transfer real money.' },
  privacy: { sectionId: 'payments-external', previous: 'Online payments are unavailable on this website. External websites linked from this site have their own privacy notices. Details of any hosting, messaging, analytics or payment providers and their data practices are not listed here; contact the team for current information.', replacement: 'Online payments, when enabled, are handled through Razorpay. Donation records may include your name, phone, optional email, amount, purpose, anonymity preference, consent, payment references, status, receipt and refund information. Payment credentials are entered through the payment provider rather than stored in the donation records. Demo and test transactions do not transfer real money but may still create records. External providers have their own privacy notices; contact the team for current provider information.' },
  terms: { sectionId: 'donations-supplies', previous: 'Confirm current needs and accepted items before contributing supplies. Online payments are unavailable. Confirm receipt and refund arrangements with the team before donating. No tax deduction or exemption is promised by this page.', replacement: 'Confirm current needs and accepted items before contributing supplies. When live online payments are enabled, check the amount and purpose before paying and wait for payment verification. Demo and test payments do not transfer real money. Contact the team about receipt and refund arrangements. No tax deduction or exemption is promised by this page.' },
};

export function refreshLegacyPaymentDraft(key, draft) {
  const rule = legacyPaymentCopy[key];
  if (!rule || !Array.isArray(draft?.sections)) return draft;
  let changed = false;
  const sections = draft.sections.map(section => {
    if (section.id !== rule.sectionId || !Array.isArray(section.paragraphs) || !section.paragraphs.includes(rule.previous)) return section;
    changed = true;
    return { ...section, paragraphs: section.paragraphs.map(text => text === rule.previous ? rule.replacement : text) };
  });
  return changed ? { ...draft, sections } : draft;
}

export const policyDefaults = {
  transparency: {
    label: 'Trust & accountability',
    title: 'Transparency.',
    introduction: 'Meaningful welfare begins with clear communication, responsible contributions and respect for the communities we serve.',
    commitments: [
      { key: 'clarity', title: 'Clarity', description: 'Communicate needs and available support clearly.' },
      { key: 'responsibility', title: 'Responsibility', description: 'Encourage thoughtful, appropriate contributions.' },
      { key: 'dignity', title: 'Dignity', description: 'Respect people, animals and their communities.' },
    ],
    sections: [
      {
        id: 'our-purpose',
        heading: 'Our purpose',
        paragraphs: ['Kind Pet Soul focuses on animal rescue and care, animal feeding, human welfare and human rescue. Our website explains these areas and provides ways to express interest in supporting them.'],
        list: [],
      },
      {
        id: 'responsible-contributions',
        heading: 'Responsible contributions',
        paragraphs: [legacyPaymentCopy.transparency.replacement],
        list: [],
      },
      {
        id: 'records-accountability',
        heading: 'Records and accountability',
        paragraphs: ['Contact the team to ask which registration documents, financial statements and activity reports are available. No financial totals, registration credentials or tax benefits are asserted without supporting records.'],
        list: [],
      },
      {
        id: 'respectful-communication',
        heading: 'Respectful communication',
        paragraphs: ['We aim to communicate welfare needs with dignity. Representative photographs and example stories should not be interpreted as verified records of completed work.'],
        list: [],
      },
      {
        id: 'questions-feedback',
        heading: 'Questions and feedback',
        paragraphs: ['For questions or requests, contact {organization} in {location} at {email} or {phone}. You can ask about current needs, available records or how to raise a concern.'],
        list: [],
      },
    ],
    cta: { heading: 'Have a question?', description: 'Reach out to the {organization} team.', buttonText: 'Contact us' },
    documents: [],
  },
  privacy: {
    label: 'Your information',
    title: 'Privacy policy.',
    introduction: 'Understand how the {organization} website handles personal information and the choices available to you.',
    sections: [
      {
        id: 'scope',
        heading: 'Scope',
        paragraphs: ['This policy explains how {organization} handles personal information shared through this website, including contact enquiries, adoption applications, volunteer applications, animal and human rescue reports, assistance requests, supply contributions and any information you send directly to the team.'],
        list: [],
      },
      {
        id: 'information-collected',
        heading: 'Information we collect',
        paragraphs: [
          'The Contact form asks for your full name, email address, mobile number, an enquiry topic and your message. Adoption applications ask for your name, contact details, locality, housing and pet experience. Volunteer, animal rescue report, human rescue report, assistance request and supply contribution forms ask for your name, mobile number, optional email, locality and the details needed to review the request. Rescue reports may include up to three optional photographs. Human rescue photographs should show only the location or surroundings, without identifying people or sensitive information. The website stores the information you enter in these forms together with administrative records such as a reference, status, internal notes and timestamps.',
          'Please avoid submitting identity documents, medical records or other sensitive information through these forms unless the team asks for it through an appropriate secure process.',
        ],
        list: [],
      },
      {
        id: 'local-forms',
        heading: 'Volunteer, rescue report, assistance and supply forms',
        paragraphs: [
          'When you submit one of these forms, the information is sent to the website backend and stored in a database so the team can review it. Authorized administrators can view submitted records, update their status, add internal notes and contact you using the details provided.',
          'Animal and human rescue report photographs and pet rehoming request photographs are stored privately and are accessible only to authenticated administrators. Original submission photographs are not shown on public pages. With the owner’s permission and administrator review, selected pet photographs may be copied into a separate unpublished adoption draft for review before publication. Example adoption profiles are demonstration content and do not accept applications.',
        ],
        list: [],
      },
      {
        id: 'why-collected',
        heading: 'Why information is collected',
        paragraphs: ['Personal information is collected to respond to enquiries, review adoption applications, coordinate the support or information you request, keep a record of how requests are handled and protect the website from misuse. The team does not sell personal information.'],
        list: [],
      },
      {
        id: 'contact-submissions',
        heading: 'Contact enquiries',
        paragraphs: ['When you submit the Contact form, the information is sent to the website backend and stored in a database. Authorized administrators can view the enquiry and reply using the email address or mobile number you provided. Your original message is kept unchanged, and any internal notes added by administrators are stored separately.'],
        list: [],
      },
      {
        id: 'administrator-access-exports',
        heading: 'Administrator access and CSV exports',
        paragraphs: [
          'Only authenticated {organization} administrators can access stored enquiries, adoption applications, volunteer applications, animal and human rescue reports, assistance requests and supply contributions. Administrative records are accessible to authenticated administrators for assessment and follow-up.',
          'Authorized administrators can export contact enquiries and Get Involved request information as CSV files for administrative work. Exports exclude internal notes and private photograph URLs and include archive status. CSV files are generated on request and are not stored on this website. Exported files should be handled and deleted securely by administrators.',
        ],
        list: [],
      },
      {
        id: 'sharing',
        heading: 'Sharing information',
        paragraphs: [
          'Enquiry details are not published on the website. Information may be shared only when it is needed to respond to your request, when you agree, or when the law requires it. Website hosting and database providers may process information on behalf of {organization}. External websites linked from this site have their own privacy notices.',
          'The intended approach is to limit personal information to what is necessary for the relevant welfare purpose.',
        ],
        list: [],
      },
      {
        id: 'payments-external',
        heading: 'Payments and external services',
        paragraphs: [legacyPaymentCopy.privacy.replacement],
        list: [],
      },
      {
        id: 'cookies-storage',
        heading: 'Cookies and browser storage',
        paragraphs: ['The public website does not currently use advertising, analytics or tracking cookies. When an administrator signs in, the administration area uses an HTTP-only session cookie. The administration area also stores a sidebar display preference in browser localStorage.'],
        list: [],
      },
      {
        id: 'retention-deletion',
        heading: 'Retention and deletion',
        paragraphs: [
          'Enquiries, adoption applications and Get Involved submissions are kept only as long as needed to handle the request and maintain related administrative records. Authorized administrators can archive or delete records in the administration area. Permanently deleting a rescue report or rehoming request also deletes its private photographs. Any separate adoption profile is managed independently. You can ask the team to delete information you submitted. Information may be kept longer where the law requires it or where it is needed to address a concern you raised.',
          'Information about sharing, retention periods and other security practices is limited to what is described in this policy; contact the team for current details.',
        ],
        list: [],
      },
      {
        id: 'privacy-requests',
        heading: 'Your privacy requests',
        paragraphs: ['You can contact the team to ask about the personal information you submitted, request correction or updating, request deletion, or withdraw consent where it applies. Use the contact details below. Applicable Indian law, including the Digital Personal Data Protection Act, 2023 and rules made under it where in force, governs how these requests are handled.'],
        list: [],
      },
      {
        id: 'children',
        heading: 'Children and photographs',
        paragraphs: [
          'This website is not directed at children. Children should involve a parent or guardian before sending personal information. Do not submit personal information about a child unless a parent or guardian is involved and the information is needed for a welfare request.',
          'Do not upload or send identifiable photographs of other people without appropriate permission, especially photographs of children or people receiving assistance.',
        ],
        list: [],
      },
      {
        id: 'contact',
        heading: 'Contact and updates',
        paragraphs: ['For questions or privacy requests, contact {organization} in {location} at {email} or {phone}.'],
        list: [],
      },
    ],
    cta: { heading: 'Have a question?', description: 'Reach out to the {organization} team.', buttonText: 'Contact us' },
  },
  terms: {
    label: 'Using our website',
    title: 'Terms & conditions.',
    introduction: 'Understand the responsibilities and expectations associated with using the {organization} website.',
    sections: [
      {
        id: 'about-terms',
        heading: 'About these terms',
        paragraphs: ['These terms describe responsible use of the {organization} website and its welfare information. By using the website, you agree to follow these terms.'],
        list: [],
      },
      {
        id: 'responsible-use',
        heading: 'Responsible website use',
        paragraphs: ['Use the website lawfully and respectfully. Do not submit misleading reports, impersonate another person, interfere with the website or upload material that violates another person’s rights.'],
        list: [],
      },
      {
        id: 'welfare-requests',
        heading: 'Welfare and assistance requests',
        paragraphs: ['Submitting a report or assistance request does not guarantee a response, rescue, treatment or provision of supplies. Availability depends on circumstances, resources and appropriate professional support. This website is not an emergency service.'],
        list: [],
      },
      {
        id: 'contact-enquiries',
        heading: 'Contact enquiries',
        paragraphs: ['When you use the Contact form, your name, email address, mobile number, selected topic and message are stored so the team can review and respond to your enquiry. Enquiry handling is described in the Privacy Policy. A reply is not guaranteed for every message.'],
        list: [],
      },
      {
        id: 'adoption-volunteering',
        heading: 'Adoption and volunteering',
        paragraphs: ['Expressions of interest do not establish an adoption or volunteering arrangement. Any participation is subject to appropriate review, suitability, safety requirements and confirmation by the team. Minors should involve a parent or guardian.'],
        list: [],
      },
      {
        id: 'donations-supplies',
        heading: 'Donations and supplies',
        paragraphs: [legacyPaymentCopy.terms.replacement],
        list: [],
      },
      {
        id: 'website-information',
        heading: 'Website information and imagery',
        paragraphs: ['Website information is intended for general awareness, not professional medical, veterinary or legal advice. Representative images and example activities are not proof of actual completed work. Respect the rights of content owners.'],
        list: [],
      },
      {
        id: 'external-links',
        heading: 'External links',
        paragraphs: ['Links to other websites are provided for convenience. Their services and content are governed by their own terms and privacy notices.'],
        list: [],
      },
      {
        id: 'changes-concerns',
        heading: 'Changes and concerns',
        paragraphs: ['Nothing in these terms is intended to remove rights or remedies available under applicable law. Contact the team if you have a concern about the website or these terms.'],
        list: [],
      },
      {
        id: 'contact',
        heading: 'Contact',
        paragraphs: ['For questions or requests, contact {organization} in {location} at {email} or {phone}.'],
        list: [],
      },
    ],
    cta: { heading: 'Have a question?', description: 'Reach out to the {organization} team.', buttonText: 'Contact us' },
  },
};

const policySchema = new mongoose.Schema({
  key: { type: String, enum: policyKeys, required: true, unique: true, immutable: true },
  revision: { type: Number, default: 0, min: 0, required: true },
  draft: { type: mongoose.Schema.Types.Mixed, required: true },
  published: { type: mongoose.Schema.Types.Mixed, default: null },
  publishedAt: { type: Date, default: null },
  publishedBy: { type: String, default: '' },
  publishedVersion: { type: Number, default: 0, min: 0 },
}, { timestamps: true, strict: 'throw' });

const Policy = mongoose.model('Policy', policySchema);
export default Policy;

const invalid = message => Object.assign(new Error(message), { status: 400 });

function readString(value, label, max, required = true) {
  if (typeof value !== 'string') throw invalid(`${label} is invalid.`);
  const trimmed = value.trim();
  if (required && !trimmed) throw invalid(`${label} is required.`);
  if (trimmed.length > max) throw invalid(`${label} must be ${max} characters or fewer.`);
  return trimmed;
}

function readKeys(object, allowed, label) {
  if (!object || typeof object !== 'object' || Array.isArray(object)) throw invalid(`${label} is invalid.`);
  if (Object.keys(object).some(key => !allowed.includes(key))) throw invalid(`Unknown fields in ${label}.`);
}

function readSections(value) {
  if (!Array.isArray(value) || value.length > 30) throw invalid('Provide up to 30 content sections.');
  const ids = new Set();
  return value.map((section, index) => {
    readKeys(section, ['id', 'heading', 'paragraphs', 'list'], `section ${index + 1}`);
    if (typeof section.id !== 'string' || !/^[a-z0-9-]{1,64}$/.test(section.id)) throw invalid('Each section needs a stable ID.');
    if (ids.has(section.id)) throw invalid('Section IDs must be unique.');
    ids.add(section.id);
    const heading = readString(section.heading, `Section ${index + 1} heading`, 180);
    if (!Array.isArray(section.paragraphs) || section.paragraphs.length < 1 || section.paragraphs.length > 8) {
      throw invalid(`Section ${index + 1} needs 1–8 paragraphs.`);
    }
    const paragraphs = section.paragraphs.map((paragraph, i) => readString(paragraph, `Section ${index + 1} paragraph ${i + 1}`, 3000));
    const rawList = section.list === undefined ? [] : section.list;
    if (!Array.isArray(rawList) || rawList.length > 12) throw invalid(`Section ${index + 1} can have up to 12 list items.`);
    const list = rawList.map((item, i) => readString(item, `Section ${index + 1} list item ${i + 1}`, 1000));
    return { id: section.id, heading, paragraphs, list };
  });
}

function readCta(value) {
  readKeys(value, ['heading', 'description', 'buttonText'], 'contact callout');
  return {
    heading: readString(value.heading, 'Contact callout heading', 150),
    description: readString(value.description, 'Contact callout description', 1000),
    buttonText: readString(value.buttonText, 'Contact callout button text', 80),
  };
}

// Strict structured plain-text validation. No HTML is accepted or stored.
export function validatePolicyContent(key, input, allowedDocumentUrls = []) {
  if (!policyKeys.includes(key)) throw invalid('Unknown policy page.');
  const allowed = key === 'transparency'
    ? ['label', 'title', 'introduction', 'commitments', 'sections', 'cta', 'documents']
    : ['label', 'title', 'introduction', 'sections', 'cta'];
  readKeys(input, allowed, 'page content');
  const clean = {
    label: readString(input.label, 'Section label', 80),
    title: readString(input.title, 'Page heading', 180),
    introduction: readString(input.introduction, 'Introduction', 3000),
    sections: readSections(input.sections),
    cta: readCta(input.cta),
  };
  if (key !== 'transparency') return clean;

  if (!Array.isArray(input.commitments) || input.commitments.length !== 3) {
    throw invalid('The three commitment cards (Clarity, Responsibility and Dignity) are required.');
  }
  clean.commitments = input.commitments.map((item, index) => {
    readKeys(item, ['key', 'title', 'description'], `commitment ${index + 1}`);
    if (item.key !== commitmentKeys[index]) throw invalid('The three commitment cards and their order must be preserved.');
    return {
      key: item.key,
      title: readString(item.title, `Commitment ${index + 1} title`, 100),
      description: readString(item.description, `Commitment ${index + 1} description`, 1000),
    };
  });

  const rawDocuments = input.documents === undefined ? [] : input.documents;
  if (!Array.isArray(rawDocuments) || rawDocuments.length > 12) throw invalid('Provide up to 12 supporting documents.');
  const docIds = new Set();
  const allowedUrls = new Set(allowedDocumentUrls);
  clean.documents = rawDocuments.map((doc, index) => {
    readKeys(doc, ['id', 'title', 'description', 'category', 'year', 'fileUrl', 'published', 'order'], `document ${index + 1}`);
    if (typeof doc.id !== 'string' || !/^[a-z0-9-]{1,64}$/.test(doc.id)) throw invalid('Each document needs a stable ID.');
    if (docIds.has(doc.id)) throw invalid('Document IDs must be unique.');
    docIds.add(doc.id);
    const title = readString(doc.title, `Document ${index + 1} title`, 150);
    const description = readString(doc.description ?? '', `Document ${index + 1} description`, 1000, false);
    if (!documentCategories.includes(doc.category)) throw invalid('Choose a valid document category.');
    const year = readString(doc.year ?? '', `Document ${index + 1} year`, 4, false);
    if (year && (!/^\d{4}$/.test(year) || Number(year) < 1900 || Number(year) > 2100)) throw invalid('Document year must be a four-digit year.');
    const fileUrl = doc.fileUrl ?? '';
    if (typeof fileUrl !== 'string') throw invalid('Invalid document file.');
    if (fileUrl && !/^\/uploads\/policies\/[a-f0-9-]{36}\.pdf$/.test(fileUrl)) throw invalid('Invalid document file reference.');
    if (fileUrl && !allowedUrls.has(fileUrl)) throw invalid('Use the upload control to add or replace a document PDF.');
    if (typeof doc.published !== 'boolean') throw invalid('Each document needs a valid publication status.');
    if (doc.order !== undefined && !Number.isInteger(doc.order)) throw invalid('Document display order is invalid.');
    return { id: doc.id, title, description, category: doc.category, year, fileUrl, published: doc.published, order: index };
  });
  return clean;
}

export function adminPolicyContent(doc) {
  return {
    key: doc.key,
    content: doc.draft,
    revision: doc.revision,
    published: doc.published,
    publishedAt: doc.publishedAt || null,
    publishedBy: doc.publishedBy || '',
    publishedVersion: doc.publishedVersion || 0,
    hasUnpublishedChanges: !doc.published || JSON.stringify(doc.published) !== JSON.stringify(doc.draft),
    updatedAt: doc.updatedAt,
  };
}

export function publicPolicyContent(doc) {
  const published = doc.published || null;
  const content = doc.key === 'transparency' && published
    ? {
      ...published,
      documents: (published.documents || [])
        .filter(item => item.published === true && item.fileUrl)
        .slice()
        .sort((a, b) => a.order - b.order)
        .map(({ id, title, description, category, year, fileUrl }) => ({ id, title, description, category, year, fileUrl })),
    }
    : published;
  return {
    key: doc.key,
    content: content || null,
    publishedAt: doc.publishedAt || null,
    publishedVersion: doc.publishedVersion || 0,
  };
}

export async function initializePolicies() {
  await Policy.init();
  for (const key of policyKeys) {
    const initialPublished = key === 'transparency';
    await Policy.updateOne(
      { key },
      {
        $setOnInsert: {
          key,
          revision: 0,
          draft: policyDefaults[key],
          published: initialPublished ? policyDefaults[key] : null,
          publishedAt: initialPublished ? new Date() : null,
          publishedBy: '',
          publishedVersion: initialPublished ? 1 : 0,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      },
      { upsert: true, runValidators: true, setDefaultsOnInsert: true, timestamps: false },
    );
    // A revision-guarded refresh affects existing stock drafts only. Published
    // snapshots, approval metadata, custom content and document references are
    // preserved; the administrator still decides when changes become public.
    const existing = await Policy.findOne({ key }).lean();
    if (existing) {
      const draft = refreshLegacyPaymentDraft(key, existing.draft);
      if (draft !== existing.draft) {
        await Policy.updateOne(
          { key, revision: existing.revision },
          { $set: { draft }, $inc: { revision: 1 } },
          { runValidators: true },
        );
      }
    }
  }
}
