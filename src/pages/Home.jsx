import PageLoading from '../components/PageLoading';
import { useMedia } from '../services/mediaService';
import { useSettings, contactDetails, usePageMetadata } from '../services/settingsService';

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, ChevronLeft, ChevronRight, PawPrint, House, HandHeart, Package, Heart, Users,
  Utensils, RotateCcw, Siren, Phone, Quote, Pause, Play, Image as ImageIcon,
} from 'lucide-react';

import { useAnimals, adoptionImage } from '../services/adoptionService';
import './Home.css';
import { useHome, selectHomeRecords } from '../services/homeService';

const workLinks = [{ to: '/animal-rescue' }, { to: '/animal-feeding' }, { to: '/human-welfare' }, { to: '/human-rescue' }];
const welfareActions = {
  animal: [['/report-animal', 'Report an Animal', Siren], ['/volunteer', 'Volunteer', Users], ['/donate-supplies', 'Donate Supplies', Package], ['/rehome-pet', 'Rehome Your Pet', House], ['/donate', 'Donate Funds', Heart]],
  human: [['/report-human', 'Report a Human in Need', Siren], ['/request-help', 'Request Help', HandHeart], ['/volunteer', 'Volunteer', Users], ['/donate-supplies', 'Donate Supplies', Package], ['/donate', 'Donate Funds', Heart]],
};
// Demonstration content for the private preview only; production builds leave this off.
const DEMO = import.meta.env.DEV || import.meta.env.VITE_DEMO_CONTENT === 'true';
// Replace with approved reviews from the review service once it exists.
const reviews = DEMO ? [
  ['Priya S.', 'Adopter', 'The team took time to understand our home before we met our dog. We felt prepared, not rushed.'],
  ['Rahul M.', 'Volunteer', 'I started with weekend feeding rounds. It is simple work, done regularly, and it matters.'],
  ['Neha G.', 'Community member', 'I reported an injured stray and was kept informed about what would happen next.'],
  ['Anonymous', 'Supply contributor', 'Dropping off blankets was easy, and I was told where they were needed.'],
  ['Amit K.', 'Welfare supporter', 'People asking for help were spoken to with patience and respect.'],
].map(([name, category, text], id) => ({ id, name, category, text, demo: true })) : [];
// SAMPLE FIGURES, NOT REAL DATA. They show only in local development (npm run dev)
// and are left out of the production build. Enter verified numbers and set
// SHOW_FIGURES to true before publishing them.
const figures = [
  ['250+', 'Animals rescued', PawPrint],
  ['800+', 'People supported', Users],
];
const INTERVAL = 5000;
const AUTO_ANIMAL_LIMIT = 4;

