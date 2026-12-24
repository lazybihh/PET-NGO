const PREVIEW = import.meta.env.DEV || import.meta.env.VITE_CLIENT_PREVIEW === 'true';
import MobileParagraph from '../components/MobileParagraph';
import { useState, useRef, useEffect } from 'react';
import { Link, useParams, useLocation } from 'react-router-dom';
import { PawPrint, ArrowLeft, ArrowUpRight, House, Heart, Stethoscope, Users, Calendar, Layers, X, ChevronLeft, ChevronRight } from 'lucide-react';
import { getAnimal, adoptionImage } from '../services/adoptionService';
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

function Intro({ animal, back, onApply, onView }) {
  const [subFailed, setSubFailed] = useState(false);
  const [first, second] = animal.images || [];
  const sub = second && !subFailed;
  const facts = [[PawPrint, 'Species', animal.species], [Heart, 'Gender', animal.gender], [Calendar, 'Age', animal.age], [Layers, 'Breed', animal.breed]];
  return <section className="and-intro"><div className="and-container">
    <Link className="and-back" to={back}><ArrowLeft size={18} /> Back to animals</Link>
    <div className="and-id">
      <div className={`and-shots${sub ? '' : ' and-shots--one'}`}>
        <PawPrint className="and-paw" aria-hidden="true" />
        <figure className="and-shot"><button type="button" aria-label="View photograph 1" onClick={() => onView(first)}><MainPhoto src={first} alt={`${animal.name}, photograph 1`} /></button></figure>
        {sub && <figure className="and-shot and-shot--sub"><button type="button" aria-label="View photograph 2" onClick={() => onView(second)}><Photo src={second} alt={`${animal.name}, photograph 2`} onFail={() => setSubFailed(true)} /></button></figure>}
      </div>
      <div>
        <p className="and-kicker">Meet your companion <PawPrint size={18} aria-hidden="true" /></p>
        <h1>{animal.name}</h1>
        {!(PREVIEW && animal.sample) && <p className="and-tag">{animal.sample ? 'Demonstration profile · Not available for adoption' : animal.status === 'available' ? 'Available for adoption' : animal.status === 'pending' ? 'Adoption pending' : 'Not available'}</p>}
        {animal.summary && animal.summary !== animal.description && <p>{animal.summary}</p>}
        <dl className="and-facts">{facts.map(([Icon, label, value]) => <div key={label}><Icon size={24} aria-hidden="true" /><dt>{label}</dt><dd>{value || 'Not confirmed'}</dd></div>)}</dl>
        {animal.status === 'available'
          ? <button type="button" className="and-apply" onClick={e => onApply(e.currentTarget)}><Heart size={20} aria-hidden="true" />Apply to adopt {animal.name}</button>
          : <p>New applications are currently paused.</p>}
      </div>
    </div>
  </div></section>;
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

function Rows({ title, Icon, rows, empty, tone, exactValues = false }) {
  return <section className={`and-panel ${tone}`}>
    <h2><Icon size={24} aria-hidden="true" />{title}</h2>
    <dl>{rows.map((r, i) => {
      const unknown = r.unknown || !r.value || /^(unknown|not (sure|confirmed|assessed|known)|n\/a|-+)\.?$/i.test(String(r.value).trim());
      return <div key={i}><dt>{r.label}</dt><dd className={unknown ? 'is-unknown' : ''}>{exactValues ? (r.value || empty) : (unknown ? empty : r.value)}</dd></div>;
    })}</dl>
  </section>;
}

function Care({ animal }) {
  const dynamic = Array.isArray(animal.profileFields);
  const health = dynamic ? animal.profileFields.filter(field=>field.group==='health') : HEALTH.map(([label, key]) => ({ label, value: animal.health?.[key] })).concat(animal.customFields || []);
  const home = dynamic ? animal.profileFields.filter(field=>field.group==='compatibility') : HOME.map(([label, key]) => key === 'care' ? { label, value: animal.careRequirements }
    : key === 'specialCare' ? { label, value: animal.specialCareLabel, unknown: animal.specialCareMeaning === 'unknown' }
    : { label, value: animal.compatibilityLabels?.[key] || animal.compatibility?.[key], unknown: animal.compatibilityMeanings?.[key] === 'unknown' });
  return <section className={`and-container and-info and-info--${1 + Number(health.length > 0) + Number(home.length > 0)}`}>
    <div><h2>About {animal.name}</h2><p>{animal.description || animal.summary || 'Ask our team about this animal.'}</p></div>
    {health.length>0 && <Rows title="Health & care" Icon={Stethoscope} rows={health} exactValues={dynamic} empty="Not confirmed" tone="mint" />}
    {home.length>0 && <Rows title="The right home" Icon={House} rows={home} exactValues={dynamic} empty="Not assessed" tone="peach" />}
  </section>;
}

function Gallery({ animal, onView }) {
  const [failed, setFailed] = useState([]);
  const [playing, setPlaying] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [loop, setLoop] = useState(false);
  const track = useRef(null), set = useRef(null), held = useRef(false);
  const all = [...new Set((animal.images || []).filter(Boolean))];
  const photos = all.filter(src => !failed.includes(src));
  const show = all.length > 2 && photos.length > 0;
  const measure = () => setLoop(!!set.current && set.current.scrollWidth > track.current.clientWidth);
  useEffect(() => {
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [photos.length]);
  useEffect(() => {
    if (!loop || !playing) return undefined;
    let frame, last, pos = track.current.scrollLeft;
    const step = time => {
      const el = track.current;
      if (held.current) pos = el.scrollLeft;
      else if (last) {
        pos = (pos + (time - last) * 0.03) % (set.current.offsetWidth + 16);
        el.scrollLeft = pos;
      }
      last = time;
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [loop, playing]);
  const [at, setAt] = useState(0);
  const lefts = () => [...set.current.children].map(el => el.offsetLeft - set.current.offsetLeft);
  const go = i => { const n = (i + photos.length) % photos.length; setPlaying(false); setAt(n); track.current.scrollTo({ left: lefts()[n], behavior: 'smooth' }); };
  const sync = () => { const x = track.current.scrollLeft % (set.current.offsetWidth + 16); setAt(Math.max(0, lefts().findLastIndex(l => l <= x + 40))); };
  const items = copy => photos.map((src, i) => <button type="button" key={src} tabIndex={copy ? -1 : 0} aria-label={`View photograph ${i + 1} fullscreen`} onClick={() => onView(src)}>
    <img src={adoptionImage(src)} alt={`${animal.name}, photograph ${i + 1}`} onLoad={measure} onError={() => setFailed(old => [...old, src])} />
  </button>);
  const hold = value => () => { held.current = value; };
  return <section className="and-container and-gallery">
    <p className="and-kicker">Little moments</p>
    <h2>A little more of {animal.name}.</h2>
    <p className="and-hint-view">Tap any photo to view</p>
    <div className={`and-track${loop ? '' : ' and-track--still'}${playing ? '' : ' and-track--snap'}`} ref={track} onScroll={sync} onPointerEnter={hold(true)} onPointerLeave={hold(false)} onTouchStart={hold(true)} onTouchEnd={hold(false)} onTouchCancel={hold(false)}>
      <div className="and-set" ref={set}>{items(false)}</div>
      {loop && <div className="and-set" aria-hidden="true">{items(true)}</div>}
    </div>
    {loop && <div className="and-controls">
      <button type="button" aria-label="Previous photograph" onClick={() => go(at - 1)}>‹</button>
      {photos.map((src, i) => <button type="button" key={src} className="and-dot" aria-label={`Show photograph ${i + 1}`} aria-current={i === at || undefined} onClick={() => go(i)} />)}
      <button type="button" aria-label="Next photograph" onClick={() => go(at + 1)}>›</button>
      <button type="button" onClick={() => setPlaying(p => !p)}>{playing ? 'Pause' : 'Play'}</button>
    </div>}
      </section>;
}

function Viewer({ name, photos, start, onClose }) {
  const [index, setIndex] = useState(start);
  const dialog = useRef(null), touch = useRef(null);
  useEffect(() => {
    const node = dialog.current, previous = document.activeElement, overflow = document.body.style.overflow;
    node.showModal();
    document.body.style.overflow = 'hidden';
    return () => { node.close(); document.body.style.overflow = overflow; previous?.focus({ preventScroll: true }); };
  }, []);
  const move = n => setIndex(i => (i + n + photos.length) % photos.length);
  return <dialog ref={dialog} className="and-viewer" aria-label="Photo preview" onCancel={onClose}
    onKeyDown={e => { if (e.key === 'ArrowLeft') move(-1); if (e.key === 'ArrowRight') move(1); }}>
    <header><span>Photo preview</span><button type="button" aria-label="Close photo preview" onClick={onClose}><X /></button></header>
    <div className="and-stage" onTouchStart={e => { touch.current = e.touches[0].clientX; }}
      onTouchEnd={e => { const x = e.changedTouches[0].clientX - touch.current; if (Math.abs(x) > 55) move(x > 0 ? -1 : 1); }}>
      {photos.length > 1 && <button type="button" aria-label="Previous photo" onClick={() => move(-1)}><ChevronLeft /></button>}
      <img src={adoptionImage(photos[index])} alt={`${name}, photograph ${index + 1}`} />
      {photos.length > 1 && <button type="button" aria-label="Next photo" onClick={() => move(1)}><ChevronRight /></button>}
    </div>
    <footer aria-live="polite">{index + 1} / {photos.length}</footer>
  </dialog>;
}

function Before() {
  return <section className="and-container and-before">
    <h2>Before you apply</h2>
    <ul>{GUIDE.map(([Icon, label]) => <li key={label}><Icon size={26} aria-hidden="true" />{label}</li>)}</ul>
    <p>Applications do not guarantee adoption. <Link to="/contact">Contact the team</Link></p>
  </section>;
}

function Profile({ animal, back, hash }) {
  const available = animal.status === 'available';
  const wantsForm = available && hash === '#adoption-application';
  const [applying, setApplying] = useState(wantsForm);
  const opener = useRef(null);
  const [view, setView] = useState(null);
  useEffect(() => {
    if (wantsForm) setApplying(true);
  }, [wantsForm]);
  const photos = [...new Set((animal.images || []).filter(Boolean))];
  const onView = src => setView(Math.max(0, photos.indexOf(src)));
  function openApplication(button) {
    opener.current = button;
    setApplying(true);
  }
  return <>
    <Intro animal={animal} back={back} onApply={openApplication} onView={onView} />
    <Care animal={animal} />
    <Gallery animal={animal} onView={onView} />
    {view !== null && <Viewer name={animal.name} photos={photos} start={view} onClose={() => setView(null)} />}
    <Before />
    <div className="and-return"><Link to="/adoption"><ArrowLeft size={18} aria-hidden="true" /> Return to Adoption Page</Link></div>
    {applying && available && <ApplicationModal animal={animal} returnFocus={opener} onClose={() => setApplying(false)} />}
  </>;
}

export default function AnimalDetails() {
  const { slug } = useParams();
  const location = useLocation();
  const { settings } = useSettings();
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
          : <Profile key={animal.id} animal={animal} back={back} hash={location.hash} />}
    </div>
  );
}