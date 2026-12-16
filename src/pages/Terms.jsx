import { Link } from 'react-router-dom';
import './Terms.css';

const sections = [
  [
    "About these terms",
    "These proposed terms describe responsible use of the Kind Pet Soul website and its welfare information. They must be reviewed and approved by the organisation before public launch."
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
    "Confirm current needs and accepted items before contributing supplies. Online payment, receipt and refund arrangements must be published before payments are enabled. No tax deduction or exemption is promised by this page."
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
    "The organisation should review these terms as services change. Nothing in these proposed terms is intended to remove rights or remedies available under applicable law."
  ],
  [
    "Contact",
    "For questions or requests, contact Kind Pet Soul in Rohtak, Haryana at samsuhag143@gmail.com or +91 72062 02992."
  ]
];

export default function Terms() {
  return (
    <div className="terms-page">
      <header className="terms-banner">
        <img src="/images/banner-share.jpg" alt="" width={1920} height={427} />
        <div className="terms-wrap terms-banner-content">
          <span className="terms-location">Rohtak, Haryana</span>
          <nav className="terms-breadcrumb" aria-label="Breadcrumb"><Link to="/">Home</Link><span aria-hidden="true">›</span><span aria-current="page">Terms & conditions</span></nav>
        </div>
      </header>
      <section className="terms-intro">
        <div className="terms-wrap">
          <span className="terms-eyebrow">Using our website</span>
          <h1>Terms & conditions.</h1>
          <p>Understand the responsibilities and expectations associated with using the Kind Pet Soul website.</p>
          <span className="terms-rule" aria-hidden="true" />
        </div>
      </section>
      <div className="terms-wrap terms-notice"><strong>Pre-launch draft</strong><p>For review before public launch and live data collection or payments.</p></div>
      <div className="terms-wrap terms-layout">
        <aside className="terms-sidebar">
          <nav aria-label="On this page">
            <h2>On this page</h2>
            {sections.map(([heading], index) => <a key={heading} href={`#terms-section-${index+1}`}><span>{String(index+1).padStart(2,'0')}</span>{heading}</a>)}
          </nav>
        </aside>
        <div className="terms-content">
          {sections.map(([heading, body], index) => <section key={heading} id={`terms-section-${index+1}`} className="terms-section"><span className="terms-eyebrow">{String(index+1).padStart(2,'0')}</span><h2>{heading}</h2><p>{body}</p></section>)}
          <div className="terms-contact"><h2>Have a question?</h2><p>Reach out to the Kind Pet Soul team.</p><Link className="terms-button" to="/contact">Contact us <span aria-hidden="true">↗</span></Link></div>
          <nav className="terms-related" aria-label="Related information"><Link to="/transparency">Transparency <span aria-hidden="true">↗</span></Link><Link to="/privacy-policy">Privacy policy <span aria-hidden="true">↗</span></Link></nav>
        </div>
      </div>
    </div>
  );
}
