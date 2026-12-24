import PageLoading from '../components/PageLoading';
import { getAnimalFeeding } from '../services/animalFeedingService';
import { imageUrl } from '../services/api';
import { useSettings, contactDetails, usePageMetadata } from '../services/settingsService';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, PawPrint, PhoneCall, MapPin, Camera, ShieldCheck, HeartPulse, Sprout, Utensils, Droplets, Users, HandHeart, Package, Heart, Sun, CloudRain, Snowflake, Sparkles, Maximize2, X, ChevronLeft, ChevronRight, ChevronDown } from 'lucide-react';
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
  const activities = selectRelatedRecords(media.records, data.related.recordIds).filter(r => import.meta.env.DEV || !r.sample);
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
            <span aria-current="page">Feeding &amp; Nutrition</span>
          </nav>
        </div>
      </header>
      <section className="feeding-intro"><div className="feeding-wrap feeding-split">
<div className="feeding-copy"><p className="feeding-eyebrow"><PawPrint size={16} aria-hidden="true" />Feeding &amp; Nutrition</p><h1>Every meal makes <em>a difference.</em></h1><p>Kind Pet Soul cares about nourishment and clean water for vulnerable animals. Feeding done responsibly, with neighbours and volunteers taking part, supports their health while keeping shared spaces clean and considerate.</p><ul className="feeding-highlights"><li><span><Utensils size={20} aria-hidden="true" /></span>Suitable nutrition</li><li><span><Droplets size={20} aria-hidden="true" /></span>Clean drinking water</li><li><span><Users size={20} aria-hidden="true" /></span>Community care</li></ul><Link className="feeding-btn" to="/donate-supplies?category=animal">Donate Supplies<ArrowUpRight size={18} aria-hidden="true" /></Link></div>
<figure className="feeding-figure"><div className="feeding-frame">{photo(0, true)}</div><figcaption>{data.introduction.caption}</figcaption></figure></div></section>
<section className="feeding-section feeding-tint"><div className="feeding-wrap"><div className="feeding-head"><div><p className="feeding-eyebrow"><PawPrint size={16} aria-hidden="true" />Essentials of care</p><h2>What every animal needs</h2></div></div><div className="feeding-cards"><article>{photo(1)}<div><span className="feeding-icon"><Utensils size={22} aria-hidden="true" /></span><h3>Food and nutrition</h3><p>Suitable, fresh food helps animals keep up strength, especially when they are weak or recovering.</p></div></article><article>{photo(2)}<div><span className="feeding-icon"><Droplets size={22} aria-hidden="true" /></span><h3>Clean drinking water</h3><p>Clean, reachable water matters all year and most of all in hot weather.</p></div></article><article>{photo(4)}<div><span className="feeding-icon"><ShieldCheck size={22} aria-hidden="true" /></span><h3>Safe surroundings</h3><p>Calm, clean spaces let animals eat and rest with less stress and conflict.</p></div></article></div></div></section>
<section className="feeding-section feeding-dark"><div className="feeding-wrap feeding-care"><div><p className="feeding-eyebrow"><Users size={16} aria-hidden="true" />In the community</p><h2>Responsible feeding</h2><ul className="feeding-rows"><li><span><MapPin size={18} aria-hidden="true" /></span><div><h3>Right place</h3><p>Use spots arranged with your RWA or local body, away from schools, hospitals, stations and gates.</p></div></li><li><span><Utensils size={18} aria-hidden="true" /></span><div><h3>Suitable food</h3><p>Offer fresh food suited to the animal, in sensible portions.</p></div></li><li><span><Sparkles size={18} aria-hidden="true" /></span><div><h3>Clean up</h3><p>Remove leftovers and wash bowls.</p></div></li><li><span><Users size={18} aria-hidden="true" /></span><div><h3>Be considerate</h3><p>Talk with neighbours and keep paths and play areas clear.</p></div></li></ul></div>
<div className="feeding-season"><h2>Care through the seasons</h2>{photo(3)}<ul><li className="feeding-summer"><Sun size={24} aria-hidden="true" /><div><h3>Summer</h3><p>Refill clean water often and keep it in shade.</p></div></li><li className="feeding-rain"><CloudRain size={24} aria-hidden="true" /><div><h3>Monsoon</h3><p>Keep food dry and clear standing water.</p></div></li><li className="feeding-winter"><Snowflake size={24} aria-hidden="true" /><div><h3>Winter</h3><p>Help animals find dry, sheltered resting places.</p></div></li></ul></div></div></section>
{activities.length > 0 && <section className="feeding-section"><div className="feeding-wrap"><div className="feeding-head"><div><p className="feeding-eyebrow"><PawPrint size={16} aria-hidden="true" />On the ground</p><h2>Feeding activities</h2></div><Link className="feeding-link" to="/activities">View all activities<ArrowUpRight size={16} /></Link></div>
<div className="feeding-records" data-n={Math.min(activities.length, 3)}>{activities.map((r, i) => <article key={r.slug}>{photo(photos.length + i)}<div><span>{r.category}</span><h3><Link to={`/activities/${r.slug}`}>{r.title}</Link></h3><p>{r.summary}</p><Link className="feeding-link" to={`/activities/${r.slug}`}>{data.related.cardButtonText}<ArrowUpRight size={16} /></Link></div></article>)}</div></div></section>}
<section className="feeding-support"><div className="feeding-wrap"><div><h2>Support our feeding work</h2><p>Help with supplies, time or funds for food and water.</p></div><nav aria-label="Ways to help"><Link className="feeding-btn" to="/donate-supplies?category=animal"><Package size={18} aria-hidden="true" />Donate Supplies</Link><Link className="feeding-ghost" to="/volunteer"><Users size={18} aria-hidden="true" />Volunteer</Link><Link className="feeding-ghost" to="/donate"><Heart size={18} aria-hidden="true" />Donate Funds</Link></nav></div></section>
<section className="feeding-section feeding-last"><div className="feeding-wrap feeding-faq"><div><p className="feeding-eyebrow"><PawPrint size={16} aria-hidden="true" />Good to know</p><h2>Frequently asked questions</h2></div>
<div>{faqs.map(([q, a]) => <details key={q}><summary>{q}<ChevronDown size={20} aria-hidden="true" /></summary><p>{a}</p></details>)}</div></div></section>
      {preview !== null && <FeedingViewer
        allPhotos={allPhotos}
        initial={preview}
        trigger={trigger.current}
        onClose={() => setPreview(null)}
      />}
    </div>
  );
}
