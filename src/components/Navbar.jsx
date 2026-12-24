import { useSettings, contactDetails, emergencyPhoneLink } from '../services/settingsService';

import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import {
  ArrowRight, ChevronDown, HandHeart, Heart, House, LifeBuoy, Menu, Package, PawPrint,
  Phone, Siren, Users, Utensils, X,
} from 'lucide-react';

import { imageUrl } from '../services/api';
import './Navbar.css';

const items = [
  { label: 'Home', to: '/' },
  { label: 'About', to: '/about' },
  { label: 'Animal', children: [
    ['Animal Rescue & Recovery', '/animal-rescue', PawPrint],
    ['Feeding & Nutrition', '/animal-feeding', Utensils],
    ['Report an Animal', '/report-animal', Siren],
    ['Rehome Your Pet', '/rehome-pet', House],
  ] },
  { label: 'Human', children: [
    ['Human Rescue', '/human-rescue', LifeBuoy],
    ['Welfare & Support', '/human-welfare', HandHeart],
    ['Report a Human in Need', '/report-human', Siren],
    ['Request Assistance', '/request-help', Users],
  ] },
  { label: 'Adopt', to: '/adoption' },
  { label: 'Enquiries', children: [
    ['Volunteer', '/volunteer', Users],
    ['Report a Rescue', '/report-rescue', Siren],
    ['Donate Supplies', '/donate-supplies', Package],
  ] },
  { label: 'Contact', to: '/contact' },
];

// Must match the breakpoint in Navbar.css.
const DESKTOP = '(min-width: 1200px)';

