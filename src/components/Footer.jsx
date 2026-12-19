import {
  useSettings, contactDetails, orderedSocialLinks, socialPlatformIcon, socialPlatformName,
} from '../services/settingsService';
import { createElement } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Heart, MapPin, Phone, Mail, ArrowUp } from 'lucide-react';
import { imageUrl } from '../services/api';
import './Footer.css';

const groups = [
  ['Explore', [['About Us','/about'],['Animal Rescue & Care','/animal-rescue'],['Animal Feeding','/animal-feeding'],['Human Welfare','/human-welfare'],['Human Rescue','/human-rescue'],['Adopt a Pet','/adoption']]],
  ['Get Involved', [['Volunteer','/volunteer'],['Report a Rescue','/report-rescue'],['Request Assistance','/request-help'],['Donate Supplies','/donate-supplies'],['Donate','/donate']]],
  ['Discover', [['Activities','/activities'],['Success Stories','/stories'],['Gallery','/gallery'],['Transparency','/transparency'],['Contact Us','/contact']]],
];

export default function Footer() {
  const { settings } = useSettings();
  const contact = contactDetails(settings.contact);
  const { branding, footer, socialLinks } = settings;
  const socialItems = orderedSocialLinks(socialLinks);
  return (
    <footer className="footer-root">
      <div className="footer-inner">
        <div className="footer-cta">
          <div><span className="footer-eyebrow"><Heart size={15}/> {footer.cta.eyebrow}</span><h2>{footer.cta.heading}</h2><p>{footer.cta.description}</p></div>
          <Link className="footer-donate" to="/donate">{footer.cta.buttonText} <ArrowUpRight size={19}/></Link>
        </div>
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
          {groups.map(([title,links])=><div className="footer-column" key={title}><h3>{title}</h3>{links.map(([label,to])=><Link key={to} to={to}>{label}</Link>)}</div>)}
          <div className="footer-column footer-contact"><h3>Reach Us</h3><span><MapPin size={18}/>{contact.address}</span><a href={contact.phoneLink}><Phone size={18}/>{contact.phone}</a><a href={contact.emailLink}><Mail size={18}/>{contact.email}</a></div>
        </div>
        <div className="footer-bottom"><p>© {new Date().getFullYear()} {branding.name}. All rights reserved.</p><div className="footer-legal"><Link to="/privacy-policy">Privacy Policy</Link><Link to="/terms">Terms & Conditions</Link><button type="button" onClick={()=>window.scrollTo({top:0,behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})} aria-label="Back to top"><ArrowUp size={18}/></button></div></div>
      </div>
    </footer>
  );
}
