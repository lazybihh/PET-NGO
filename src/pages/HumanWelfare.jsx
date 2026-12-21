import MobileParagraph from '../components/MobileParagraph';
import PageLoading from '../components/PageLoading';
import { getHumanWelfare } from '../services/humanWelfareService';
import { imageUrl } from '../services/api';
import { useSettings, contactDetails, usePageMetadata } from '../services/settingsService';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, ArrowDown, MapPin, ChevronRight, ChevronLeft, ChevronDown, Maximize2, X, Utensils, Package, Users, HandHeart, ShieldCheck, Heart, Shirt, Home, ClipboardList, MessageCircle } from 'lucide-react';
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
  const activities = selectRelatedRecords(media.records, data.related.recordIds);
  const photos = [
    data.photographs.photo1,
    data.photographs.photo2,
    data.photographs.photo3,
    data.photographs.photo4,
    data.photographs.photo5
  ].map(item => ({ ...item, src: imageUrl(item.src) }));
  const allPhotos = [
    ...photos,
    ...activities.map(item => ({ src: imageUrl(item.coverImage), alt: item.coverAlt, caption: item.title }))
  ];
  const areas = [
    [1, Utensils, data.assistance.cards[0].title, data.assistance.cards[0].text],
    [2, Package, data.assistance.cards[1].title, data.assistance.cards[1].text],
    [3, Users, data.assistance.cards[2].title, data.assistance.cards[2].text]
  ];
  const values = [
    [ShieldCheck, data.dignity.cards[0].title, data.dignity.cards[0].text],
    [Heart, data.dignity.cards[1].title, data.dignity.cards[1].text],
    [Users, data.dignity.cards[2].title, data.dignity.cards[2].text]
  ];
  const steps = [
    [ClipboardList, data.request.steps[0].title, data.request.steps[0].text],
    [Users, data.request.steps[1].title, data.request.steps[1].text],
    [MessageCircle, data.request.steps[2].title, data.request.steps[2].text]
  ];
  const supplies = [
    [Package, data.giving.supplies[0].title],
    [Shirt, data.giving.supplies[1].title],
    [Home, data.giving.supplies[2].title],
    [HandHeart, data.giving.supplies[3].title]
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
            <span aria-current="page">Human Welfare</span>
          </nav>
        </div>
      </header>
      <section className="welfare-hero">
        <div className="welfare-wrap welfare-hero-grid">
          <div className="welfare-hero-copy">
            <div className="welfare-eyebrow">
              <HandHeart aria-hidden="true" size={19} />
              {data.introduction.sectionLabel}
            </div>
            <h1>
              {data.introduction.heading}
            </h1>
            <div className="welfare-gold-rule" />
            <MobileParagraph>
              {data.introduction.description}
            </MobileParagraph>
            <MobileParagraph>
              {data.introduction.description2}
            </MobileParagraph>
            <div className="welfare-buttons">
              <a className="welfare-primary" href="#welfare-support-areas">
                {data.introduction.buttonText}
                <ArrowDown aria-hidden="true" size={20} />
              </a>
              <Link className="welfare-primary welfare-outline" to="/donate-supplies?category=human">
                {data.giving.buttonText}
                <ArrowUpRight aria-hidden="true" size={18} />
              </Link>
            </div>
          </div>
          <figure className="welfare-hero-figure">
            {photo(0, true)}
            <figcaption>
              <HandHeart aria-hidden="true" size={17} />
              {data.introduction.caption}
            </figcaption>
          </figure>
        </div>
      </section>
      <section className="welfare-essentials" id="welfare-support-areas">
        <div className="welfare-wrap">
          <div className="welfare-area-heading">
            <div>
              <div className="welfare-eyebrow">
                {data.assistance.sectionLabel}
              </div>
              <h2>
                {data.assistance.heading}
              </h2>
            </div>
            <MobileParagraph>
              {data.assistance.description}
            </MobileParagraph>
          </div>
          <div className="welfare-pair">
            {areas.map(([i, Icon, title, text], index) => <article key={i}>
              {photo(i)}
              <div className="welfare-care-body">
                <div className="welfare-care-top">
                  <span className="welfare-care-icon">
                    <Icon aria-hidden="true" size={25} />
                  </span>
                  <span className="welfare-care-number">0{index + 1}</span>
                </div>
                <h3>
                  {title}
                </h3>
                <MobileParagraph>
                  {text}
                </MobileParagraph>
                <span className="welfare-care-rule" />
              </div>
            </article>)}
          </div>
        </div>
      </section>
      <section className="welfare-dignity">
        <div className="welfare-wrap welfare-dignity-grid">
          <div className="welfare-dignity-copy">
            <HandHeart aria-hidden="true" size={54} />
            <div>
              <div className="welfare-eyebrow">
                {data.dignity.sectionLabel}
              </div>
              <h2>
                {data.dignity.heading}
              </h2>
              <MobileParagraph>
                {data.dignity.description}
              </MobileParagraph>
            </div>
          </div>
          <div className="welfare-values">
            {values.map(([Icon, title, text]) => <article key={title}>
              <Icon aria-hidden="true" size={32} />
              <h3>
                {title}
              </h3>
              <MobileParagraph>
                {text}
              </MobileParagraph>
            </article>)}
          </div>
        </div>
      </section>
      <section className="welfare-section welfare-wrap">
        <div className="welfare-request">
          <div>
            <div className="welfare-eyebrow">
              {data.request.sectionLabel}
            </div>
            <h2>
              {data.request.heading}
            </h2>
            <MobileParagraph>
              {data.request.description}
            </MobileParagraph>
            <Link className="welfare-primary" to="/request-help">
              {data.request.buttonText}
              <ArrowUpRight aria-hidden="true" size={20} />
            </Link>
          </div>
          <div className="welfare-steps">
            {steps.map(([Icon, title, text], i) => <article key={title}>
              <span className="welfare-round">
                <Icon aria-hidden="true" size={25} />
              </span>
              <span className="welfare-care-number">0{i + 1}</span>
              <h3>
                {title}
              </h3>
              <MobileParagraph>
                {text}
              </MobileParagraph>
            </article>)}
          </div>
        </div>
      </section>
      <section className="welfare-giving">
        <div className="welfare-wrap welfare-giving-grid">
          <figure>
            {photo(4)}
          </figure>
          <div>
            <div className="welfare-eyebrow">
              {data.giving.sectionLabel}
            </div>
            <h2>
              {data.giving.heading}
            </h2>
            <MobileParagraph>
              {data.giving.description}
            </MobileParagraph>
            <ul className="welfare-supplies">
              {supplies.map(([Icon, title]) => <li key={title}>
                <span className="welfare-round">
                  <Icon aria-hidden="true" size={22} />
                </span>
                {title}
              </li>)}
            </ul>
            <div className="welfare-buttons">
              <Link className="welfare-primary welfare-outline" to="/volunteer">
                {data.giving.buttonText2}
                <ArrowUpRight aria-hidden="true" size={18} />
              </Link>
            </div>
          </div>
        </div>
      </section>
      {activities.length > 0 && <section className="welfare-section welfare-wrap">
        <div className="welfare-section-head">
          <div>
            <div className="welfare-eyebrow">
              {data.related.sectionLabel}
            </div>
            <h2>
              {activities.every(entry => entry.sample) ? 'Examples of community support.' : data.related.heading}
            </h2>
          </div>
          <Link className="welfare-text-link" to="/activities">
            {data.related.buttonText}
            <ArrowUpRight aria-hidden="true" size={18} />
          </Link>
        </div>
        <div className="welfare-activities">
          {activities.map((item, index) => <article key={item.slug}>
            {photo(photos.length + index)}
            <div>
              <span className="welfare-story-meta">
                {item.category}
                {item.sample && activities.some(other => !other.sample) && ' · Example'}
              </span>
              <h3>
                <Link to={`/activities/${item.slug}`}>
                  {item.title}
                </Link>
              </h3>
              <MobileParagraph>
                {item.summary}
              </MobileParagraph>
              <Link className="welfare-primary welfare-activity-button" to={`/activities/${item.slug}`}>
                {data.related.cardButtonText}
                <ArrowUpRight aria-hidden="true" size={18} />
              </Link>
            </div>
          </article>)}
        </div>
      </section>}
      <section className="welfare-faq">
        <div className="welfare-wrap">
          <div className="welfare-eyebrow">
            {data.faq.sectionLabel}
          </div>
          <h2>
            {data.faq.heading}
          </h2>
          <div className="public-faq-grid">
            {faqs.map(([q, a], i) => <details key={i}>
              <summary>
                {q}
                <ChevronDown aria-hidden="true" size={21} />
              </summary>
              <MobileParagraph>
                {a}
              </MobileParagraph>
            </details>)}
          </div>
        </div>
      </section>
      {preview !== null && <WelfareViewer
        allPhotos={allPhotos}
        initial={preview}
        trigger={trigger.current}
        onClose={() => setPreview(null)}
      />}
    </div>
  );
}
