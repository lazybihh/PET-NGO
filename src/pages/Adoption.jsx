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
function Leaf({ className }) {
  return <svg className={`adp-leaf ${className}`} viewBox="0 0 80 100" aria-hidden="true" focusable="false">
    <path d="M38 98C36 70 38 40 48 6" fill="none" stroke="currentColor" strokeWidth="2.5" />
    <path d="M38 76C18 74 8 62 6 46c20 2 30 12 32 30ZM40 52C22 46 16 32 18 18c16 6 24 18 22 34ZM40 66c6-20 18-28 34-28-2 18-14 28-34 28ZM45 34c0-16 8-26 22-30 2 16-6 26-22 30Z" fill="currentColor" />
  </svg>;
}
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
        <div className="adp-banner">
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
        </div>
        <svg className="adp-wave" viewBox="0 0 1440 60" preserveAspectRatio="none" aria-hidden="true" focusable="false">
          <path fill="#A9D5BA" fillOpacity=".7" d="M0 14C130-2 280-2 430 10S650 36 820 30S1040-1 1180 3S1350 30 1440 12V60H0Z" />
          <path fill="#D3EBDC" d="M0 26C120 4 260 2 400 14S620 46 790 42S1010 6 1150 10S1340 44 1440 24V60H0Z" />
          <path fill="#fff" d="M0 40C110 18 240 12 370 22S590 54 760 52S990 18 1130 20S1330 54 1440 36V60H0Z" />
        </svg>
      </header>
      <section className="adp-section adp-listing">
        <div className="adp-container">
          <div className="adp-intro">
            <div className="adp-intro-copy">
              <span className="adp-eyebrow">
                {content.introduction.eyebrow}
              </span>
              <h1>
                {content.introduction.heading}{' '}
                <em>
                  {content.introduction.highlightedText}
                </em>
              </h1>
              <MobileParagraph>
                {content.introduction.description}
              </MobileParagraph>
            </div>
            <figure className="adp-intro-art">
              <Leaf className="adp-leaf--left" />
              <Leaf className="adp-leaf--right" />
              <img src="/images/home/about.jpg" width="588" height="392" alt="Representative image of animal care" onError={e => { e.currentTarget.closest('figure').hidden = true; }} />
              <PawPrint className="adp-intro-paw" aria-hidden="true" />
              <figcaption>Representative image</figcaption>
            </figure>
          </div>
          <div className="adp-rehome">
            <span className="adp-rehome-icon" aria-hidden="true"><House size={38} /><PawPrint size={17} /></span>
            <div>
              <h2>Rehome Your Pet</h2>
              <p>Need help finding a responsible new home for your pet?</p>
            </div>
            <Link className="adp-button adp-button--orange" to="/rehome-pet">Rehome Your Pet <ArrowUpRight size={18} aria-hidden="true" /></Link>
            <Leaf className="adp-leaf--panel" />
          </div>
          <span className="adp-eyebrow">
            {content.listing.eyebrow}
          </span>
          <h2 className="adp-companion">
            {content.listing.heading}
            <PawPrint aria-hidden="true" />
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
            {results.slice((page - 1) * PER_PAGE, page * PER_PAGE).map((a, index) => {
              const details = ['dogs', 'cats', 'children']
                .filter(key => a.compatibilityMeanings?.[key] !== 'unknown')
                .map(key => `${key[0].toUpperCase()}${key.slice(1)}: ${a.compatibilityLabels?.[key] || a.compatibility?.[key]}`);
              if (a.specialCareMeaning && a.specialCareMeaning !== 'unknown') details.push(`Special care: ${a.specialCareLabel}`);
              return <article className={`adp-card adp-tone-${index % 3}`} key={a.id}>
              <Photo animal={a} />
              <div className="adp-card-edge" aria-hidden="true">
                <svg viewBox="0 0 300 24" preserveAspectRatio="none"><path className="adp-edge-tint" d="M0 6C60-4 110 18 180 12S260 0 300 6V24H0Z" /><path fill="#fff" d="M0 13C60 3 110 24 180 18S260 6 300 12V24H0Z" /></svg>
                <PawPrint size={18} />
              </div>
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
            {results.slice((page - 1) * PER_PAGE, page * PER_PAGE).length % 4 > 0 && <div className={`adp-filler adp-filler--${4 - results.slice((page - 1) * PER_PAGE, page * PER_PAGE).length % 4}`} aria-hidden="true">
              <Leaf className="adp-leaf--left" />
              <PawPrint size={90} strokeWidth={1.2} />
              <Leaf className="adp-leaf--right" />
            </div>}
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