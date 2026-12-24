import PageLoading from '../components/PageLoading';
import { getHumanWelfare } from '../services/humanWelfareService';
import { imageUrl } from '../services/api';
import { useSettings, contactDetails, usePageMetadata } from '../services/settingsService';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, MapPin, ChevronRight, ChevronLeft, ChevronDown, Maximize2, X, HandHeart, PhoneCall, ShieldCheck, HeartPulse, Sprout, ClipboardCheck, ClipboardList, MessageCircle, Utensils, Package, Users, Heart } from 'lucide-react';
import { useMedia } from '../services/mediaService';
import { selectRelatedRecords } from '../data/mediaData';
import './HumanWelfare.css';








function WelfarePhoto({ photo, onOpen, eager = false }) {
  const [failed, setFailed] = useState(false);
  if (failed || !photo?.src) return (
    <div className="welfare-photo welfare-photo-fallback">Photograph unavailable</div>
  );
  return (
    <button
      type="button"
      className="welfare-photo"
      onClick={onOpen}
      aria-label={`View photo: ${photo.alt}`}
    >
      <img
        src={photo.src}
        alt={photo.alt}
        loading={eager ? 'eager' : 'lazy'}
        onError={() => setFailed(true)}
      />
      <span className="welfare-photo-label"><Maximize2 size={13} aria-hidden="true" /> View photo</span>
    </button>
  );
}

function WelfareViewer({ initial, onClose, trigger, allPhotos }) {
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
      className="welfare-viewer"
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
      <div className="welfare-viewer-top">
        <span aria-live="polite">{index + 1} / {allPhotos.length}</span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close preview"
          autoFocus
        >
          <X aria-hidden="true" />
        </button>
      </div>
      <div
        className="welfare-viewer-stage"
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
          className="welfare-prev"
          onClick={() => move(-1)}
          aria-label="Previous photo"
        >
          <ChevronLeft aria-hidden="true" />
        </button>
        {failed
          ? <p>Photograph unavailable</p>
          : <img
            key={photo.src}
            src={photo.src}
            alt={photo.alt}
            onError={() => setFailed(true)}
          />}
        <button
          type="button"
          className="welfare-next"
          onClick={() => move(1)}
          aria-label="Next photo"
        >
          <ChevronRight aria-hidden="true" />
        </button>
      </div>
      <div className="welfare-viewer-caption">
        <strong>
          {photo.caption}
        </strong>
      </div>
    </dialog>
  );
}

