import MobileParagraph from '../components/MobileParagraph';
import PageLoading from '../components/PageLoading';
import { getAnimalRescue } from '../services/animalRescueService';
import { imageUrl } from '../services/api';
import { useSettings, contactDetails, usePageMetadata } from '../services/settingsService';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, PawPrint, PhoneCall, ShieldCheck, HeartPulse, Sprout, MapPin, ClipboardCheck, HandHeart, Package, Heart, Maximize2, X, ChevronLeft, ChevronRight, ChevronDown } from 'lucide-react';
import { useMedia } from '../services/mediaService';
import { selectRelatedRecords } from '../data/mediaData';
import './AnimalRescue.css';








function RescuePhoto({ photo, onOpen, eager = false }) {
  const [failed, setFailed] = useState(false);
  if (failed || !photo?.src) return (
    <div className="rescue-photo rescue-photo-fallback">Photograph unavailable</div>
  );
  return (
    <button
      type="button"
      className="rescue-photo"
      onClick={onOpen}
      aria-label={`View photo: ${photo.alt}`}
    >
      <img
        src={photo.src}
        alt={photo.alt}
        loading={eager ? 'eager' : 'lazy'}
        onError={() => setFailed(true)}
      />
      <span className="rescue-photo-label"><Maximize2 size={13} aria-hidden="true" /> View photo</span>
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
      className="rescue-viewer"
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
      <div className="rescue-viewer-top">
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
        className="rescue-viewer-stage"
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
          className="rescue-prev"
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
          className="rescue-next"
          onClick={() => move(1)}
          aria-label="Next photo"
        >
          <ChevronRight />
        </button>
      </div>
      <div className="rescue-viewer-caption">
        <strong>
          {photo.caption}
        </strong>
      </div>
    </dialog>
  );
}

