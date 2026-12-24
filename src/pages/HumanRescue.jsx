import PageLoading from '../components/PageLoading';
import { getHumanRescue } from '../services/humanRescueService';
import { imageUrl } from '../services/api';
import { useSettings, contactDetails, usePageMetadata } from '../services/settingsService';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, MapPin, ChevronRight, ChevronLeft, ChevronDown, Maximize2, X, HandHeart, PhoneCall, ShieldCheck, HeartPulse, Sprout, ClipboardCheck, ClipboardList, MessageCircle, Utensils, Package, Users, Heart } from 'lucide-react';
import './HumanRescue.css';








function RescuePhoto({ photo, onOpen, eager = false }) {
  const [failed, setFailed] = useState(false);
  if (failed || !photo?.src) return (
    <div className="human-rescue-photo human-rescue-photo-fallback">Photograph unavailable</div>
  );
  return (
    <button
      type="button"
      className="human-rescue-photo"
      onClick={onOpen}
      aria-label={`View photo: ${photo.alt}`}
    >
      <img
        src={photo.src}
        alt={photo.alt}
        loading={eager ? 'eager' : 'lazy'}
        onError={() => setFailed(true)}
      />
      <span className="human-rescue-photo-label"><Maximize2 size={13} aria-hidden="true" /> View photo</span>
    </button>
  );
}

function RescueViewer({ initial, onClose, trigger, allPhotos }) {
  const [index, setIndex] = useState(initial);
  const [failed, setFailed] = useState(false);
  const dialog = useRef(null);
  const touch = useRef(null);
  const photo = allPhotos[index];
  function move(delta) {
    setFailed(false);
    setIndex(i => (i + delta + allPhotos.length) % allPhotos.length);
  }
  useEffect(() => {
    const el = dialog.current;
    const previous = document.body.style.overflow;
    el.showModal();
    document.body.style.overflow = 'hidden';
    return () => {
      el.close();
      document.body.style.overflow = previous;
      trigger?.focus();
    };
  }, [trigger]);
  return (
    <dialog
      ref={dialog}
      className="human-rescue-viewer"
      aria-label="Photograph preview"
      onCancel={e => {
        e.preventDefault();
        onClose();
      }}
      onKeyDown={e => {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault();
          move(e.key === 'ArrowLeft' ? -1 : 1);
        }
      }}
    >
      <div className="human-rescue-viewer-top">
        <span aria-live="polite">{index + 1} / {allPhotos.length}</span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close preview"
          autoFocus
        >
          <X />
        </button>
      </div>
      <div
        className="human-rescue-viewer-stage"
        onTouchStart={e => {
          touch.current = e.touches[0].clientX;
        }}
        onTouchEnd={e => {
          if (touch.current === null) return;
          const delta = e.changedTouches[0].clientX - touch.current;
          if (Math.abs(delta) > 50) move(delta > 0 ? -1 : 1);
          touch.current = null;
        }}
      >
        <button
          type="button"
          className="human-rescue-prev"
          onClick={() => move(-1)}
          aria-label="Previous photo"
        >
          <ChevronLeft />
        </button>
        {failed
          ? <p>Photograph unavailable</p>
          : <img src={photo.src} alt={photo.alt} onError={() => setFailed(true)} />}
        <button
          type="button"
          className="human-rescue-next"
          onClick={() => move(1)}
          aria-label="Next photo"
        >
          <ChevronRight />
        </button>
      </div>
      <div className="human-rescue-viewer-caption">
        <strong>
          {photo.caption}
        </strong>
      </div>
    </dialog>
  );
}

