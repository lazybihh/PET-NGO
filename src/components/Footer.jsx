import { Link } from 'react-router-dom';
import { ArrowUpRight, Heart, MapPin, Phone, Mail, Facebook, ArrowUp } from 'lucide-react';
import './Footer.css';

const groups = [
  ['Explore', [['About Us','/about'],['Animal Rescue & Care','/animal-rescue'],['Animal Feeding','/animal-feeding'],['Human Welfare','/human-welfare'],['Adopt a Pet','/adoption']]],
  ['Get Involved', [['Volunteer','/volunteer'],['Report an Animal','/report-animal'],['Request Assistance','/request-help'],['Donate Supplies','/donate-supplies'],['Donate','/donate']]],
  ['Discover', [['Activities','/activities'],['Success Stories','/stories'],['Gallery','/gallery'],['Transparency','/transparency'],['Contact Us','/contact']]],
];

export default function Footer() {
  return (
    <footer className="footer-root">
      <div className="footer-inner">
        <div className="footer-cta">
          <div><span className="footer-eyebrow"><Heart size={15}/> COMPASSION IN ACTION</span><h2>Kindness begins with you.</h2><p>Help create a kinder world for animals and people in need.</p></div>
          <Link className="footer-donate" to="/donate">Support Our Mission <ArrowUpRight size={19}/></Link>
        </div>
        <div className="footer-grid">
          <div className="footer-about">
            <Link className="footer-brand" to="/"><img src="/images/branding/logo.webp" alt="Kind Pet Soul emblem"/><span><strong>Kind Pet Soul</strong><small>Every Life Deserves Love</small></span></Link>
            <p>Compassion for animals. Dignity for people. A commitment to kindness in Rohtak and our community.</p>
            <a className="footer-social" href="https://www.facebook.com/kindpetsoul/" target="_blank" rel="noreferrer" aria-label="Kind Pet Soul on Facebook"><Facebook size={19}/></a>
          </div>
          {groups.map(([title,links])=><div className="footer-column" key={title}><h3>{title}</h3>{links.map(([label,to])=><Link key={to} to={to}>{label}</Link>)}</div>)}
          <div className="footer-column footer-contact"><h3>Reach Us</h3><span><MapPin size={18}/>Rohtak, Haryana, India – 124001</span><a href="tel:+917206202992"><Phone size={18}/>+91 72062 02992</a><a href="mailto:samsuhag143@gmail.com"><Mail size={18}/>samsuhag143@gmail.com</a></div>
        </div>
        <div className="footer-bottom"><p>© {new Date().getFullYear()} Kind Pet Soul. All rights reserved.</p><div className="footer-legal"><Link to="/privacy-policy">Privacy Policy</Link><Link to="/terms">Terms & Conditions</Link><button type="button" onClick={()=>window.scrollTo({top:0,behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})} aria-label="Back to top"><ArrowUp size={18}/></button></div></div>
      </div>
    </footer>
  );
}
