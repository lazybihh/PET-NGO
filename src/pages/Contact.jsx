import {
  useSettings, contactDetails, orderedSocialLinks, socialPlatformIcon, socialPlatformName,
} from '../services/settingsService';
import { createElement, useState } from 'react';
import { Link } from 'react-router-dom';
import { Phone, Mail, MapPin, ArrowUpRight, PawPrint, HeartHandshake, Users, Heart, Send } from 'lucide-react';
import './Contact.css';

const topics = ['General enquiry', 'Adoption', 'Volunteering', 'Donations and supplies', 'Request help', 'Partnerships and media', 'Something else'];

const helpLinks = [
    { Icon: PawPrint, title: 'Report an animal in need', text: 'Injured, stray or abandoned animal? Tell us where.', to: '/report-animal' },
    { Icon: HeartHandshake, title: 'Request help', text: 'Ask for support for a person or family.', to: '/request-help' },
    { Icon: Users, title: 'Become a volunteer', text: 'Give your time to rescue and feeding drives.', to: '/volunteer' },
    { Icon: Heart, title: 'Donate', text: 'Fund food, treatment and shelter.', to: '/donate' },
];

const limit = 1500;

function validate(values) {
    const errors = {};
    if (!values.name.trim()) errors.name = 'Please enter your name.';
    const phone = values.phone.replace(/[\s-]/g, '').replace(/^\+91/, '');
    if (phone && !/^[6-9]\d{9}$/.test(phone)) errors.phone = 'Enter 10 digits starting with 6, 7, 8 or 9.';
    if (values.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) errors.email = 'Enter a valid email address.';
    if (!values.phone.trim() && !values.email.trim()) errors.email = 'Add an email or a phone number so we can reply.';
    if (!values.topic) errors.topic = 'Please choose a topic.';
    if (values.message.trim().length < 10) errors.message = 'Please write at least a short sentence (10 characters).';
    return errors;
}

function Field({ id, label, error, hint, optional, children }) {
    return <div className={`ct-field${error ? ' has-error' : ''}`}>
        <label htmlFor={id}>{label}{optional && <span className="ct-optional"> (optional)</span>}</label>
        {children}
        {hint && !error && <small id={`${id}-hint`}>{hint}</small>}
        {error && <small id={`${id}-error`} className="ct-error" role="alert">{error}</small>}
    </div>;
}

function ContactForm({ email }) {
    const [values, setValues] = useState({ name: '', phone: '', email: '', topic: '', message: '' });
    const [errors, setErrors] = useState({});
    const [sent, setSent] = useState(false);
    function set(key) {
        return e => {
            const value = e.target.value;
            setValues(v => ({ ...v, [key]: value }));
            setErrors(old => { const next = { ...old }; delete next[key]; if (key === 'phone') delete next.email; return next; });
            setSent(false);
        };
    }
    function submit(e) {
        e.preventDefault();
        const next = validate(values);
        setErrors(next);
        if (Object.keys(next).length) { document.getElementById(`ct-${Object.keys(next)[0]}`)?.focus(); return; }
        const body = [values.message.trim(), '', '—', `Name: ${values.name.trim()}`, values.phone.trim() && `Phone: ${values.phone.trim()}`, values.email.trim() && `Email: ${values.email.trim()}`].filter(Boolean).join('\n');
        window.location.href = `mailto:${email}?subject=${encodeURIComponent(`${values.topic} – message from ${values.name.trim()}`)}&body=${encodeURIComponent(body)}`;
        setSent(true);
    }
    const aria = key => ({ 'aria-invalid': errors[key] ? 'true' : 'false', 'aria-describedby': errors[key] ? `ct-${key}-error` : undefined });
    return <form className="ct-form" noValidate onSubmit={submit}>
        <span className="ct-eyebrow">Send a message</span>
        <h2>Tell us how we can help.</h2>
        <p className="ct-lead">Fill in the form and your email app will open with your message ready to send to our team.</p>
        <div className="ct-fields">
            <Field id="ct-name" label="Full name" error={errors.name}><input id="ct-name" name="name" autoComplete="name" maxLength={100} value={values.name} onChange={set('name')} {...aria('name')}/></Field>
            <Field id="ct-topic" label="Topic" error={errors.topic}><select id="ct-topic" name="topic" value={values.topic} onChange={set('topic')} {...aria('topic')}><option value="">Select a topic</option>{topics.map(t => <option key={t}>{t}</option>)}</select></Field>
            <Field id="ct-email" label="Email" optional error={errors.email}><input id="ct-email" name="email" type="email" autoComplete="email" maxLength={254} value={values.email} onChange={set('email')} {...aria('email')}/></Field>
            <Field id="ct-phone" label="Mobile number" optional error={errors.phone} hint="10 digits; +91 is optional."><input id="ct-phone" name="phone" type="tel" autoComplete="tel" maxLength={18} placeholder="+91 98765 43210" value={values.phone} onChange={set('phone')} {...aria('phone')}/></Field>
            <div className="ct-wide"><Field id="ct-message" label="Your message" error={errors.message} hint={`${values.message.length} / ${limit} characters`}><textarea id="ct-message" name="message" rows={6} maxLength={limit} value={values.message} onChange={set('message')} {...aria('message')}/></Field></div>
        </div>
        <p className="ct-small">We need at least one way to reply: an email or a mobile number.</p>
        <button className="ct-button" type="submit">Open email app <Send size={19}/></button>
        {sent && <p className="ct-status" role="status">Your email app should now be open with the message ready to send. If nothing opened, write to us at <a href={`mailto:${email}`}>{email}</a>.</p>}
    </form>;
}