export default function Navbar() {
  const { settings, status } = useSettings();
  const { branding, navbar } = settings;
  const contact = contactDetails(settings.contact);
  const emergency = settings.emergencyContact;
  const emergencyHref = emergency?.enabled ? emergencyPhoneLink(emergency.phone) : '';
  const { pathname } = useLocation();

  const [open, setOpen] = useState('');
  const [menu, setMenu] = useState(false);
  const [stuck, setStuck] = useState(false);
  const header = useRef(null);
  const toggle = useRef(null);
  const timer = useRef();

  const close = () => { clearTimeout(timer.current); setOpen(''); setMenu(false); };
  const show = label => { clearTimeout(timer.current); setOpen(label); };
  const hideSoon = () => { clearTimeout(timer.current); timer.current = setTimeout(() => setOpen(''), 220); };
  const isCurrent = item => item.children?.some(([, to]) => pathname === to || pathname.startsWith(`${to}/`));

  useEffect(() => {
    const update = () => setStuck(window.matchMedia(DESKTOP).matches && header.current?.getBoundingClientRect().top < 0);
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => { window.removeEventListener('scroll', update); window.removeEventListener('resize', update); };
  }, []);

  useEffect(close, [pathname]);

  useEffect(() => {
    const media = window.matchMedia(DESKTOP);
    const outside = event => { if (!header.current.contains(event.target)) close(); };
    media.addEventListener('change', close);
    document.addEventListener('pointerdown', outside);
    return () => {
      clearTimeout(timer.current);
      media.removeEventListener('change', close);
      document.removeEventListener('pointerdown', outside);
    };
  }, []);

  useEffect(() => {
    if (!open && !menu) return;
    const escape = event => {
      if (event.key !== 'Escape') return;
      // Return focus to whatever opened the panel.
      const trigger = menu ? toggle.current : header.current.querySelector('.nav-links [aria-expanded="true"]');
      close();
      trigger?.focus();
    };
    document.addEventListener('keydown', escape);
    return () => document.removeEventListener('keydown', escape);
  }, [open, menu]);

  // The page stays still behind the open menu.
  useEffect(() => {
    if (!menu) return;
    const previous = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    return () => { document.documentElement.style.overflow = previous; };
  }, [menu]);

  const childLinks = item => item.children.map(([label, to, Icon]) => (
    <li key={to}>
      <NavLink to={to} onClick={close}>
        <Icon size={18} aria-hidden="true" />
        <span>{label}</span>
        <ArrowRight className="nav-arrow" size={15} aria-hidden="true" />
      </NavLink>
    </li>
  ));

  return (
    <header
      className={`nav-header${stuck ? ' is-stuck' : ''}`}
      ref={header}
      onBlur={event => { if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) close(); }}
    >
      {menu && <div className="nav-scrim" aria-hidden="true" onClick={close} />}

      <div className="nav-card">
        <div className="nav-upper">
        <div className="nav-bar">
          <Link to="/" className="nav-brand" onClick={close}>
            <img src={imageUrl(branding.logo) || '/images/branding/logo.webp'} alt={branding.logoAlt} />
            <span>
              <strong>{branding.name}</strong>
              <small>{branding.tagline}</small>
            </span>
          </Link>

          <div className="nav-mission">
            <div className="nav-mission-label">{navbar.missionLabel}</div>
            <strong>{navbar.missionLineOne}<br />{navbar.missionLineTwo}</strong>
          </div>
          <button
            type="button"
            ref={toggle}
            className="nav-toggle"
            aria-label={menu ? 'Close navigation' : 'Open navigation'}
            aria-expanded={menu}
            aria-controls="nav-menu"
            onClick={() => { setMenu(!menu); setOpen(''); }}
          >
            {menu ? <X key="close" size={26} aria-hidden="true" /> : <Menu key="open" size={26} aria-hidden="true" />}
          </button>
        </div>
        <div className="nav-primary-actions">
          <Link to="/report-rescue" className="nav-rescue" onClick={close}>
            <PawPrint size={22} aria-hidden="true" />
            <span className="nav-action-text"><strong>Report a Rescue</strong></span>
          </Link>

          <Link to="/donate" className="nav-donate" onClick={close}>
            <Heart size={17} aria-hidden="true" />
            <span className="nav-action-text"><strong>Donate Now</strong></span>
          </Link>

        </div>

        </div>
          <nav className="nav-links" aria-label="Main navigation">
            <ul>
              {items.map(item => item.children ? (
                <li
                  className="nav-item"
                  data-group={item.label}
                  key={item.label}
                  onPointerEnter={event => { if (event.pointerType === 'mouse') show(item.label); }}
                  onPointerLeave={event => { if (event.pointerType === 'mouse') hideSoon(); }}
                  onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(''); }}
                >
                  <button
                    type="button"
                    className={`nav-link${isCurrent(item) ? ' is-current' : ''}`}
                    aria-expanded={open === item.label}
                    aria-controls={`nav-drop-${item.label}`}
                    // A mouse click after hovering must not close the list again.
                    onClick={event => {
                      const mouse = event.detail > 0 && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
                      show(!mouse && open === item.label ? '' : item.label);
                    }}
                  >
                    {item.label}
                    <ChevronDown size={15} aria-hidden="true" />
                  </button>
                  <div id={`nav-drop-${item.label}`} className={`nav-dropdown${open === item.label ? ' is-open' : ''}`} inert={open !== item.label}>
                    <ul>{childLinks(item)}</ul>
                  </div>
                </li>
              ) : (
                <li className="nav-item" key={item.label}>
                  <NavLink to={item.to} end={item.to === '/'} className={({ isActive }) => `nav-link${isActive ? ' is-current' : ''}`} onClick={close}>
                    {item.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>


        <nav id="nav-menu" className={`nav-menu${menu ? ' is-open' : ''}`} aria-label="Mobile navigation" inert={!menu}>
          <div className="nav-menu-clip">
            <div className="nav-menu-scroll">
              <ul>
                {items.map(item => item.children ? (
                  <li key={item.label}>
                    <button
                      type="button"
                      className={`nav-menu-link${isCurrent(item) ? ' is-current' : ''}`}
                      aria-expanded={open === item.label}
                      aria-controls={`nav-sub-${item.label}`}
                      onClick={() => setOpen(open === item.label ? '' : item.label)}
                    >
                      {item.label}
                      <ChevronDown size={18} aria-hidden="true" />
                    </button>
                    <div data-group={item.label} id={`nav-sub-${item.label}`} className={`nav-sub${open === item.label ? ' is-open' : ''}`} inert={open !== item.label}>
                      <ul>{childLinks(item)}</ul>
                    </div>
                  </li>
                ) : (
                  <li key={item.label}>
                    <NavLink to={item.to} end={item.to === '/'} className={({ isActive }) => `nav-menu-link${isActive ? ' is-current' : ''}`} onClick={close}>
                      {item.label}
                    </NavLink>
                  </li>
                ))}
              </ul>
              <div className="nav-menu-actions">
                <Link to="/report-rescue" className="nav-menu-rescue" onClick={close}><PawPrint size={17} aria-hidden="true" />Report a Rescue</Link>
                <Link to="/donate" className="nav-menu-donate" onClick={close}><Heart size={17} aria-hidden="true" />Donate Now</Link>
                {emergencyHref && <a href={emergencyHref} className="nav-menu-call" title={emergency.supportingText}><Phone size={17} aria-hidden="true" />{emergency.buttonLabel || 'Emergency Call'}: {emergency.phone}</a>}
              </div>
            </div>
          </div>
        </nav>
      </div>

      {status === 'offline' && <p className="nav-settings-status" role="status">Current contact details could not be refreshed{contact.phone ? `. Call ${contact.phone}` : ''}.</p>}
    </header>
  );
}
