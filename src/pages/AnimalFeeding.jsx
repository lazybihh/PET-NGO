import { useSettings, contactDetails } from '../services/settingsService';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, PawPrint, MapPin, ChevronRight, ChevronLeft, ChevronDown, Maximize2, X, Utensils, Droplets, HeartPulse, ShieldCheck, Sparkles, Users, Sun, CloudRain, Snowflake, Package, HandHeart } from 'lucide-react';
import { visibleActivities } from '../data/mediaData';
import './AnimalFeeding.css';

const photos = [
  {src:'/images/about/our-story.jpg',alt:'Person beside dogs eating from bowls',caption:'Nourishment and kindness'},
  {src:'/images/home/animal-feeding.jpg',alt:'Person setting out food bowls for dogs',caption:'Food assistance'},
  {src:'/images/home/gallery-2.jpg',alt:'People providing water to cattle',caption:'Clean drinking water'},
  {src:'/images/home/gallery-1.jpg',alt:'Cat resting outdoors',caption:'Comfort through the seasons'},
  {src:'/images/home/gallery-4.jpg',alt:'Cats resting on a blanket in a sheltered area',caption:'Comfort and wellbeing'},
];
const activities = visibleActivities.filter(item => item.category === 'Animal Feeding').slice(0,2);
const allPhotos = [...photos, ...activities.filter(item => !photos.some(p => p.src === item.coverImage)).map(item => ({src:item.coverImage,alt:item.coverAlt,caption:item.title}))];
const benefits = [
  [Utensils,'Nourishment','Suitable nutrition helps meet everyday needs and supports animal wellbeing.'],
  [Droplets,'Hydration','Clean drinking water is essential throughout the year, especially in hot weather.'],
  [HeartPulse,'Well-being','Consistent, considerate welfare support helps animals live more comfortably.'],
];
const principles = [
  [ShieldCheck,'Safety comes first','Keep a safe distance from unfamiliar animals and seek trained assistance when needed.'],
  [Sparkles,'Clean surroundings','Hygienic arrangements and responsible waste management benefit everyone.'],
  [Users,'Community harmony','Respect residents, shared spaces and the needs of animals.'],
  [MapPin,'Responsible coordination','Work with established welfare teams and follow applicable local requirements.'],
];
const seasons = [
  [Sun,'Summer','Access to clean water and shade is particularly important during hot weather.'],
  [CloudRain,'Monsoon','Wet conditions make hygiene and protection from contaminated food and water especially important.'],
  [Snowflake,'Winter','Appropriate nutrition, warmth and shelter can support animal comfort in colder weather.'],
];
const ways = [
  [Package,'Donate food and supplies','Ask the team about suitable food and current supply needs.','/donate-supplies'],
  [Users,'Volunteer with us','Explore organised, supervised opportunities to contribute.','/volunteer'],
  [HandHeart,'Support welfare initiatives','Explore ways to contribute to the organisation’s mission.','/donate'],
];
const faqs = [
  ['Why is animal feeding important?','Suitable food and clean water support everyday animal welfare. Responsible arrangements also consider hygiene, safety and shared spaces.'],
  ['What supplies can I contribute?','Contact the team to confirm current needs and suitable supplies before donating.'],
  ['Can I support water assistance initiatives?','Ask Kind Pet Soul about available opportunities to support hydration and other welfare needs.'],
  ['How can I volunteer with Kind Pet Soul?','Visit the Volunteer page to express interest in organised, supervised opportunities.'],
  ['How can communities support responsible animal welfare?','Communities can cooperate with established welfare teams, respect local requirements and promote clean, safe shared spaces.'],
];
function FeedingPhoto({ photo, onOpen, eager = false }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <div className="feeding-photo feeding-photo-fallback">Photograph unavailable</div>;
  return <button type="button" className="feeding-photo" onClick={onOpen} aria-label={`View photo: ${photo.alt}`}>
    <img src={photo.src} alt={photo.alt} loading={eager ? 'eager' : 'lazy'} onError={() => setFailed(true)} />
    <span className="feeding-photo-label"><Maximize2 size={13} aria-hidden="true" /> View photo</span>
  </button>;
}

