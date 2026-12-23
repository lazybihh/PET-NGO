import {
  useSettings, contactDetails, orderedSocialLinks, socialPlatformIcon, socialPlatformName,
} from '../services/settingsService';
import { createElement, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Phone, Mail, ArrowUp, ChevronDown } from 'lucide-react';
import { imageUrl } from '../services/api';
import './Footer.css';

const groups = [
  ['Quick Links', [['Home', '/'], ['About Us', '/about'], ['Adopt', '/adoption'], ['Donate', '/donate'], ['Contact Us', '/contact']]],
  ['Media & Stories', [['Activities', '/activities'], ['Gallery', '/gallery'], ['Successful Stories', '/stories']]],
  ['Enquiries', [['Volunteer', '/volunteer'], ['Report a Rescue', '/report-rescue'], ['Request Assistance', '/request-help'], ['Donate Supplies', '/donate-supplies'], ['Rehome Your Pet', '/rehome-pet']]],
];

// Matches the accordion breakpoint in Footer.css.
const PHONE = '(max-width: 767px)';

// A plain column on wide screens, an accordion on phones.
function Column({ title, phone, className = '', children }) {
  const [open, setOpen] = useState(false);
  const id = `footer-${title.toLowerCase().replaceAll(/[^a-z]+/g, '-')}`;
  return (
    <div className={`footer-column ${className}${open ? ' is-open' : ''}`}>
      <h3>
        {phone ? (
          <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
            {title}<ChevronDown size={18} aria-hidden="true" />
          </button>
        ) : title}
      </h3>
      <div className="footer-panel" id={id} inert={phone && !open}>
        <div>{children}</div>
      </div>
    </div>
  );
}

export default function Footer() {
  const { settings } = useSettings();
  const contact = contactDetails(settings.contact);
  const { branding, footer, socialLinks } = settings;
  const socialItems = orderedSocialLinks(socialLinks);
  const [phone, setPhone] = useState(() => window.matchMedia(PHONE).matches);
  useEffect(() => {
    const media = window.matchMedia(PHONE);
    const update = () => setPhone(media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  return (
    <footer className="footer-root">
      <div className="footer-inner">
        <div className="footer-grid">
          <div className="footer-about">
            <Link className="footer-brand" to="/"><img src={imageUrl(branding.logo) || "/images/branding/logo.webp"} alt={branding.logoAlt}/><span><strong>{branding.name}</strong><small>{branding.tagline}</small></span></Link>
            <p>{footer.description}</p>
            {socialItems.length > 0 && (
              <div className="footer-social-links">
                {socialItems.map(link => {
                  const Icon = socialPlatformIcon(link.platform);
                  return (
                    <a
                      key={`${link.order}-${link.platform}-${link.url}`}
                      className="footer-social"
                      href={link.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`${branding.name} on ${socialPlatformName(link)}`}
                    >
                      {createElement(Icon, { size: 19 })}
                    </a>
                  );
                })}
              </div>
            )}
          </div>
          {groups.map(([title, links]) => (
            <Column key={title} title={title} phone={phone}>
              {links.map(([label, to]) => <Link key={to} to={to}>{label}</Link>)}
            </Column>
          ))}
          <Column title="Reach Us" phone={phone} className="footer-contact">
            <span><MapPin size={16} aria-hidden="true" />{contact.address}</span>
            <a href={contact.phoneLink}><Phone size={16} aria-hidden="true" />{contact.phone}</a>
            <a href={contact.emailLink}><Mail size={16} aria-hidden="true" />{contact.email}</a>
          </Column>
        </div>
        <div className="footer-bottom"><p>© {new Date().getFullYear()} {branding.name}. All rights reserved.</p><div className="footer-legal"><Link to="/privacy-policy">Privacy Policy</Link><Link to="/terms">Terms & Conditions</Link><Link to="/transparency">Transparency</Link><button type="button" onClick={()=>window.scrollTo({top:0,behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})} aria-label="Back to top"><ArrowUp size={18}/></button></div></div>
      </div>
    </footer>
  );
}
