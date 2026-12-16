import { Link } from 'react-router-dom';
import './PrivacyPolicy.css';

const sections = [
  [
    "Scope",
    "This notice describes the intended handling of information submitted through the Kind Pet Soul website. The final notice must reflect the services and systems actually deployed."
  ],
  [
    "Information you choose to share",
    "Contact, volunteer, adoption, animal reporting, assistance and supply donation forms may request your name, contact details and information relevant to your request. Please avoid submitting identity documents, medical records or other sensitive information unless specifically required through an appropriate secure process."
  ],
  [
    "Why information may be used",
    "Information supplied through these forms is intended to help the team respond to enquiries, assess requests, coordinate welfare activities and communicate about contributions or volunteering."
  ],
  [
    "Payments and external services",
    "Online payment processing is not yet enabled in this frontend. Before launch, this notice will need to identify any payment, hosting, messaging or analytics providers and explain their handling of information. External websites have their own privacy notices."
  ],
  [
    "Cookies and browser storage",
    "The final website notice will identify any cookies or browser storage used by the deployed website, their purposes and available controls. No claim is made here that tracking is absent."
  ],
  [
    "Sharing, security and retention",
    "Access, sharing, security measures and retention periods must be confirmed before live collection begins. The intended approach is to limit information to what is necessary for the relevant welfare purpose."
  ],
  [
    "Children and photographs",
    "Children should involve a parent or guardian when submitting personal information. Do not upload identifiable photographs of other people without appropriate permission, especially photographs of children or people receiving assistance."
  ],
  [
    "Your choices and requests",
    "You may contact the team about access, correction, withdrawal of consent where applicable, or deletion of information. Requests will need to be handled in accordance with applicable law and the final operating procedures."
  ],
  [
    "Contact and updates",
    "For questions or requests, contact Kind Pet Soul in Rohtak, Haryana at samsuhag143@gmail.com or +91 72062 02992. This draft will be updated before live data collection begins."
  ]
];

export default function PrivacyPolicy() {
  return (
    <div className="privacy-page">
      <header className="privacy-banner">
        <img src="/images/banner-share.jpg" alt="" width={1920} height={427} />
        <div className="privacy-wrap privacy-banner-content">
          <span className="privacy-location">Rohtak, Haryana</span>
          <nav className="privacy-breadcrumb" aria-label="Breadcrumb"><Link to="/">Home</Link><span aria-hidden="true">›</span><span aria-current="page">Privacy policy</span></nav>
        </div>
      </header>
      <section className="privacy-intro">
        <div className="privacy-wrap">
          <span className="privacy-eyebrow">Your information</span>
          <h1>Privacy policy.</h1>
          <p>Understand the intended approach to personal information and the choices available to you.</p>
          <span className="privacy-rule" aria-hidden="true" />
        </div>
      </section>
      <div className="privacy-wrap privacy-notice"><strong>Pre-launch draft</strong><p>For review before public launch and live data collection or payments.</p></div>
      <div className="privacy-wrap privacy-layout">
        <aside className="privacy-sidebar">
          <nav aria-label="On this page">
            <h2>On this page</h2>
            {sections.map(([heading], index) => <a key={heading} href={`#privacy-section-${index+1}`}><span>{String(index+1).padStart(2,'0')}</span>{heading}</a>)}
          </nav>
        </aside>
        <div className="privacy-content">
          {sections.map(([heading, body], index) => <section key={heading} id={`privacy-section-${index+1}`} className="privacy-section"><span className="privacy-eyebrow">{String(index+1).padStart(2,'0')}</span><h2>{heading}</h2><p>{body}</p></section>)}
          <div className="privacy-contact"><h2>Have a question?</h2><p>Reach out to the Kind Pet Soul team.</p><Link className="privacy-button" to="/contact">Contact us <span aria-hidden="true">↗</span></Link></div>
          <nav className="privacy-related" aria-label="Related information"><Link to="/transparency">Transparency <span aria-hidden="true">↗</span></Link><Link to="/terms">Terms & conditions <span aria-hidden="true">↗</span></Link></nav>
        </div>
      </div>
    </div>
  );
}
