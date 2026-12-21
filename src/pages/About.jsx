import MobileParagraph from '../components/MobileParagraph';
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

        <div className="about-container about-hero-content">
          <h1
            id="about-title"
            className="about-hero-label"
          >
            <PawPrint size={19} aria-hidden="true" />
            About Us
          </h1>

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

      {/* ANIMAL WELFARE */}

      <section
        className="about-section about-intro"
        aria-labelledby="about-intro-title"
      >
        <div className="about-container about-split">
          <div className="about-heading">
            <span className="about-eyebrow">
              {introduction.eyebrow}
            </span>

            <h2 id="about-intro-title">
              {introduction.heading}
              {" "}
              <em>
                {introduction.highlightedText}
              </em>
            </h2>

            {introduction.paragraphs.map((paragraph, index) => (
              <MobileParagraph key={index}>
                {paragraph}
              </MobileParagraph>
            ))}
          </div>

          <div className="about-photo about-photo-intro">
            <AboutImage
              src={introduction.image}
              label={introduction.imageAlt}
              className="about-intro-image"
            />

            {introduction.caption && (
              <span className="about-photo-label">
                <PawPrint size={16} aria-hidden="true" />
                {introduction.caption}
              </span>
            )}
          </div>
        </div>
      </section>

      {/* HUMAN WELFARE */}

      <section
        id="human-rescue"
        className="about-section about-story"
        aria-labelledby="about-story-title"
      >
        <div className="about-container about-split about-story-grid">
          <div className="about-photo about-photo-story">
            <AboutImage
              src={story.image}
              label={story.imageAlt}
              className="about-story-image"
            />
          </div>

          <div className="about-heading">
            <span className="about-eyebrow">
              {story.eyebrow}
            </span>

            <h2 id="about-story-title">
              {story.heading}
              {" "}
              <em>
                {story.highlightedText}
              </em>
            </h2>

            {story.paragraphs.map((paragraph, index) => (
              <MobileParagraph key={index}>
                {paragraph}
              </MobileParagraph>
            ))}

            <Link
              to="/human-welfare"
              className="about-text-link"
            >
              {story.buttonText}

              <ArrowUpRight
                size={17}
                aria-hidden="true"
              />
            </Link>
          </div>
        </div>
      </section>

      {/* MISSION AND VISION */}

      <section
        className="about-section about-purpose"
        aria-labelledby="about-purpose-title"
      >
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

                <MobileParagraph>
                  {purpose.mission.description}
                </MobileParagraph>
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

                <MobileParagraph>
                  {purpose.vision.description}
                </MobileParagraph>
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

            <MobileParagraph>
              {values.description}
            </MobileParagraph>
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
                    <span className="about-value-icon">
                      <Icon
                        size={28}
                        strokeWidth={1.7}
                        aria-hidden="true"
                      />
                    </span>

                    <span
                      className="about-value-number"
                      aria-hidden="true"
                    >
                      {String(index + 1).padStart(2, "0")}
                    </span>
                  </div>

                  <div className="about-value-content">
                    <h3>
                      {title}
                    </h3>
                    <MobileParagraph>
                      {description}
                    </MobileParagraph>
                  </div>

                  <span
                    className="about-value-accent"
                    aria-hidden="true"
                  />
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
              {teamCards.length > 0 && (
                <>
                  {' '}
                  <button
                    type="button"
                    className="about-team-view-all"
                    onClick={() => setShowAllTeam(true)}
                  >
                    View all ({teamCards.length})
                    <ChevronRight size={15} aria-hidden="true" />
                  </button>
                </>
              )}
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
                    <h3>
                      {member.name}
                    </h3>

                    <p>
                      {member.designation}
                    </p>
                  </div>
                </div>
              ))}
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
                <MobileParagraph>{teamCards.length} team members</MobileParagraph>
              </div>
              <button
                type="button"
                className="about-team-modal-close"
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
                      <h3>{member.name}</h3>
                      <p>{member.designation}</p>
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
