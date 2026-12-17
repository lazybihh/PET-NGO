import { useSettings, contactDetails } from '../services/settingsService';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, PawPrint, PhoneCall, ShieldCheck, HeartPulse, Sprout, MapPin, ClipboardCheck, HandHeart, Package, Heart, Maximize2, X, ChevronLeft, ChevronRight, ChevronDown } from 'lucide-react';
import { visibleStories } from '../data/mediaData';
import './AnimalRescue.css';

const photos = [
  { src: '/images/about/about-intro.jpg', alt: 'Volunteer sitting beside a dog', caption: 'Compassion begins with care' },
  { src: '/images/home/activity-1.jpg', alt: 'Volunteers caring for a dog outdoors', caption: 'Rescue and protection' },
  { src: '/images/home/animal-rescue.jpg', alt: 'Veterinary professional examining a dog', caption: 'Professional medical assistance' },
  { src: '/images/home/gallery-4.jpg', alt: 'Cats resting in a sheltered space', caption: 'Comfort and recovery' },
  { src: '/images/home/activity-2.jpg', alt: 'Volunteer discussing animal welfare with a group', caption: 'Community awareness' },
];
const programmes = [
  { icon: ShieldCheck, title: 'Rescue & protection', text: 'Recognising animals in distress is the first step towards helping them. Clear reports and coordination with appropriate responders can help vulnerable animals receive suitable assistance.' },
  { icon: HeartPulse, title: 'Medical assistance', text: 'Animals experiencing illness or injury need qualified veterinary attention. Professional assessment helps determine appropriate treatment and the support required for their welfare.' },
  { icon: Sprout, title: 'Recovery & rehabilitation', text: 'Care continues beyond immediate assistance. A quiet environment, appropriate nutrition and professional follow-up can support an animal’s comfort and longer-term wellbeing.' },
];
const steps = [
  { icon: MapPin, title: 'Report', text: 'Share the location and condition of the animal from a safe distance.' },
  { icon: ClipboardCheck, title: 'Assess', text: 'The appropriate team can assess the situation and available support.' },
  { icon: HeartPulse, title: 'Care', text: 'Seek qualified veterinary or animal welfare assistance as needed.' },
  { icon: Sprout, title: 'Recover', text: 'Encourage appropriate follow-up and ongoing welfare.' },
];
const ways = [
  { icon: HandHeart, title: 'Give your time', text: 'Explore opportunities to contribute your skills and time to animal welfare.', link: '/volunteer', action: 'Become a volunteer' },
  { icon: Package, title: 'Give essential supplies', text: 'Ask about current needs before contributing clean, suitable supplies.', link: '/donate-supplies', action: 'Donate supplies' },
  { icon: Heart, title: 'Support animal care', text: 'Learn about contributing towards the organisation’s welfare mission.', link: '/donate', action: 'Explore donations' },
];
const faqs = [
  ['How can I report an animal in need?', 'Contact the team directly. The online form cannot send reports. Share clear information so the team can consider appropriate assistance.'],
  ['What information should I provide?', 'Include the location, nearby landmarks and a brief description of the animal’s condition. A photograph can help if it is safe to take one.'],
  ['Should I approach an injured or frightened animal?', 'Keep a safe distance and seek trained assistance. Do not attempt to restrain, move or treat an injured animal yourself.'],
  ['Is assistance available in my area?', 'Contact Kind Pet Soul to confirm current coverage and availability. Assistance depends on the situation and available resources.'],
  ['How can I support animal welfare?', 'Explore volunteering, donating supplies or financial contributions through the existing website pages.'],
];
const stories = visibleStories.filter(story => story.category === 'Rescue & Recovery').slice(0, 2);
const allPhotos = [...photos, ...stories.map(story => ({ src: story.coverImage, alt: story.coverAlt, caption: story.title }))];

function RescuePhoto({ photo, onOpen, eager = false }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <div className="rescue-photo rescue-photo-fallback">Photograph unavailable</div>;
  return <button type="button" className="rescue-photo" onClick={onOpen} aria-label={`View photo: ${photo.alt}`}>
    <img src={photo.src} alt={photo.alt} loading={eager ? 'eager' : 'lazy'} onError={() => setFailed(true)} />
    <span className="rescue-photo-label"><Maximize2 size={13} aria-hidden="true" /> View photo</span>
  </button>;
}