export default function AnimalRescue() {
  const { data: media } = useMedia('stories');
  const { settings } = useSettings();
  const contact = contactDetails(settings.contact);
  const [preview, setPreview] = useState(null);
  const trigger = useRef(null);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    getAnimalRescue(controller.signal).then(value => {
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
    <section className="rescue-section rescue-wrap" aria-label="Animal Rescue & Care">
      <h1>Animal Rescue &amp; Care</h1>
      {error
        ? <>
          <p role="alert">
            {error}
          </p>
          <button
            className="rescue-primary"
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
  const stories = selectRelatedRecords(media.records, data.related.recordIds);
  const photos = [
    data.photographs.photo1,
    data.photographs.photo2,
    data.photographs.photo3,
    data.photographs.photo4,
    data.photographs.photo5
  ].map(item => ({ ...item, src: imageUrl(item.src) }));
  const allPhotos = [
    ...photos,
    ...stories.map(item => ({ src: imageUrl(item.coverImage), alt: item.coverAlt, caption: item.title }))
  ];
  const programmes = [
    { icon: ShieldCheck, title: data.approach.cards[0].title, text: data.approach.cards[0].text },
    { icon: HeartPulse, title: data.approach.cards[1].title, text: data.approach.cards[1].text },
    { icon: Sprout, title: data.approach.cards[2].title, text: data.approach.cards[2].text }
  ];
  const steps = [
    { icon: MapPin, title: data.journey.steps[0].title, text: data.journey.steps[0].text },
    { icon: ClipboardCheck, title: data.journey.steps[1].title, text: data.journey.steps[1].text },
    { icon: HeartPulse, title: data.journey.steps[2].title, text: data.journey.steps[2].text },
    { icon: Sprout, title: data.journey.steps[3].title, text: data.journey.steps[3].text }
  ];
  const ways = [
    {
      icon: HandHeart,
      title: data.involvement.cards[0].title,
      text: data.involvement.cards[0].text,
      link: '/volunteer',
      action: data.involvement.cards[0].action
    },
    {
      icon: Package,
      title: data.involvement.cards[1].title,
      text: data.involvement.cards[1].text,
      link: '/donate-supplies?category=animal',
      action: data.involvement.cards[1].action
    },
    {
      icon: Heart,
      title: data.involvement.cards[2].title,
      text: data.involvement.cards[2].text,
      link: '/donate',
      action: data.involvement.cards[2].action
    }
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
    <div className="rescue-page">
      <header className="rescue-banner">
        <img
          src={imageUrl(data.banner.image)}
          alt={data.banner.alt}
          width={1920}
          height={427}
        />
        <div className="rescue-wrap rescue-banner-content">
          <span className="rescue-banner-location">
            <MapPin size={15} aria-hidden="true" />
            {contact.location}
          </span>
          <nav className="rescue-breadcrumb" aria-label="Breadcrumb">
            <Link to="/">Home</Link>
            <ChevronRight size={14} aria-hidden="true" />
            <span>Our Work</span>
            <ChevronRight size={14} aria-hidden="true" />
            <span aria-current="page">Animal Rescue &amp; Care</span>
          </nav>
        </div>
      </header>
      <section className="rescue-hero">
        <div className="rescue-wrap">
          <div className="rescue-hero-grid">
            <div className="rescue-hero-copy">
              <div className="rescue-eyebrow">
                <PawPrint size={19} aria-hidden="true" />
                {data.introduction.sectionLabel}
              </div>
              <h1>
                {data.introduction.heading}
                <span>
                  {data.introduction.highlightedText}
                </span>
              </h1>
              <div className="rescue-gold-rule" aria-hidden="true" />
              <MobileParagraph>
                {data.introduction.description}
              </MobileParagraph>
              <Link className="rescue-primary" to="/report-animal">
                {data.introduction.buttonText}
                <ArrowUpRight size={20} aria-hidden="true" />
              </Link>
            </div>
            <figure className="rescue-hero-figure">
              {photo(0, true)}
              <figcaption>
                <PawPrint size={17} aria-hidden="true" />
                {data.introduction.caption}
              </figcaption>
            </figure>
          </div>
          <div className="rescue-assistance">
            <span className="rescue-assistance-icon">
              <PhoneCall size={27} aria-hidden="true" />
            </span>
            <div>
              <h2>
                {data.emergency.heading}
              </h2>
              <MobileParagraph>
                {data.emergency.description}
              </MobileParagraph>
            </div>
            <a href={contact.phoneLink}>
              <span>
                {contact.phone}
              </span>
              <ArrowUpRight size={18} aria-hidden="true" />
            </a>
          </div>
        </div>
      </section>

      <section className="rescue-section rescue-wrap rescue-approach">
        <div className="rescue-section-head">
          <div>
            <div className="rescue-eyebrow">
              {data.approach.sectionLabel}
            </div>
            <h2>
              {data.approach.heading}
            </h2>
          </div>
          <MobileParagraph>
            {data.approach.description}
          </MobileParagraph>
        </div>
        <div className="rescue-programmes">
          {programmes.map((item, i) => <article key={i}>
            {photo(i + 1)}
            <div className="rescue-programme-body">
              <div className="rescue-programme-heading">
                <span className="rescue-programme-icon">
                  <item.icon size={25} aria-hidden="true" />
                </span>
                <span className="rescue-programme-number" aria-hidden="true">0{i + 1}</span>
              </div>
              <h3>
                {item.title}
              </h3>
              <MobileParagraph>
                {item.text}
              </MobileParagraph>
              <span className="rescue-programme-rule" aria-hidden="true" />
            </div>
          </article>)}
        </div>
      </section>

      <section className="rescue-journey">
        <div className="rescue-wrap">
          <div className="rescue-section-head rescue-journey-head">
            <div>
              <div className="rescue-eyebrow">
                {data.journey.sectionLabel}
              </div>
              <h2>
                {data.journey.heading}
              </h2>
            </div>
            <MobileParagraph className="rescue-journey-intro">
              {data.journey.description}
            </MobileParagraph>
          </div>
          <ol className="rescue-steps">
            {steps.map((step, i) => <li key={i}>
              <div className="rescue-step-top">
                <span className="rescue-step-icon">
                  <step.icon size={28} aria-hidden="true" />
                </span>
                <span className="rescue-step-number" aria-hidden="true">0{i + 1}</span>
              </div>
              <h3>
                {step.title}
              </h3>
              <MobileParagraph>
                {step.text}
              </MobileParagraph>
            </li>)}
          </ol>
        </div>
      </section>

      <section className="rescue-section rescue-wrap rescue-awareness">
        <figure className="rescue-awareness-figure">
          {photo(4)}
          <figcaption>
            <span className="rescue-awareness-caption-icon">
              <PawPrint size={23} aria-hidden="true" />
            </span>
            <span>
              {data.awareness.caption}
            </span>
            <span className="rescue-caption-index" aria-hidden="true">03 /</span>
          </figcaption>
        </figure>
        <div className="rescue-awareness-copy">
          <div className="rescue-eyebrow">
            {data.awareness.sectionLabel}
          </div>
          <h2>
            {data.awareness.heading}
            <span>
              {data.awareness.highlightedText}
            </span>
          </h2>
          <MobileParagraph>
            {data.awareness.description}
          </MobileParagraph>
          <ul>
            {data.awareness.observations.map((text, i) => <li key={text}>
              <span className="rescue-awareness-number" aria-hidden="true">0{i + 1}</span>
              <span>
                {text}
              </span>
              <ShieldCheck size={22} aria-hidden="true" />
            </li>)}
          </ul>
          <div className="rescue-safety">
            <ShieldCheck size={25} aria-hidden="true" />
            <MobileParagraph>
              {data.awareness.safetyText}
            </MobileParagraph>
          </div>
          <Link className="rescue-primary rescue-awareness-action" to="/report-animal">
            {data.awareness.buttonText}
            <ArrowUpRight size={20} aria-hidden="true" />
          </Link>
        </div>
      </section>

      <section className="rescue-support">
        <div className="rescue-wrap">
          <div className="rescue-section-head">
            <div>
              <div className="rescue-eyebrow">
                {data.involvement.sectionLabel}
              </div>
              <h2>
                {data.involvement.heading}
              </h2>
            </div>
            <MobileParagraph>
              {data.involvement.description}
            </MobileParagraph>
          </div>
          <div className="rescue-ways">
            {ways.map((way, i) => <article className="rescue-way" key={i}>
              <span className="rescue-way-icon">
                <way.icon size={28} aria-hidden="true" />
              </span>
              <h3>
                {way.title}
              </h3>
              <MobileParagraph>
                {way.text}
              </MobileParagraph>
              <Link className="rescue-way-action" to={way.link}>
                {way.action}
                <span className="rescue-way-arrow">
                  <ArrowUpRight size={18} aria-hidden="true" />
                </span>
              </Link>
            </article>)}
          </div>
        </div>
      </section>

      {stories.length > 0 && <section className="rescue-section rescue-wrap rescue-story-section">
        <div className="rescue-section-head">
          <div>
            <div className="rescue-eyebrow">
              {data.related.sectionLabel}
            </div>
            <h2>
              {stories.every(entry => entry.sample) ? 'Fictional recovery stories.' : data.related.heading}
            </h2>
          </div>
          <Link className="rescue-outline" to="/stories">
            {data.related.buttonText}
            <ArrowUpRight size={18} aria-hidden="true" />
          </Link>
        </div>
        <div className="rescue-stories">
          {stories.map((story, i) => <article key={story.slug}>
            {photo(photos.length + i)}
            <div className="rescue-story-copy">
              <span className="rescue-story-meta">
                {story.category}
                {story.sample && stories.some(other => !other.sample) && ' · Fiction'}
              </span>
              <h3>
                <Link to={`/stories/${story.slug}`}>
                  {story.title}
                </Link>
              </h3>
              <MobileParagraph>
                {story.summary}
              </MobileParagraph>
              <Link className="rescue-text-link rescue-story-action" to={`/stories/${story.slug}`}>
                {data.related.cardButtonText}
                <ArrowUpRight size={18} aria-hidden="true" />
              </Link>
            </div>
          </article>)}
        </div>
      </section>}
      <section className="rescue-faq">
        <div className="rescue-wrap rescue-faq-grid">
          <div>
            <div className="rescue-eyebrow">
              {data.faq.sectionLabel}
            </div>
            <h2>
              {data.faq.heading}
            </h2>
          </div>
          <div className="public-faq-grid">
            {faqs.map(([question, answer], i) => <details key={i}>
              <summary>
                {question}
                <ChevronDown size={21} aria-hidden="true" />
              </summary>
              <MobileParagraph>
                {answer}
              </MobileParagraph>
            </details>)}
          </div>
        </div>
      </section>
      {preview !== null && <RescueViewer
        allPhotos={allPhotos}
        initial={preview}
        trigger={trigger.current}
        onClose={() => setPreview(null)}
      />}
    </div>
  );
}