function resolveImage(file) {
  if (!file) return '';
  if (file.startsWith('/uploads/')) return adoptionImage(file);
  if (file.startsWith('/images/') || /^https?:\/\//i.test(file)) return file;
  return `/images/home/${file}`;
}

// The placeholder stays underneath until the photograph has loaded.
function Photo({ file, alt, className = '', eager = false }) {
  const src = resolveImage(file);
  return (
    <div className={`home-image ${className}`}>
      <div className="home-image-placeholder" aria-hidden="true">
        <ImageIcon size={30} strokeWidth={1.3} />
        <span>{alt}</span>
      </div>
      {src && (
        <img
          key={src}
          src={src}
          alt={alt}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          onError={(e) => { e.currentTarget.style.display = 'none'; }}
        />
      )}
    </div>
  );
}

function useMediaQuery(query) {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const media = window.matchMedia(query);
    const update = () => setMatches(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, [query]);
  return matches;
}

function useSwipe(onSwipe) {
  const start = useRef(null);
  return {
    onTouchStart: (e) => { const t = e.touches[0]; start.current = t ? [t.clientX, t.clientY] : null; },
    onTouchCancel: () => { start.current = null; },
    onTouchEnd: (e) => {
      const from = start.current;
      const t = e.changedTouches[0];
      start.current = null;
      if (!from || !t) return;
      const dx = t.clientX - from[0];
      const dy = t.clientY - from[1];
      if (Math.abs(dx) >= 45 && Math.abs(dx) > Math.abs(dy)) onSwipe(dx < 0 ? 1 : -1);
    },
  };
}

// Width of a photograph fitted inside a gallery slot without enlarging it.
function fittedWidth(slot, image) {
  return image.naturalWidth * Math.min(1, slot.offsetWidth / image.naturalWidth, slot.offsetHeight / image.naturalHeight);
}

function ButtonLink({ to, children, variant = '' }) {
  return (
    <Link to={to} className={`home-button ${variant}`}>
      {children}
      <ArrowRight size={18} aria-hidden="true" />
    </Link>
  );
}

// Autoplay rests on keyboard focus, for 10s after manual use and, unless turned off, on hover.
function useRotation(count, pauseOnHover = true) {
  const [index, setIndex] = useState(0);
  const [autoRotate, setAutoRotate] = useState(true);
  const [hover, setHover] = useState(false);
  const [keyboard, setKeyboard] = useState(false);
  const [touched, setTouched] = useState(0);
  const reduced = useMediaQuery('(prefers-reduced-motion: reduce)');
  const active = index < count ? index : 0;
  const running = autoRotate && count > 1 && !(pauseOnHover && hover) && !keyboard && !touched && !reduced;
  useEffect(() => {
    if (!running) return;
    const timer = window.setTimeout(() => setIndex((active + 1) % count), INTERVAL);
    return () => window.clearTimeout(timer);
  }, [running, active, count]);
  useEffect(() => {
    if (!touched) return;
    const timer = window.setTimeout(() => setTouched(0), 10000);
    return () => window.clearTimeout(timer);
  }, [touched]);
  const select = (i) => { if (count < 2) return; setIndex((i + count) % count); setTouched((n) => n + 1); };
  const bind = {
    onPointerEnter: (e) => { if (e.pointerType === 'mouse') setHover(true); },
    onPointerLeave: () => setHover(false),
    onFocus: (e) => { if (e.target.matches(':focus-visible')) setKeyboard(true); },
    onBlur: (e) => { if (!e.currentTarget.contains(e.relatedTarget)) setKeyboard(false); },
    onKeyDown: (e) => {
      if (e.target.matches('input, textarea, select')) return;
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      select(active + (e.key === 'ArrowRight' ? 1 : -1));
    },
  };
  return { active, count, running, select, bind, autoRotate, setAutoRotate, reduced };
}

function HeroCarousel({ banners }) {
  const count = banners.length;
  const rotation = useRotation(count);
  const { active, select } = rotation;
  const [ratio, setRatio] = useState();
  const swipe = useSwipe((step) => select(active + step));
  // React 18 and 19 spell this attribute differently.
  const priorityProp = React.version.startsWith('18') ? 'fetchpriority' : 'fetchPriority';

  return (
    <section className="home-banner" aria-label="Kind Pet Soul banners" aria-roledescription="carousel" {...rotation.bind}>
      <div className="home-hero" style={{ aspectRatio: ratio }} {...swipe}>
        {banners.map((banner, i) => (
          <div key={banner.id} className={`home-hero-slide${i === active ? ' is-active' : ''}`} aria-hidden={i !== active}>
            {banner.file && (
              <img
                src={resolveImage(banner.file)}
                alt={banner.tag}
                {...{ [priorityProp]: i === 0 ? 'high' : 'low' }}
                onLoad={i === 0 ? (e) => setRatio(`${e.currentTarget.naturalWidth} / ${e.currentTarget.naturalHeight}`) : undefined}
                onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }}
              />
            )}
          </div>
        ))}
        {count > 1 && !rotation.reduced && <button type="button" className="hs-motion" onClick={() => rotation.setAutoRotate(!rotation.autoRotate)}>{rotation.autoRotate ? 'Pause banner rotation' : 'Start banner rotation'}</button>}
      </div>
      <svg className="hs-wave" viewBox="0 0 1440 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <path fill="#EAF5ED" d="M0 34C240 -4 480 8 720 42S1200 82 1440 26V100H0Z" />
        <path fill="#FBF8F0" d="M0 56C240 18 480 30 720 64S1200 100 1440 48V100H0Z" />
      </svg>
    </section>
  );
}

