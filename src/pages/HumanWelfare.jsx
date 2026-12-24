import PageLoading from '../components/PageLoading';
import { getHumanWelfare } from '../services/humanWelfareService';
import { imageUrl } from '../services/api';
import { useSettings, contactDetails, usePageMetadata } from '../services/settingsService';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, MapPin, ChevronRight, ChevronLeft, ChevronDown, Maximize2, X, HandHeart, ClipboardList, MessageCircle, Utensils, Package, Users, Heart } from 'lucide-react';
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
  const fallbackPhotos = ['/images/request-help-intro.jpg', '/images/home/human-welfare.jpg', '/images/donation-human-support.jpg', '/images/donation-extra-support.jpg'];
  const defaultHighlights = ['Food', 'Essentials', 'Community'];
  const defaultLinkDescriptions = ['Share your time', 'Give essential items', 'Support the work'];
  const photos = ['photo1', 'photo2', 'photo3', 'photo4'].map((key, index) => {
    const item = data.photographs[key];
    return { ...item, src: imageUrl(item.src || fallbackPhotos[index]) };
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
      setPreview({ index, photos: allPhotos });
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
      <section className="welfare-intro">
        <div className="welfare-wrap welfare-hero">
          <div className="welfare-copy">
            <p className="welfare-eyebrow"><HandHeart size={16} aria-hidden="true" />{data.introduction.sectionLabel}</p>
            <h1>{data.introduction.heading}{data.introduction.highlightedText && <> <em>{data.introduction.highlightedText}</em></>}</h1>
            <p>{data.introduction.description}</p>
            <ul className="welfare-chips">
              {[Utensils, Package, Users].map((Icon, index) => (
                <li key={index}><Icon size={16} aria-hidden="true" />{data.introduction.highlights?.[index] ?? defaultHighlights[index]}</li>
              ))}
            </ul>
            <Link className="welfare-btn" to="/request-help">{data.introduction.buttonText}<ArrowUpRight size={18} aria-hidden="true" /></Link>
          </div>
          <figure className="welfare-figure">
            <div className="welfare-frame">{photo(0, true)}</div>
            <figcaption>{data.introduction.caption}</figcaption>
          </figure>
        </div>
      </section>
      <section className="welfare-section welfare-tint">
        <div className="welfare-wrap">
          <p className="welfare-eyebrow"><Package size={16} aria-hidden="true" />{data.assistance.sectionLabel}</p>
          <h2>{data.assistance.heading}</h2>
          <div className="welfare-cards">
            {[Utensils, Package, Users].map((Icon, index) => (
              <article key={index}>{photo(index + 1)}<div>
                <span className="welfare-icon"><Icon size={22} aria-hidden="true" /></span>
                <h3>{data.assistance.cards[index].title}</h3>
                <p>{data.assistance.cards[index].text}</p>
              </div></article>
            ))}
          </div>
        </div>
      </section>
      <section className="welfare-section welfare-dark">
        <div className="welfare-wrap welfare-flow">
          <div className="welfare-guide">
            <p className="welfare-eyebrow"><ClipboardList size={16} aria-hidden="true" />{data.request.sectionLabel}</p>
            <h2>{data.request.heading}</h2>
            <p>{data.request.description}</p>
            <Link className="welfare-btn" to="/request-help">{data.request.buttonText}<ArrowUpRight size={18} aria-hidden="true" /></Link>
          </div>
          <ol className="welfare-steps">
            {[ClipboardList, Users, MessageCircle].map((Icon, index) => (
              <li key={index}><span className="welfare-icon"><Icon size={22} aria-hidden="true" /><b>{index + 1}</b></span><div>
                <h3>{data.request.steps[index].title}</h3><p>{data.request.steps[index].text}</p>
              </div></li>
            ))}
          </ol>
        </div>
      </section>
      {activities.length > 0 && <section className="welfare-section">
        <div className="welfare-wrap">
          <div className="welfare-head"><div>
            <p className="welfare-eyebrow"><Users size={16} aria-hidden="true" />{data.related.sectionLabel}</p>
            <h2>{data.related.heading}</h2>
          </div><Link className="welfare-link" to="/activities">{data.related.buttonText}<ArrowUpRight size={16} /></Link></div>
          <div className="welfare-records" data-n={Math.min(activities.length, 3)}>
            {activities.map((item, i) => <article key={item.slug}>{photo(photos.length + i)}<div>
              <span>{item.category}</span><h3>{item.title}</h3><p>{item.summary}</p>
              <Link className="welfare-link" to={`/activities/${item.slug}`} aria-label={`${data.related.cardButtonText}: ${item.title}`}>{data.related.cardButtonText}<ArrowUpRight size={16} /></Link>
            </div></article>)}
          </div>
        </div>
      </section>}
      <section className="welfare-section welfare-warm welfare-last">
        <div className="welfare-wrap welfare-two">
          <div className="welfare-side">
            <p className="welfare-eyebrow"><Heart size={16} aria-hidden="true" />{data.giving.sectionLabel}</p>
            <h2>{data.giving.heading}</h2>
            <nav aria-label="Ways to contribute">
              {[
                [Users, '/volunteer', data.giving.buttonText2],
                [Package, '/donate-supplies?category=human', data.giving.buttonText],
                [Heart, '/donate', data.giving.fundButtonText ?? 'Donate Funds']
              ].map(([Icon, href, label], index) => (
                <Link key={href} className="welfare-row" to={href}>
                  <span className="welfare-icon"><Icon size={20} aria-hidden="true" /></span>
                  <span><strong>{label}</strong><small>{data.giving.linkDescriptions?.[index] ?? defaultLinkDescriptions[index]}</small></span>
                  <ArrowUpRight size={18} aria-hidden="true" />
                </Link>
              ))}
            </nav>
          </div>
          {faqs.length > 0 && <div>
            <h2>{data.faq.heading}</h2>
            {faqs.map(([q, a], i) => <details key={i}><summary>{q}<ChevronDown size={20} aria-hidden="true" /></summary><p>{a}</p></details>)}
          </div>}
        </div>
      </section>
      {preview !== null && <WelfareViewer
        allPhotos={preview.photos}
        initial={preview.index}
        trigger={trigger.current}
        onClose={() => setPreview(null)}
      />}
    </div>
  );
}