function RescueViewer({ initial, onClose, trigger }) {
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
  return <dialog ref={dialog} className="rescue-viewer" aria-label="Photograph preview" onCancel={e => { e.preventDefault(); onClose(); }} onKeyDown={e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); move(e.key === 'ArrowLeft' ? -1 : 1); } }}>
    <div className="rescue-viewer-top"><span aria-live="polite">{index + 1} / {allPhotos.length}</span><button type="button" onClick={onClose} aria-label="Close preview" autoFocus><X /></button></div>
    <div className="rescue-viewer-stage" onTouchStart={e => { touch.current = e.touches[0].clientX; }} onTouchEnd={e => { if (touch.current === null) return; const delta = e.changedTouches[0].clientX - touch.current; if (Math.abs(delta) > 50) move(delta > 0 ? -1 : 1); touch.current = null; }}>
      <button type="button" className="rescue-prev" onClick={() => move(-1)} aria-label="Previous photo"><ChevronLeft /></button>
      {failed ? <p>Photograph unavailable</p> : <img src={photo.src} alt={photo.alt} onError={() => setFailed(true)} />}
      <button type="button" className="rescue-next" onClick={() => move(1)} aria-label="Next photo"><ChevronRight /></button>
    </div>
    <div className="rescue-viewer-caption"><strong>{photo.caption}</strong></div>
  </dialog>;
}