function FeedingViewer({ initial, onClose, trigger }) {
  const [index, setIndex] = useState(initial);
  const [failed, setFailed] = useState(false);
  const dialog = useRef(null);
  const touch = useRef(null);
  const photo = allPhotos[index];
  function move(delta) { setFailed(false); setIndex(i => (i + delta + allPhotos.length) % allPhotos.length); }
  useEffect(() => {
    const el = dialog.current;
    const previous = document.body.style.overflow;
    el.showModal();
    document.body.style.overflow = 'hidden';
    return () => { el.close(); document.body.style.overflow = previous; trigger?.focus(); };
  }, [trigger]);
  return <dialog ref={dialog} className="feeding-viewer" aria-label="Photograph preview" onCancel={e => { e.preventDefault(); onClose(); }} onKeyDown={e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); move(e.key === 'ArrowLeft' ? -1 : 1); } }}>
    <div className="feeding-viewer-top"><span aria-live="polite">{index + 1} / {allPhotos.length}</span><button type="button" onClick={onClose} aria-label="Close preview" autoFocus><X /></button></div>
    <div className="feeding-viewer-stage" onTouchStart={e => { touch.current = e.touches[0].clientX; }} onTouchEnd={e => { if (touch.current === null) return; const delta = e.changedTouches[0].clientX - touch.current; if (Math.abs(delta) > 50) move(delta > 0 ? -1 : 1); touch.current = null; }}>
      <button type="button" className="feeding-prev" onClick={() => move(-1)} aria-label="Previous photo"><ChevronLeft /></button>
      {failed ? <p>Photograph unavailable</p> : <img key={photo.src} src={photo.src} alt={photo.alt} onError={() => setFailed(true)} />}
      <button type="button" className="feeding-next" onClick={() => move(1)} aria-label="Next photo"><ChevronRight /></button>
    </div>
    <div className="feeding-viewer-caption"><strong>{photo.caption}</strong></div>
  </dialog>;
}

