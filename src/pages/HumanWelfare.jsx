import { useSettings, contactDetails } from '../services/settingsService';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, ArrowDown, MapPin, ChevronRight, ChevronLeft, ChevronDown, Maximize2, X, Utensils, Package, Users, HandHeart, ShieldCheck, Heart, Shirt, Home, ClipboardList, MessageCircle } from 'lucide-react';
import { visibleActivities } from '../data/mediaData';
import './HumanWelfare.css';

const photos = [
  {src:'/images/home/gallery-5.jpg',alt:'Volunteers preparing parcels of supplies',caption:'Preparing essential supplies'},
  {src:'/images/home/human-welfare.jpg',alt:'A volunteer offering a meal to an older person',caption:'Food assistance'},
  {src:'/images/home/gallery-3.jpg',alt:'A volunteer offering a blanket to an older woman',caption:'Essential supplies'},
  {src:'/images/request-help-intro.jpg',alt:'People sharing supplies at a community gathering',caption:'Community support'},
  {src:'/images/donate-supplies-intro.jpg',alt:'Volunteers sorting donated goods',caption:'Thoughtful giving'},
];
const activities = visibleActivities.filter(item => item.category === 'Human Welfare').slice(0,2);
const allPhotos = [...new Map([...activities.map(item=>({src:item.coverImage,alt:item.coverAlt,caption:item.title})),...photos].map(p=>[p.src,p])).values()];
const areas = [
  [1,Utensils,'Food assistance','Suitable meals and groceries can meet everyday nutritional needs while respecting individual preferences and circumstances.'],
  [2,Package,'Essential supplies','Clean clothing, blankets and useful household essentials can offer practical comfort when matched to people’s needs.'],
  [3,Users,'Community support','Listening, cooperation and respectful participation help communities connect people with appropriate assistance.'],
];
const values = [[ShieldCheck,'Respect & privacy','Protect personal information and seek consent.'],[Heart,'Compassionate care','Listen to individual needs without judgement.'],[Users,'Equal treatment','Treat every person with fairness and respect.']];
const steps = [[ClipboardList,'Share your requirements','Tell the team what support you are seeking.'],[Users,'Allow the team to review','The team can consider your request.'],[MessageCircle,'Discuss available support','Confirm what assistance may be possible.']];
const supplies = [[Package,'Suitable food and groceries'],[Shirt,'Clean, usable clothing'],[Home,'Blankets and everyday essentials'],[HandHeart,'Time and community participation']];
const faqs = [
 ['How can I request assistance?','Visit the Request Assistance page to share your needs with the team. Availability depends on current resources and circumstances.'],
 ['What types of supplies can I contribute?','Ask the team about current requirements before contributing food, clothing, blankets or other essentials.'],
 ['Can I volunteer for human welfare initiatives?','Visit the Volunteer page to express interest in available, organised opportunities.'],
 ['How are assistance requests reviewed?','Contact the team to discuss your requirements and the support that may be available. Submitting a request does not guarantee assistance.'],
 ['How can I contact the team?',(contact, name) => `Call ${contact.phone} or use the Contact page to reach ${name}.`],
];
function WelfarePhoto({ photo, onOpen, eager = false }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <div className="welfare-photo welfare-photo-fallback">Photograph unavailable</div>;
  return <button type="button" className="welfare-photo" onClick={onOpen} aria-label={`View photo: ${photo.alt}`}>
    <img src={photo.src} alt={photo.alt} loading={eager ? 'eager' : 'lazy'} onError={() => setFailed(true)} />
    <span className="welfare-photo-label"><Maximize2 size={13} aria-hidden="true" /> View photo</span>
  </button>;
}

function WelfareViewer({ initial, onClose, trigger }) {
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
  return <dialog ref={dialog} className="welfare-viewer" aria-label="Photograph preview" onCancel={e => { e.preventDefault(); onClose(); }} onKeyDown={e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); move(e.key === 'ArrowLeft' ? -1 : 1); } }}>
    <div className="welfare-viewer-top"><span aria-live="polite">{index + 1} / {allPhotos.length}</span><button type="button" onClick={onClose} aria-label="Close preview" autoFocus><X aria-hidden="true" /></button></div>
    <div className="welfare-viewer-stage" onTouchStart={e => { touch.current = e.touches[0].clientX; }} onTouchEnd={e => { if (touch.current === null) return; const delta = e.changedTouches[0].clientX - touch.current; if (Math.abs(delta) > 50) move(delta > 0 ? -1 : 1); touch.current = null; }}>
      <button type="button" className="welfare-prev" onClick={() => move(-1)} aria-label="Previous photo"><ChevronLeft aria-hidden="true" /></button>
      {failed ? <p>Photograph unavailable</p> : <img key={photo.src} src={photo.src} alt={photo.alt} onError={() => setFailed(true)} />}
      <button type="button" className="welfare-next" onClick={() => move(1)} aria-label="Next photo"><ChevronRight aria-hidden="true" /></button>
    </div>
    <div className="welfare-viewer-caption"><strong>{photo.caption}</strong></div>
  </dialog>;
}

