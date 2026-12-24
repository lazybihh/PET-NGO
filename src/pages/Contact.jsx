import MobileParagraph from '../components/MobileParagraph';
import PageLoading from '../components/PageLoading';
import {
  useSettings, contactDetails, orderedSocialLinks, socialPlatformIcon, socialPlatformName, fillSettingsTokens,
} from '../services/settingsService';
import { Fragment, createElement, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Phone, Mail, MapPin, ArrowUpRight, PawPrint, HeartHandshake, Users, Heart, Send, Home } from 'lucide-react';
import { submitEnquiry, useContact } from '../services/contactService';
import './Contact.css';

const helpCardContent = {
  'report-animal': { Icon: HeartHandshake, to: '/report-rescue' },
  'request-help': { Icon: HeartHandshake, to: '/request-help' },
  'volunteer': { Icon: Users, to: '/volunteer' },
  'donate': { Icon: Heart, to: '/donate' },
};

const limit = 1500;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validate(values, topics) {
  const errors = {};
  if (!values.name.trim()) errors.name = 'Please enter your name.';
  else if (values.name.trim().length > 100) errors.name = 'Name must be 100 characters or fewer.';
  if (!values.email.trim()) errors.email = 'Please enter your email address.';
  else if (values.email.trim().length > 254 || !emailPattern.test(values.email.trim())) errors.email = 'Enter a valid email address.';
  const rawPhone = values.phone.trim();
  const phone = rawPhone.replace(/[\s()-]/g, '').replace(/^\+91/, '');
  if (!rawPhone) errors.phone = 'Please enter your mobile number.';
  else if (rawPhone.length > 18 || !/^[6-9]\d{9}$/.test(phone)) errors.phone = 'Enter 10 digits starting with 6, 7, 8 or 9.';
  if (!values.topicId || !topics.some(topic => topic.id === values.topicId)) errors.topicId = 'Please choose a topic.';
  if (values.message.trim().length < 10) errors.message = 'Please write at least a short sentence (10 characters).';
  else if (values.message.trim().length > limit) errors.message = `Please keep your message within ${limit} characters.`;
  return errors;
}

function Field({ id, label, error, hint, children }) {
  return <div className={`ct-field${error ? ' has-error' : ''}`}>
    <label htmlFor={id}>{label}</label>
    {children}
    {hint && !error && <small id={`${id}-hint`}>{hint}</small>}
    {error && <small id={`${id}-error`} className="ct-error" role="alert">{error}</small>}
  </div>;
}