export default function HumanWelfare() {
  const { data: media } = useMedia('activities');
  const { settings } = useSettings();
  const contact = contactDetails(settings.contact);
  const [preview, setPreview] = useState(null);
  const trigger = useRef(null);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    getHumanWelfare(controller.signal).then(value => {
      if (!controller.signal.aborted) setData(value);
    }).catch(() => {
      if (!controller.signal.aborted) setError('Unable to load page content.');
    });
    return () => controller.abort();
  }, [attempt]);
  usePageMetadata(data
    ? { ...data.metadata, ogImage: data.metadata.ogImage || settings.metadata.ogImage }
    : settings.metadata);
  if (!data && !error) return <PageLoading />;
  if (!data) return (
    <section className="welfare-section welfare-wrap" aria-label="Human Welfare">
      <h1>Human Welfare</h1>
      {error
        ? <>
          <p role="alert">
            {error}
          </p>
          <button
            className="welfare-primary"
            type="button"
            onClick={() => {
              setError('');
              setAttempt(value => value + 1);
            }}
          >Try again</button>
        </>
        : <p role="status">Loading…</p>}
    </section>
  );
  const activities = selectRelatedRecords(media.records, data.related.recordIds).filter(r => import.meta.env.DEV || !r.sample);
  // Admin uploads take priority; otherwise use the selected bundled photograph.
  const photos = [
    ['/images/request-help-intro.jpg', 'Volunteers hand out food packs to families'],
    ['/images/home/human-welfare.jpg', 'A volunteer serves a meal to an elderly man'],
    ['/images/donation-human-support.jpg', 'A volunteer gives a bag of provisions to an elderly woman'],
    ['/images/donation-extra-support.jpg', 'Volunteers talk with a community group']
  ].map(([src, alt], index) => {
    const item = data.photographs['photo' + (index + 1)];
    return item?.src?.startsWith('/uploads/')
      ? { ...item, src: imageUrl(item.src) }
      : { src, alt, caption: 'Representative image' };
  });
  const allPhotos = [
    ...photos,
    ...activities.map(item => ({ src: imageUrl(item.coverImage), alt: item.coverAlt, caption: item.title }))
  ];
  const faqs = data.faq.items.map(({ question, answer }) => [
    question,
    answer.replaceAll('{{phone}}', contact.phone).replaceAll('{{organisation}}', settings.branding.name)
  ]);
  const photo = (index, eager = false) => <WelfarePhoto
    key={allPhotos[index]?.src || index}
    photo={allPhotos[index]}
    eager={eager}
    onOpen={event => {
      trigger.current = event.currentTarget;
      setPreview(index);
    }}
  />;
  return (
    <div className="welfare-page">
      <header className="welfare-banner">
        <img
          src={imageUrl(data.banner.image)}
          alt={data.banner.alt}
          width={1920}
          height={427}
        />
        <div className="welfare-wrap welfare-banner-content">
          <span className="welfare-banner-location">
            <MapPin aria-hidden="true" size={15} />
            {contact.location}
          </span>
          <nav className="welfare-breadcrumb" aria-label="Breadcrumb">
            <Link to="/">Home</Link>
            <ChevronRight aria-hidden="true" size={14} />
            <span>Our Work</span>
            <ChevronRight aria-hidden="true" size={14} />
            <span aria-current="page">Human Welfare &amp; Support</span>
          </nav>
        </div>
      </header>
      <section className="welfare-intro"><div className="welfare-wrap welfare-hero">
<div className="welfare-copy"><p className="welfare-eyebrow"><HandHeart size={16} aria-hidden="true" />Human Welfare and Support</p><h1>Care with dignity <em>for every person.</em></h1><p>We aim to help people in need with food, essential supplies and community support, depending on what is available.</p><ul className="welfare-chips"><li><Utensils size={16} aria-hidden="true" />Food</li><li><Package size={16} aria-hidden="true" />Essentials</li><li><Users size={16} aria-hidden="true" />Community</li></ul><Link className="welfare-btn" to="/request-help">Request Assistance<ArrowUpRight size={18} aria-hidden="true" /></Link></div>
<figure className="welfare-figure"><div className="welfare-frame">{photo(0, true)}</div><figcaption>Representative image</figcaption></figure></div></section>
<section className="welfare-section welfare-tint"><div className="welfare-wrap"><p className="welfare-eyebrow"><Package size={16} aria-hidden="true" />Our areas of support</p><h2>Practical help, offered with respect</h2><div className="welfare-cards"><article>{photo(1)}<div><span className="welfare-icon"><Utensils size={22} aria-hidden="true" /></span><h3>Food assistance</h3><p>Help with meals or food items where resources allow.</p></div></article><article>{photo(2)}<div><span className="welfare-icon"><Package size={22} aria-hidden="true" /></span><h3>Essential supplies</h3><p>Useful items such as clothing and household basics, as available.</p></div></article><article>{photo(3)}<div><span className="welfare-icon"><Users size={22} aria-hidden="true" /></span><h3>Community support</h3><p>Connecting people with volunteers and local resources.</p></div></article></div></div></section>
<section className="welfare-section welfare-dark"><div className="welfare-wrap welfare-flow"><div className="welfare-guide"><p className="welfare-eyebrow"><ClipboardList size={16} aria-hidden="true" />Need assistance?</p><h2>How to request support</h2><p>Your details are for reviewing your request. You will be treated with respect. Support is not guaranteed.</p><Link className="welfare-btn" to="/request-help">Request Assistance<ArrowUpRight size={18} aria-hidden="true" /></Link></div>
<ol className="welfare-steps"><li><span className="welfare-icon"><ClipboardList size={22} aria-hidden="true" /><b>1</b></span><div><h3>Share your needs</h3><p>Tell us what help you need and how to reach you.</p></div></li><li><span className="welfare-icon"><Users size={22} aria-hidden="true" /><b>2</b></span><div><h3>Team review</h3><p>The team looks at your request and available resources.</p></div></li><li><span className="welfare-icon"><MessageCircle size={22} aria-hidden="true" /><b>3</b></span><div><h3>Next steps</h3><p>We discuss available support and what happens next.</p></div></li></ol></div></section>
{activities.length > 0 && <section className="welfare-section"><div className="welfare-wrap"><div className="welfare-head"><div><p className="welfare-eyebrow"><Users size={16} aria-hidden="true" />Community activities</p><h2>Our work in the community</h2></div><Link className="welfare-link" to="/activities">All Activities<ArrowUpRight size={16} /></Link></div>
<div className="welfare-records" data-n={Math.min(activities.length, 3)}>{activities.map((item, i) => <article key={item.slug}>{photo(photos.length + i)}<div><span>{item.category}</span><h3>{item.title}</h3><p>{item.summary}</p><Link className="welfare-link" to={`/activities/${item.slug}`} aria-label={`Explore activity: ${item.title}`}>Explore Activity<ArrowUpRight size={16} /></Link></div></article>)}</div></div></section>}
<section className="welfare-section welfare-warm welfare-last"><div className="welfare-wrap welfare-two"><div className="welfare-side"><p className="welfare-eyebrow"><Heart size={16} aria-hidden="true" />Helpful information</p><h2>Ways to contribute</h2><nav aria-label="Ways to contribute"><Link className="welfare-row" to="/volunteer"><span className="welfare-icon"><Users size={20} aria-hidden="true" /></span><span><strong>Volunteer</strong><small>Share your time</small></span><ArrowUpRight size={18} aria-hidden="true" /></Link><Link className="welfare-row" to="/donate-supplies?category=human"><span className="welfare-icon"><Package size={20} aria-hidden="true" /></span><span><strong>Donate Supplies</strong><small>Give essential items</small></span><ArrowUpRight size={18} aria-hidden="true" /></Link><Link className="welfare-row" to="/donate"><span className="welfare-icon"><Heart size={20} aria-hidden="true" /></span><span><strong>Donate Funds</strong><small>Support the work</small></span><ArrowUpRight size={18} aria-hidden="true" /></Link></nav></div><div><h2>Frequently asked questions</h2>{faqs.map(([q, a], i) => <details key={i}><summary>{q}<ChevronDown size={20} aria-hidden="true" /></summary><p>{a}</p></details>)}</div></div></section>
      {preview !== null && <WelfareViewer
        allPhotos={allPhotos}
        initial={preview}
        trigger={trigger.current}
        onClose={() => setPreview(null)}
      />}
    </div>
  );
}
