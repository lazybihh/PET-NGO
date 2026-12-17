
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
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

// Restore page metadata when navigating away, so it never leaks to other routes.
function useAboutMetadata(metadata) {
  useEffect(() => {
    if (!metadata) return;
    const previousTitle = document.title;
    const changes = [];
    function setMeta(attribute, name, value) {
      let element = document.head.querySelector(`meta[${attribute}="${name}"]`);
      const existing = Boolean(element);
      if (!element) {
        element = document.createElement('meta');
        element.setAttribute(attribute, name);
        document.head.appendChild(element);
      }
      changes.push({ element, existing, previous: element.getAttribute('content') });
      element.setAttribute('content', value);
    }
    document.title = metadata.title;
    setMeta('name', 'description', metadata.description);
    setMeta('property', 'og:title', metadata.title);
    setMeta('property', 'og:description', metadata.description);
    if (metadata.ogImage) {
      setMeta('property', 'og:image', new URL(imageUrl(metadata.ogImage), window.location.origin).href);
    }
    return () => {
      document.title = previousTitle;
      changes.forEach(({ element, existing, previous }) => {
        if (!existing) element.remove();
        else if (previous === null) element.removeAttribute('content');
        else element.setAttribute('content', previous);
      });
    };
  }, [metadata]);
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
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    getAbout(controller.signal)
      .then(setData)
      .catch(error => {
        if (!controller.signal.aborted) setError(error.message);
      });
    return () => controller.abort();
  }, [attempt]);

  useAboutMetadata(data?.metadata);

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
  const publishedTeam = [...team.members].sort((a, b) => a.order - b.order);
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
            Rohtak, Haryana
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
              <p key={index}>
                {paragraph}
              </p>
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

      {/* OUR STORY */}

      <section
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
              <p key={index}>
                {paragraph}
              </p>
            ))}

            <Link
              to="/activities"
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
                    <p>
                      {description}
                    </p>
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
      <section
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
            {publishedTeam.length
              ? publishedTeam.map((member) => (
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
              ))
              : Array.from({ length: 3 }, (_, index) => (
                <div className="about-team-card about-team-placeholder" key={index} aria-hidden="true">
                  <AboutImage
                    label=""
                    icon={UserRound}
                    className="about-team-image"
                  />
                  <div className="about-team-info">
                    <span className="about-team-placeholder-line" />
                    <span className="about-team-placeholder-line about-team-placeholder-line-short" />
                  </div>
                </div>
              ))}
          </div>
          {!publishedTeam.length && (
            <p className="about-team-empty">Team profiles are not currently available.</p>
          )}
        </div>
      </section>
    </article>
  );
}