export default function Contact() {
  const { settings } = useSettings();
  const contact = contactDetails(settings.contact);
  const socialChannels = orderedSocialLinks(settings.socialLinks).map(link => {
    const label = socialPlatformName(link);
    return {
      Icon: socialPlatformIcon(link.platform),
      label,
      value: link.platform === 'facebook'
        ? link.url.replace(/^https:\/\/(www\.)?/, '').replace(/\/$/, '')
        : label,
      href: link.url,
      hint: 'Updates, stories and appeals',
      external: true,
    };
  });
  const channels = [
    { Icon: Phone, label: 'Call us', value: contact.phone, href: contact.phoneLink, hint: 'Best for urgent animal matters' },
    { Icon: Mail, label: 'Email us', value: contact.email, href: contact.emailLink, hint: 'For enquiries and partnerships' },
    { Icon: MapPin, label: 'Our base', value: contact.address, hint: 'Visits by prior arrangement' },
    ...socialChannels,
  ];
    return <div className="ct-page">
        <section className="ct-intro">
            <div className="ct-container">
                <nav className="ct-crumb" aria-label="Breadcrumb"><Link to="/">Home</Link><span>›</span><span>Contact</span></nav>
                <span className="ct-eyebrow">Contact us</span>
                <h1>We would love to <em>hear from you.</em></h1>
                <p>Whether you want to adopt, volunteer, donate supplies or simply ask a question, the {settings.branding.name} team is here to help. Choose the way that suits you best.</p>
            </div>
        </section>

        <section className="ct-section ct-channels-section">
            <div className="ct-container">
                <ul className="ct-channels">
                    {channels.map(({ Icon, label, value, href, hint, external }) => <li key={label}>
                        <span className="ct-icon">{createElement(Icon, { size: 26 })}</span>
                        <span className="ct-ch-label">{label}</span>
                        {href ? <a href={href} {...(external ? { target: '_blank', rel: 'noreferrer' } : {})}>{value}</a> : <strong>{value}</strong>}
                        <span className="ct-ch-hint">{hint}</span>
                    </li>)}
                </ul>
            </div>
        </section>

        <section className="ct-section ct-main">
            <div className="ct-container ct-layout">
                <ContactForm email={contact.email}/>
                <aside className="ct-aside" aria-label="Other ways we can help">
                    <span className="ct-eyebrow">Looking for something specific?</span>
                    <h2>Go straight to the right place.</h2>
                    {helpLinks.map(({ Icon, title, text, to }) => <Link key={to} className="ct-help" to={to}>
                        <span className="ct-help-icon"><Icon size={22}/></span>
                        <span className="ct-help-text"><strong>{title}</strong><span>{text}</span></span>
                        <ArrowUpRight size={20}/>
                    </Link>)}
                    <p className="ct-urgent"><strong>Animal in danger right now?</strong> Please call <a href={contact.phoneLink}>{contact.phone}</a> instead of writing. A call is the fastest way to reach us.</p>
                </aside>
            </div>
        </section>
    </div>;
}