import { useSettings, contactDetails } from '../services/settingsService';
import { Link } from 'react-router-dom';
import './Terms.css';

const sections = [
  [
    "About these terms",
    "These proposed terms describe responsible use of the Kind Pet Soul website and its welfare information."
  ],
  [
    "Responsible website use",
    "Use the website lawfully and respectfully. Do not submit misleading reports, impersonate another person, interfere with the website or upload material that violates another person’s rights."
  ],
  [
    "Welfare and assistance requests",
    "Submitting a report or assistance request does not guarantee a response, rescue, treatment or provision of supplies. Availability depends on circumstances, resources and appropriate professional support. This website is not an emergency service."
  ],
  [
    "Adoption and volunteering",
    "Expressions of interest do not establish an adoption or volunteering arrangement. Any participation is subject to appropriate review, suitability, safety requirements and confirmation by the team. Minors should involve a parent or guardian."
  ],
  [
    "Donations and supplies",
    "Confirm current needs and accepted items before contributing supplies. Online payments are unavailable. Confirm receipt and refund arrangements with the team before donating. No tax deduction or exemption is promised by this page."
  ],
  [
    "Website information and imagery",
    "Website information is intended for general awareness, not professional medical, veterinary or legal advice. Representative images and example activities are not proof of actual completed work. Respect the rights of content owners."
  ],
  [
    "External links",
    "Links to other websites are provided for convenience. Their services and content are governed by their own terms and privacy notices."
  ],
  [
    "Changes and concerns",
    "Nothing in these proposed terms is intended to remove rights or remedies available under applicable law."
  ],
  [
    "Contact",
    (contact, name) => `For questions or requests, contact ${name} in ${contact.location} at ${contact.email} or ${contact.phone}.`
  ]
];

export default function Terms() {
  const { settings } = useSettings();
  const contact = contactDetails(settings.contact);
  return (
    <div className="terms-page">
      <header className="terms-intro">
        <div className="terms-wrap">
          <nav className="terms-breadcrumb" aria-label="Breadcrumb"><Link to="/">Home</Link><span aria-hidden="true">›</span><span aria-current="page">Terms & conditions</span></nav>
          <span className="terms-eyebrow">Using our website</span>
          <h1>Terms & conditions.</h1>
          <p>Understand the responsibilities and expectations associated with using the Kind Pet Soul website.</p>
          <span className="terms-rule" aria-hidden="true" />
        </div>
      </header>
      <div className="terms-wrap terms-notice"><strong>Terms under review</strong><p>These proposed terms have not yet been approved by Kind Pet Soul.</p></div>
      <div className="terms-wrap terms-layout">
        <div className="terms-content">
          {sections.map(([heading, body], index) => <section key={heading} id={`terms-section-${index+1}`} className="terms-section"><span className="terms-eyebrow">{String(index+1).padStart(2,'0')}</span><h2>{heading}</h2><p>{typeof body === "function" ? body(contact, settings.branding.name) : body.replaceAll("Kind Pet Soul", () => settings.branding.name)}</p></section>)}
          <div className="terms-contact"><h2>Have a question?</h2><p>Reach out to the Kind Pet Soul team.</p><Link className="terms-button" to="/contact">Contact us <span aria-hidden="true">↗</span></Link></div>
          <nav className="terms-related" aria-label="Related information"><Link to="/transparency">Transparency <span aria-hidden="true">↗</span></Link><Link to="/privacy-policy">Privacy policy <span aria-hidden="true">↗</span></Link></nav>
        </div>
      </div>
    </div>
  );
}
