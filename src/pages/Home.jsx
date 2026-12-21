import MobileParagraph from '../components/MobileParagraph';
import PageLoading from '../components/PageLoading';
import { useMedia } from '../services/mediaService';
import { useSettings, contactDetails, usePageMetadata } from '../services/settingsService';

import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  PawPrint,
  HeartHandshake,
  House,
  HandHeart,
  Package,
  Heart,
  Users,
  MapPin,
  Utensils,
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
} from 'lucide-react';

import { useAnimals, adoptionImage } from '../services/adoptionService';
import './Home.css';
import { useHome, selectHomeRecords } from '../services/homeService';

const actionLinks = [
  { to: '/report-rescue', icon: HandHeart },
  { to: '/request-help', icon: HandHeart },
  { to: '/adoption', icon: House },
  { to: '/volunteer', icon: Users },
];
const workLinks = [
  { to: '/animal-rescue', icon: HeartHandshake },
  { to: '/animal-feeding', icon: PawPrint },
  { to: '/human-welfare', icon: Users },
  { to: '/human-rescue', icon: HandHeart, fallbackImage: '/images/home-human-rescue.jpg' },
];
const involvementLinks = [
  { to: '/volunteer', icon: Users },
  { to: '/donate-supplies', icon: Package },
  { to: '/donate', icon: Heart },
];

// SAMPLE VALUES FOR PREVIEW ONLY.
// Replace with verified NGO statistics before publishing.
const stats = [
  {
    value: 250,
    suffix: '+',
    label: 'Animals rescued',
    icon: PawPrint,
  },
  {
    value: 5000,
    suffix: '+',
    label: 'Meals served',
    icon: Utensils,
  },
  {
    value: 120,
    suffix: '+',
    label: 'Families supported',
    icon: HandHeart,
  },
  {
    value: 40,
    suffix: '+',
    label: 'Active volunteers',
    icon: Users,
  },
].filter(stat => stat.verified === true);