export default function AnimalFeeding() {
  const { settings } = useSettings();
  const contact = contactDetails(settings.contact);
  const [preview,setPreview] = useState(null);
  const trigger = useRef(null);
  const photo = (index,eager=false) => <FeedingPhoto photo={allPhotos[index]} eager={eager} onOpen={event=>{trigger.current=event.currentTarget;setPreview(index);}} />;
  return <div className="feeding-page">
    <header className="feeding-banner"><img src="/images/banner-share.jpg" alt="Animal welfare banner" width={1920} height={427}/><div className="feeding-wrap feeding-banner-content"><span className="feeding-banner-location"><MapPin size={15}/> {contact.location}</span><nav className="feeding-breadcrumb" aria-label="Breadcrumb"><Link to="/">Home</Link><ChevronRight size={14}/><span>Our Work</span><ChevronRight size={14}/><span aria-current="page">Animal Feeding</span></nav></div></header>
    <section className="feeding-hero"><div className="feeding-wrap feeding-hero-grid"><figure className="feeding-hero-figure">{photo(0,true)}<figcaption><PawPrint size={17}/> Food. Care. Compassion.</figcaption></figure><div className="feeding-hero-copy"><div className="feeding-eyebrow"><PawPrint size={19}/> Animal Feeding / Nourishing lives</div><h1>A little food.<br/>A world of kindness.</h1><div className="feeding-gold-rule"/><p>Access to suitable food and clean water is fundamental to animal wellbeing. For community animals, everyday nourishment is an important part of a more compassionate environment.</p><p>Kind Pet Soul encourages thoughtful welfare support that respects animals, people and shared spaces. Small contributions of time and resources can help support this purpose.</p><Link className="feeding-primary" to="/donate-supplies">Support feeding <ArrowUpRight size={20}/></Link></div></div></section>
    <section className="feeding-section feeding-wrap"><div className="feeding-eyebrow">01 / Why it matters</div><h2>More than a meal.</h2><div className="feeding-benefits">{benefits.map(([Icon,title,text])=><article key={title}><span className="feeding-round"><Icon size={28}/></span><h3>{title}</h3><p>{text}</p></article>)}</div></section>
    <section className="feeding-essentials"><div className="feeding-wrap"><div className="feeding-eyebrow">02 / The essentials of care</div><h2>Food, water and everyday care.</h2><p className="feeding-essentials-intro">Three essential foundations of compassionate animal welfare.</p><div className="feeding-pair">{[
      [1,Utensils,'Food assistance','Suitable nutrition and hygienic food preparation support everyday animal welfare and help reduce unnecessary waste.'],
      [2,Droplets,'Water assistance','Fresh drinking water supports hydration and comfort, while clean water sources help protect animal wellbeing.'],
      [4,HeartPulse,'Everyday wellbeing','Clean surroundings, suitable nourishment and comfortable resting spaces contribute to better everyday animal welfare.']
    ].map(([i,Icon,title,text],index)=><article key={i}>{photo(i)}<div className="feeding-care-body"><div className="feeding-care-top"><span className="feeding-care-icon"><Icon size={25} aria-hidden="true"/></span><span className="feeding-care-number" aria-hidden="true">{String(index+1).padStart(2,'0')}</span></div><h3>{title}</h3><p>{text}</p><span className="feeding-care-rule" aria-hidden="true"/></div></article>)}</div></div></section>
    <section className="feeding-responsible"><div className="feeding-wrap"><div className="feeding-eyebrow">03 / Responsible animal welfare</div><h2>Compassion and community go together.</h2><div className="feeding-principles">{principles.map(([Icon,title,text])=><article key={title}><Icon size={30}/><div><h3>{title}</h3><p>{text}</p></div></article>)}</div></div></section>
    <section className="feeding-section feeding-wrap feeding-season"><figure>{photo(3)}<figcaption>Comfort and care in every season</figcaption></figure><div><div className="feeding-eyebrow">04 / Seasonal wellbeing</div><h2>Care through every season.</h2><div className="feeding-season-list">{seasons.map(([Icon,title,text])=><article key={title}><Icon size={27}/><div><h3>{title}</h3><p>{text}</p></div></article>)}</div></div></section>
    <section className="feeding-support"><div className="feeding-wrap"><div className="feeding-eyebrow">05 / Get involved</div><h2>Be part of the kindness.</h2><div className="feeding-actions">{ways.map(([Icon,title,text,link])=><Link key={link} to={link}><span className="feeding-round"><Icon size={26}/></span><div><h3>{title}</h3><p>{text}</p></div><ArrowUpRight size={22}/></Link>)}</div></div></section>
    {activities.length>0&&<section className="feeding-section feeding-wrap"><div className="feeding-section-head"><div><div className="feeding-eyebrow">06 / Explore our work</div><h2>{activities.every(entry => entry.sample) ? 'Examples of feeding initiatives.' : 'Feeding initiatives.'}</h2></div><Link className="feeding-text-link" to="/activities">All activities <ArrowUpRight size={18}/></Link></div><div className="feeding-activities">{activities.map(item=><article key={item.slug}>{photo(allPhotos.findIndex(p=>p.src===item.coverImage))}<div><span className="feeding-story-meta">{item.category}{item.sample && activities.some(other => !other.sample) && ' · Example'}</span><h3><Link to={`/activities/${item.slug}`}>{item.title}</Link></h3><p>{item.summary}</p><Link className="feeding-primary feeding-activity-button" to={`/activities/${item.slug}`}>Explore activity <ArrowUpRight size={18}/></Link></div></article>)}</div></section>}
    <section className="feeding-faq"><div className="feeding-wrap"><div className="feeding-eyebrow">Helpful information</div><h2>Frequently asked questions.</h2>{faqs.map(([q,a])=><details key={q}><summary>{q}<ChevronDown size={21} aria-hidden="true"/></summary><p>{a}</p></details>)}</div></section>
    {preview!==null&&<FeedingViewer initial={preview} trigger={trigger.current} onClose={()=>setPreview(null)}/>}
  </div>;
}