function FlipCard({ animal }) {
  const [flipped, setFlipped] = useState(false);
  const front = useRef(null);
  const back = useRef(null);
  // Hidden faces are inert; keyboard focus follows the visible face.
  useEffect(() => {
    const hidden = flipped ? front.current : back.current;
    const shown = flipped ? back.current : front.current;
    const hadFocus = hidden.contains(document.activeElement);
    hidden.inert = true;
    shown.inert = false;
    if (hadFocus) shown.querySelector('button').focus({ preventScroll: true });
  }, [flipped]);
  const hover = value => e => { if (e.pointerType === 'mouse') setFlipped(value); };
  return (
    <li className={`hs-flip${flipped ? ' is-flipped' : ''}`} onPointerEnter={hover(true)} onPointerLeave={hover(false)}
      onKeyDown={e => { if (e.key === 'Escape') setFlipped(false); }}
      onBlur={e => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setFlipped(false); }}>
      <div className="hs-flip-inner">
        <div className="hs-face" ref={front}>
          <Photo file={animal.file} alt={animal.name} className="hs-pet-photo" />
          <div className="hs-info">
            <div><h3>{animal.name}</h3><p>{animal.meta}</p>{animal.sample && !DEMO && <p>Example profile</p>}</div>
            <span aria-hidden="true"><PawPrint size={16} fill="currentColor" /></span>
          </div>
          <button type="button" className="hs-flip-cover" onClick={() => setFlipped(true)} aria-label={`More about ${animal.name}`} />
        </div>
        <div className="hs-face hs-back" ref={back}>
          {/* Near-square photos fill the circle; very wide or tall ones stay whole. */}
          <div className="hs-ring"><img src={resolveImage(animal.file)} alt="" loading="lazy" onLoad={e => { const r = e.currentTarget.naturalWidth / e.currentTarget.naturalHeight; e.currentTarget.classList.toggle('is-whole', r < 0.7 || r > 1.45); }} /></div>
          <h3>{animal.name}</h3>
          <p>{animal.summary}</p>
          <Link className="home-button" to={animal.to} aria-label={`View ${animal.name}’s profile`}>View Profile</Link>
          <button type="button" className="hs-back-button" onClick={() => setFlipped(false)} aria-label={`Flip ${animal.name}’s card back`}><RotateCcw size={16} aria-hidden="true" /></button>
        </div>
      </div>
    </li>
  );
}

function Adoption({ animals, content, photo, photoAlt, loading, error }) {
  return (
    <section className="hs-adoption" aria-labelledby="hs-adopt-title">
      <div className={`home-container hs-adopt${photo ? '' : ' no-photo'}`}>
        {photo && <div className="hs-adopt-art"><img src={resolveImage(photo)} alt={photoAlt} /></div>}
        <div>
          <header className="hs-head">
            <div>
              <p className="hs-eyebrow">{content.eyebrow}</p>
              <h2 id="hs-adopt-title">{content.heading}</h2>
              <p>Meet our lovely animals looking for a second chance at a happy life.</p>
            </div>
            <ButtonLink to="/adoption" variant="home-button-outline">{content.button}</ButtonLink>
          </header>
          {loading && <p role="status">Loading featured animals…</p>}
          {error && <p role="alert">Featured animals are currently unavailable. Visit the adoption page to try again.</p>}
          {!loading && !error && !animals.length && <p>No featured animals at the moment. Visit our adoption page for updates.</p>}
          <ul className="hs-pets">{animals.map(animal => <FlipCard key={animal.id} animal={animal} />)}</ul>
        </div>
      </div>
    </section>
  );
}