export default function HumanWelfare() {
  const { settings } = useSettings();
  const contact = contactDetails(settings.contact);
  const [preview,setPreview] = useState(null);
  const trigger = useRef(null);
  const photo = (src,eager=false) => <WelfarePhoto photo={allPhotos.find(p=>p.src===src)} eager={eager} onOpen={event=>{trigger.current=event.currentTarget;setPreview(allPhotos.findIndex(p=>p.src===src));}} />;
  return <div className="welfare-page">
    <header className="welfare-banner"><img src="/images/banner-share.jpg" alt="" width={1920} height={427}/><div className="welfare-wrap welfare-banner-content"><span className="welfare-banner-location"><MapPin aria-hidden="true" size={15}/> {contact.location}</span><nav className="welfare-breadcrumb" aria-label="Breadcrumb"><Link to="/">Home</Link><ChevronRight aria-hidden="true" size={14}/><span>Our Work</span><ChevronRight aria-hidden="true" size={14}/><span aria-current="page">Human Welfare</span></nav></div></header>
    <section className="welfare-hero"><div className="welfare-wrap welfare-hero-grid"><div className="welfare-hero-copy"><div className="welfare-eyebrow"><HandHeart aria-hidden="true" size={19}/> Compassion without boundaries</div><h1>Every person deserves dignity, care and hope.</h1><div className="welfare-gold-rule"/><p>Building a kinder community begins with listening to people and recognising their everyday needs. Food, essential supplies and thoughtful assistance can help bring comfort and opportunity.</p><p>Kind Pet Soul believes compassion extends to people as well as animals, with dignity at the heart of welfare.</p><a className="welfare-primary" href="#welfare-support-areas">Our support areas <ArrowDown aria-hidden="true" size={20}/></a></div><figure className="welfare-hero-figure">{photo(photos[0].src,true)}<figcaption><HandHeart aria-hidden="true" size={17}/> Compassion in action</figcaption></figure></div></section>
    <section className="welfare-essentials" id="welfare-support-areas"><div className="welfare-wrap"><div className="welfare-area-heading"><div><div className="welfare-eyebrow">01 / Meaningful assistance</div><h2>Supporting everyday needs.</h2></div><p>Practical support for individuals and families, with a focus on comfort and community wellbeing.</p></div><div className="welfare-pair">{areas.map(([i,Icon,title,text],index)=><article key={i}>{photo(photos[i].src)}<div className="welfare-care-body"><div className="welfare-care-top"><span className="welfare-care-icon"><Icon aria-hidden="true" size={25}/></span><span className="welfare-care-number">0{index+1}</span></div><h3>{title}</h3><p>{text}</p><span className="welfare-care-rule"/></div></article>)}</div></div></section>
    <section className="welfare-dignity"><div className="welfare-wrap welfare-dignity-grid"><div className="welfare-dignity-copy"><HandHeart aria-hidden="true" size={54}/><div><div className="welfare-eyebrow">02 / Dignity first</div><h2>Helping people means respecting people.</h2><p>Meaningful welfare begins with recognising every person’s dignity, individual needs and right to respectful treatment.</p></div></div><div className="welfare-values">{values.map(([Icon,title,text])=><article key={title}><Icon aria-hidden="true" size={32}/><h3>{title}</h3><p>{text}</p></article>)}</div></div></section>
    <section className="welfare-section welfare-wrap"><div className="welfare-request"><div><div className="welfare-eyebrow">03 / We are here to listen</div><h2>Looking for support?</h2><p>Share your requirements through our assistance request page so the team can discuss available options.</p><Link className="welfare-primary" to="/request-help">Request assistance <ArrowUpRight aria-hidden="true" size={20}/></Link></div><div className="welfare-steps">{steps.map(([Icon,title,text],i)=><article key={title}><span className="welfare-round"><Icon aria-hidden="true" size={25}/></span><span className="welfare-care-number">0{i+1}</span><h3>{title}</h3><p>{text}</p></article>)}</div></div></section>
    <section className="welfare-giving"><div className="welfare-wrap welfare-giving-grid"><figure>{photo(photos[4].src)}</figure><div><div className="welfare-eyebrow">04 / Give with purpose</div><h2>Thoughtful giving makes a difference.</h2><p>Check current requirements with the team before donating, so contributions can be useful and appropriate.</p><ul className="welfare-supplies">{supplies.map(([Icon,title])=><li key={title}><span className="welfare-round"><Icon aria-hidden="true" size={22}/></span>{title}</li>)}</ul><div className="welfare-buttons"><Link className="welfare-primary" to="/donate-supplies">Donate supplies <ArrowUpRight aria-hidden="true" size={18}/></Link><Link className="welfare-primary welfare-outline" to="/volunteer">Volunteer with us <ArrowUpRight aria-hidden="true" size={18}/></Link></div></div></div></section>
    {activities.length>0&&<section className="welfare-section welfare-wrap"><div className="welfare-section-head"><div><div className="welfare-eyebrow">05 / Explore our work</div><h2>{activities.every(entry => entry.sample) ? 'Examples of community support.' : 'Community initiatives.'}</h2></div><Link className="welfare-text-link" to="/activities">All activities <ArrowUpRight aria-hidden="true" size={18}/></Link></div><div className="welfare-activities">{activities.map(item=><article key={item.slug}>{photo(item.coverImage)}<div><span className="welfare-story-meta">{item.category}{item.sample && activities.some(other => !other.sample) && ' · Example'}</span><h3><Link to={`/activities/${item.slug}`}>{item.title}</Link></h3><p>{item.summary}</p><Link className="welfare-primary welfare-activity-button" to={`/activities/${item.slug}`}>Explore activity <ArrowUpRight aria-hidden="true" size={18}/></Link></div></article>)}</div></section>}
    <section className="welfare-faq"><div className="welfare-wrap"><div className="welfare-eyebrow">Helpful information</div><h2>Frequently asked questions.</h2>{faqs.map(([q,a])=><details key={q}><summary>{q}<ChevronDown aria-hidden="true" size={21}/></summary><p>{typeof a === "function" ? a(contact, settings.branding.name) : a}</p></details>)}</div></section>
    {preview!==null&&<WelfareViewer initial={preview} trigger={trigger.current} onClose={()=>setPreview(null)}/>}
  </div>;
}
