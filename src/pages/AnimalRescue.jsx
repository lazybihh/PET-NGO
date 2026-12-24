import PageLoading from '../components/PageLoading';
import { getAnimalRescue } from '../services/animalRescueService';
import { imageUrl } from '../services/api';
import { useSettings, contactDetails, usePageMetadata } from '../services/settingsService';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, PawPrint, PhoneCall, MapPin, Camera, ShieldCheck, HeartPulse, Sprout, Users, Package, Heart, Maximize2, X, ChevronLeft, ChevronRight, ChevronDown } from 'lucide-react';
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
          : <img key={photo.src} src={photo.src} alt={photo.alt} onError={() => setFailed(true)} />}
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
  const stories = selectRelatedRecords(media.records, data.related.recordIds).filter(r => import.meta.env.DEV || !r.sample);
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
  const defaultHighlights = ['Animal rescue', 'Care and rehabilitation', 'Recovery support'];
  const defaultGuidance = [
    { title: 'Where', text: 'Exact location and a nearby landmark.' },
    { title: 'What you see', text: 'Type of animal and its visible condition.' },
    { title: 'Photo or video', text: 'Only if you can take it from a safe distance.' }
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
            <span aria-current="page">Animal Rescue &amp; Recovery</span>
          </nav>
        </div>
      </header>
      <section className="rescue-intro">
        <div className="rescue-wrap rescue-split">
          <div className="rescue-copy">
            <p className="rescue-eyebrow"><PawPrint size={16} aria-hidden="true" />{data.introduction.sectionLabel}</p>
            <h1>{data.introduction.heading} <em>{data.introduction.highlightedText}</em></h1>
            <p>{data.introduction.description}</p>
            <ul className="rescue-highlights">
              {[ShieldCheck, HeartPulse, Sprout].map((Icon, index) => (
                <li key={index}><span><Icon size={20} aria-hidden="true" /></span>{data.introduction.highlights?.[index] ?? defaultHighlights[index]}</li>
              ))}
            </ul>
            <Link className="rescue-btn" to="/report-animal">{data.introduction.buttonText}<ArrowUpRight size={18} aria-hidden="true" /></Link>
          </div>
          <figure className="rescue-figure">
            <div className="rescue-frame">{photo(0, true)}</div>
            <figcaption>{data.introduction.caption}</figcaption>
          </figure>
        </div>
      </section>
      <section className="rescue-section rescue-tint">
        <div className="rescue-wrap">
          <div className="rescue-head"><div>
            <p className="rescue-eyebrow"><PawPrint size={16} aria-hidden="true" />{data.approach.sectionLabel}</p>
            <h2>{data.approach.heading}</h2>
          </div></div>
          <div className="rescue-cards">
            {[ShieldCheck, HeartPulse, Sprout].map((Icon, index) => (
              <article key={index}>
                {photo(index + 1)}
                <div>
                  <span className="rescue-icon"><Icon size={22} aria-hidden="true" /></span>
                  <h3>{data.approach.cards[index].title}</h3>
                  <p>{data.approach.cards[index].text}</p>
                </div>
              </article>
            ))}
          </div>
          <ol className="rescue-steps">
            {data.journey.steps.map((step, index) => (
              <li key={index}><b>{index + 1}</b><div><h3>{step.title}</h3><p>{step.text}</p></div></li>
            ))}
          </ol>
        </div>
      </section>
      <section className="rescue-section rescue-report-section">
        <div className="rescue-wrap rescue-split rescue-report">
          <figure className="rescue-figure"><div className="rescue-frame">{photo(4)}</div></figure>
          <div className="rescue-copy">
            <p className="rescue-eyebrow"><PhoneCall size={16} aria-hidden="true" />{data.awareness.sectionLabel}</p>
            <h2>{data.awareness.heading} <em>{data.awareness.highlightedText}</em></h2>
            <p>{data.awareness.description}</p>
            <ul className="rescue-rows">
              {[MapPin, PawPrint, Camera].map((Icon, index) => (
                <li key={index}><span><Icon size={18} aria-hidden="true" /></span><div>
                  <h3>{data.awareness.guidance?.[index]?.title ?? defaultGuidance[index].title}</h3><p>{data.awareness.guidance?.[index]?.text ?? defaultGuidance[index].text}</p>
                </div></li>
              ))}
            </ul>
            <div className="rescue-contact">
              {contact.phone && <a href={contact.phoneLink}><PhoneCall size={20} aria-hidden="true" /><span><small>{data.awareness.callLabel ?? 'Call us'}</small>{contact.phone}</span></a>}
              <Link className="rescue-btn rescue-warm" to="/report-animal">{data.awareness.buttonText}<ArrowUpRight size={18} /></Link>
            </div>
          </div>
        </div>
      </section>
      {stories.length > 0 && <section className="rescue-section rescue-stories-section">
        <div className="rescue-wrap">
          <div className="rescue-head"><div>
            <p className="rescue-eyebrow"><PawPrint size={16} aria-hidden="true" />{data.related.sectionLabel}</p>
            <h2>{data.related.heading}</h2>
          </div><Link className="rescue-link" to="/stories">{data.related.buttonText}<ArrowUpRight size={16} /></Link></div>
          <div className="rescue-records" data-n={Math.min(stories.length, 3)}>
            {stories.map((r, i) => <article key={r.slug}>{photo(photos.length + i)}<div>
              <span>{r.category}</span><h3><Link to={`/stories/${r.slug}`}>{r.title}</Link></h3><p>{r.summary}</p>
              <Link className="rescue-link" to={`/stories/${r.slug}`}>{data.related.cardButtonText}<ArrowUpRight size={16} /></Link>
            </div></article>)}
          </div>
        </div>
      </section>}
      <section className="rescue-support">
        <div className="rescue-wrap">
          <div><h2>{data.involvement.heading}</h2><p>{data.involvement.description}</p></div>
          <nav aria-label="Ways to help">
            <Link className="rescue-btn" to="/volunteer"><Users size={18} aria-hidden="true" />{data.involvement.cards[0].action}</Link>
            <Link className="rescue-ghost" to="/donate-supplies?category=animal"><Package size={18} aria-hidden="true" />{data.involvement.cards[1].action}</Link>
            <Link className="rescue-ghost" to="/donate"><Heart size={18} aria-hidden="true" />{data.involvement.cards[2].action}</Link>
          </nav>
        </div>
      </section>
      {faqs.length > 0 && <section className="rescue-section rescue-last">
        <div className="rescue-wrap rescue-faq">
          <div><p className="rescue-eyebrow"><PawPrint size={16} aria-hidden="true" />{data.faq.sectionLabel}</p><h2>{data.faq.heading}</h2></div>
          <div>{faqs.map(([q, a], index) => <details key={index}><summary>{q}<ChevronDown size={20} aria-hidden="true" /></summary><p>{a}</p></details>)}</div>
        </div>
      </section>}
      {preview !== null && <RescueViewer
        allPhotos={allPhotos}
        initial={preview}
        trigger={trigger.current}
        onClose={() => setPreview(null)}
      />}
    </div>
  );
}