function ContactForm({ form, fill }) {
  const topics = form.topics || [];
  const [values, setValues] = useState({ name: '', phone: '', email: '', topicId: '', message: '' });
  const [honeypot, setHoneypot] = useState('');
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState('idle');
  const [errorMessage, setErrorMessage] = useState('');
  const [reference, setReference] = useState('');
  const requestId = useRef(null);
  const submitLock = useRef(false);

  useEffect(() => {
    if (values.topicId && !topics.some(topic => topic.id === values.topicId)) {
      setValues(previous => ({ ...previous, topicId: '' }));
    }
  }, [topics, values.topicId]);

  function set(key) {
    return event => {
      const { value } = event.target;
      setValues(previous => ({ ...previous, [key]: value }));
      setErrors(previous => {
        const next = { ...previous };
        delete next[key];
        delete next.server;
        return next;
      });
      if (status === 'error' || status === 'success') {
        setStatus('idle');
        setErrorMessage('');
      }
    };
  }

  async function submit(event) {
    event.preventDefault();
    if (submitLock.current) return;
    const next = validate(values, topics);
    setErrors(next);
    if (Object.keys(next).length) {
      setStatus('idle');
      document.getElementById(`ct-${Object.keys(next)[0]}`)?.focus();
      return;
    }
    submitLock.current = true;
    // Reuse the same submission ID on retries so a retry cannot create a duplicate enquiry.
    if (!requestId.current) requestId.current = crypto.randomUUID();
    setStatus('submitting');
    setErrorMessage('');
    setReference('');
    try {
      const result = await submitEnquiry({
        name: values.name.trim(),
        email: values.email.trim(),
        phone: values.phone.trim(),
        topicId: values.topicId,
        message: values.message.trim(),
        requestId: requestId.current,
        website: honeypot,
      });
      setStatus('success');
      setReference(result.reference || '');
      setValues({ name: '', phone: '', email: '', topicId: '', message: '' });
      setErrors({});
      setHoneypot('');
      requestId.current = null;
    } catch (error) {
      if (error.fields) setErrors(previous => ({ ...previous, ...error.fields }));
      setStatus('error');
      setErrorMessage(error.message || 'Your message could not be sent. Please try again.');
    } finally {
      submitLock.current = false;
    }
  }

  const aria = key => ({
    'aria-invalid': errors[key] ? 'true' : 'false',
    'aria-describedby': errors[key] ? `ct-${key}-error` : (form[`${key === 'topicId' ? 'topic' : key}Help`] ? `ct-${key}-hint` : undefined),
  });

  return <form className="ct-form" noValidate onSubmit={submit}>
    <h2>{fill(form.heading)}</h2>
    <p className="ct-small">{fill(form.description)}{form.description !== 'All fields are required.' && <> All fields are required.</>}</p>
    <div className="ct-fields">
      <Field id="ct-name" label={fill(form.nameLabel)} error={errors.name} hint={fill(form.nameHelp)}>
        <input id="ct-name" name="name" autoComplete="name" maxLength={100} required value={values.name} onChange={set('name')} {...aria('name')}/>
      </Field>
      <Field id="ct-topicId" label={fill(form.topicLabel)} error={errors.topicId} hint={fill(form.topicHelp)}>
        <select id="ct-topicId" name="topicId" required value={values.topicId} onChange={set('topicId')} {...aria('topicId')}>
          <option value="">Select a topic</option>
          {topics.map(topic => <option key={topic.id} value={topic.id}>{fill(topic.label)}</option>)}
        </select>
      </Field>
      <Field id="ct-email" label={fill(form.emailLabel)} error={errors.email} hint={fill(form.emailHelp)}>
        <input id="ct-email" name="email" type="email" autoComplete="email" maxLength={254} required value={values.email} onChange={set('email')} {...aria('email')}/>
      </Field>
      <Field id="ct-phone" label={fill(form.phoneLabel)} error={errors.phone} hint={fill(form.phoneHelp)}>
        <input id="ct-phone" name="phone" type="tel" autoComplete="tel" maxLength={18} placeholder="+91 98765 43210" required value={values.phone} onChange={set('phone')} {...aria('phone')}/>
      </Field>
      <div className="ct-wide">
        <Field id="ct-message" label={fill(form.messageLabel)} error={errors.message} hint={errors.message ? undefined : `${fill(form.messageHelp)} (${values.message.length} / ${limit})`}>
          <textarea id="ct-message" name="message" rows={6} maxLength={limit} required value={values.message} onChange={set('message')} {...aria('message')}/>
        </Field>
      </div>
    </div>
    <div className="ct-hp" aria-hidden="true">
      <label htmlFor="ct-website">Website</label>
      <input id="ct-website" name="website" tabIndex={-1} autoComplete="off" value={honeypot} onChange={event => setHoneypot(event.target.value)}/>
    </div>
    <p className="ct-small ct-privacy">{fill(form.privacyNotice)} <Link to="/privacy-policy">{fill(form.privacyLinkText)}</Link>.</p>
    <button className="ct-button" type="submit" disabled={status === 'submitting'}>
      {status === 'submitting' ? 'Sending…' : fill(form.submitText)} <Send size={19}/>
    </button>
    {status === 'success' && <p className="ct-status" role="status">
      {fill(form.successMessage)}{reference && <> <strong>Reference: {reference}</strong></>}
    </p>}
    {status === 'error' && <p className="ct-status ct-status-error" role="alert">{errorMessage}</p>}
  </form>;
}

