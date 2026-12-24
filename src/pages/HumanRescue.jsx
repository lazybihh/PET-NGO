import PageLoading from '../components/PageLoading';
import { getHumanRescue } from '../services/humanRescueService';
import { imageUrl } from '../services/api';
import { useSettings, contactDetails, usePageMetadata } from '../services/settingsService';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, MapPin, ChevronRight, ChevronLeft, ChevronDown, Maximize2, X, HandHeart, PhoneCall, ShieldCheck, HeartPulse, Sprout, ClipboardCheck, Package, Users, Heart } from 'lucide-react';
import { useMedia } from '../services/mediaService';
import { selectRelatedRecords } from '../data/mediaData';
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
          : <img key={photo.src} src={photo.src} alt={photo.alt} onError={() => setFailed(true)} />}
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
  const activities = selectRelatedRecords(media.records, data.related.recordIds).filter(r => import.meta.env.DEV || !r.sample);
  const fallbackPhotos = ['/images/report-human.jpg', '/images/home-human-rescue.jpg', '/images/human-rescue-care.jpg', '/images/human-rescue-support.jpg'];
  const defaultGuidance = [
    { title: 'Stay safe', text: 'Do not put yourself in danger. Leave medical care to professionals.' },
    { title: 'Privacy and dignity', text: 'Ask before helping or photographing, and share details only with those who need them.' }
  ];
  const photos = ['photo1', 'photo2', 'photo3', 'photo4'].map((key, index) => {
    const item = data.photographs[key];
    return { ...item, src: imageUrl(item.src || fallbackPhotos[index]) };
  });
  const allPhotos = [
    ...photos,
    ...activities.map(item => ({ src: imageUrl(item.coverImage), alt: item.coverAlt, caption: item.title }))
  ];
  const faqs = data.faq.items.map(({ question, answer }) => [question, answer]);
  const photo = (index, eager = false) => <RescuePhoto
    key={allPhotos[index]?.src || index}
    photo={allPhotos[index]}
    eager={eager}
    onOpen={event => {
      trigger.current = event.currentTarget;
      setPreview({ index, photos: allPhotos });
    }}
  />;
  return (
    <div className="human-rescue-page">
      <header className="human-rescue-banner">
        <img
          src={imageUrl(data.banner.image || '/images/banner-share.jpg')}
          alt={data.banner.alt}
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
      <section className="human-rescue-intro">
        <div className="human-rescue-wrap human-rescue-hero">
          <aside className="human-rescue-alert" aria-label="Emergency guidance">
            <PhoneCall size={24} aria-hidden="true" />
            <p><strong>Immediate danger or medical emergency? Call 112 first.</strong> Do not wait for our reply. We are not a substitute for emergency or medical services.</p>
            <a href="tel:112">Call 112</a>
          </aside>
          <div className="human-rescue-copy">
            <p className="human-rescue-eyebrow"><HandHeart size={16} aria-hidden="true" />{data.introduction.sectionLabel}</p>
            <h1>{data.introduction.heading} <em>{data.introduction.highlightedText}</em></h1>
            <p>{data.introduction.description}</p>
            <Link className="human-rescue-btn" to="/report-human">{data.introduction.buttonText}<ArrowUpRight size={18} aria-hidden="true" /></Link>
          </div>
          <figure className="human-rescue-figure">
            <div className="human-rescue-frame">{photo(0, true)}</div>
            <figcaption>{data.introduction.caption}</figcaption>
          </figure>
        </div>
      </section>
      <section className="human-rescue-section human-rescue-tint">
        <div className="human-rescue-wrap">
          <p className="human-rescue-eyebrow"><Sprout size={16} aria-hidden="true" />{data.approach.sectionLabel}</p>
          <h2>{data.approach.heading}</h2>
          <div className="human-rescue-cards">
            {[MapPin, HeartPulse, Users].map((Icon, index) => (
              <article key={index}>{photo(index + 1)}<div>
                <span className="human-rescue-icon"><Icon size={22} aria-hidden="true" /></span>
                <h3>{data.approach.cards[index].title}</h3><p>{data.approach.cards[index].text}</p>
              </div></article>
            ))}
          </div>
        </div>
      </section>
      <section className="human-rescue-section human-rescue-dark">
        <div className="human-rescue-wrap human-rescue-flow">
          <div className="human-rescue-guide">
            <p className="human-rescue-eyebrow"><ClipboardCheck size={16} aria-hidden="true" />{data.journey.sectionLabel}</p>
            <h2>{data.journey.heading}</h2>
            <ul>
              {[ShieldCheck, Heart].map((Icon, index) => (
                <li key={index}><span className="human-rescue-icon"><Icon size={20} aria-hidden="true" /></span><div>
                  <h3>{data.awareness.guidance?.[index]?.title ?? defaultGuidance[index].title}</h3><p>{data.awareness.guidance?.[index]?.text ?? defaultGuidance[index].text}</p>
                </div></li>
              ))}
            </ul>
          </div>
          <ol className="human-rescue-steps">
            {[PhoneCall, MapPin, Users, Sprout].map((Icon, index) => (
              <li key={index}><span className="human-rescue-icon"><Icon size={22} aria-hidden="true" /><b>{index + 1}</b></span><div>
                <h3>{data.journey.steps[index].title}</h3><p>{data.journey.steps[index].text}</p>
              </div></li>
            ))}
          </ol>
        </div>
      </section>
      {activities.length > 0 && <section className="human-rescue-section">
        <div className="human-rescue-wrap">
          <div className="human-rescue-head"><div>
            <p className="human-rescue-eyebrow"><Users size={16} aria-hidden="true" />{data.related.sectionLabel}</p>
            <h2>{data.related.heading}</h2>
          </div><Link className="human-rescue-link" to="/activities">{data.related.buttonText}<ArrowUpRight size={16} /></Link></div>
          <div className="human-rescue-records" data-n={activities.length}>
            {activities.map((item, index) => <article key={item.slug}>{photo(photos.length + index)}<div>
              <span>{item.category}</span><h3>{item.title}</h3><p>{item.summary}</p>
              <Link className="human-rescue-link" to={`/activities/${item.slug}`} aria-label={`${data.related.cardButtonText}: ${item.title}`}>{data.related.cardButtonText}<ArrowUpRight size={16} /></Link>
            </div></article>)}
          </div>
        </div>
      </section>}
      <section className="human-rescue-section">
        <div className="human-rescue-wrap">
          <p className="human-rescue-eyebrow"><Heart size={16} aria-hidden="true" />{data.involvement.sectionLabel}</p>
          <h2>{data.involvement.heading}</h2>
          <div className="human-rescue-ways">
            {[[Users, '/volunteer'], [Package, '/donate-supplies?category=human'], [Heart, '/donate']].map(([Icon, href], index) => (
              <Link to={href} key={href}>
                <span className="human-rescue-icon"><Icon size={24} aria-hidden="true" /></span>
                <div><h3>{data.involvement.cards[index].title}</h3><p>{data.involvement.cards[index].text}</p></div>
                <ArrowUpRight size={20} aria-hidden="true" />
              </Link>
            ))}
          </div>
        </div>
      </section>
      <section className="human-rescue-section human-rescue-warm human-rescue-last">
        <div className="human-rescue-wrap human-rescue-two">
          <div className="human-rescue-side">
            <p className="human-rescue-eyebrow"><ShieldCheck size={16} aria-hidden="true" />{data.faq.sectionLabel}</p>
            <h2>{data.faq.heading}</h2><p>{data.faq.description ?? 'Still unsure what to share or what happens next? Our team can help.'}</p>
            <Link className="human-rescue-row" to="/contact">{data.faq.buttonText ?? 'Contact Our Team'}<ArrowUpRight size={18} aria-hidden="true" /></Link>
          </div>
          <div>{faqs.map(([q, a], i) => <details key={i}><summary>{q}<ChevronDown size={20} aria-hidden="true" /></summary><p>{a}</p></details>)}</div>
        </div>
      </section>
      {preview !== null && <RescueViewer
        allPhotos={preview.photos}
        initial={preview.index}
        trigger={trigger.current}
        onClose={() => setPreview(null)}
      />}
    </div>
  );
}
