
import React, { useState } from "react";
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

import "./About.css";

/* =========================================
   CORE VALUES DATA
========================================= */

const values = [
  {
    title: "Compassion",
    icon: Heart,
    text: "Respond to every life with kindness, care and empathy.",
  },
  {
    title: "Dignity",
    icon: HandHeart,
    text: "Respect animals and people without judgement or discrimination.",
  },
  {
    title: "Responsibility",
    icon: ShieldCheck,
    text: "Act thoughtfully and make decisions that protect vulnerable lives.",
  },
  {
    title: "Community",
    icon: Users,
    text: "Bring people together through kindness and shared responsibility.",
  },
];

/* =========================================
   TEAM DATA
========================================= */

// Replace with verified team information.

const team = Array.from({ length: 3 }, (_, i) => ({
  id: i + 1,
  name: "",
  role: "",
  file: `team-${i + 1}.jpg`,
}));

/* =========================================
   IMAGE COMPONENT
========================================= */

function AboutImage({
  file,
  src,
  label,
  className = "",
  eager = false,
  icon: Icon = ImageIcon,
}) {
  const [loaded, setLoaded] = useState(false);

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

          <span>{label}</span>
        </div>
      )}

      {file && (
        <img
          src={src || `/images/about/${file}`}
          alt={label}
          loading={eager ? "eager" : "lazy"}
          decoding="async"
          className={loaded ? "about-image-loaded" : ""}
          onLoad={() => setLoaded(true)}
          onError={() => setLoaded(false)}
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
  return (
    <article
      className="about-page"
      aria-labelledby="about-title"
    >
      {/* HERO BANNER */}

      <header className="about-hero">
        <AboutImage
          file="banner-share.jpg"
          src="/images/banner-share.jpg"
          label="Animal welfare banner"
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
              Who we are
            </span>

            <h2 id="about-intro-title">
              Compassion has <em>no boundaries.</em>
            </h2>

            <p>
              Kind Pet Soul is a community-driven initiative
              in Rohtak, Haryana, dedicated to animal welfare
              and the well-being of people in need.
            </p>

            <p>
              Our focus includes animal rescue and care,
              feeding street animals, encouraging responsible
              adoption and supporting people in need. We
              believe that access to care and a sense of
              dignity should not depend on whether a life
              is human or animal.
            </p>

            <p>
              Through community participation, we aim to
              connect people who want to help with
              opportunities to make a difference. Whether
              through volunteering, sharing concerns about
              animals in need or contributing essential
              supplies, everyday acts of kindness can help
              build a more caring Rohtak.
            </p>
          </div>

          <div className="about-photo about-photo-intro">
            <AboutImage
              file="about-intro.jpg"
              label="Illustrative animal and community welfare photograph"
              className="about-intro-image"
            />

            <span className="about-photo-label">
              <PawPrint size={16} aria-hidden="true" />
              Care for every life
            </span>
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
              file="our-story.jpg"
              label="Illustrative community care photograph"
              className="about-story-image"
            />
          </div>

          <div className="about-heading">
            <span className="about-eyebrow">
              Our story
            </span>

            <h2 id="about-story-title">
              Built on <em>kindness.</em>
            </h2>

            <p>
              The idea behind Kind Pet Soul is simple:
              kindness should extend to every life.
              Street animals need food, safety and care,
              while people facing difficult circumstances
              deserve understanding and practical support.
              These needs are different, but both call
              for compassion.
            </p>

            <p>
              Our purpose is to encourage a culture where
              helping others becomes part of everyday life,
              rather than an occasional gesture. By bringing
              animal welfare and human welfare together,
              we hope to inspire greater awareness,
              responsible action and lasting community
              involvement.
            </p>

            <p>
              We welcome people who share this belief
              and want to contribute in whatever way
              they can.
            </p>

            <Link
              to="/activities"
              className="about-text-link"
            >
              Explore our activities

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
              Our purpose
            </span>

            <h2 id="about-purpose-title">
              Our mission &amp; vision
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
                <h3>Our mission</h3>

                <p>
                  To support animals and people in need
                  through compassionate care and meaningful
                  community participation. We aim to
                  encourage responsible adoption, animal
                  feeding and practical assistance while
                  making it easier for people to contribute
                  to welfare efforts.
                </p>
              </div>
            </div>

            <div className="about-purpose-card">
              <span className="about-icon">
                <Eye size={32} aria-hidden="true" />
              </span>

              <div>
                <h3>Our vision</h3>

                <p>
                  A kinder community where animals are
                  treated with care and every person is
                  respected and valued. We envision a
                  future in which awareness, empathy and
                  shared responsibility make compassion
                  a natural part of everyday life.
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
              Our core values
            </span>

            <h2 id="about-values-title">
              What we <em>believe in.</em>
            </h2>

            <p>
              The principles that guide our care for every life.
            </p>
          </div>

          <div className="about-values-grid">
            {values.map(
              ({ title, icon: Icon, text }, index) => (
                <div
                  className="about-value"
                  key={title}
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
                    <h3>{title}</h3>
                    <p>{text}</p>
                  </div>

                  <span
                    className="about-value-accent"
                    aria-hidden="true"
                  />
                </div>
              )
            )}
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
              Our people
            </span>

            <h2 id="about-team-title">
              The people behind the purpose
            </h2>

            <p>
              The people who bring kindness and community
              care together. Team profiles will be added soon.
            </p>
          </div>

          <div className="about-team-grid">
            {team.map((member) => (
              <div
                className="about-team-card"
                key={member.id}
              >
                <AboutImage
                  file={member.file}
                  label={
                    member.name ||
                    "Team photograph pending"
                  }
                  icon={UserRound}
                  className="about-team-image"
                />

                <div className="about-team-info">
                  <h3>
                    {member.name || "Team member"}
                  </h3>

                  <p>
                    {member.role || "Profile coming soon"}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </article>
  );
}
