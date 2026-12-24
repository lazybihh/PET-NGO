import MobileParagraph from '../components/MobileParagraph';
import PageLoading from '../components/PageLoading';
import { useSettings, fillSettingsTokens } from '../services/settingsService';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getPolicy, policyDocumentUrl, documentCategoryLabels } from '../services/policyService';
import './Transparency.css';

export default function Transparency() {
  const { settings } = useSettings();
  const [state, setState] = useState({ content: null, loading: true, error: '' });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setState({ content: null, loading: true, error: '' });
    getPolicy('transparency', controller.signal)
      .then(data => {
        if (!controller.signal.aborted) setState({ content: data.content, loading: false, error: '' });
      })
      .catch(error => {
        if (!controller.signal.aborted) setState({ content: null, loading: false, error: error.message });
      });
    return () => controller.abort();
  }, [attempt]);
  const retry = useCallback(() => setAttempt(value => value + 1), []);
  const fill = value => fillSettingsTokens(value, settings);
  const { content, loading, error } = state;

  if (loading && !error) return <PageLoading />;
  if (!content) {
    return <div className="transparency-page">
      <header className="transparency-intro">
        <div className="transparency-wrap">
          <nav className="transparency-breadcrumb" aria-label="Breadcrumb"><Link to="/">Home</Link><span aria-hidden="true">›</span><span aria-current="page">Transparency</span></nav>
        </div>
      </header>
      <section className="transparency-wrap transparency-layout">
        {error
          ? <p role="alert">{error} <button type="button" className="transparency-button" onClick={retry}>Try again</button></p>
          : <p role="status">Transparency information has not been published yet. <Link to="/contact">Contact us</Link> for more information.</p>}
      </section>
    </div>;
  }

  const documents = (content.documents || []).filter(item => item.fileUrl);
  return (
    <div className="transparency-page">
      <header className="transparency-intro">
        <div className="transparency-wrap">
          <nav className="transparency-breadcrumb" aria-label="Breadcrumb"><Link to="/">Home</Link><span aria-hidden="true">›</span><span aria-current="page">Transparency</span></nav>
          <span className="transparency-eyebrow">{fill(content.label)}</span>
          <h1>{fill(content.title)}</h1>
          <MobileParagraph>{fill(content.introduction)}</MobileParagraph>
          <span className="transparency-rule" aria-hidden="true" />
        </div>
      </header>
      <section className="transparency-wrap transparency-principles" aria-label="Our commitments">
        {content.commitments.map((item, index) => <article key={item.key}>
          <span className="transparency-eyebrow">{String(index + 1).padStart(2, '0')}</span>
          <h2>{fill(item.title)}</h2>
          <MobileParagraph>{fill(item.description)}</MobileParagraph>
        </article>)}
      </section>
      <div className="transparency-wrap transparency-layout">
        <div className="transparency-content">
          {content.sections.map((section, index) => <section key={section.id} id={`transparency-section-${index + 1}`} className="transparency-section">
            <span className="transparency-eyebrow">{String(index + 1).padStart(2, '0')}</span>
            <h2>{fill(section.heading)}</h2>
            {section.paragraphs.map((paragraph, i) => <MobileParagraph key={i}>{fill(paragraph)}</MobileParagraph>)}
            {section.list?.length > 0 && <ul className="transparency-list">
              {section.list.map((item, i) => <li key={i}>{fill(item)}</li>)}
            </ul>}
          </section>)}
          {documents.length > 0 && <section className="transparency-section transparency-documents" aria-labelledby="transparency-documents-heading">
            <span className="transparency-eyebrow">Documents</span>
            <h2 id="transparency-documents-heading">Supporting documents</h2>
            <ul className="transparency-docs">
              {documents.map(doc => <li key={doc.id} className="transparency-doc">
                <div className="transparency-doc-text">
                  <h3>{fill(doc.title)}</h3>
                  {doc.description && <MobileParagraph>{fill(doc.description)}</MobileParagraph>}
                  <span className="transparency-doc-meta">{[documentCategoryLabels[doc.category], doc.year].filter(Boolean).join(' · ')}</span>
                </div>
                <a className="transparency-doc-link" href={policyDocumentUrl(doc.fileUrl)} target="_blank" rel="noreferrer" download>
                  Download PDF <span aria-hidden="true">↓</span>
                </a>
              </li>)}
            </ul>
          </section>}
          <div className="transparency-contact">
            <h2>{fill(content.cta.heading)}</h2>
            <MobileParagraph>{fill(content.cta.description)}</MobileParagraph>
            <Link className="transparency-button" to="/contact">{fill(content.cta.buttonText)} <span aria-hidden="true">↗</span></Link>
          </div>
          <nav className="transparency-related" aria-label="Related information"><Link to="/privacy-policy">Privacy policy <span aria-hidden="true">↗</span></Link><Link to="/terms">Terms & conditions <span aria-hidden="true">↗</span></Link></nav>
        </div>
      </div>
    </div>
  );
}
