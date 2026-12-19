import PageLoading from '../components/PageLoading';
import { useSettings, fillSettingsTokens } from '../services/settingsService';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getPolicy } from '../services/policyService';
import './PrivacyPolicy.css';

const formatDate = value => value ? new Date(value).toLocaleDateString('en-IN', { dateStyle: 'long', timeZone: 'Asia/Kolkata' }) : '';

export default function PrivacyPolicy() {
  const { settings } = useSettings();
  const [state, setState] = useState({ content: null, publishedAt: null, loading: true, error: '' });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setState({ content: null, publishedAt: null, loading: true, error: '' });
    getPolicy('privacy', controller.signal)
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
  const related = <nav className="privacy-related" aria-label="Related information"><Link to="/transparency">Transparency <span aria-hidden="true">↗</span></Link><Link to="/terms">Terms & conditions <span aria-hidden="true">↗</span></Link></nav>;

  return (
    <div className="privacy-page">
      <header className="privacy-intro">
        <div className="privacy-wrap">
          <nav className="privacy-breadcrumb" aria-label="Breadcrumb"><Link to="/">Home</Link><span aria-hidden="true">›</span><span aria-current="page">Privacy policy</span></nav>
          {content
            ? <>
              <span className="privacy-eyebrow">{fill(content.label)}</span>
              <h1>{fill(content.title)}</h1>
              <p>{fill(content.introduction)}</p>
              <span className="privacy-rule" aria-hidden="true" />
              {publishedAt && <p className="privacy-updated">Last published: {formatDate(publishedAt)}</p>}
            </>
            : <>
              <span className="privacy-eyebrow">Your information</span>
              <h1>Privacy policy.</h1>
              <p>Understand how {organisation} handles personal information shared through this website.</p>
              <span className="privacy-rule" aria-hidden="true" />
            </>}
        </div>
      </header>
      {error && <div className="privacy-wrap privacy-layout">
        <p role="alert">{error} <button type="button" className="privacy-button" onClick={retry}>Try again</button></p>
      </div>}
      {!error && loading && <div className="privacy-wrap privacy-layout">
        <p role="status">Loading privacy policy…</p>
      </div>}
      {!error && !loading && !content && <div className="privacy-wrap privacy-notice">
        <strong>Privacy policy not yet published</strong>
        <p>This policy has not yet been approved for publication. For current information about how personal information is handled, contact the {organisation} team.</p>
      </div>}
      {!error && !loading && <div className="privacy-wrap privacy-layout">
        <div className="privacy-content">
          {content && content.sections.map((section, index) => <section key={section.id} id={`privacy-section-${index + 1}`} className="privacy-section">
            <span className="privacy-eyebrow">{String(index + 1).padStart(2, '0')}</span>
            <h2>{fill(section.heading)}</h2>
            {section.paragraphs.map((paragraph, i) => <p key={i}>{fill(paragraph)}</p>)}
            {section.list?.length > 0 && <ul className="privacy-list">
              {section.list.map((item, i) => <li key={i}>{fill(item)}</li>)}
            </ul>}
          </section>)}
          {content
            ? <div className="privacy-contact"><h2>{fill(content.cta.heading)}</h2><p>{fill(content.cta.description)}</p><Link className="privacy-button" to="/contact">{fill(content.cta.buttonText)} <span aria-hidden="true">↗</span></Link></div>
            : <div className="privacy-contact"><h2>Have a question?</h2><p>Reach out to the {organisation} team.</p><Link className="privacy-button" to="/contact">Contact us <span aria-hidden="true">↗</span></Link></div>}
          {related}
        </div>
      </div>}
    </div>
  );
}
