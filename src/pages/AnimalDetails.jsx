import MobileParagraph from '../components/MobileParagraph';
import { useState, useRef, useEffect } from 'react';
import { Link, useParams, useLocation } from 'react-router-dom';
import { PawPrint, ArrowLeft, ArrowUpRight, House, Heart, Stethoscope, Users } from 'lucide-react';
import { getAnimal, useAnimals, adoptionImage } from '../services/adoptionService';
import { useSettings, usePageMetadata } from '../services/settingsService';
import ApplicationModal from './AnimalApplicationModal';
import './AnimalDetails.css';

/* A photograph is always shown at its natural proportions: never stretched, never cropped. */
function Photo({ src, alt, onFail }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) return null;
  return <img
    src={adoptionImage(src)}
    alt={alt}
    loading="lazy"
    onError={() => {
      setFailed(true);
      onFail?.(src);
    }}
  />;
}

/* ------------------------------------------------------------------ */
/* Profile sections                                                    */
/* ------------------------------------------------------------------ */
function describeAnimal(animal) {
  const clean = value => String(value || '').trim().toLowerCase();
  const parts = [animal.age, /^(unknown|not (sure|confirmed|assessed))/i.test(animal.gender || '') ? '' : animal.gender, animal.species].map(clean).filter(Boolean);
  if (!parts.length) return '';
  const phrase = parts.join(' ');
  return `${/^[aeiou]/.test(phrase) ? 'An' : 'A'} ${phrase}`;
}

function Intro({ animal, back, onApply, ctaRef }) {
  const [subFailed, setSubFailed] = useState(false);
  const photos = (animal.images || []).slice(0, 5);
  const sub = photos[1] && !subFailed ? photos[1] : null;
  const available = animal.status === 'available';
  const lede = describeAnimal(animal);
  const summary = animal.summary?.trim();
  const description = animal.description?.trim();
  const showSummary = summary && summary !== description;
  return (
    <section className="and-intro">
      <div className="and-container">
        <Link className="and-back" to={back}><ArrowLeft size={19} /> Back to animals</Link>
        <div className="and-intro-grid">
          <div className="and-intro-text">
            <h1 className={animal.name.length > 16 ? 'and-name-long' : ''}>
              <span className="and-meet">Meet</span>
              <span className="and-name">{animal.name}.</span>
            </h1>
            {animal.sample
              ? <p className="and-demo-tag"><PawPrint size={16} aria-hidden="true" /> Demonstration profile · not available for adoption</p>
              : <span className={`and-status${animal.status === 'pending' ? ' and-status--pending' : ''}`}>
                {animal.status === 'pending' ? 'Adoption pending' : 'Available for adoption'}
              </span>}
            {lede && <MobileParagraph className="and-lede">{lede}</MobileParagraph>}
            <p className="and-breed"><span>Breed</span>{animal.breed || 'Not confirmed'}</p>
            {showSummary && <MobileParagraph className="and-description and-summary">{summary}</MobileParagraph>}
            {animal.description && <MobileParagraph className="and-description">{animal.description}</MobileParagraph>}
            <div className="and-cta">
              {available
                ? <button type="button" ref={ctaRef} className="and-cta-btn" onClick={e => onApply(e.currentTarget)}>
                  Apply to Adopt {animal.name}
                  <span className="and-cta-arrow"><ArrowUpRight size={18} aria-hidden="true" /></span>
                </button>
                : <>
                  <MobileParagraph>New applications for {animal.name} are currently paused.</MobileParagraph>
                  <Link className="and-button" to="/adoption">Browse other animals <ArrowUpRight size={20} /></Link>
                </>}
            </div>
          </div>
          <div className={`and-collage${sub ? '' : ' and-collage--single'}`}>
            <figure className="and-fig and-fig-main">
              <MainPhoto src={photos[0]} alt={`${animal.name}, photograph 1`} />
            </figure>
            {sub && <figure className="and-fig and-fig-sub">
              <Photo src={sub} alt={`${animal.name}, second photograph`} onFail={() => setSubFailed(true)} />
            </figure>}
          </div>
        </div>
      </div>
    </section>
  );
}

/* The main photograph falls back to a calm placeholder when it is missing or fails to load. */
function MainPhoto({ src, alt }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) return <div className="and-photo-empty" role="img" aria-label="Photograph unavailable">
    <PawPrint size={44} aria-hidden="true" />
    <span>Photograph unavailable</span>
  </div>;
  return <img src={adoptionImage(src)} alt={alt} onError={() => setFailed(true)} />;
}

