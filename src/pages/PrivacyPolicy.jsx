import { useSettings, contactDetails } from '../services/settingsService';
import { Link } from 'react-router-dom';
import './PrivacyPolicy.css';

const sections = [
  [
    "Scope",
    "This notice explains how the website handles enquiries and how Kind Pet Soul intends to use information you share."
  ],
  [
    "Information you choose to share",
    "Contact, volunteer, adoption, animal reporting, assistance and supply donation forms may request your name, contact details and information relevant to your request. Please avoid submitting identity documents, medical records or other sensitive information unless specifically required through an appropriate secure process."
  ],
  [
    "Why information may be used",
    "The contact form opens your email app. You choose whether to send the message. Applications for available animals are sent to the website backend and stored for review by authorized administrators. Example profile forms do not transmit information. The remaining enquiry forms check entries on your device without sending them to the team. Information you share directly can help the team respond to enquiries and coordinate support."
  ],
  [
    "Payments and external services",
    "Online payments are unavailable. Details of any hosting, messaging, analytics or payment providers and their data practices are still under review. External websites have their own privacy notices."
  ],
  [
    "Cookies and browser storage",
    "The use of cookies, browser storage and tracking, including their purposes and available controls, is still under review."
  ],
  [
    "Sharing, security and retention",
    "Adoption application records are accessible to authenticated administrators for assessment and follow-up. Information about sharing, retention periods and other security practices remains under review. The intended approach is to limit information to what is necessary for the relevant welfare purpose."
  ],
  [
    "Children and photographs",
    "Children should involve a parent or guardian when submitting personal information. Do not upload identifiable photographs of other people without appropriate permission, especially photographs of children or people receiving assistance."
  ],
  [
    "Your choices and requests",
    "You may contact the team about access, correction, withdrawal of consent where applicable, or deletion of information. Applicable law governs these requests."
  ],
  [
    "Contact and updates",
    (contact, name) => `For questions or requests, contact ${name} in ${contact.location} at ${contact.email} or ${contact.phone}.`
  ]
];

export default function PrivacyPolicy() {
  const { settings } = useSettings();
  const contact = contactDetails(settings.contact);
  return (
    <div className="privacy-page">
      <header className="privacy-intro">
        <div className="privacy-wrap">
          <nav className="privacy-breadcrumb" aria-label="Breadcrumb"><Link to="/">Home</Link><span aria-hidden="true">›</span><span aria-current="page">Privacy policy</span></nav>
          <span className="privacy-eyebrow">Your information</span>
          <h1>Privacy policy.</h1>
          <p>Understand the intended approach to personal information and the choices available to you.</p>
          <span className="privacy-rule" aria-hidden="true" />
        </div>
      </header>
      <div className="privacy-wrap privacy-notice"><strong>Privacy notice under review</strong><p>This draft has not yet been approved.</p></div>
      <div className="privacy-wrap privacy-layout">
        <div className="privacy-content">
          {sections.map(([heading, body], index) => <section key={heading} id={`privacy-section-${index+1}`} className="privacy-section"><span className="privacy-eyebrow">{String(index+1).padStart(2,'0')}</span><h2>{heading}</h2><p>{typeof body === "function" ? body(contact, settings.branding.name) : body.replaceAll("Kind Pet Soul", () => settings.branding.name)}</p></section>)}
          <div className="privacy-contact"><h2>Have a question?</h2><p>Reach out to the Kind Pet Soul team.</p><Link className="privacy-button" to="/contact">Contact us <span aria-hidden="true">↗</span></Link></div>
          <nav className="privacy-related" aria-label="Related information"><Link to="/transparency">Transparency <span aria-hidden="true">↗</span></Link><Link to="/terms">Terms & conditions <span aria-hidden="true">↗</span></Link></nav>
        </div>
      </div>
    </div>
  );
}