export default function HumanRescue() {
  const { settings } = useSettings();
  const contact = contactDetails(settings.contact);
  const [preview, setPreview] = useState(null);
  const trigger = useRef(null);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    getHumanRescue(controller.signal).then(value => {
      if (!controller.signal.aborted) setData(value);
    }).catch(error => {
      if (!controller.signal.aborted) {
        console.error('Human Rescue content request failed:', error.status, error.message);
        setError('Unable to load page content. Please try again.');
      }
    });
    return () => controller.abort();
  }, [attempt]);
  usePageMetadata(data
    ? { ...data.metadata, ogImage: data.metadata.ogImage || settings.metadata.ogImage }
    : settings.metadata);
  if (!data && !error) return <PageLoading />;
  if (!data) return (
    <main className="human-rescue-page">
    <section className="human-rescue-section human-rescue-wrap human-rescue-error" aria-label="Human Rescue">
      <h1>Human Rescue</h1>
      {error
        ? <>
          <p role="alert">
            {error}
          </p>
          <button
            className="human-rescue-primary"
            type="button"
            onClick={() => {
              setError('');
              setAttempt(value => value + 1);
            }}
          >Try again</button>
        </>
        : <p role="status">Loading…</p>}
    </section>
    </main>
  );
  const photoDefaults = ['intro', 'coordination', 'care', 'support', 'awareness'];
  // Admin uploads take priority; otherwise use the selected bundled photograph.
  const photos = [
    ['/images/report-human.jpg', 'A volunteer offers a blanket to an elderly man'],
    ['/images/home-human-rescue.jpg', 'A volunteer supports an elderly man as he walks'],
    ['/images/human-rescue-care.jpg', 'A doctor talks with an elderly patient'],
    ['/images/human-rescue-support.jpg', 'A volunteer hands clothing to an elderly man']
  ].map(([src, alt], index) => {
    const item = data.photographs['photo' + (index + 1)];
    return item?.src?.startsWith('/uploads/')
      ? { ...item, src: imageUrl(item.src) }
      : { src, alt, caption: 'Representative image' };
  });
  const allPhotos = [
    ...photos
  ];
  const faqs = data.faq.items.map(({ question, answer }) => [question, answer]);
  const photo = (index, eager = false) => <RescuePhoto
    key={allPhotos[index]?.src || index}
    photo={allPhotos[index]}
    eager={eager}
    onOpen={event => {
      trigger.current = event.currentTarget;
      setPreview(index);
    }}
  />;
  return (
    <div className="human-rescue-page">
      <header className="human-rescue-banner">
        <img
          src={imageUrl(data.banner.image || '/images/banner-share.jpg')}
          alt={data.banner.image ? data.banner.alt : 'Kind Pet Soul'}
          width={1920}
          height={427}
        />
        <div className="human-rescue-wrap human-rescue-banner-content">
          <span className="human-rescue-banner-location">
            <MapPin size={15} aria-hidden="true" />
            {contact.location}
          </span>
          <nav className="human-rescue-breadcrumb" aria-label="Breadcrumb">
            <Link to="/">Home</Link>
            <ChevronRight size={14} aria-hidden="true" />
            <span>Our Work</span>
            <ChevronRight size={14} aria-hidden="true" />
            <span aria-current="page">Human Rescue</span>
          </nav>
        </div>
      </header>
      <section className="human-rescue-intro"><div className="human-rescue-wrap human-rescue-hero">
<aside className="human-rescue-alert" aria-label="Emergency guidance"><PhoneCall size={24} aria-hidden="true" /><p><strong>Immediate danger or medical emergency? Call 112 first.</strong> Do not wait for our reply. We are not a substitute for emergency or medical services.</p><a href="tel:112">Call 112</a></aside>
<div className="human-rescue-copy"><p className="human-rescue-eyebrow"><HandHeart size={16} aria-hidden="true" />Human Rescue</p><h1>Support when <em>it matters.</em></h1><p>Kind Pet Soul helps connect people in difficulty with suitable local support and care, according to available resources.</p><Link className="human-rescue-btn" to="/report-human">Report a Human in Need<ArrowUpRight size={18} aria-hidden="true" /></Link></div>
<figure className="human-rescue-figure"><div className="human-rescue-frame">{photo(0, true)}</div><figcaption>Representative image</figcaption></figure></div></section>
<section className="human-rescue-section human-rescue-tint"><div className="human-rescue-wrap"><p className="human-rescue-eyebrow"><Sprout size={16} aria-hidden="true" />How we help</p><h2>How we support people</h2><div className="human-rescue-cards"><article>{photo(1)}<div><span className="human-rescue-icon"><MapPin size={22} aria-hidden="true" /></span><h3>Coordination and emergency support</h3><p>We aim to understand the situation and point to the right local help.</p></div></article><article>{photo(2)}<div><span className="human-rescue-icon"><HeartPulse size={22} aria-hidden="true" /></span><h3>Access to professional care</h3><p>We try to help people reach qualified medical or care services.</p></div></article><article>{photo(3)}<div><span className="human-rescue-icon"><Users size={22} aria-hidden="true" /></span><h3>Continued community support</h3><p>Where possible, we follow up and connect people with community resources.</p></div></article></div></div></section>
<section className="human-rescue-section human-rescue-dark"><div className="human-rescue-wrap human-rescue-flow"><div className="human-rescue-guide"><p className="human-rescue-eyebrow"><ClipboardCheck size={16} aria-hidden="true" />Reporting and assistance</p><h2>From report to support</h2><ul><li><span className="human-rescue-icon"><ShieldCheck size={20} aria-hidden="true" /></span><div><h3>Stay safe</h3><p>Do not put yourself in danger. Leave medical care to professionals.</p></div></li><li><span className="human-rescue-icon"><Heart size={20} aria-hidden="true" /></span><div><h3>Privacy and dignity</h3><p>Ask before helping or photographing, and share details only with those who need them.</p></div></li></ul></div>
<ol className="human-rescue-steps"><li><span className="human-rescue-icon"><PhoneCall size={22} aria-hidden="true" /><b>1</b></span><div><h3>Contact</h3><p>Report through this website or call us.</p></div></li><li><span className="human-rescue-icon"><MapPin size={22} aria-hidden="true" /><b>2</b></span><div><h3>Share details</h3><p>Give the location, a landmark and what you can see.</p></div></li><li><span className="human-rescue-icon"><Users size={22} aria-hidden="true" /><b>3</b></span><div><h3>Review and coordination</h3><p>The information is reviewed and suitable help considered.</p></div></li><li><span className="human-rescue-icon"><Sprout size={22} aria-hidden="true" /><b>4</b></span><div><h3>Follow-up</h3><p>We follow up where possible.</p></div></li></ol></div></section>
<section className="human-rescue-section"><div className="human-rescue-wrap"><p className="human-rescue-eyebrow"><Heart size={16} aria-hidden="true" />Ways to help</p><h2>Make a meaningful difference</h2><div className="human-rescue-ways"><Link to="/volunteer"><span className="human-rescue-icon"><Users size={24} aria-hidden="true" /></span><div><h3>Volunteer</h3><p>Give your time and skills.</p></div><ArrowUpRight size={20} aria-hidden="true" /></Link><Link to="/donate-supplies?category=human"><span className="human-rescue-icon"><Package size={24} aria-hidden="true" /></span><div><h3>Donate supplies</h3><p>Share essential items.</p></div><ArrowUpRight size={20} aria-hidden="true" /></Link><Link to="/donate"><span className="human-rescue-icon"><Heart size={24} aria-hidden="true" /></span><div><h3>Donate funds</h3><p>Support our welfare work.</p></div><ArrowUpRight size={20} aria-hidden="true" /></Link></div></div></section>
<section className="human-rescue-section human-rescue-warm human-rescue-last"><div className="human-rescue-wrap human-rescue-two"><div className="human-rescue-side"><p className="human-rescue-eyebrow"><ShieldCheck size={16} aria-hidden="true" />Good to know</p><h2>Frequently asked questions</h2><p>Still unsure what to share or what happens next? Our team can help.</p><Link className="human-rescue-row" to="/contact">Contact Our Team<ArrowUpRight size={18} aria-hidden="true" /></Link></div><div>{faqs.map(([q, a], i) => <details key={i}><summary>{q}<ChevronDown size={20} aria-hidden="true" /></summary><p>{a}</p></details>)}</div></div></section>
      {preview !== null && <RescueViewer
        allPhotos={allPhotos}
        initial={preview}
        trigger={trigger.current}
        onClose={() => setPreview(null)}
      />}
    </div>
  );
}