const HEALTH = [['Vaccination', 'vaccination'], ['Sterilisation', 'sterilisation'], ['Deworming', 'deworming'], ['Medical needs', 'medicalNeeds']];
const HOME = [['Other dogs', 'dogs'], ['Cats', 'cats'], ['Children', 'children'], ['Special care', 'specialCare'], ['Care requirements', 'care']];

const GUIDE = [
  [House, 'A safe and suitable home'],
  [Heart, 'Daily care and companionship'],
  [Stethoscope, 'Regular veterinary care'],
  [Users, 'Household agreement']
];

/* Known facts get their own row; unknown ones collapse into a single line. */
function FactList({ title, id, rows, unknownLabel }) {
  /* The API may send placeholder text ("Not assessed") instead of an empty value. */
  const isUnknown = row => row.unknown ?? (!row.value || /^(unknown|not (sure|confirmed|assessed|known)|n\/a|-+)\.?$/i.test(String(row.value).trim()));
  const known = rows.filter(row => !isUnknown(row));
  const unknown = rows.filter(isUnknown);
  return (
    <section aria-labelledby={id}>
      <h3 id={id}>{title}</h3>
      <dl className="and-list">
        {known.map(r => <div key={r.label}>
          <dt>{r.label}</dt>
          <dd>{r.value}</dd>
        </div>)}
        {unknown.length > 0 && <div>
          <dt>{unknownLabel}</dt>
          <dd className="and-unknown">{unknown.map(r => r.label).join(', ')}</dd>
        </div>}
      </dl>
    </section>
  );
}

function Care({ animal }) {
  const [failed, setFailed] = useState([]);
  const photos = (animal.images || []).slice(2, 5).filter(src => !failed.includes(src));
  const fail = src => setFailed(old => [...old, src]);
  const health = HEALTH.map(([label, key]) => ({ label, value: animal.health?.[key] }))
    .concat((animal.customFields || []).map(field => ({ label: field.label, value: field.value })));
  const home = HOME.map(([label, key]) => {
    if (key === 'care') return { label, value: animal.careRequirements };
    if (key === 'specialCare') return { label, value: animal.specialCareLabel, unknown: animal.specialCareMeaning === 'unknown' };
    return {
      label,
      value: animal.compatibilityLabels?.[key] || animal.compatibility?.[key],
      unknown: animal.compatibilityMeanings?.[key] === 'unknown',
    };
  });
  return (
    <section className={`and-care${photos.length ? '' : ' and-care--solo'}`}>
      <div className="and-container">
        <header className="and-care-head">
          <span className="and-eyebrow">Care and compatibility</span>
          <h2>Get to know {animal.name}.</h2>
        </header>
        <div className="and-care-grid">
          {photos.length > 0 && <div className={`and-care-photos and-care-photos--${photos.length}`}>
            {photos.map((src, i) => <figure className="and-fig" key={src}>
              <Photo src={src} alt={`${animal.name}, photograph ${i + 3}`} onFail={fail} />
            </figure>)}
          </div>}
          <div className="and-care-info">
            <FactList title="Health & care" id="and-health-title" rows={health} unknownLabel="Not yet confirmed" />
            <FactList title="The right home" id="and-home-title" rows={home} unknownLabel="Not yet assessed" />
            <p className="and-care-note">Unknown information should be discussed with the team before making an adoption decision.</p>
          </div>
        </div>
        <aside className="and-guide" aria-labelledby="and-guidance-title">
          <h3 id="and-guidance-title">Before you apply: love is a lifetime commitment.</h3>
          <ul className="and-guide-list">
            {GUIDE.map(([Icon, label]) => <li key={label}>
              <span className="and-guide-icon"><Icon size={20} aria-hidden="true" /></span>
              {label}
            </li>)}
          </ul>
          <p className="and-guide-foot">
            Applications do not guarantee adoption. Confirm adoption requirements with the team.{' '}
            <Link to="/contact">Contact the team <ArrowUpRight size={16} aria-hidden="true" /></Link>
          </p>
        </aside>
      </div>
    </section>
  );
}

function RelatedCard({ a, mixed }) {
  const [failed, setFailed] = useState(false);
  const src = a.images?.[0];
  return (
    <Link className="and-more-card" to={`/adoption/${a.slug}`}>
      <span className="and-more-photo">
        {src && !failed
          ? <img src={adoptionImage(src)} alt="" loading="lazy" onError={() => setFailed(true)} />
          : <span className="and-more-empty"><PawPrint size={34} aria-hidden="true" /></span>}
        {a.sample && mixed && <em className="and-more-tag">Demo</em>}
      </span>
      <span className="and-more-body">
        <strong>{a.name}</strong>
        <span className="and-more-meta">{[a.species, a.age, a.gender].filter(Boolean).join(' · ')}</span>
        <span className="and-more-link"><span>Meet {a.name}</span> <ArrowUpRight size={16} aria-hidden="true" /></span>
      </span>
    </Link>
  );
}