export default function Contact() {
  const { settings } = useSettings();
  const contact = contactDetails(settings.contact);
  const { content, loading, error, retry } = useContact();
  const fill = value => fillSettingsTokens(value, settings);
  const [side, setSide] = useState(null);
  useEffect(() => {
    if (!side) return undefined;
    const header = document.querySelector('header');
    const fit = () => {
      const top = (header?.getBoundingClientRect().height || 90) + 12;
      side.style.setProperty('--top', `${top}px`);
      side.classList.toggle('is-sticky', window.innerWidth >= 1024 && side.offsetHeight <= window.innerHeight - top - 16);
    };
    const observer = new ResizeObserver(fit);
    observer.observe(side);
    if (header) observer.observe(header);
    window.addEventListener('resize', fit);
    fit();
    return () => { observer.disconnect(); window.removeEventListener('resize', fit); };
  }, [side]);

  if (!content && !error) return <PageLoading />;
  if (!content) {
    return <div className="ct-page">
      <section className="ct-intro">
        <div className="ct-container">
          <nav className="ct-crumb" aria-label="Breadcrumb"><Link to="/">Home</Link><span>›</span><span>Contact</span></nav>
          <span className="ct-eyebrow">Contact us</span>
          <h1>We would love to <em>hear from you.</em></h1>
        </div>
      </section>
      <section className="ct-section">
        <div className="ct-container">
          {error
            ? <p className="ct-status ct-status-error" role="alert">{error} <button type="button" className="ct-button" onClick={retry}>Try again</button></p>
            : <p role="status">Loading contact page…</p>}
        </div>
      </section>
    </div>;
  }

  const socialChannels = orderedSocialLinks(settings.socialLinks).map(link => {
    const label = socialPlatformName(link);
    return {
      Icon: socialPlatformIcon(link.platform),
      label,
      value: link.platform === 'facebook'
        ? link.url.replace(/^https:\/\/(www\.)?/, '').replace(/\/$/, '')
        : label,
      href: link.url,
      hint: fill(content.channels.socialHint),
      external: true,
    };
  });
  const channels = [
    { Icon: Phone, label: fill(content.channels.callLabel), value: contact.phone, href: contact.phoneLink, hint: fill(content.channels.callHint) },
    { Icon: Mail, label: fill(content.channels.emailLabel), value: contact.email, href: contact.emailLink, hint: fill(content.channels.emailHint) },
    { Icon: MapPin, label: fill(content.channels.locationLabel), value: contact.address, hint: fill(content.channels.locationHint) },
  ];
  const urgentParts = (content.urgent.message || '').split('{phone}');
  return <div className="ct-page">
    <section className="ct-intro">
      <div className="ct-container">
        <svg className="ct-draw" viewBox="0 0 220 150" aria-hidden="true"><path className="ct-blob" d="M30 80C10 20 90-5 140 15s90 50 55 100S45 160 30 80Z"/><path d="M140 140v-42q-2-12 8-20l-2-24q14-6 22 6l18 8q8 8-2 13l-18 3q16 22 10 56M82 140c-8-30 0-44 14-50l-4-24 13 11h9l13-11-4 24q14 12 8 50M62 140h150M96 34c-8-14-30-4-18 10l18 16 18-16c12-14-10-24-18-10z"/><path className="ct-leaf" d="M14 142q4-40 24-64M20 120q-18-2-18-18 18 0 18 18M27 101q18-1 21-17-19-1-21 17"/></svg>
        <nav className="ct-crumb" aria-label="Breadcrumb"><Link to="/">Home</Link><span>›</span><span>Contact</span></nav>
        <span className="ct-eyebrow">{fill(content.introduction.label)}</span>
        <h1>{fill(content.introduction.heading)}{content.introduction.highlightedText && <> <em>{fill(content.introduction.highlightedText)}</em></>}</h1>
        <MobileParagraph>{fill(content.introduction.description)}</MobileParagraph>
      </div>
    </section>

    <section className="ct-section ct-channels-section">
      <div className="ct-container">
        <ul className="ct-channels">
          {channels.map(({ Icon, label, value, href, hint, external }) => <li key={label}>
            <span className="ct-icon">{createElement(Icon, { size: 26 })}</span>
            <span className="ct-ch-label">{label}</span>
            {href ? <a href={href} {...(external ? { target: '_blank', rel: 'noreferrer' } : {})}>{value}</a> : <strong>{value}</strong>}
            {hint && <span className="ct-ch-hint">{hint}</span>}
          </li>)}
        </ul>
      </div>
    </section>

    <section className="ct-section ct-main">
      <div className="ct-container ct-layout">
        <ContactForm form={content.form} fill={fill}/>
        <aside ref={setSide} className="ct-aside" aria-label="Other ways we can help">
          <h2>{fill(content.help.heading)}</h2>
          {content.help.cards.map(card => {
            const link = helpCardContent[card.key];
            if (!link) return null;
            const { Icon, to } = link;
            return <Link key={card.key} className="ct-help" to={to}>
              <span className="ct-help-icon"><Icon size={22}/></span>
              <span className="ct-help-text"><strong>{fill(card.title)}</strong></span>
              <ArrowUpRight size={20}/>
            </Link>;
          })}
          <Link className="ct-help" to="/rehome-pet"><span className="ct-help-icon"><Home size={22}/></span><span className="ct-help-text"><strong>{fill(content.help.rehomeTitle || 'Rehome your pet')}</strong></span><ArrowUpRight size={20}/></Link>
          {socialChannels.length > 0 && <ul className="ct-social" aria-label="Social media">
            {socialChannels.map(({ Icon, label, href }) => <li key={href}><a href={href} target="_blank" rel="noreferrer" aria-label={label} title={label}>{createElement(Icon, { size: 20 })}</a></li>)}
          </ul>}
          <p className="ct-urgent">
            <strong>{fill(content.urgent.heading)}</strong>{' '}
            {urgentParts.map((part, index) => <Fragment key={index}>
              {index > 0 && <a href={contact.phoneLink}>{contact.phone}</a>}
              {fill(part)}
            </Fragment>)}
          </p>
          <p className="ct-urgent"><strong>Human medical emergency or immediate danger?</strong> Call <a href="tel:112">112</a> first. Do not wait for a response to an online report.</p>
        </aside>
      </div>
    </section>
  </div>;
}
