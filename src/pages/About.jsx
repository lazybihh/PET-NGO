import PageLoading from '../components/PageLoading';
import { useSettings, contactDetails, usePageMetadata } from '../services/settingsService';

import React, { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  ArrowUpRight,
  ChevronRight,
  Eye,
  Heart,
  HeartHandshake,
  HandHeart,
  ShieldCheck,
  Users,
  PawPrint,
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
  const teamCards = [...team.members].sort((a, b) => a.order - b.order);
  const visibleTeamCards = teamCards.slice(0, 3);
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

      {/* WHO WE ARE */}

      <section className="about-section about-who" aria-labelledby="about-who-title">
        <div className="about-container about-who-grid">
          <figure className="about-figure">
            <img className="about-who-photo" src="/images/home/about.jpg" width="588" height="392" alt="Representative image of animal care" />
            <figcaption>Representative image</figcaption>
            <Art type="leaf" className="art-a" />
            <div className="about-note">
              <strong>{values.heading} {values.highlightedText}</strong>
              <span>{values.items.map(item => item.title).join(', ')}</span>
            </div>
          </figure>
          <div className="about-heading">
            <span className="about-eyebrow">Who we are</span>
            <h2 id="about-who-title">A community built on <em>compassion</em></h2>
            <p>Kind Pet Soul is an animal and human welfare NGO{contact.location ? ` based in ${contact.location}` : ''}. We work to rescue, care for and rehabilitate animals.</p>
            <p>We also extend support to people in need through practical assistance, awareness and community participation.</p>
            <ul className="about-pillars">
              <li><PawPrint aria-hidden="true" />Rescue and care</li>
              <li><HeartHandshake aria-hidden="true" />Human support</li>
              <li><Users aria-hidden="true" />Awareness and outreach</li>
            </ul>
          </div>
        </div>
      </section>

      {/* ANIMAL WELFARE */}

      <section className="about-section about-animal" aria-labelledby="about-intro-title">
        <div className="about-container about-split">
          <div className="about-heading">
            <span className="about-eyebrow">{introduction.eyebrow}</span>
            <h2 id="about-intro-title">{introduction.heading} <em>{introduction.highlightedText}</em></h2>
            {introduction.paragraphs.map((paragraph, index) => <p key={index}>{paragraph}</p>)}
            <Link to="/animal-rescue" className="about-text-link">
              Explore Animal Welfare
              <ArrowUpRight size={17} aria-hidden="true" />
            </Link>
          </div>
          <figure className="about-figure">
            <AboutImage src={introduction.image} label={introduction.imageAlt} />
            {introduction.caption && <figcaption>{introduction.caption}</figcaption>}
            <Art type="paws" className="art-a" />
            <Art type="leaf" className="art-b" />
            {values.items.find(item => item.key === 'compassion') && (
              <span className="about-tag"><PawPrint size={20} aria-hidden="true" />{values.items.find(item => item.key === 'compassion').title}</span>
            )}
          </figure>
        </div>
      </section>

      {/* HUMAN WELFARE */}

      <section id="human-rescue" className="about-section about-human" aria-labelledby="about-story-title">
        <div className="about-container about-split">
          <div className="about-heading">
            <span className="about-eyebrow">{story.eyebrow}</span>
            <h2 id="about-story-title">{story.heading} <em>{story.highlightedText}</em></h2>
            {story.paragraphs.map((paragraph, index) => <p key={index}>{paragraph}</p>)}
            <Link to="/human-welfare" className="about-text-link">
              {story.buttonText}
              <ArrowUpRight size={17} aria-hidden="true" />
            </Link>
          </div>
          <figure className="about-figure">
            <AboutImage src={story.image} label={story.imageAlt} />
            <Art type="people" className="art-a" />
            <Art type="leaf" className="art-b" />
            {values.items.find(item => item.key === 'community') && (
              <span className="about-tag"><HandHeart size={20} aria-hidden="true" />{values.items.find(item => item.key === 'community').title}</span>
            )}
          </figure>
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
                  {purpose.mission.description}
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
                  {purpose.vision.description}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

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

            <p>
              {values.description}
            </p>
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
                      {description}
                    </p>
                  </div>
                </div>
              );
            })}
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
              {team.description}
            </p>
          </div>

          <div className="about-team-grid">
            {visibleTeamCards.map((member) => (
                <div
                  className="about-team-card"
                  key={member.id}
                >
                  <AboutImage
                    src={member.image}
                    label={member.name}
                    icon={UserRound}
                    className="about-team-image"
                  />

                  <div className="about-team-info">
                    {member.verified === false && <span className="about-team-note">Representative portrait, not a staff member</span>}
                    <h3>
                      {member.name}
                    </h3>

                    <p>
                      {member.designation}
                    </p>

                    {member.description && <p className="about-team-bio">{member.description}</p>}
                  </div>
                </div>
              ))}
          </div>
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