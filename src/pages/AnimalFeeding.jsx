import MobileParagraph from '../components/MobileParagraph';
import PageLoading from '../components/PageLoading';
import { getAnimalFeeding } from '../services/animalFeedingService';
import { imageUrl } from '../services/api';
import { useSettings, contactDetails, usePageMetadata } from '../services/settingsService';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, PawPrint, MapPin, ChevronRight, ChevronLeft, ChevronDown, Maximize2, X, Utensils, Droplets, HeartPulse, ShieldCheck, Sparkles, Users, Sun, CloudRain, Snowflake, Package, HandHeart } from 'lucide-react';
import { useMedia } from '../services/mediaService';
import { selectRelatedRecords } from '../data/mediaData';
import './AnimalFeeding.css';








function FeedingPhoto({ photo, onOpen, eager = false }) {
  const [failed, setFailed] = useState(false);
  if (failed || !photo?.src) return (
    <div className="feeding-photo feeding-photo-fallback">Photograph unavailable</div>
  );
  return (
    <button
      type="button"
      className="feeding-photo"
      onClick={onOpen}
      aria-label={`View photo: ${photo.alt}`}
    >
      <img
        src={photo.src}
        alt={photo.alt}
        loading={eager ? 'eager' : 'lazy'}
        onError={() => setFailed(true)}
      />
      <span className="feeding-photo-label"><Maximize2 size={13} aria-hidden="true" /> View photo</span>
    </button>
  );
}

function FeedingViewer({ initial, onClose, trigger, allPhotos }) {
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
      className="feeding-viewer"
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
      <div className="feeding-viewer-top">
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
        className="feeding-viewer-stage"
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
          className="feeding-prev"
          onClick={() => move(-1)}
          aria-label="Previous photo"
        >
          <ChevronLeft />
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
          className="feeding-next"
          onClick={() => move(1)}
          aria-label="Next photo"
        >
          <ChevronRight />
        </button>
      </div>
      <div className="feeding-viewer-caption">
        <strong>
          {photo.caption}
        </strong>
      </div>
    </dialog>
  );
}