function CountUp({ to, suffix = '' }) {
  const ref = useRef(null);
  const [val, setVal] = useState(0);

  useEffect(() => {
    const el = ref.current;

    const reduce = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    if (reduce || !('IntersectionObserver' in window)) {
      setVal(to);
      return;
    }

    let raf;

    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;

        io.disconnect();

        const start = performance.now();
        const duration = 1400;

        const tick = (now) => {
          const p = Math.min(
            (now - start) / duration,
            1
          );

          setVal(
            Math.round(to * (1 - Math.pow(1 - p, 3)))
          );

          if (p < 1) {
            raf = requestAnimationFrame(tick);
          }
        };

        raf = requestAnimationFrame(tick);
      },
      { threshold: 0.4 }
    );

    io.observe(el);

    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [to]);

  return (
    <span ref={ref}>
      {val.toLocaleString('en-IN')}
      <i className="home-impact-plus">{suffix}</i>
    </span>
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
  const actions = data.actions.map((card, index) => ({ ...card, ...actionLinks[index] }));
  const work = data.work.cards.map((card, index) => ({ ...card, ...workLinks[index] }));
  const involvement = data.involvement.cards.map((card, index) => ({ ...card, ...involvementLinks[index] }));
  const { settings } = useSettings();
  const { items: visibleAnimals, loading: adoptionLoading, error: adoptionError } = useAnimals();
  const contact = contactDetails(settings.contact);
  const [activeBanner, setActiveBanner] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const motion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    );

    if (paused || motion.matches) return;

    const timer = window.setInterval(() => {
      setActiveBanner(
        (i) => (i + 1) % banners.length
      );
    }, 5000);

    return () => window.clearInterval(timer);
  }, [paused, banners.length]);

  const goTo = (i) => {
    setActiveBanner(
      (i + banners.length) % banners.length
    );
  };

  const { data: activityMedia } = useMedia('activities');
  const { data: galleryMedia } = useMedia('gallery');
  const activities = activityMedia.records;
  const gallery = galleryMedia.records;

  // Supports both homepage images and shared adoption images.
  const image = (file, label, extra = '') => (
    <div className={`home-image ${extra}`}>
      <div
        className="home-image-placeholder"
        aria-hidden="true"
      >
        <ImageIcon size={32} strokeWidth={1.3} />
        <span>{label}</span>
      </div>

      {file && (
        <img
          src={
            file.startsWith('/uploads/')
              ? adoptionImage(file)
              : (file.startsWith('/images/') || /^https?:\/\//i.test(file))
              ? file
              : `/images/home/${file}`
          }
          key={file}
          alt={label}
          loading={
            extra === 'home-hero-image' ? 'eager' : 'lazy'
          }
          onError={(e) => {
            e.currentTarget.style.display = 'none';
          }}
        />
      )}
    </div>
  );

  const link = (to, text, extra = '') => (
    <Link
      to={to}
      className={`home-button ${extra}`}
    >
      {text}
      <ArrowUpRight size={17} />
    </Link>
  );

  // FEATURED ADOPTIONS
  // Uses the same data as Adoption and AnimalDetails.
  const adoptionList = selectHomeRecords(visibleAnimals.filter(animal => animal.status === 'available'), featured.animals, 4, animal => animal.featured)
    .map((animal) => ({
      id: animal.id,
      sample: animal.sample,
      file: animal.images?.[0] || '',
      name: animal.name,
      meta: [
        animal.species,
        animal.age,
        animal.gender,
      ]
        .filter(Boolean)
        .join(' · '),
      trait:
        animal.summary ||
        'Explore this animal’s profile and care information.',
      to: `/adoption/${animal.slug}`,
    }));

  const activityList = selectHomeRecords(activities, featured.activities, 2).map(item => ({ ...item, file: item.coverImage }));
  const galleryList = selectHomeRecords(gallery, featured.gallery, 5).map(item => ({ ...item, file: item.src, label: item.title }));

  return (
    <main className="home-page">

      {/* HERO */}
      <section
        className="home-hero"
        aria-label="Kind Pet Soul banners"
        aria-roledescription="carousel"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onFocus={() => setPaused(true)}
        onBlur={() => setPaused(false)}
      >
        {banners.map((b, index) => (
          <div
            key={b.id}
            className={`home-hero-slide ${
              index === activeBanner
                ? 'home-hero-slide-active'
                : ''
            }`}
            aria-hidden={index !== activeBanner}
          >
            {image(
              b.file,
              b.tag,
              'home-hero-image'
            )}
          </div>
        ))}

        <span className="home-hero-tag home-hero-tag-left">
          <MapPin size={15} />
          {contact.location}
        </span>

        <span
          className="home-hero-tag home-hero-tag-right"
          aria-live="polite"
        >
          {banners[activeBanner].tag}
        </span>

        <div className="home-hero-controls">
          <button
            type="button"
            className="home-hero-arrow"
            onClick={() => goTo(activeBanner - 1)}
            aria-label="Previous banner"
          >
            <ChevronLeft size={18} />
          </button>

          <div className="home-hero-dots">
            {banners.map((b, i) => (
              <button
                type="button"
                key={b.id}
                className={`home-hero-dot ${
                  i === activeBanner
                    ? 'home-hero-dot-active'
                    : ''
                }`}
                onClick={() => goTo(i)}
                aria-label={`Show banner ${i + 1}`}
                aria-current={i === activeBanner}
              />
            ))}
          </div>

          <button
            type="button"
            className="home-hero-arrow"
            onClick={() => goTo(activeBanner + 1)}
            aria-label="Next banner"
          >
            <ChevronRight size={18} />
          </button>
        </div>
      </section>

      {/* QUICK ACTIONS */}
      <section
        className="home-quick"
        aria-label="Quick actions"
      >
        <div className="home-container home-quick-grid">
          {actions.map(
            ({ title, text, to, icon: Icon }) => (
              <Link
                className="home-quick-item"
                to={to}
                key={to}
              >
                <Icon size={32} />

                <div>
                  <h3>{title}</h3>
                  <MobileParagraph>{text}</MobileParagraph>
                </div>

                <ArrowUpRight
                  className="home-quick-arrow"
                  size={18}
                />
              </Link>
            )
          )}
        </div>
      </section>

      {/* ABOUT */}
      <section className="home-about home-section">
        <div className="home-container home-about-grid">

          <div className="home-about-visual">
            <div className="home-about-main">
              {image(
                introduction.image,
                introduction.imageAlt
              )}
            </div>

            <div className="home-about-inset">
              {image(
                introduction.inset,
                introduction.insetAlt
              )}
            </div>

            <span className="home-about-badge">
              <PawPrint size={18} />
              {introduction.badge} {contact.location}
            </span>
          </div>

          <div className="home-heading">
            <span className="home-eyebrow">
              {introduction.eyebrow}
            </span>

            <h2>
              {introduction.heading} <em>{introduction.highlight}</em>
            </h2>

            <MobileParagraph>
              {introduction.description.replaceAll('{location}', contact.location)}
            </MobileParagraph>

            <MobileParagraph>
              {introduction.description2}
            </MobileParagraph>

            {link('/about', introduction.button)}
          </div>

        </div>
      </section>

      {/* OUR WORK */}
      <section className="home-work home-section">
        <div className="home-container">

          <header className="home-heading home-heading-center">
            <span className="home-eyebrow">
              {data.work.eyebrow}
            </span>

            <h2>{data.work.heading}</h2>

            <MobileParagraph>
              {data.work.description}
            </MobileParagraph>
          </header>

          <div className="home-work-grid">
            {work.map(
              ({
                title,
                text,
                image: file,
                fallbackImage,
                to,
                icon: Icon,
              }) => (
                <Link
                  className="home-work-card"
                  key={to}
                  to={to}
                >
                  {image(file || fallbackImage, title)}

                  <div className="home-work-copy">
                    <Icon size={28} />

                    <div>
                      <h3>{title}</h3>
                      <p>{text}</p>

                      <span className="home-text-link">
                        {data.work.button}
                        <ArrowUpRight size={16} />
                      </span>
                    </div>
                  </div>
                </Link>
              )
            )}
          </div>

        </div>
      </section>

      {/* IMPACT */}
      {/* Replace sample statistics before public launch. */}
      {stats.length > 0 && (
      <section
        className="home-impact"
        aria-label="Our impact"
      >
        <div className="home-container home-impact-grid">
          {stats.map(
            ({ value, suffix, label, icon: Icon }) => (
              <div
                className="home-impact-item"
                key={label}
              >
                <span
                  className="home-impact-icon"
                  aria-hidden="true"
                >
                  <Icon size={26} />
                </span>

                <div className="home-impact-text">
                  <strong className="home-impact-number">
                    <CountUp
                      to={value}
                      suffix={suffix}
                    />
                  </strong>

                  <span className="home-impact-label">
                    {label}
                  </span>
                </div>
              </div>
            )
          )}
        </div>
      </section>
      )}

      {/* FEATURED ADOPTIONS */}
      <section className="home-adoptions home-section">
        <div className="home-container">

          <header className="home-section-top">
            <div className="home-heading">
              <span className="home-eyebrow">
                {featured.animals.eyebrow}
              </span>

              <h2>{featured.animals.heading}</h2>
            </div>

            {link(
              '/adoption',
              featured.animals.button,
              'home-button-outline'
            )}
          </header>

          {adoptionLoading && <p role="status">Loading featured animals…</p>}
          {adoptionError && <p role="alert">Featured animals are currently unavailable. Visit the adoption page to try again.</p>}
          {!adoptionLoading && !adoptionError && adoptionList.length === 0 && (
            <p>
              No featured animals at the moment.
              Visit our adoption page for updates.
            </p>
          )}

          {adoptionList.some(animal => animal.sample) && <p className="home-adoption-disclosure">{adoptionList.every(animal => animal.sample) ? 'Example adoption profiles; not currently available animals.' : 'Example profiles are not available for adoption.'}</p>}
          <div className="home-adoption-grid">
            {adoptionList.map((p) => (
              <Link
                className="home-adoption-card"
                key={p.id}
                to={p.to}
              >
                {image(p.file, p.name)}

                <div className="home-adoption-body">
                  <h3>{p.name}</h3>
                  {p.sample && adoptionList.some(animal => !animal.sample) && <p className="home-adoption-meta">Example profile</p>}

                  {p.meta && (
                    <p className="home-adoption-meta">
                      {p.meta}
                    </p>
                  )}

                  <p className="home-adoption-summary">{p.trait}</p>

                  <span className="home-text-link">
                    Meet {p.name}
                    <ArrowUpRight size={20} />
                  </span>
                </div>
              </Link>
            ))}
          </div>

        </div>
      </section>

      {/* ACTIVITIES */}
      {activityList.length > 0 && <section className="home-activities home-section">
        <div className="home-container">

          <header className="home-section-top">
            <div className="home-heading">
              <span className="home-eyebrow">
                {featured.activities.eyebrow}
              </span>

              <h2>{activityList.length && activityList.every(item => item.sample) ? featured.activities.exampleHeading : featured.activities.heading}</h2>
            </div>

            {link(
              '/activities',
              featured.activities.button,
              'home-button-outline'
            )}
          </header>

          <div className="home-activity-grid">
            {activityList.map((a) => (
              <Link
                className="home-activity-card"
                key={a.id}
                to={`/activities/${a.slug}`}
              >
                {image(a.file, a.category)}

                <div>
                  <span className="home-eyebrow">
                    {a.category}
                  </span>

                  <h3>{a.title}</h3>{a.sample && activityList.some(item => !item.sample) && <p>Example activity</p>}

                  <span className="home-text-link">
                    Explore activity
                    <ArrowUpRight size={16} />
                  </span>
                </div>
              </Link>
            ))}
          </div>

        </div>
      </section>}

      {/* GALLERY */}
      {galleryList.length > 0 && <section className="home-gallery home-section">
        <div className="home-container">

          <header className="home-section-top">
            <div className="home-heading">
              <span className="home-eyebrow">
                {galleryList.some(item => item.sample) ? featured.gallery.eyebrow + ' · Representative images' : featured.gallery.eyebrow}
              </span>

              <h2>{featured.gallery.heading}</h2>
            </div>

            {link(
              '/gallery',
              featured.gallery.button,
              'home-button-outline'
            )}
          </header>

          <div className="home-gallery-grid">
            {galleryList.map((g) => (
              <Link key={g.id} to="/gallery" className="home-gallery-link" aria-label={`View gallery: ${g.label}`}>
                {image(g.file, g.label)}
              </Link>
            ))}
          </div>

        </div>
      </section>}

      {/* GET INVOLVED */}
      <section className="home-involved home-section">
        <div className="home-container">

          <header className="home-heading home-heading-center">
            <span className="home-eyebrow">
              {data.involvement.eyebrow}
            </span>

            <h2>
              {data.involvement.heading}
            </h2>
          </header>

          <div className="home-involved-grid">
            {involvement.map(
              ({ title, text, to, icon: Icon }) => (
                <Link
                  className="home-involved-card"
                  key={to}
                  to={to}
                >
                  <Icon size={34} />

                  <div>
                    <h3>{title}</h3>
                    <MobileParagraph>{text}</MobileParagraph>
                  </div>

                  <ArrowUpRight size={19} />
                </Link>
              )
            )}
          </div>

        </div>
      </section>

    </main>
  );
}
