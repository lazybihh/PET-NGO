import { Link } from 'react-router-dom';
import './Transparency.css';

const sections = [
  [
    "Our purpose",
    "Kind Pet Soul focuses on animal rescue and care, animal feeding and human welfare. Our website explains these areas and provides ways to express interest in supporting them."
  ],
  [
    "Responsible contributions",
    "Contributions should be matched to current welfare needs. Contact the team before donating supplies or arranging assistance. Online payments and receipt procedures will be confirmed before payment collection begins."
  ],
  [
    "Records and accountability",
    "Verified registration information, financial statements and activity reports can be published here when approved for public release. No financial totals, registration credentials or tax benefits are asserted without supporting records."
  ],
  [
    "Respectful communication",
    "We aim to communicate welfare needs with dignity. Representative photographs and example stories should not be interpreted as verified records of completed work."
  ],
  [
    "Questions and feedback",
    "For questions or requests, contact Kind Pet Soul in Rohtak, Haryana at samsuhag143@gmail.com or +91 72062 02992. You can ask about current needs, available records or how to raise a concern."
  ]
];

export default function Transparency() {
  return (
    <div className="transparency-page">
      <header className="transparency-banner">
        <img src="/images/banner-share.jpg" alt="" width={1920} height={427} />
        <div className="transparency-wrap transparency-banner-content">
          <span className="transparency-location">Rohtak, Haryana</span>
          <nav className="transparency-breadcrumb" aria-label="Breadcrumb"><Link to="/">Home</Link><span aria-hidden="true">›</span><span aria-current="page">Transparency</span></nav>
        </div>
      </header>
      <section className="transparency-intro">
        <div className="transparency-wrap">
          <span className="transparency-eyebrow">Trust & accountability</span>
          <h1>Transparency.</h1>
          <p>Meaningful welfare begins with clear communication, responsible contributions and respect for the communities we serve.</p>
          <span className="transparency-rule" aria-hidden="true" />
        </div>
      </section>
      <section className="transparency-wrap transparency-principles" aria-label="Our commitments">
        {[['01','Clarity','Communicate needs and available support clearly.'],['02','Responsibility','Encourage thoughtful, appropriate contributions.'],['03','Dignity','Respect people, animals and their communities.']].map(([number,heading,body]) => <article key={number}><span className="transparency-eyebrow">{number}</span><h2>{heading}</h2><p>{body}</p></article>)}
      </section>
      <div className="transparency-wrap transparency-layout">
        <aside className="transparency-sidebar">
          <nav aria-label="On this page">
            <h2>On this page</h2>
            {sections.map(([heading], index) => <a key={heading} href={`#transparency-section-${index+1}`}><span>{String(index+1).padStart(2,'0')}</span>{heading}</a>)}
          </nav>
        </aside>
        <div className="transparency-content">
          {sections.map(([heading, body], index) => <section key={heading} id={`transparency-section-${index+1}`} className="transparency-section"><span className="transparency-eyebrow">{String(index+1).padStart(2,'0')}</span><h2>{heading}</h2><p>{body}</p></section>)}
          <div className="transparency-contact"><h2>Have a question?</h2><p>Reach out to the Kind Pet Soul team.</p><Link className="transparency-button" to="/contact">Contact us <span aria-hidden="true">↗</span></Link></div>
          <nav className="transparency-related" aria-label="Related information"><Link to="/privacy-policy">Privacy policy <span aria-hidden="true">↗</span></Link><Link to="/terms">Terms & conditions <span aria-hidden="true">↗</span></Link></nav>
        </div>
      </div>
    </div>
  );
}