export default function AnimalFeeding() {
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
    getAnimalFeeding(controller.signal).then(value => {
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
    <section className="feeding-section feeding-wrap" aria-label="Animal Feeding">
      <h1>Animal Feeding</h1>
      {error
        ? <>
          <p role="alert">
            {error}
          </p>
          <button
            className="feeding-primary"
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
  const benefits = [
    [Utensils, data.benefits.cards[0].title, data.benefits.cards[0].text],
    [Droplets, data.benefits.cards[1].title, data.benefits.cards[1].text],
    [HeartPulse, data.benefits.cards[2].title, data.benefits.cards[2].text]
  ];
  const principles = [
    [ShieldCheck, data.responsible.cards[0].title, data.responsible.cards[0].text],
    [Sparkles, data.responsible.cards[1].title, data.responsible.cards[1].text],
    [Users, data.responsible.cards[2].title, data.responsible.cards[2].text],
    [MapPin, data.responsible.cards[3].title, data.responsible.cards[3].text]
  ];
  const seasons = [
    [Sun, data.seasonal.cards[0].title, data.seasonal.cards[0].text],
    [CloudRain, data.seasonal.cards[1].title, data.seasonal.cards[1].text],
    [Snowflake, data.seasonal.cards[2].title, data.seasonal.cards[2].text]
  ];
  const ways = [
    [Package, data.involvement.cards[0].title, data.involvement.cards[0].text, '/donate-supplies?category=animal'],
    [Users, data.involvement.cards[1].title, data.involvement.cards[1].text, '/volunteer'],
    [HandHeart, data.involvement.cards[2].title, data.involvement.cards[2].text, '/donate']
  ];
  const faqs = data.faq.items.map(({ question, answer }) => [question, answer]);
  const photo = (index, eager = false) => <FeedingPhoto
    key={allPhotos[index]?.src || index}
    photo={allPhotos[index]}
    eager={eager}
    onOpen={event => {
      trigger.current = event.currentTarget;
      setPreview(index);
    }}
  />;
  return (
    <div className="feeding-page">
      <header className="feeding-banner">
        <img
          src={imageUrl(data.banner.image)}
          alt={data.banner.alt}
          width={1920}
          height={427}
        />
        <div className="feeding-wrap feeding-banner-content">
          <span className="feeding-banner-location">
            <MapPin size={15} />
            {contact.location}
          </span>
          <nav className="feeding-breadcrumb" aria-label="Breadcrumb">
            <Link to="/">Home</Link>
            <ChevronRight size={14} />
            <span>Our Work</span>
            <ChevronRight size={14} />
            <span aria-current="page">Animal Feeding</span>
          </nav>
        </div>
      </header>
      <section className="feeding-hero">
        <div className="feeding-wrap feeding-hero-grid">
          <figure className="feeding-hero-figure">
            {photo(0, true)}
            <figcaption>
              <PawPrint size={17} />
              {data.introduction.caption}
            </figcaption>
          </figure>
          <div className="feeding-hero-copy">
            <div className="feeding-eyebrow">
              <PawPrint size={19} />
              {data.introduction.sectionLabel}
            </div>
            <h1>
              {data.introduction.heading}
              <br />
              {data.introduction.heading2}
            </h1>
            <div className="feeding-gold-rule" />
            <MobileParagraph>
              {data.introduction.description}
            </MobileParagraph>
            <MobileParagraph>
              {data.introduction.description2}
            </MobileParagraph>
            <Link className="feeding-primary" to="/donate-supplies?category=animal">
              {data.introduction.buttonText}
              <ArrowUpRight size={20} />
            </Link>
          </div>
        </div>
      </section>
      <section className="feeding-section feeding-wrap">
        <div className="feeding-eyebrow">
          {data.benefits.sectionLabel}
        </div>
        <h2>
          {data.benefits.heading}
        </h2>
        <div className="feeding-benefits">
          {benefits.map(([Icon, title, text]) => <article key={title}>
            <span className="feeding-round">
              <Icon size={28} />
            </span>
            <h3>
              {title}
            </h3>
            <MobileParagraph>
              {text}
            </MobileParagraph>
          </article>)}
        </div>
      </section>
      <section className="feeding-essentials">
        <div className="feeding-wrap">
          <div className="feeding-eyebrow">
            {data.essentials.sectionLabel}
          </div>
          <h2>
            {data.essentials.heading}
          </h2>
          <MobileParagraph className="feeding-essentials-intro">
            {data.essentials.description}
          </MobileParagraph>
          <div className="feeding-pair">
            {[
              [1, Utensils, data.essentials.cards[0].title, data.essentials.cards[0].text],
              [2, Droplets, data.essentials.cards[1].title, data.essentials.cards[1].text],
              [4, HeartPulse, data.essentials.cards[2].title, data.essentials.cards[2].text]
            ].map(([i, Icon, title, text], index) => <article key={i}>
              {photo(i)}
              <div className="feeding-care-body">
                <div className="feeding-care-top">
                  <span className="feeding-care-icon">
                    <Icon size={25} aria-hidden="true" />
                  </span>
                  <span className="feeding-care-number" aria-hidden="true">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                </div>
                <h3>
                  {title}
                </h3>
                <MobileParagraph>
                  {text}
                </MobileParagraph>
                <span className="feeding-care-rule" aria-hidden="true" />
              </div>
            </article>)}
          </div>
        </div>
      </section>
      <section className="feeding-responsible">
        <div className="feeding-wrap">
          <div className="feeding-eyebrow">
            {data.responsible.sectionLabel}
          </div>
          <h2>
            {data.responsible.heading}
          </h2>
          <div className="feeding-principles">
            {principles.map(([Icon, title, text]) => <article key={title}>
              <Icon size={30} />
              <div>
                <h3>
                  {title}
                </h3>
                <MobileParagraph>
                  {text}
                </MobileParagraph>
              </div>
            </article>)}
          </div>
        </div>
      </section>
      <section className="feeding-section feeding-wrap feeding-season">
        <figure>
          {photo(3)}
          <figcaption>
            {data.seasonal.caption}
          </figcaption>
        </figure>
        <div>
          <div className="feeding-eyebrow">
            {data.seasonal.sectionLabel}
          </div>
          <h2>
            {data.seasonal.heading}
          </h2>
          <div className="feeding-season-list">
            {seasons.map(([Icon, title, text]) => <article key={title}>
              <Icon size={27} />
              <div>
                <h3>
                  {title}
                </h3>
                <MobileParagraph>
                  {text}
                </MobileParagraph>
              </div>
            </article>)}
          </div>
        </div>
      </section>
      <section className="feeding-support">
        <div className="feeding-wrap">
          <div className="feeding-eyebrow">
            {data.involvement.sectionLabel}
          </div>
          <h2>
            {data.involvement.heading}
          </h2>
          <div className="feeding-actions">
            {ways.map(([Icon, title, text, link]) => <Link key={link} to={link}>
              <span className="feeding-round">
                <Icon size={26} />
              </span>
              <div>
                <h3>
                  {title}
                </h3>
                <MobileParagraph>
                  {text}
                </MobileParagraph>
              </div>
              <ArrowUpRight size={22} />
            </Link>)}
          </div>
        </div>
      </section>
      {activities.length > 0 && <section className="feeding-section feeding-wrap">
        <div className="feeding-section-head">
          <div>
            <div className="feeding-eyebrow">
              {data.related.sectionLabel}
            </div>
            <h2>
              {activities.every(entry => entry.sample) ? 'Examples of feeding initiatives.' : data.related.heading}
            </h2>
          </div>
          <Link className="feeding-text-link" to="/activities">
            {data.related.buttonText}
            <ArrowUpRight size={18} />
          </Link>
        </div>
        <div className="feeding-activities">
          {activities.map((item, index) => <article key={item.slug}>
            {photo(photos.length + index)}
            <div>
              <span className="feeding-story-meta">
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
              <Link className="feeding-primary feeding-activity-button" to={`/activities/${item.slug}`}>
                {data.related.cardButtonText}
                <ArrowUpRight size={18} />
              </Link>
            </div>
          </article>)}
        </div>
      </section>}
      <section className="feeding-faq">
        <div className="feeding-wrap">
          <div className="feeding-eyebrow">
            {data.faq.sectionLabel}
          </div>
          <h2>
            {data.faq.heading}
          </h2>
          <div className="public-faq-grid">
            {faqs.map(([q, a], i) => <details key={i}>
              <summary>
                {q}
                <ChevronDown size={21} aria-hidden="true" />
              </summary>
              <MobileParagraph>
                {a}
              </MobileParagraph>
            </details>)}
          </div>
        </div>
      </section>
      {preview !== null && <FeedingViewer
        allPhotos={allPhotos}
        initial={preview}
        trigger={trigger.current}
        onClose={() => setPreview(null)}
      />}
    </div>
  );
}
