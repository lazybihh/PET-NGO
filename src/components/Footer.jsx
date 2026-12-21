import {
  useSettings, contactDetails, orderedSocialLinks, socialPlatformIcon, socialPlatformName,
} from '../services/settingsService';
import { createElement } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Heart, MapPin, Phone, Mail, ArrowUp } from 'lucide-react';
import { imageUrl } from '../services/api';
import './Footer.css';

const groups = [
  ['About', [['About Us', '/about'], ['Adopt', '/adoption'], ['Contact Us', '/contact']]],
  ['Animal Welfare', [['Animal Rescue & Recovery', '/animal-rescue'], ['Feeding & Nutrition', '/animal-feeding'], ['Report an Animal', '/report-animal'], ['Rehome Your Pet', '/rehome-pet']]],
  ['Human Welfare', [['Human Rescue', '/human-rescue'], ['Welfare & Support', '/human-welfare'], ['Report a Human in Need', '/report-human'], ['Request Assistance', '/request-help']]],
  ['Get Involved', [['Volunteer', '/volunteer'], ['Report a Rescue', '/report-rescue'], ['Donate Supplies', '/donate-supplies'], ['Donate Now', '/donate']]],
  ['Media & Stories', [['Activities', '/activities'], ['Gallery', '/gallery'], ['Successful Stories', '/stories']]],
];

const scrollToTop = () => window.scrollTo({
  top: 0,
  behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
});

export default function Footer() {
  const { settings } = useSettings();
  const contact = contactDetails(settings.contact);
  const { branding, footer, socialLinks } = settings;
  const socialItems = orderedSocialLinks(socialLinks);

  return (
    <footer className="footer-root">
      <div className="footer-cta">
        <div className="footer-inner footer-cta-inner">
          <div>
            <span className="footer-eyebrow"><Heart size={15} aria-hidden="true" /> {footer.cta.eyebrow}</span>
            <h2>{footer.cta.heading}</h2>
            <p>{footer.cta.description}</p>
          </div>
          <Link className="footer-donate" to="/donate">{footer.cta.buttonText} <ArrowUpRight size={19} aria-hidden="true" /></Link>
        </div>
      </div>

      <div className="footer-inner">
        <div className="footer-grid">
          <div className="footer-about">
            <Link className="footer-brand" to="/">
              <img src={imageUrl(branding.logo) || '/images/branding/logo.webp'} alt={branding.logoAlt} />
              <span><strong>{branding.name}</strong><small>{branding.tagline}</small></span>
            </Link>
            <p>{footer.description}</p>

            <address className="footer-contact">
              <span><MapPin size={18} aria-hidden="true" />{contact.address}</span>
              <a href={contact.phoneLink}><Phone size={18} aria-hidden="true" />{contact.phone}</a>
              <a href={contact.emailLink}><Mail size={18} aria-hidden="true" />{contact.email}</a>
            </address>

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

          <nav className="footer-nav" aria-label="Footer">
            {groups.map(([title, links]) => (
              <div className="footer-column" key={title}>
                <h3>{title}</h3>
                {links.map(([label, to]) => <Link key={to} to={to}>{label}</Link>)}
              </div>
            ))}
          </nav>
        </div>

        <div className="footer-bottom">
          <p>© {new Date().getFullYear()} {branding.name}. All rights reserved.</p>
          <div className="footer-legal">
            <Link to="/privacy-policy">Privacy Policy</Link>
            <Link to="/terms">Terms &amp; Conditions</Link>
            <button type="button" onClick={scrollToTop} aria-label="Back to top"><ArrowUp size={18} /></button>
          </div>
        </div>
      </div>
    </footer>
  );
}