function Voices() {
  const scroller = useRef(null);
  const resume = useRef();
  const narrow = useMediaQuery('(max-width: 620px)');
  const medium = useMediaQuery('(max-width: 1024px)');
  const reduced = useMediaQuery('(prefers-reduced-motion: reduce)');
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const [touch, setTouch] = useState(false);
  const [stopped, setStopped] = useState(false);
  const [used, setUsed] = useState(0);
  const touching = useRef(false);
  const loop = !reduced && reviews.length > (narrow ? 1 : medium ? 2 : 3);
  const running = loop && !hover && !focus && !touch && !stopped;

  useEffect(() => {
    const el = scroller.current;
    if (!el || !running || narrow) return;
    let frame, last, pos = el.scrollLeft;
    const step = now => {
      // 28px per second; the second copy makes the wrap invisible.
      if (last) pos = (pos + Math.min(now - last, 100) * 0.028) % (el.scrollWidth / 2);
      last = now;
      el.scrollLeft = pos;
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [running, narrow]);

  // Distance from one card to the next, measured from the live layout.
  const cardStep = () => scroller.current.firstElementChild.firstElementChild.offsetWidth + 20;
  const move = direction => {
    const el = scroller.current;
    const width = cardStep();
    const half = el.scrollWidth / 2;
    const behavior = reduced ? 'auto' : 'smooth';
    if (narrow) {
      let index = Math.round(el.scrollLeft / width);
      if (loop && direction < 0 && index <= 0) { index += reviews.length; el.scrollLeft = index * width; }
      if (loop && direction > 0 && index >= reviews.length) { index -= reviews.length; el.scrollLeft = index * width; }
      el.scrollTo({ left: (index + direction) * width, behavior });
      return;
    }
    if (loop && direction < 0 && el.scrollLeft < width) el.scrollLeft += half;
    if (loop && direction > 0 && el.scrollLeft >= half) el.scrollLeft -= half;
    el.scrollBy({ left: direction * width, behavior });
  };

  // Phones: keep one whole card in view, through swipes and width changes.
  useEffect(() => {
    const el = scroller.current;
    if (!el || !narrow) return;
    let index = loop ? reviews.length : 0;
    let settle;
    const align = () => { el.scrollLeft = index * cardStep(); };
    const onScroll = () => {
      clearTimeout(settle);
      settle = setTimeout(() => {
        if (touching.current) return;
        index = Math.round(el.scrollLeft / cardStep());
        if (loop && index <= 0) index += reviews.length;
        else if (loop && index > reviews.length) index -= reviews.length;
        if (Math.abs(el.scrollLeft - index * cardStep()) > 1) align();
      }, 160);
    };
    const observer = new ResizeObserver(align);
    observer.observe(el);
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => { clearTimeout(settle); observer.disconnect(); el.removeEventListener('scroll', onScroll); };
  }, [narrow, loop]);

  // Phones advance one card at a time; a manual move restarts the reading time.
  useEffect(() => {
    if (!narrow || !running) return;
    const timer = setInterval(() => move(1), 7000);
    return () => clearInterval(timer);
  }, [narrow, running, used]);
  useEffect(() => () => clearTimeout(resume.current), []);

  if (!reviews.length) return null;
  const release = () => { touching.current = false; clearTimeout(resume.current); resume.current = setTimeout(() => setTouch(false), 1500); };
  const step = direction => { move(direction); setUsed(n => n + 1); };
  const cards = copy => reviews.map(review => (
    <li key={`${copy}-${review.id}`} aria-hidden={copy ? true : undefined}>
      <Quote size={26} aria-hidden="true" />
      <blockquote>{review.text}</blockquote>
      <div className="hs-who">
        {review.photo ? <img src={resolveImage(review.photo)} alt="" /> : <i aria-hidden="true">{review.name[0]}</i>}
        <span><strong>{review.name}</strong>{review.category}</span>
      </div>
    </li>
  ));

  return (
    <section className="hs-section hs-voices" aria-labelledby="hs-voices-title">
      <div className="home-container">
        <p className="hs-eyebrow">Community Voices</p>
        <h2 id="hs-voices-title">Kindness That Brings Us Together.</h2>
        <p>Experiences shared by adopters, volunteers and members of our community.</p>
        <div onPointerEnter={e => { if (e.pointerType === 'mouse') setHover(true); }} onPointerLeave={() => setHover(false)}
          onFocus={e => { if (e.target.matches(':focus-visible')) setFocus(true); }}
          onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setFocus(false); }}>
          <div className="hs-window" ref={scroller} tabIndex={0} role="group" aria-label="Community reviews"
            onTouchStart={() => { touching.current = true; clearTimeout(resume.current); setTouch(true); }} onTouchEnd={release} onTouchCancel={release}>
            <ul>{cards(0)}{loop && cards(1)}</ul>
          </div>
          <div className="hs-controls">
            <button type="button" onClick={() => step(-1)} aria-label="Previous review"><ChevronLeft size={18} aria-hidden="true" /></button>
            {loop && <button type="button" onClick={() => setStopped(!stopped)} aria-label={stopped ? 'Play scrolling' : 'Pause scrolling'}>{stopped ? <Play size={16} aria-hidden="true" /> : <Pause size={16} aria-hidden="true" />}</button>}
            <button type="button" onClick={() => step(1)} aria-label="Next review"><ChevronRight size={18} aria-hidden="true" /></button>
          </div>
        </div>
      </div>
    </section>
  );
}

