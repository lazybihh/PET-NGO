import { useMedia } from '../services/mediaService';
import { useSettings, contactDetails } from '../services/settingsService';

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

const actions = [
  {
    title: 'Report an Animal',
    text: 'Inform us about an animal in need.',
    to: '/report-animal',
    icon: PawPrint,
  },
  {
    title: 'Request Help',
    text: 'Seek support for people in need.',
    to: '/request-help',
    icon: HandHeart,
  },
  {
    title: 'Adopt',
    text: 'Give an animal a loving home.',
    to: '/adoption',
    icon: House,
  },
  {
    title: 'Volunteer',
    text: 'Join our mission on the ground.',
    to: '/volunteer',
    icon: Users,
  },
];

const work = [
  {
    title: 'Animal Rescue & Care',
    text: 'Helping animals in need through rescue, care and rehabilitation.',
    image: 'animal-rescue.jpg',
    to: '/animal-rescue',
    icon: HeartHandshake,
  },
  {
    title: 'Animal Feeding',
    text: 'Supporting street animals with food and compassionate care.',
    image: 'animal-feeding.jpg',
    to: '/animal-feeding',
    icon: PawPrint,
  },
  {
    title: 'Human Welfare',
    text: 'Supporting individuals and families with food and essential assistance.',
    image: 'human-welfare.jpg',
    to: '/human-welfare',
    icon: Users,
  },
];

const involvement = [
  {
    title: 'Volunteer',
    text: 'Give your time and be part of meaningful change.',
    to: '/volunteer',
    icon: Users,
  },
  {
    title: 'Donate Supplies',
    text: 'Contribute food and essential supplies.',
    to: '/donate-supplies',
    icon: Package,
  },
  {
    title: 'Donate Funds',
    text: 'Support our welfare initiatives.',
    to: '/donate',
    icon: Heart,
  },
];

const banners = [
  { file: 'banner-1.jpg', tag: 'Animal Rescue' },
  { file: 'banner-2.jpg', tag: 'Animal Feeding' },
  { file: 'banner-3.jpg', tag: 'Human Welfare' },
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
  const { settings } = useSettings();
  const { items: visibleAnimals, loading: adoptionLoading, error: adoptionError } = useAnimals(true);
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
  }, [paused]);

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
          alt={label}
          loading={
            file.startsWith('banner-') ? 'eager' : 'lazy'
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
  const adoptionList = visibleAnimals
    .filter(
      (animal) =>
        animal.featured &&
        animal.status === 'available'
    )
    .slice(0, 4)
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

  const activityList = activities.slice(0, 2).map(item => ({ ...item, file: item.coverImage }));
  const galleryList = gallery.slice(0, 5).map(item => ({ ...item, file: item.src, label: item.title }));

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
            key={b.file}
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
                key={b.file}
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
                  <p>{text}</p>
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
                'about.jpg',
                'Community and animal care'
              )}
            </div>

            <div className="home-about-inset">
              {image(
                'about-2.jpg',
                'Animal care'
              )}
            </div>

            <span className="home-about-badge">
              <PawPrint size={18} />
              Serving {contact.location}
            </span>
          </div>

          <div className="home-heading">
            <span className="home-eyebrow">
              About Kind Pet Soul
            </span>

            <h2>
              Kindness is <em>our purpose.</em>
            </h2>

            <p>
              Kind Pet Soul is a community-driven initiative
              in {contact.location}, dedicated to animal welfare
              and the well-being of people in need.
            </p>

            <p>
              We believe compassion has no boundaries.
              Through care, support and community
              participation, we aim to make a meaningful
              difference in everyday lives.
            </p>

            {link('/about', 'Discover Our Story')}
          </div>

        </div>
      </section>

      {/* OUR WORK */}
      <section className="home-work home-section">
        <div className="home-container">

          <header className="home-heading home-heading-center">
            <span className="home-eyebrow">
              Our Work
            </span>

            <h2>Compassion in action.</h2>

            <p>
              Different causes, united by one purpose.
            </p>
          </header>

          <div className="home-work-grid">
            {work.map(
              ({
                title,
                text,
                image: file,
                to,
                icon: Icon,
              }) => (
                <article
                  className="home-work-card"
                  key={to}
                >
                  {image(file, title)}

                  <div className="home-work-copy">
                    <Icon size={28} />

                    <div>
                      <h3>{title}</h3>
                      <p>{text}</p>

                      <Link
                        className="home-text-link"
                        to={to}
                      >
                        Learn more
                        <ArrowUpRight size={16} />
                      </Link>
                    </div>
                  </div>
                </article>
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
                Explore adoption
              </span>

              <h2>A forever home awaits.</h2>
            </div>

            {link(
              '/adoption',
              'View All Adoptions',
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
              <article
                className="home-adoption-card"
                key={p.id}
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

                  <Link
                    className="home-text-link"
                    to={p.to}
                  >
                    Meet {p.name}
                    <ArrowUpRight size={20} />
                  </Link>
                </div>
              </article>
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
                Explore our work
              </span>

              <h2>{activityList.length && activityList.every(item => item.sample) ? 'Examples of community care.' : 'Community care in action.'}</h2>
            </div>

            {link(
              '/activities',
              'All Activities',
              'home-button-outline'
            )}
          </header>

          <div className="home-activity-grid">
            {activityList.map((a) => (
              <article
                className="home-activity-card"
                key={a.id}
              >
                {image(a.file, a.category)}

                <div>
                  <span className="home-eyebrow">
                    {a.category}
                  </span>

                  <h3>{a.title}</h3>{a.sample && activityList.some(item => !item.sample) && <p>Example activity</p>}

                  <Link
                    className="home-text-link"
                    to={`/activities/${a.slug}`}
                  >
                    Explore activity
                    <ArrowUpRight size={16} />
                  </Link>
                </div>
              </article>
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
                {galleryList.some(item => item.sample) ? 'Gallery · Representative images' : 'Gallery'}
              </span>

              <h2>Community care in pictures.</h2>
            </div>

            {link(
              '/gallery',
              'View Gallery',
              'home-button-outline'
            )}
          </header>

          <div className="home-gallery-grid">
            {galleryList.map((g) => (
              <React.Fragment key={g.id}>
                {image(g.file, g.label)}
              </React.Fragment>
            ))}
          </div>

        </div>
      </section>}

      {/* GET INVOLVED */}
      <section className="home-involved home-section">
        <div className="home-container">

          <header className="home-heading home-heading-center">
            <span className="home-eyebrow">
              Get Involved
            </span>

            <h2>
              There is more than one way to help.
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
                    <p>{text}</p>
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
