import MobileParagraph from '../components/MobileParagraph';
import PageLoading from '../components/PageLoading';
import { useSettings, contactDetails, usePageMetadata } from '../services/settingsService';
import { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { PawPrint, ArrowUpRight, Search, ClipboardList, HeartHandshake, House, ChevronDown, ChevronRight, MapPin } from 'lucide-react';
import { getAdoption, useAnimals, adoptionImage } from '../services/adoptionService';
import './Adoption.css';
const filters = [
  ['species', 'Animal type', ['Dog', 'Cat']],
  ['age', 'Age group', ['Young', 'Adult', 'Senior']],
  ['gender', 'Gender', ['Male', 'Female']],
  ['care', 'Care needs', ['Special care', 'No special care', 'Not assessed']],
  ['compatibility', 'Compatibility', ['Dogs', 'Cats', 'Children', 'Not assessed']]
];
const stepIcons = [Search, ClipboardList, HeartHandshake, House];
function Photo({ animal }) {
  const [failed, setFailed] = useState(false);
  return (
    <div className="adp-photo">
      {failed || !animal.images?.[0]
        ? <div className="adp-placeholder">
          <PawPrint size={40} />
          <span>Photograph unavailable</span>
        </div>
        : <img
          src={adoptionImage(animal.images[0])}
          alt={`${animal.name}, ${animal.species.toLowerCase()}`}
          width="900"
          height="900"
          loading="lazy"
          onError={() => setFailed(true)}
        />}
    </div>
  );
}
export default function Adoption() {
  const { settings } = useSettings();
  const contact = contactDetails(settings.contact);
  const [content, setContent] = useState(null);
  const [contentError, setContentError] = useState('');
  const { items: visibleAnimals, loading, error } = useAnimals();
  useEffect(() => {
    const controller = new AbortController();
    getAdoption(controller.signal).then(data => {
      if (!controller.signal.aborted) setContent(data);
    }).catch(err => {
      if (!controller.signal.aborted) setContentError(err.message);
    });
    return () => controller.abort();
  }, []);
  usePageMetadata(content
    ? {
      ...settings.metadata,
      ...content.metadata,
      ogImage: content.metadata.ogImage || settings.metadata.ogImage
    }
    : settings.metadata);
  const [params, setParams] = useSearchParams();
  const [advanced, setAdvanced] = useState(false);
  const query = params.get('q') || '';
  function change(key, value) {
    setParams(old => {
      const next = new URLSearchParams(old);
      value ? next.set(key, value) : next.delete(key);
      next.delete('page');
      return next;
    }, { replace: true });
  }
  const results = visibleAnimals.filter(a => a.name.toLowerCase().includes(query.trim().toLowerCase()) && filters.slice(0, 3).every(([key]) => !params.get(key) || a[key] === params.get(key)) && (!params.get('care') || (params.get('care') === 'Not assessed'
    ? a.specialCare == null
    : params.get('care') === 'Special care' ? a.specialCare === true : a.specialCare === false)) && (!params.get('compatibility') || (params.get('compatibility') === 'Not assessed'
      ? ['dogs', 'cats', 'children'].some(k => !['Yes', 'No'].includes(a.compatibility?.[k]))
      : a.compatibility?.[params.get('compatibility').toLowerCase()] === 'Yes')));
  const PER_PAGE = 8;
  const pages = Math.max(1, Math.ceil(results.length / PER_PAGE));
  const page = Math.min(pages, Math.max(1, Number.parseInt(params.get('page'), 10) || 1));
  function goPage(n) {
    setParams(old => {
      const next = new URLSearchParams(old);
      next.set('page', String(n));
      return next;
    });
    document.getElementById('adp-results')?.scrollIntoView({ block: 'start' });
  }
  if (!content && !contentError) return <PageLoading />;
  if (!content) return (
    <div className="adp-page">
      <section className="adp-section">
        <div className="adp-container">
          <p role="status">
            {contentError || 'Loading adoption information…'}
          </p>
          {contentError && <button className="adp-button" onClick={() => window.location.reload()}>Try again</button>}
        </div>
      </section>
    </div>
  );
  return (
    <div className="adp-page">
      <header className="adp-hero">
        <img
          src={adoptionImage(content.banner.image)}
          width="1920"
          height="427"
          alt={content.banner.alt}
        />
        <div className="adp-container adp-hero-content">
          <p className="adp-hero-label"><PawPrint size={19} aria-hidden="true" />Adopt</p>
          <span className="adp-location">
            <MapPin size={15} aria-hidden="true" />
            {contact.location}
          </span>
          <nav aria-label="Breadcrumb" className="adp-crumb">
            <Link to="/">Home</Link>
            <ChevronRight size={14} aria-hidden="true" />
            <span aria-current="page">Adopt</span>
          </nav>
        </div>
      </header>
      <section className="adp-section adp-listing">
        <div className="adp-container">
          <div className="adp-intro">
            <div>
              <span className="adp-eyebrow">
                {content.introduction.eyebrow}
              </span>
              <h1>
                {content.introduction.heading}{' '}
                <em>
                  {content.introduction.highlightedText}
                </em>
              </h1>
            </div>
            <div>
              <MobileParagraph>
                {content.introduction.description}
              </MobileParagraph>
              <div className="adp-rehome">
                <p>Need help finding a responsible new home for your pet?</p>
                <Link className="adp-button adp-button--outline" to="/rehome-pet">Rehome Your Pet <ArrowUpRight size={18} aria-hidden="true" /></Link>
              </div>
            </div>
          </div>
          <span className="adp-eyebrow">
            {content.listing.eyebrow}
          </span>
          <h2>
            {content.listing.heading}
          </h2>
          <div className="adp-filters">
            <div className="adp-filter-grid">
              <label>Search by name<div className="adp-search">
                <Search size={20} />
                <input
                  type="search"
                  value={query}
                  onChange={e => change('q', e.target.value)}
                  placeholder="Search animals"
                />
              </div></label>
              {filters.slice(0, 3).map(([key, label, options]) => <label key={key}>
                {label}
                <select value={params.get(key) || ''} onChange={e => change(key, e.target.value)}>
                  <option value="">Any {label.toLowerCase()}</option>
                  {options.map(x => <option key={x}>
                    {x}
                  </option>)}
                </select>
              </label>)}
            </div>
            <div className="adp-filter-actions">
              <button type="button" aria-expanded={advanced} onClick={() => setAdvanced(v => !v)}>More filters {filters.slice(3).filter(([key]) => params.get(key)).length || ""} <ChevronDown size={18} /></button>
              <button type="button" className="adp-reset" onClick={() => setParams({}, { replace: true })}>Reset filters</button>
            </div>
            {advanced && <div className="adp-filter-grid adp-advanced">
              {filters.slice(3).map(([key, label, options]) => <label key={key}>
                {label}
                <select value={params.get(key) || ''} onChange={e => change(key, e.target.value)}>
                  <option value="">Any</option>
                  {options.map(x => <option key={x}>
                    {x}
                  </option>)}
                </select>
              </label>)}
            </div>}
          </div>
          <div className="adp-resultbar">
            <p id="adp-results" className="adp-count" aria-live="polite">{results.length} {results.length === 1 ? 'profile' : 'profiles'} found</p>
            <div className="adp-active">
              {filters.filter(([key]) => params.get(key)).map(([key, label]) => <button key={key} type="button" onClick={() => change(key, '')}>{label}: {params.get(key)} ×</button>)}
            </div>
            {visibleAnimals.some(animal => animal.sample) && (
              <p className="adp-demo-note"><PawPrint size={15} aria-hidden="true" />{visibleAnimals.every(animal => animal.sample)
                ? 'Example profiles only: not available for adoption'
                : 'Example profiles are labelled and not available for adoption'}</p>
            )}
          </div>
          <div className="adp-grid">
            {results.slice((page - 1) * PER_PAGE, page * PER_PAGE).map(a => {
              const details = ['dogs', 'cats', 'children']
                .filter(key => a.compatibilityMeanings?.[key] !== 'unknown')
                .map(key => `${key[0].toUpperCase()}${key.slice(1)}: ${a.compatibilityLabels?.[key] || a.compatibility?.[key]}`);
              if (a.specialCareMeaning && a.specialCareMeaning !== 'unknown') details.push(`Special care: ${a.specialCareLabel}`);
              return <article className="adp-card" key={a.id}>
              <Photo animal={a} />
              <div className="adp-card-body">
                <div className="adp-card-top">
                  <h3>
                    {a.name}
                  </h3>
                  {(!a.sample || visibleAnimals.some(animal => !animal.sample)) && (
                    <span className={`adp-status${a.status === 'pending' ? ' adp-status--pending' : ''}`}>
                      {a.sample ? 'Example profile' : a.status === 'pending' ? 'Adoption pending' : 'Available'}
                    </span>
                  )}
                </div>
                <p className="adp-meta">
                  {a.species}
                  <span>·</span>
                  {a.age}
                  <span>·</span>
                  {a.gender}
                </p>
                {a.summary && <p className="adp-summary">
                  {a.summary}
                </p>}
                {details.length > 0 && <p className="adp-meta">{details.join(' · ')}</p>}
                <Link className="adp-card-link" to={`/adoption/${a.slug}`} state={{ returnSearch: params.toString() }}>Meet {a.name}<ArrowUpRight size={20} /></Link>
              </div>
              </article>;
            })}
          </div>
          {loading && <p role="status">Loading animals…</p>}
          {error && <p role="alert">
            {error}
            <button className="adp-button" onClick={() => window.location.reload()}>Try again</button>
          </p>}
          {!loading && !error && !results.length && <div className="adp-empty">
            <PawPrint size={40} />
            <h3>
              {visibleAnimals.length ? 'No matching animals' : 'No animals are currently listed'}
            </h3>
            <MobileParagraph>
              {visibleAnimals.length
                ? 'Try changing your filters.'
                : 'Contact us to discuss current adoption opportunities.'}
            </MobileParagraph>
            {visibleAnimals.length
              ? <button className="adp-button" onClick={() => setParams({})}>Clear filters</button>
              : <Link className="adp-button" to="/contact">Contact us</Link>}
          </div>}
          {pages > 1 && <nav className="adp-pagination" aria-label="Pages">
            <button disabled={page === 1} onClick={() => goPage(page - 1)}>Previous</button>
            {Array.from({ length: pages }, (_, i) => <button
              key={i}
              aria-label={`Page ${i + 1}`}
              aria-current={page === i + 1 ? 'page' : undefined}
              onClick={() => goPage(i + 1)}
            >
              {i + 1}
            </button>)}
            <button disabled={page === pages} onClick={() => goPage(page + 1)}>Next</button>
          </nav>}
        </div>
      </section>
      <section className="adp-section">
        <div className="adp-container">
          <span className="adp-eyebrow">
            {content.process.eyebrow}
          </span>
          <h2>
            {content.process.heading}
          </h2>
          <div className="adp-steps">
            {content.process.steps.map(({ title, description }, i) => {
              const Icon = stepIcons[i];
              return (
                <article key={i}>
                  <div className="adp-step-top">
                    <Icon size={28} />
                    <span>0{i + 1}</span>
                  </div>
                  <h3>
                    {title}
                  </h3>
                  <MobileParagraph>
                    {description}
                  </MobileParagraph>
                </article>
              );
            })}
          </div>
          <p className="adp-note">
            {content.process.note}
          </p>
        </div>
      </section>
      <section className="adp-section adp-faq">
        <div className="adp-container">
          <span className="adp-eyebrow">
            {content.faq.eyebrow}
          </span>
          <h2>
            {content.faq.heading}
          </h2>
          <div className="public-faq-grid">
            {content.faq.items.map(({ question, answer }, i) => <details key={i}>
              <summary>
                {question}
                <ChevronDown size={21} aria-hidden="true" />
              </summary>
              <MobileParagraph>
                {answer}
              </MobileParagraph>
            </details>)}
          </div>
        </div>
      </section>
    </div>
  );
}
