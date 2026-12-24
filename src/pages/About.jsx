import PageLoading from '../components/PageLoading';
import { useSettings, contactDetails, usePageMetadata } from '../services/settingsService';

import React, { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  Eye,
  Heart,
  PawPrint,
  HeartHandshake,
  HandHeart,
  ShieldCheck,
  Users,
  MapPin,
  Image as ImageIcon,
  UserRound,
  X,
} from "lucide-react";

import { getAbout } from "../services/aboutService";
import { imageUrl } from "../services/api";
import "./About.css";

/* =========================================
   CORE VALUES DATA
========================================= */

const valueIcons = {
  compassion: Heart,
  dignity: HandHeart,
  responsibility: ShieldCheck,
  community: Users,
};

/* Decorative line art; hidden from assistive technology */
const art = {
  leaf: 'M20 118C40 80 50 50 46 6M45 30C25 28 16 16 14 4C32 6 44 14 45 30M47 55C68 52 78 38 80 24C62 28 49 38 47 55M38 82C18 82 8 70 4 58C22 58 35 66 38 82',
  paws: 'M22 96a11 9 0 1 0 .1 0M8 84a4 5 0 1 0 .1 0M18 76a4 5 0 1 0 .1 0M31 77a4 5 0 1 0 .1 0M62 46a11 9 0 1 0 .1 0M48 34a4 5 0 1 0 .1 0M58 26a4 5 0 1 0 .1 0M71 27a4 5 0 1 0 .1 0',
  people: 'M25 42a10 10 0 1 0 .1 0M65 42a10 10 0 1 0 .1 0M5 100C5 62 45 62 45 100M45 100C45 62 85 62 85 100M45 30C25 16 34 2 45 12C56 2 65 16 45 30',
};

function Art({ type, className = '' }) {
  return (
    <svg className={`about-art ${className}`} viewBox="0 0 90 120" aria-hidden="true" focusable="false">
      <path d={art[type]} />
    </svg>
  );
}

/* =========================================
   IMAGE COMPONENT
========================================= */

function AboutImage({
  src,
  label,
  className = "",
  eager = false,
  icon: Icon = ImageIcon,
}) {
  const [loadedSrc, setLoadedSrc] = useState(null);
  const loaded = Boolean(src && loadedSrc === src);

  return (
    <div className={`about-image ${className}`}>
      {!loaded && (
        <div
          className="about-image-placeholder"
          role="img"
          aria-label={label}
        >
          <Icon
            size={34}
            strokeWidth={1.4}
            aria-hidden="true"
          />

          {src && <span>
            {label}
          </span>}
        </div>
      )}

      {src && (
        <img
          src={imageUrl(src)}
          alt={label}
          loading={eager ? "eager" : "lazy"}
          decoding="async"
          className={loaded ? "about-image-loaded" : ""}
          onLoad={() => setLoadedSrc(src)}
          onError={() => setLoadedSrc(null)}
          aria-hidden={!loaded}
        />
      )}
    </div>
  );
}

/* Concise copy. Overrides the longer admin text until the database is updated. */
const COPY = {
  who: 'We work for animals that are hurt, abandoned or vulnerable, and for people who need practical help. Our focus is rescue and care, human support and community awareness. You can volunteer with us or get in touch to ask how to help.',
  animal: 'Our work for animals covers rescue, care and rehabilitation. You can help by contacting us about an animal in need, learning responsible animal care, and encouraging your neighbourhood to treat street and companion animals well.',
  human: 'We offer practical assistance to people in need, supported by awareness and community participation. You can help by volunteering your time, telling us about local needs, or joining our outreach.',
  values: {
    compassion: 'We respond to animals and people in need with patience and care.',
    dignity: 'Every person and animal deserves to be treated with respect.',
    responsibility: 'We aim to act carefully, honestly and in the interest of those helped.',
    community: 'Lasting welfare grows when neighbours, volunteers and supporters take part together.',
  },
  mission: 'To protect and care for animals, support people in need, and encourage communities to take part in welfare work.',
  vision: 'Communities where animals are safe and people in need are not left unsupported.',
  team: 'Meet the people behind our animal and human welfare work.',
};