function Profile({ animal, visibleAnimals, back, hash }) {
  const available = animal.status === 'available';
  const wantsForm = available && hash === '#adoption-application';
  const [applying, setApplying] = useState(wantsForm);
  const opener = useRef(null);
  const heroCta = useRef(null);
  const [showBar, setShowBar] = useState(false);
  useEffect(() => {
    if (wantsForm) setApplying(true);
  }, [wantsForm]);
  /* Sticky mobile apply bar: appears once the hero button has scrolled out of view. */
  useEffect(() => {
    const el = heroCta.current;
    if (!el || !('IntersectionObserver' in window)) return undefined;
    const io = new IntersectionObserver(([entry]) => setShowBar(!entry.isIntersecting && entry.boundingClientRect.top < 0));
    io.observe(el);
    return () => io.disconnect();
  }, []);
  /* Same species first, so a cat's page leads with other cats. */
  const others = visibleAnimals
    .filter(a => a.id !== animal.id)
    .sort((x, y) => Number(y.species === animal.species) - Number(x.species === animal.species));
  function openApplication(button) {
    opener.current = button;
    setApplying(true);
  }
  return <>
    <Intro animal={animal} back={back} onApply={openApplication} ctaRef={heroCta} />
    <Care animal={animal} />
    {others.length > 0 && <section className="and-more" aria-labelledby="and-more-title">
      <div className="and-container">
        <span className="and-eyebrow">More companions</span>
        <h2 id="and-more-title">Meet other little souls.</h2>
        <div className="and-more-grid">
          {others.slice(0, 3).map(a => <RelatedCard key={a.id} a={a} mixed={others.some(item => !item.sample) || !animal.sample} />)}
        </div>
        <Link className="and-back and-all" to="/adoption">View all animals <ArrowUpRight size={19} /></Link>
      </div>
    </section>}
    {available && <div className={`and-sticky${showBar && !applying ? ' and-sticky--show' : ''}`} aria-hidden={!showBar || applying}>
      <button type="button" className="and-cta-btn" tabIndex={showBar && !applying ? 0 : -1} onClick={e => openApplication(e.currentTarget)}>
        Apply to Adopt {animal.name}
        <span className="and-cta-arrow"><ArrowUpRight size={18} aria-hidden="true" /></span>
      </button>
    </div>}
    {applying && available && <ApplicationModal animal={animal} returnFocus={opener} onClose={() => setApplying(false)} />}
  </>;
}

export default function AnimalDetails() {
  const { slug } = useParams();
  const location = useLocation();
  const { settings } = useSettings();
  const { items: visibleAnimals } = useAnimals();
  const [profile, setProfile] = useState({
    slug: '',
    animal: null,
    error: '',
    loading: true
  });
  useEffect(() => {
    const controller = new AbortController();
    setProfile({
      slug,
      animal: null,
      error: '',
      loading: true
    });
    getAnimal(slug, controller.signal).then(animal => {
      if (!controller.signal.aborted) setProfile({
        slug,
        animal,
        error: '',
        loading: false
      });
    }).catch(err => {
      if (!controller.signal.aborted) setProfile({
        slug,
        animal: null,
        error: err.status === 404 ? '' : err.message,
        loading: false
      });
    });
    return () => controller.abort();
  }, [slug]);
  const animal = profile.slug === slug ? profile.animal : null;
  const loading = profile.slug !== slug || profile.loading;
  usePageMetadata(animal
    ? {
      title: `${animal.name} | ${settings.branding.name}`,
      description: animal.summary || animal.description?.slice(0, 300) || `Learn about ${animal.name} and responsible adoption.`,
      ogImage: animal.images?.[0] || settings.metadata.ogImage
    }
    : settings.metadata);
  const back = '/adoption' + (location.state?.returnSearch ? '?' + location.state.returnSearch : '');
  return (
    <div className="and-page">
      {loading
        ? <section className="and-section">
          <div className="and-container">
            <p role="status">Loading animal profile…</p>
          </div>
        </section>
        : !animal
          ? <section className="and-section">
            <div className="and-container">
              <h1>Animal profile unavailable.</h1>
              <p>
                {profile.error || 'This profile may have been removed or is not currently published.'}
              </p>
              {profile.error && <button className="and-button" onClick={() => window.location.reload()}>Try again</button>}
              <Link className="and-button" to="/adoption">Browse animals</Link>
            </div>
          </section>
          : <Profile key={animal.id} animal={animal} visibleAnimals={visibleAnimals} back={back} hash={location.hash} />}
    </div>
  );
}