// Admin selection leads; every other published photograph follows, then it loops.
function Gallery({ first, all, content }) {
  const [bad, setBad] = useState([]);
  const seen = new Set(bad);
  const list = [...first, ...all].filter(item => item.src && !seen.has(resolveImage(item.src)) && seen.add(resolveImage(item.src)));
  const count = list.length;
  const rotation = useRotation(count, false);
  const { active, select, autoRotate, setAutoRotate, reduced } = rotation;
  const shown = Array.from({ length: Math.min(5, count) }, (_, i) => list[(active + i) % count]);
  const swipe = useSwipe(step => select(active + step));
  const grid = useRef(null);
  const cache = useRef(new Map());
  const previous = useRef({ active, src: '' });

  // Load only what is on screen plus the next photograph, and drop broken files.
  const wanted = count ? [...shown, list[(active + 5) % count]].map(item => resolveImage(item.src)) : [];
  useEffect(() => {
    wanted.filter(src => !cache.current.has(src)).forEach(src => {
      const image = new window.Image();
      image.onerror = () => setBad(old => [...old, src]);
      image.src = src;
      cache.current.set(src, image);
    });
    cache.current.forEach((_, src) => { if (!wanted.includes(src)) cache.current.delete(src); });
  }, [wanted.join('|')]);

  // Each photograph glides from the slot it held to its new one.
  useLayoutEffect(() => {
    const before = previous.current;
    previous.current = { active, src: shown[0] ? resolveImage(shown[0].src) : '' };
    if (reduced || before.active === active || !grid.current) return;
    const tiles = [...grid.current.querySelectorAll(':scope > a')];
    const forward = active === (before.active + 1) % count;
    const timing = { duration: 700, easing: 'ease-in-out' };
    const centre = tile => [tile.offsetLeft + tile.offsetWidth / 2, tile.offsetTop + tile.offsetHeight / 2];
    tiles.forEach((tile, i) => {
      const from = forward && tiles[i + 1];
      const image = tile.querySelector('img');
      if (!from || !image?.naturalWidth) { tile.animate([{ opacity: 0 }, { opacity: 1 }], timing); return; }
      const [x, y] = centre(from);
      const [toX, toY] = centre(tile);
      // One scale for both axes, so the photograph is never distorted in flight.
      image.animate([
        { transform: `translate(${x - toX}px, ${y - toY}px) scale(${fittedWidth(from, image) / fittedWidth(tile, image)})` },
        { transform: 'none' },
      ], timing);
    });
    // The outgoing feature photograph fades beneath the one replacing it.
    const old = cache.current.get(before.src);
    if (!old?.naturalWidth) return;
    const ghost = new window.Image();
    ghost.src = before.src;
    ghost.alt = '';
    ghost.className = 'hs-ghost';
    const width = fittedWidth(tiles[0], old);
    const height = width * old.naturalHeight / old.naturalWidth;
    const [cx, cy] = centre(tiles[0]);
    Object.assign(ghost.style, { width: `${width}px`, height: `${height}px`, left: `${cx - width / 2}px`, top: `${cy - height / 2}px` });
    grid.current.append(ghost);
    ghost.animate([{ opacity: 1 }, { opacity: 0 }], timing).onfinish = () => ghost.remove();
    return () => ghost.remove();
  }, [active]);

  const sample = item => !DEMO && item.sample;
  return (
    <section className="home-section home-gallery" aria-labelledby="home-gallery-title">
      <div className="home-container" {...rotation.bind}>
        <header className="home-section-top">
          <div>
            <p className="home-eyebrow">{content.eyebrow}</p>
            <h2 id="home-gallery-title">{content.heading}</h2>
            {list.some(sample) && <p className="home-meta">Representative images; they do not document verified activities.</p>}
          </div>
          <div className="hs-gallery-actions">
            {count > 1 && !reduced && <button type="button" onClick={() => setAutoRotate(!autoRotate)} aria-label={autoRotate ? 'Pause gallery rotation' : 'Start gallery rotation'}>{autoRotate ? <Pause size={18} aria-hidden="true" /> : <Play size={18} aria-hidden="true" />}</button>}
            <ButtonLink to="/gallery" variant="home-button-outline">{content.button}</ButtonLink>
          </div>
        </header>
        <div className={`home-bento home-bento-${shown.length}`} ref={grid} {...swipe}>
          {shown.map(item => (
            <Link key={item.id} to="/gallery" aria-label={`View gallery: ${item.title}`}>
              <Photo file={item.src} alt={item.alt || item.title} eager />
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

export default function Home() {
  const { data, error } = useHome();
  const { settings } = useSettings();
  usePageMetadata(data?.metadata || settings.metadata);
  if (!data && !error) return <PageLoading />;
  if (!data) return <section className="home-container home-section" role={error ? 'alert' : 'status'}>
    {error ? <>Home content is unavailable. <button type="button" onClick={() => window.location.reload()}>Try again</button></> : 'Loading…'}
  </section>;
  return <HomeContent data={data} />;
}

function HomeContent({ data }) {
  const { banners, introduction, featured } = data;
  const work = data.work.cards.map((card, index) => ({ ...card, ...workLinks[index] }));
  const { settings } = useSettings();
  const { items: allAnimals, loading: adoptionLoading, error: adoptionError } = useAnimals();
  const contact = contactDetails(settings.contact);
  const { data: galleryMedia } = useMedia('gallery');

  // Uses the same data as Adoption and AnimalDetails.
  const available = allAnimals.filter(animal => animal.status === 'available');
  const animals = selectHomeRecords(available, featured.animals, AUTO_ANIMAL_LIMIT, animal => animal.featured)
    .map(animal => ({
      id: animal.id,
      sample: animal.sample,
      file: animal.images?.[0] || '',
      name: animal.name,
      meta: [animal.gender, animal.age].filter(Boolean).join(' • '),
      summary: animal.summary || 'Explore this animal’s profile and care information.',
      to: `/adoption/${animal.slug}`,
    }));

  // Automatic gallery picks skip photographs already on this page and alternate categories.
  const used = new Set([
    ...banners.map(b => b.file), introduction.image,
    data.work.animalPanelImage ?? "/images/home/animal-welfare-panel.jpg",
    data.work.humanPanelImage ?? "/images/home/human-welfare-panel.jpg",
    ...animals.map(animal => animal.file),
  ].filter(Boolean).map(resolveImage));
  let galleryPool = galleryMedia.records;
  if (featured.gallery.automatic) {
    const groups = {};
    galleryPool.filter(item => !used.has(resolveImage(item.src)))
      .forEach(item => { (groups[item.categoryId || item.category] ||= []).push(item); });
    const lists = Object.values(groups);
    galleryPool = [];
    for (let i = 0; lists.some(list => i < list.length); i++) {
      lists.forEach(list => { if (list[i]) galleryPool.push(list[i]); });
    }
  }
  const gallery = selectHomeRecords(galleryPool, featured.gallery, 5);

  const panels = [
    { key: 'animal', title: 'Animal Welfare', icon: PawPrint, items: work.slice(0, 2) },
    { key: 'human', title: 'Human Welfare', icon: Users, items: work.slice(2, 4) },
  ];

  return (
    <div className="home-page">
      <HeroCarousel banners={banners} />

      <section className="hs-strip" aria-labelledby="home-title">
        <div className="home-container">
          <div className="hs-intro">
            <HandHeart size={40} strokeWidth={1.4} aria-hidden="true" />
            <p className="hs-eyebrow">{introduction.eyebrow}</p>
            <h1 id="home-title">{introduction.heading} {introduction.highlight}</h1>
            <p className="hs-lead">{introduction.description?.replaceAll('{location}', contact.location)}</p>
          </div>
          {DEMO && figures.map(([value, label, Icon]) => (
            <p className="hs-stat" key={label}><Icon size={22} aria-hidden="true" /><strong>{value}</strong><span>{label}</span></p>
          ))}
          {contact.phone && <a className="hs-call" href={contact.phoneLink}><Phone size={20} aria-hidden="true" /><strong>{contact.phone}</strong><span>Call our team</span></a>}
        </div>
      </section>

      <section className="hs-section" aria-labelledby="hs-welfare-title">
        <div className="home-container">
          <h2 id="hs-welfare-title" className="hs-sr">{data.work.heading}</h2>
          <div className="hs-welfare">
            {panels.map(({ key, title, icon: Icon, items }) => {
              const [[primaryTo, primaryLabel, PrimaryIcon], ...secondary] = welfareActions[key];
              return (
                <article className={`hs-panel hs-${key}`} key={key}>
                  <Photo file={data.work[`${key}PanelImage`] ?? `/images/home/${key}-welfare-panel.jpg`} alt={`${title}, representative image`} className="hs-panel-photo" />
                  <div>
                    <h3><Icon size={24} aria-hidden="true" />{title}</h3>
                    <p>{items[0]?.text}</p>
                    <nav aria-label={`${title} services`}>{items.map((card, i) => { const ServiceIcon = key === 'animal' ? [PawPrint, Utensils][i] : [HandHeart, Users][i]; return <Link key={card.to} to={card.to}><ServiceIcon size={18} aria-hidden="true" /><span>{card.title}</span><ArrowRight className="hs-arrow" size={15} aria-hidden="true" /></Link>; })}</nav>
                    <Link className="hs-primary" to={primaryTo}><PrimaryIcon size={18} aria-hidden="true" />{primaryLabel}<ArrowRight className="hs-arrow" size={16} aria-hidden="true" /></Link>
                    <ul>{secondary.map(([to, label, ActionIcon]) => <li key={to}><Link to={to}><ActionIcon size={17} aria-hidden="true" /><span>{label}</span><ArrowRight className="hs-arrow" size={14} aria-hidden="true" /></Link></li>)}</ul>
                  </div>
                </article>
              );
            })}
          </div>
          {!DEMO && <p className="home-welfare-note">Representative imagery.</p>}
        </div>
      </section>

      <Adoption animals={animals} content={featured.animals} photo={introduction.image?.startsWith('/uploads/') ? introduction.image : '/images/pet-fix.png'} photoAlt={introduction.image?.startsWith('/uploads/') ? introduction.imageAlt : 'Rottweiler sitting and smiling'} loading={adoptionLoading} error={adoptionError} />

      {gallery.length > 0 && <Gallery first={gallery} all={galleryMedia.records} content={featured.gallery} />}

      <Voices />

    </div>
  );
}