/* Demonstration profiles: local development only, never in production builds. */
const PHOTO = n => `/images/about/team-${n}.jpg`;
const PREVIEW = import.meta.env.DEV ? [
  ['Aarav Mehta', 'Animal Rescue Coordinator', 'Coordinates rescue requests and follow-up care.'],
  ['Priya Nair', 'Feeding Programme Lead', 'Plans feeding rounds with local volunteers.'],
  ['Rohan Verma', 'Human Welfare Coordinator', 'Organises practical support for people in need.'],
  ['Sneha Kapoor', 'Community Outreach Lead', 'Connects neighbourhoods with welfare activities.'],
  ['Vikram Singh', 'Volunteer Coordinator', 'Helps new volunteers find suitable roles.'],
  ['Ananya Sharma', 'Welfare Awareness Lead', 'Runs talks on responsible animal care.'],
  ['Kabir Malhotra', 'Rescue Support Associate', 'Assists with transport and supplies.'],
].map(([name, designation, description], i) => ({ id: `preview-${i + 4}`, name, designation, description, image: PHOTO(i + 4) })) : [];

function useReducedMotion() {
  const query = '(prefers-reduced-motion: reduce)';
  const [reduced, setReduced] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const media = window.matchMedia(query);
    const update = () => setReduced(media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  return reduced;
}

/* Hover (mouse), keyboard focus and swipe handling for both carousels */
function useHold(move) {
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const start = useRef(null);
  return {
    held: hover || focus,
    props: {
      onPointerEnter: e => e.pointerType === 'mouse' && setHover(true),
      onPointerLeave: () => setHover(false),
      onFocus: e => e.target.matches(':focus-visible') && setFocus(true),
      onBlur: e => !e.currentTarget.contains(e.relatedTarget) && setFocus(false),
      onTouchStart: e => { start.current = [e.touches[0].clientX, e.touches[0].clientY]; },
      onTouchEnd: e => {
        if (!start.current) return;
        const x = e.changedTouches[0].clientX - start.current[0];
        const y = e.changedTouches[0].clientY - start.current[1];
        if (Math.abs(x) > 45 && Math.abs(x) > Math.abs(y)) move(x < 0 ? 1 : -1);
        start.current = null;
      },
    },
  };
}

const Sprig = ({ className }) => (
  <svg className={`about-sprig ${className}`} viewBox="0 0 100 160" aria-hidden="true">
    <path className="about-sprig-stem" d="M45 160C62 112 62 62 50 10" />
    {[[50,14,0],[37,42,-48],[72,50,45],[38,82,-55],[76,92,50],[34,120,-60],[70,130,55]].map(([x, y, r]) => <path key={y} d="M0 -17C11 -8 11 8 0 17C-11 8 -11 -8 0 -17Z" transform={`translate(${x} ${y}) rotate(${r})`} />)}
  </svg>
);
const Paws = () => (
  <svg className="about-paws" viewBox="0 0 100 100" aria-hidden="true">
    <path id="about-paw" d="M50 48c-16 0-28 22-20 32 6 7 13-1 20-1s14 8 20 1c8-10-4-32-20-32ZM17 34a10 13 0 1 0 .1 0ZM37 12a10 13 0 1 0 .1 0ZM63 12a10 13 0 1 0 .1 0ZM83 34a10 13 0 1 0 .1 0Z" />
  </svg>
);

function Intro({ slides, hash }) {
  const [slide, setSlide] = useState(0);
  const reduced = useReducedMotion();
  const [playing, setPlaying] = useState(true);
  const move = step => setSlide(i => (i + step + slides.length) % slides.length);
  const { held, props } = useHold(move);
  useEffect(() => {
    if (hash === '#human-rescue') { setSlide(2); setPlaying(false); }
  }, [hash]);
  useEffect(() => {
    if (!playing || held || reduced) return;
    const timer = setTimeout(() => move(1), 13000);
    return () => clearTimeout(timer);
  }, [slide, playing, held, reduced]);

  return (
    <section className="about-intro" aria-roledescription="carousel" aria-label="About our work" {...props}>
      <div className="about-container">
        <div className="about-intro-controls">
          {slides.map((item, i) => (
            <button key={item.tab} type="button" aria-pressed={i === slide} onClick={() => setSlide(i)}>{item.tab}</button>
          ))}
          <span />
          <button type="button" aria-label="Previous section" onClick={() => move(-1)}><ChevronLeft size={18} /></button>
          {!reduced && <button type="button" aria-label={playing ? 'Pause slides' : 'Play slides'} onClick={() => setPlaying(v => !v)}>{playing ? <Pause size={18} /> : <Play size={18} />}</button>}
          <button type="button" aria-label="Next section" onClick={() => move(1)}><ChevronRight size={18} /></button>
        </div>
        <div className="about-slides">
          {slides.map((item, i) => (
            <div key={item.tab} id={item.id} className={`about-slide about-slide-${i}${i === slide ? ' is-active' : ''}`}>
              <svg className="about-waves" viewBox="0 0 600 100" preserveAspectRatio="none" aria-hidden="true">
                <path d="M0 70C120 20 260 100 400 60S560 30 600 40V100H0Z" />
                <path d="M0 90C160 50 280 110 440 80S560 70 600 66V100H0Z" />
              </svg>
              <Sprig className="about-sprig-left" />
              <Sprig className="about-sprig-right" />
              <Paws />
              <figure>
                <div className="about-frame">
                  <img className="about-frame-backdrop" src={item.image} alt="" aria-hidden="true" />
                  <img className="about-frame-photo" src={item.image} alt={item.alt} />
                </div>
                <span className="about-frame-badge"><item.Icon size={26} aria-hidden="true" /></span>
                {item.caption && <figcaption>{item.caption}</figcaption>}
              </figure>
              <div className="about-heading">
                <span className="about-slide-label"><PawPrint size={14} aria-hidden="true" />{item.tab}</span>
                <h2>{item.title} <em>{item.accent}</em></h2>
                <p>{item.text}</p>
                <ul className="about-points">
                  {item.points.map(([Icon, label]) => <li key={label}><Icon size={18} aria-hidden="true" />{label}</li>)}
                </ul>
                {item.to && <Link to={item.to} className="about-text-link">{item.link}<ArrowUpRight size={17} aria-hidden="true" /></Link>}
              </div>
              <Art type={item.art} className="about-slide-art" />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Coverflow({ members }) {
  const n = members.length;
  const [{ active, previous }, setPosition] = useState({ active: 0, previous: 0 });
  const [stopped, setStopped] = useState(false);
  const reduced = useReducedMotion();
  const go = index => setPosition(p => ({ active: (index + n) % n, previous: p.active }));
  const move = step => setPosition(p => ({ active: (p.active + step + n) % n, previous: p.active }));
  const { held, props } = useHold(move);
  useEffect(() => {
    if (n < 2 || held || stopped || reduced) return;
    const timer = setTimeout(() => move(1), 4500);
    return () => clearTimeout(timer);
  }, [active, n, held, stopped, reduced]);
  const offset = (i, centre) => ((i - centre + n + Math.floor(n / 2)) % n) - Math.floor(n / 2);

  return (
    <div
      className="about-flow" role="group" tabIndex={0} {...props}
      aria-label="Team members. Use left and right arrow keys to browse."
      onKeyDown={e => {
        if (e.key === 'ArrowLeft') move(-1);
        if (e.key === 'ArrowRight') move(1);
      }}
    >
      {!reduced && n > 1 && <button type="button" className="about-flow-stop" onClick={() => setStopped(v => !v)}>{stopped ? 'Resume rotation' : 'Stop rotation'}</button>}
      {members.map((member, i) => {
        const position = offset(i, active);
        const wrapped = Math.abs(position - offset(i, previous % n)) > n / 2;
        return (
          <div
            key={member.id}
            className={`about-flow-card${wrapped ? ' is-wrapped' : ''}`}
            data-position={Math.max(-3, Math.min(3, position))}
            aria-hidden={Math.abs(position) > 2}
            onClick={() => position && go(i)}
          >
            <AboutImage src={member.image} label={member.name} icon={UserRound} className="about-flow-image" />
            <div className="about-flow-info">
              <h3>{member.name}</h3>
              <p>{member.designation}</p>
              {member.verified === false && <span>Representative portrait, not a staff member</span>}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* =========================================
   ABOUT PAGE
========================================= */

export default function About() {
  const { settings } = useSettings();
  const { hash } = useLocation();
  const contact = contactDetails(settings.contact);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [showAllTeam, setShowAllTeam] = useState(false);

  useEffect(() => {
    if (!showAllTeam) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = event => {
      if (event.key === 'Escape') setShowAllTeam(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [showAllTeam]);

  useEffect(() => {
    const controller = new AbortController();
    getAbout(controller.signal)
      .then(setData)
      .catch(error => {
        if (!controller.signal.aborted) setError(error.message);
      });
    return () => controller.abort();
  }, [attempt]);

  useEffect(() => {
    if (data && hash === '#human-rescue') {
      document.getElementById('human-rescue')?.scrollIntoView({ block: 'start' });
    }
  }, [data, hash]);

  usePageMetadata(data?.metadata ? { ...settings.metadata, ...data.metadata, ogImage: data.metadata.ogImage || settings.metadata.ogImage } : settings.metadata);

  if (!data && !error) return <PageLoading />;
  if (!data) {
    return (
      <article className="about-page" aria-labelledby="about-title">
        <section className="about-section about-container about-load-state">
          <h1 id="about-title">About Us</h1>
          {error
            ? (
              <>
                <p role="alert">About Us content is temporarily unavailable.</p>
                <button
                  type="button"
                  className="about-retry"
                  onClick={() => {
                    setError('');
                    setAttempt(value => value + 1);
                  }}
                >Try again</button>
              </>
            )
            : <p role="status">Loading About Us…</p>}
        </section>
      </article>
    );
  }

  const { banner, introduction, story, purpose, values, team } = data;
  const teamCards = [...[...team.members].sort((a, b) => a.order - b.order), ...PREVIEW];
  const slides = [
    { tab: 'Who We Are', Icon: HeartHandshake, title: 'A community for', accent: 'animal and human welfare', points: [[PawPrint, 'Rescue and care'], [HeartHandshake, 'Human support'], [Users, 'Community awareness']], art: 'leaf', image: '/images/home/about.jpg', alt: 'Representative image of animal care', caption: 'Representative image', text: `${contact.location ? `Based in ${contact.location}, Kind Pet Soul is` : 'Kind Pet Soul is'} an animal and human welfare NGO. ${COPY.who}`, to: '/volunteer', link: 'Volunteer with us' },
    { tab: 'Animal Welfare', Icon: PawPrint, title: 'Rescue, care and', accent: 'a better life for animals', points: [[PawPrint, 'Animal rescue'], [Heart, 'Care'], [ShieldCheck, 'Rehabilitation']], art: 'paws', image: imageUrl(introduction.image), alt: introduction.imageAlt, caption: introduction.caption, text: COPY.animal, to: '/animal-rescue', link: 'Explore Animal Welfare' },
    { tab: 'Human Welfare', Icon: HandHeart, id: 'human-rescue', title: 'Support and dignity', accent: 'for people in need', points: [[HandHeart, 'Practical help'], [HeartHandshake, 'Awareness'], [Users, 'Participation']], art: 'people', image: imageUrl(story.image), alt: story.imageAlt, text: COPY.human, to: '/human-welfare', link: story.buttonText },
  ];
  return (
    <article
      className="about-page"
      aria-labelledby="about-title"
    >
      {/* HERO BANNER */}

      <header className="about-hero">
        <AboutImage
          src={banner.image}
          label={banner.alt}
          className="about-hero-image"
          eager
        />

        <svg className="about-wave" viewBox="0 0 1440 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
          <path fill="#EAF5ED" d="M0 50C160 50 220 22 380 22S580 82 740 82S940 30 1100 30S1300 55 1440 55V100H0Z" />
          <path fill="#fff" d="M0 62C160 62 220 34 380 34S580 94 740 94S940 42 1100 42S1300 67 1440 67V100H0Z" />
        </svg>

        <div className="about-container about-hero-content">
          <h1 id="about-title" className="about-sr-only">About Us</h1>

          <span className="about-location">
            <MapPin size={15} aria-hidden="true" />
            {contact.location}
          </span>

          <nav
            className="about-breadcrumb"
            aria-label="Breadcrumb"
          >
            <Link to="/">Home</Link>

            <ChevronRight
              size={14}
              aria-hidden="true"
            />

            <span aria-current="page">About Us</span>
          </nav>
        </div>
      </header>

      <Intro slides={slides} hash={hash} />

      {/* CORE VALUES — REDESIGNED */}

      <section
        className="about-section about-values"
        aria-labelledby="about-values-title"
      >
        <div className="about-container">
          <div className="about-heading about-heading-center">
            <span className="about-eyebrow">
              {values.eyebrow}
            </span>

            <h2 id="about-values-title">
              {values.heading}
              {" "}
              <em>
                {values.highlightedText}
              </em>
            </h2>
          </div>

          <div className="about-values-grid">
            {values.items.map(({ key, title, description }, index) => {
              const Icon = valueIcons[key];
              return (
                <div
                  className="about-value"
                  key={key}
                >
                  <div className="about-value-top">
                    <span className="about-value-number" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                    <span className="about-value-icon">
                      <Icon
                        size={28}
                        strokeWidth={1.7}
                        aria-hidden="true"
                      />
                    </span>
                  </div>

                  <div className="about-value-content">
                    <h3>
                      {title}
                    </h3>
                    <p>
                      {COPY.values[key] || description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* MISSION AND VISION */}

      <section
        className="about-section about-purpose"
        aria-labelledby="about-purpose-title"
      >
        <Art type="leaf" className="art-a" />
        <Art type="leaf" className="art-b" />
        <div className="about-container">
          <div className="about-heading about-heading-center">
            <span className="about-eyebrow">
              {purpose.eyebrow}
            </span>

            <h2 id="about-purpose-title">
              {purpose.heading}
            </h2>
          </div>

          <div className="about-purpose-grid">
            <div className="about-purpose-card">
              <span className="about-icon">
                <HeartHandshake
                  size={32}
                  aria-hidden="true"
                />
              </span>

              <div>
                <h3>
                  {purpose.mission.title}
                </h3>

                <p>
                  {COPY.mission}
                </p>
              </div>
            </div>

            <div className="about-purpose-card">
              <span className="about-icon">
                <Eye size={32} aria-hidden="true" />
              </span>

              <div>
                <h3>
                  {purpose.vision.title}
                </h3>

                <p>
                  {COPY.vision}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* OUR TEAM */}
      {teamCards.length > 0 && <section
        className="about-section about-team"
        aria-labelledby="about-team-title"
      >
        <div className="about-container">
          <div className="about-heading about-heading-center">
            <span className="about-eyebrow">
              {team.eyebrow}
            </span>

            <h2 id="about-team-title">
              {team.heading}
            </h2>

            <p>
              {COPY.team}
            </p>
          </div>

          <Sprig className="about-team-sprig about-sprig-left" />
          <Sprig className="about-team-sprig about-sprig-right" />
          <Coverflow key={teamCards.length} members={teamCards} />
          <div className="about-team-actions">
            <button type="button" className="about-team-view-all" onClick={() => setShowAllTeam(true)}>
              View all ({teamCards.length})
              <ChevronRight size={16} aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>}

      {showAllTeam && (
        <div
          className="about-team-modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setShowAllTeam(false);
          }}
        >
          <section
            className="about-team-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="about-team-modal-title"
          >
            <header className="about-team-modal-header">
              <div>
                <span className="about-eyebrow">{team.eyebrow}</span>
                <h2 id="about-team-modal-title">{team.heading}</h2>
                <p>{teamCards.length} team members</p>
              </div>
              <button
                type="button"
                className="about-team-modal-close"
                autoFocus
                aria-label="Close team members dialog"
                onClick={() => setShowAllTeam(false)}
              >
                <X size={20} />
              </button>
            </header>
            <div className="about-team-modal-body">
              <div className="about-team-modal-grid">
                {teamCards.map((member) => (
                  <div className="about-team-card" key={member.id}>
                    <AboutImage
                      src={member.image}
                      label={member.name}
                      icon={UserRound}
                      className="about-team-image"
                    />
                    <div className="about-team-info">
                    {member.verified === false && <span className="about-team-note">Representative portrait, not a staff member</span>}
                      <h3>{member.name}</h3>
                      <p>{member.designation}</p>
                      {member.description && <p className="about-team-bio">{member.description}</p>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </div>
      )}
    </article>
  );
}