export default function AnimalRescue() {
  const { settings } = useSettings();
  const contact = contactDetails(settings.contact);
  const [preview, setPreview] = useState(null);
  const trigger = useRef(null);
  function open(index, event) { trigger.current = event.currentTarget; setPreview(index); }
  const photo = (index, eager = false) => <RescuePhoto photo={allPhotos[index]} eager={eager} onOpen={event => open(index, event)} />;
  return <div className="rescue-page">
    <header className="rescue-banner">
      <img src="/images/banner-share.jpg" alt="Animal welfare banner" width={1920} height={427} />
      <div className="rescue-wrap rescue-banner-content">
        <span className="rescue-banner-location"><MapPin size={15} aria-hidden="true" /> {contact.location}</span>
        <nav className="rescue-breadcrumb" aria-label="Breadcrumb"><Link to="/">Home</Link><ChevronRight size={14} aria-hidden="true" /><span>Our Work</span><ChevronRight size={14} aria-hidden="true" /><span aria-current="page">Animal Rescue &amp; Care</span></nav>
      </div>
    </header>
    <section className="rescue-hero">
      <div className="rescue-wrap">
        <div className="rescue-hero-grid">
          <div className="rescue-hero-copy">
            <div className="rescue-eyebrow"><PawPrint size={19} aria-hidden="true" /> Animal Rescue &amp; Care</div>
            <h1>Every life deserves <span>a second chance.</span></h1>
            <div className="rescue-gold-rule" aria-hidden="true" />
            <p>Compassion begins with noticing an animal in need. We believe vulnerable animals deserve protection, appropriate care and the opportunity to recover in comfort.</p>
            <Link className="rescue-primary" to="/report-animal">Report an animal <ArrowUpRight size={20} aria-hidden="true" /></Link>
          </div>
          <figure className="rescue-hero-figure">
            {photo(0, true)}
            <figcaption><PawPrint size={17} aria-hidden="true" /> Every life matters.</figcaption>
          </figure>
        </div>
        <div className="rescue-assistance">
          <span className="rescue-assistance-icon"><PhoneCall size={27} aria-hidden="true" /></span>
          <div><h2>Found an animal in need?</h2><p>Keep a safe distance and contact the team to discuss available assistance.</p></div>
          <a href={contact.phoneLink}><span>{contact.phone}</span><ArrowUpRight size={18} aria-hidden="true" /></a>
        </div>
      </div>
    </section>

    <section className="rescue-section rescue-wrap rescue-approach">
      <div className="rescue-section-head">
        <div><div className="rescue-eyebrow">01 / Our approach</div><h2>Care beyond the rescue.</h2></div>
        <p>Animal welfare involves more than responding to immediate distress. Each stage of care deserves attention, patience and respect.</p>
      </div>
      <div className="rescue-programmes">
        {programmes.map((item, i) => <article key={item.title}>
          {photo(i + 1)}
          <div className="rescue-programme-body">
            <div className="rescue-programme-heading"><span className="rescue-programme-icon"><item.icon size={25} aria-hidden="true" /></span><span className="rescue-programme-number" aria-hidden="true">0{i + 1}</span></div>
            <h3>{item.title}</h3><p>{item.text}</p>
            <span className="rescue-programme-rule" aria-hidden="true" />
          </div>
        </article>)}
      </div>
    </section>

    <section className="rescue-journey">
      <div className="rescue-wrap">
        <div className="rescue-section-head rescue-journey-head">
          <div><div className="rescue-eyebrow">02 / The care journey</div><h2>Small steps. Meaningful change.</h2></div>
          <p className="rescue-journey-intro">A responsible approach to animal welfare, from the first report to ongoing care.</p>
        </div>
        <ol className="rescue-steps">{steps.map((step, i) => <li key={step.title}>
          <div className="rescue-step-top"><span className="rescue-step-icon"><step.icon size={28} aria-hidden="true" /></span><span className="rescue-step-number" aria-hidden="true">0{i + 1}</span></div>
          <h3>{step.title}</h3><p>{step.text}</p>
        </li>)}</ol>
      </div>
    </section>

    <section className="rescue-section rescue-wrap rescue-awareness">
      <figure className="rescue-awareness-figure">
        {photo(4)}
        <figcaption><span className="rescue-awareness-caption-icon"><PawPrint size={23} aria-hidden="true" /></span><span>Community awareness</span><span className="rescue-caption-index" aria-hidden="true">03 /</span></figcaption>
      </figure>
      <div className="rescue-awareness-copy">
        <div className="rescue-eyebrow">03 / Awareness</div>
        <h2>Compassion begins with <span>noticing.</span></h2>
        <p>Animals cannot always communicate when something is wrong. Paying attention to their surroundings and behaviour can help us recognise when trained assistance may be needed.</p>
        <ul>{['Visible illness, injury or unusual distress', 'Animals abandoned or in unsafe surroundings', 'A situation requiring professional welfare assistance'].map((text, i) => <li key={text}><span className="rescue-awareness-number" aria-hidden="true">0{i + 1}</span><span>{text}</span><ShieldCheck size={22} aria-hidden="true" /></li>)}</ul>
        <div className="rescue-safety"><ShieldCheck size={25} aria-hidden="true" /><p>Observe from a safe distance, avoid handling the animal and share relevant information with a qualified responder.</p></div>
        <Link className="rescue-primary rescue-awareness-action" to="/report-animal">Learn how to report an animal <ArrowUpRight size={20} aria-hidden="true" /></Link>
      </div>
    </section>

    <section className="rescue-support">
      <div className="rescue-wrap">
        <div className="rescue-section-head">
          <div><div className="rescue-eyebrow">04 / Get involved</div><h2>Small acts, meaningful help.</h2></div>
          <p>There are different ways to contribute to a more compassionate community.</p>
        </div>
        <div className="rescue-ways">{ways.map(way => <article className="rescue-way" key={way.title}>
          <span className="rescue-way-icon"><way.icon size={28} aria-hidden="true" /></span>
          <h3>{way.title}</h3><p>{way.text}</p>
          <Link className="rescue-way-action" to={way.link}>{way.action}<span className="rescue-way-arrow"><ArrowUpRight size={18} aria-hidden="true" /></span></Link>
        </article>)}</div>
      </div>
    </section>

    {stories.length > 0 && <section className="rescue-section rescue-wrap rescue-story-section">
      <div className="rescue-section-head"><div><div className="rescue-eyebrow">05 / Stories of care</div><h2>{stories.every(entry => entry.sample) ? 'Fictional recovery stories.' : 'Explore the recovery journey.'}</h2></div><Link className="rescue-outline" to="/stories">All success stories <ArrowUpRight size={18} aria-hidden="true" /></Link></div>
      <div className="rescue-stories">{stories.map((story, i) => <article key={story.slug}>
        {photo(photos.length + i)}
        <div className="rescue-story-copy"><span className="rescue-story-meta">{story.category}{story.sample && stories.some(other => !other.sample) && ' · Fiction'}</span><h3><Link to={`/stories/${story.slug}`}>{story.title}</Link></h3><p>{story.summary}</p><Link className="rescue-text-link rescue-story-action" to={`/stories/${story.slug}`}>Read story <ArrowUpRight size={18} aria-hidden="true" /></Link></div>
      </article>)}</div>
    </section>}
    <section className="rescue-faq"><div className="rescue-wrap rescue-faq-grid"><div><div className="rescue-eyebrow">Helpful information</div><h2>Frequently asked questions.</h2></div><div>{faqs.map(([question, answer]) => <details key={question}><summary>{question}<ChevronDown size={21} aria-hidden="true" /></summary><p>{answer}</p></details>)}</div></div></section>
    {preview !== null && <RescueViewer initial={preview} trigger={trigger.current} onClose={() => setPreview(null)} />}
  </div>;
}
