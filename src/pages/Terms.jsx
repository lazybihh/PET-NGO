import PageLoading from '../components/PageLoading';
import { useSettings, fillSettingsTokens } from '../services/settingsService';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getPolicy } from '../services/policyService';
import './Terms.css';

const formatDate = value => value ? new Date(value).toLocaleDateString('en-IN', { dateStyle: 'long', timeZone: 'Asia/Kolkata' }) : '';

export default function Terms() {
  const { settings } = useSettings();
  const [state, setState] = useState({ content: null, publishedAt: null, loading: true, error: '' });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setState({ content: null, publishedAt: null, loading: true, error: '' });
    getPolicy('terms', controller.signal)
      .then(data => {
        if (!controller.signal.aborted) setState({ content: data.content, publishedAt: data.publishedAt, loading: false, error: '' });
      })
      .catch(error => {
        if (!controller.signal.aborted) setState({ content: null, publishedAt: null, loading: false, error: error.message });
      });
    return () => controller.abort();
  }, [attempt]);
  const retry = useCallback(() => setAttempt(value => value + 1), []);
  const fill = value => fillSettingsTokens(value, settings);
  if (state.loading && !state.error) return <PageLoading />;
  const { content, publishedAt, loading, error } = state;
  const organisation = settings.branding.name;
  const related = <nav className="terms-related" aria-label="Related information"><Link to="/transparency">Transparency <span aria-hidden="true">↗</span></Link><Link to="/privacy-policy">Privacy policy <span aria-hidden="true">↗</span></Link></nav>;

  return (
    <div className="terms-page">
      <header className="terms-intro">
        <div className="terms-wrap">
          <nav className="terms-breadcrumb" aria-label="Breadcrumb"><Link to="/">Home</Link><span aria-hidden="true">›</span><span aria-current="page">Terms & conditions</span></nav>
          {content
            ? <>
              <span className="terms-eyebrow">{fill(content.label)}</span>
              <h1>{fill(content.title)}</h1>
              <p>{fill(content.introduction)}</p>
              <span className="terms-rule" aria-hidden="true" />
              {publishedAt && <p className="terms-updated">Last published: {formatDate(publishedAt)}</p>}
            </>
            : <>
              <span className="terms-eyebrow">Using our website</span>
              <h1>Terms & conditions.</h1>
              <p>Understand the responsibilities associated with using the {organisation} website.</p>
              <span className="terms-rule" aria-hidden="true" />
            </>}
        </div>
      </header>
      {error && <div className="terms-wrap terms-layout">
        <p role="alert">{error} <button type="button" className="terms-button" onClick={retry}>Try again</button></p>
      </div>}
      {!error && loading && <div className="terms-wrap terms-layout">
        <p role="status">Loading terms & conditions…</p>
      </div>}
      {!error && !loading && !content && <div className="terms-wrap terms-notice">
        <strong>Terms & conditions not yet published</strong>
        <p>These terms have not yet been approved for publication. For current information, contact the {organisation} team.</p>
      </div>}
      {!error && !loading && <div className="terms-wrap terms-layout">
        <div className="terms-content">
          {content && content.sections.map((section, index) => <section key={section.id} id={`terms-section-${index + 1}`} className="terms-section">
            <span className="terms-eyebrow">{String(index + 1).padStart(2, '0')}</span>
            <h2>{fill(section.heading)}</h2>
            {section.paragraphs.map((paragraph, i) => <p key={i}>{fill(paragraph)}</p>)}
            {section.list?.length > 0 && <ul className="terms-list">
              {section.list.map((item, i) => <li key={i}>{fill(item)}</li>)}
            </ul>}
          </section>)}
          {content
            ? <div className="terms-contact"><h2>{fill(content.cta.heading)}</h2><p>{fill(content.cta.description)}</p><Link className="terms-button" to="/contact">{fill(content.cta.buttonText)} <span aria-hidden="true">↗</span></Link></div>
            : <div className="terms-contact"><h2>Have a question?</h2><p>Reach out to the {organisation} team.</p><Link className="terms-button" to="/contact">Contact us <span aria-hidden="true">↗</span></Link></div>}
          {related}
        </div>
      </div>}
    </div>
  );
}
