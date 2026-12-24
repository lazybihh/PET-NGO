import MobileParagraph from '../components/MobileParagraph';
import PageLoading from '../components/PageLoading';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, ArrowUpRight, ShieldCheck } from 'lucide-react';
import { useSettings, fillSettingsTokens } from '../services/settingsService';
import { submitInvolvement, useGetInvolved } from '../services/getInvolvedService';
import './Volunteer.css';

const normalizePhone = value => String(value || '').trim().replace(/[\s()-]/g, '').replace(/^\+91/, '');
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validate(values, form) {
  const errors = {};
  if (!values.fullName.trim()) errors.fullName = 'Please enter your full name.';
  else if (values.fullName.trim().length > 100) errors.fullName = 'Full name must be 100 characters or fewer.';
  const rawPhone = values.phone.trim();
  if (!rawPhone) errors.phone = 'Please enter your mobile number.';
  else if (rawPhone.length > 18 || !/^[6-9]\d{9}$/.test(normalizePhone(rawPhone))) errors.phone = 'Enter 10 digits starting with 6, 7, 8 or 9.';
  if (values.email.trim() && (values.email.trim().length > 254 || !emailPattern.test(values.email.trim()))) errors.email = 'Enter a valid email address.';
  if (!values.locality.trim()) errors.locality = 'Please enter your city or locality.';
  else if (values.locality.trim().length > 150) errors.locality = 'City or locality must be 150 characters or fewer.';
  if (!values.interests.length) errors.interests = 'Please select at least one volunteering interest.';
  else if (values.interests.some(id => !form.interests.some(item => item.id === id))) errors.interests = 'Some selected options are no longer available. Please review your choices.';
  else if (values.interests.includes('not-sure-yet') && values.interests.length > 1) errors.interests = 'Choose “Not sure yet” on its own, or clear it to select other interests.';
  if (!form.ageGroups.some(item => item.id === values.ageGroupId)) errors.ageGroupId = 'Please choose an age group.';
  if (values.ageGroupId === 'under-18' && !values.guardianConsent) errors.guardianConsent = 'Please confirm parent or guardian consent for an applicant under 18.';
  if (!form.availability.some(item => item.id === values.availabilityId)) errors.availabilityId = 'Please choose availability.';
  if (values.experience.trim().length > 1500) errors.experience = 'Skills or experience must be 1500 characters or fewer.';
  if (!values.consent) errors.consent = 'Please confirm that the information is accurate and agree to be contacted.';
  return errors;
}

function VolunteerForm({ form, fill }) {
  const [values, setValues] = useState({
    fullName: '', phone: '', email: '', locality: '', interests: [], ageGroupId: '',
    guardianConsent: false, availabilityId: '', experience: '', consent: false,
  });
  const [honeypot, setHoneypot] = useState('');
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState('idle');
  const [errorMessage, setErrorMessage] = useState('');
  const [reference, setReference] = useState('');
  const requestId = useRef(null);
  const submitLock = useRef(false);

  useEffect(() => {
    setValues(previous => ({
      ...previous,
      interests: previous.interests.filter(id => form.interests.some(item => item.id === id)),
      ageGroupId: form.ageGroups.some(item => item.id === previous.ageGroupId) ? previous.ageGroupId : '',
      availabilityId: form.availability.some(item => item.id === previous.availabilityId) ? previous.availabilityId : '',
    }));
  }, [form]);

  function markEdited(keys) {
    setErrors(previous => {
      const next = { ...previous };
      keys.forEach(key => delete next[key]);
      return next;
    });
    if (status === 'error' || status === 'success') {
      setStatus('idle');
      setErrorMessage('');
      setReference('');
    }
  }

  function set(key) {
    return event => {
      const target = event.target;
      const value = target.type === 'checkbox' ? target.checked : target.value;
      setValues(previous => ({ ...previous, [key]: value }));
      markEdited([key, ...(key === 'ageGroupId' ? ['guardianConsent'] : [])]);
    };
  }

  function toggleInterest(id) {
    setValues(previous => {
      let interests;
      if (previous.interests.includes(id)) interests = previous.interests.filter(item => item !== id);
      else if (id === 'not-sure-yet') interests = [id];
      else interests = [...previous.interests.filter(item => item !== 'not-sure-yet'), id];
      return { ...previous, interests };
    });
    markEdited(['interests']);
  }

  function removeInterest(id) {
    setValues(previous => ({ ...previous, interests: previous.interests.filter(item => item !== id) }));
    markEdited(['interests']);
  }

  async function submit(event) {
    event.preventDefault();
    if (submitLock.current) return;
    const next = validate(values, form);
    setErrors(next);
    if (Object.keys(next).length) {
      setStatus('idle');
      document.getElementById(`vol-${Object.keys(next)[0]}`)?.focus();
      return;
    }
    submitLock.current = true;
    if (!requestId.current) requestId.current = crypto.randomUUID();
    setStatus('submitting');
    setErrorMessage('');
    setReference('');
    try {
      const result = await submitInvolvement('volunteer', {
        requestId: requestId.current,
        fullName: values.fullName.trim(),
        phone: values.phone.trim(),
        email: values.email.trim(),
        locality: values.locality.trim(),
        interests: values.interests,
        ageGroupId: values.ageGroupId,
        guardianConsent: values.guardianConsent,
        availabilityId: values.availabilityId,
        experience: values.experience.trim(),
        consent: values.consent,
        website: honeypot,
      });
      setStatus('success');
      setReference(result.reference || '');
      setValues({ fullName: '', phone: '', email: '', locality: '', interests: [], ageGroupId: '', guardianConsent: false, availabilityId: '', experience: '', consent: false });
      setErrors({});
      setHoneypot('');
      requestId.current = null;
    } catch (error) {
      if (error.fields) {
        setErrors(previous => ({ ...previous, ...error.fields }));
        const first = Object.keys(error.fields)[0];
        if (first) setTimeout(() => document.getElementById(`vol-${first}`)?.focus(), 0);
      }
      setStatus('error');
      setErrorMessage(error.message || 'Your application could not be sent. Please try again.');
    } finally {
      submitLock.current = false;
    }
  }

  const interestLabel = id => form.interests.find(item => item.id === id)?.label || id;
  const described = (key, hint) => (errors[key] ? `vol-${key}-error` : (hint ? `vol-${key}-help` : undefined));

  return <form className="vol-form" noValidate onSubmit={submit}>
    <span className="vol-eyebrow">{fill(form.label)}</span>
    <h2>{fill(form.heading)}</h2>
    <MobileParagraph>{fill(form.description)}</MobileParagraph>
    <fieldset className="vol-choice">
      <legend>{fill(form.interestsLabel)}</legend>
      <details className="vol-dropdown" id="vol-choices" onKeyDown={event => {
        if (event.key === 'Escape') {
          event.currentTarget.open = false;
          event.currentTarget.querySelector('summary')?.focus();
        }
      }}>
        <summary aria-describedby={errors.interests ? 'vol-interests-error' : undefined}>
          {values.interests.length ? `${values.interests.length} selected` : fill(form.interestsPlaceholder)}
          <ChevronDown size={20} aria-hidden="true" />
        </summary>
        <div className="vol-options">
          {form.interests.map(item => <label key={item.id}>
            <input type="checkbox" checked={values.interests.includes(item.id)} onChange={() => toggleInterest(item.id)} />
            {fill(item.label)}
          </label>)}
          <button type="button" className="vol-done" onClick={event => {
            const panel = event.currentTarget.closest('details');
            panel.open = false;
            panel.querySelector('summary')?.focus();
          }}>Done</button>
        </div>
      </details>
      {values.interests.length > 0 && <div className="vol-chips">{values.interests.map(id => <button key={id} type="button" onClick={() => removeInterest(id)} aria-label={`Remove ${interestLabel(id)}`}>{interestLabel(id)} ×</button>)}</div>}
      {errors.interests && <p id="vol-interests-error" className="vol-error" role="alert">{errors.interests}</p>}
    </fieldset>
    <div className="vol-fields">
      <label htmlFor="vol-fullName">{fill(form.fullNameLabel)}
        <input id="vol-fullName" name="fullName" autoComplete="name" type="text" maxLength={100} required value={values.fullName} onChange={set('fullName')} aria-invalid={errors.fullName ? 'true' : 'false'} aria-describedby={described('fullName')} />
        {errors.fullName && <small id="vol-fullName-error" className="vol-error" role="alert">{errors.fullName}</small>}
      </label>
      <label htmlFor="vol-phone">{fill(form.phoneLabel)}
        <input id="vol-phone" name="phone" type="tel" autoComplete="tel" inputMode="tel" maxLength={18} placeholder={fill(form.phonePlaceholder)} required value={values.phone} onChange={set('phone')} aria-invalid={errors.phone ? 'true' : 'false'} aria-describedby={described('phone', true)} />
        {errors.phone ? <small id="vol-phone-error" className="vol-error" role="alert">{errors.phone}</small> : form.phoneHelp && <small id="vol-phone-help" className="vol-help">{fill(form.phoneHelp)}</small>}
      </label>
      <label htmlFor="vol-email">{fill(form.emailLabel)}
        <input id="vol-email" name="email" autoComplete="email" type="email" maxLength={254} value={values.email} onChange={set('email')} aria-invalid={errors.email ? 'true' : 'false'} aria-describedby={described('email')} />
        {errors.email && <small id="vol-email-error" className="vol-error" role="alert">{errors.email}</small>}
      </label>
      <label htmlFor="vol-locality">{fill(form.localityLabel)}
        <input id="vol-locality" name="locality" autoComplete="address-level2" type="text" maxLength={150} required value={values.locality} onChange={set('locality')} aria-invalid={errors.locality ? 'true' : 'false'} aria-describedby={described('locality')} />
        {errors.locality && <small id="vol-locality-error" className="vol-error" role="alert">{errors.locality}</small>}
      </label>
      <label htmlFor="vol-ageGroupId">{fill(form.ageGroupLabel)}
        <select id="vol-ageGroupId" name="ageGroupId" required value={values.ageGroupId} onChange={set('ageGroupId')} aria-invalid={errors.ageGroupId ? 'true' : 'false'} aria-describedby={described('ageGroupId')}>
          <option value="">{fill(form.ageGroupPlaceholder)}</option>
          {form.ageGroups.map(item => <option key={item.id} value={item.id}>{fill(item.label)}</option>)}
        </select>
        {errors.ageGroupId && <small id="vol-ageGroupId-error" className="vol-error" role="alert">{errors.ageGroupId}</small>}
      </label>
      {values.ageGroupId === 'under-18' && <label className="vol-wide vol-guardian" htmlFor="vol-guardianConsent">
        <input id="vol-guardianConsent" type="checkbox" required checked={values.guardianConsent} onChange={set('guardianConsent')} aria-invalid={errors.guardianConsent ? 'true' : 'false'} aria-describedby={errors.guardianConsent ? 'vol-guardianConsent-error' : undefined} />
        <span>{fill(form.guardianText)}</span>
        {errors.guardianConsent && <small id="vol-guardianConsent-error" className="vol-error" role="alert">{errors.guardianConsent}</small>}
      </label>}
      <label htmlFor="vol-availabilityId">{fill(form.availabilityLabel)}
        <select id="vol-availabilityId" name="availabilityId" required value={values.availabilityId} onChange={set('availabilityId')} aria-invalid={errors.availabilityId ? 'true' : 'false'} aria-describedby={described('availabilityId')}>
          <option value="">{fill(form.availabilityPlaceholder)}</option>
          {form.availability.map(item => <option key={item.id} value={item.id}>{fill(item.label)}</option>)}
        </select>
        {errors.availabilityId && <small id="vol-availabilityId-error" className="vol-error" role="alert">{errors.availabilityId}</small>}
      </label>
      <label className="vol-wide" htmlFor="vol-experience">{fill(form.experienceLabel)}
        <textarea id="vol-experience" name="experience" rows={3} maxLength={1500} value={values.experience} onChange={set('experience')} aria-invalid={errors.experience ? 'true' : 'false'} aria-describedby={described('experience')} />
        {errors.experience && <small id="vol-experience-error" className="vol-error" role="alert">{errors.experience}</small>}
      </label>
    </div>
    <label className="vol-consent" htmlFor="vol-consent">
      <input id="vol-consent" type="checkbox" required checked={values.consent} onChange={set('consent')} aria-invalid={errors.consent ? 'true' : 'false'} aria-describedby={errors.consent ? 'vol-consent-error' : undefined} />
      <span>{fill(form.consentText)}</span>
    </label>
    {errors.consent && <p id="vol-consent-error" className="vol-error" role="alert">{errors.consent}</p>}
    <p className="vol-privacy">{fill(form.privacyNotice)} <Link to="/privacy-policy">{fill(form.privacyLinkText)}</Link>.</p>
    <div className="vol-hp" aria-hidden="true">
      <label htmlFor="vol-website">Website</label>
      <input id="vol-website" name="website" tabIndex={-1} autoComplete="off" value={honeypot} onChange={event => setHoneypot(event.target.value)} />
    </div>
    <button className="vol-button" type="submit" disabled={status === 'submitting'}>
      {status === 'submitting' ? 'Submitting…' : fill(form.submitText)} <ArrowUpRight size={18} />
    </button>
    {status === 'error' && <p className="vol-notice vol-notice--error" role="alert">{errorMessage}</p>}
    {status === 'success' && <p className="vol-notice vol-notice--success" role="status">
      {fill(form.successMessage)}{reference && <> <strong>Reference: {reference}</strong></>}
    </p>}
  </form>;
}

export default function Volunteer() {
  const { settings } = useSettings();
  const { content, error, retry } = useGetInvolved('volunteer');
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
    return <main className="vol-page">
      <section className="vol-section">
        <div className="vol-container">
          {error
            ? <p className="vol-notice vol-notice--error" role="alert">{error} <button type="button" className="vol-button" onClick={retry}>Try again</button></p>
            : <p role="status">Loading volunteer page…</p>}
        </div>
      </section>
    </main>;
  }

  const banner = content.banner;
  const intro = content.introduction;
  const testimonials = content.additional.faqs;
  return <main className="vol-page">
    <section className="vol-hero">
      <div className="vol-container">
        <nav aria-label="Breadcrumb" className="vol-crumb"><Link to="/">Home</Link><span aria-hidden="true">/</span><span aria-current="page">{fill(banner.title)}</span></nav>
        <div className="vol-intro">
          <div>
            <span className="vol-eyebrow">{fill(intro.label)}</span>
            <h1>{fill(intro.heading)}</h1>
            {intro.paragraphs.map((paragraph, index) => <MobileParagraph key={index}>{fill(paragraph)}</MobileParagraph>)}
          </div>
          <svg className="vol-draw" viewBox="0 0 220 150" aria-hidden="true"><path className="vol-blob" d="M30 80C10 20 90-5 140 15s90 50 55 100S45 160 30 80Z"/><path d="M60 140v-24q3-20 22-20t22 20v24M82 68a12 12 0 1 0 .1 0M116 140v-24q3-20 22-20t22 20v24M138 68a12 12 0 1 0 .1 0M110 30c-7-12-27-2-15 11l15 13 15-13c12-13-8-23-15-11z"/><path className="vol-leaf" d="M14 142q4-40 24-64M20 120q-18-2-18-18 18 0 18 18M27 101q18-1 21-17-19-1-21 17"/></svg>
        </div>
      </div>
    </section>
    <section className="vol-section vol-ivory" id="vol-form">
      <div className="vol-container vol-form-layout">
        <VolunteerForm form={content.form} fill={fill} />
        <aside ref={setSide} className="vol-sidebar">
          <ShieldCheck size={34} aria-hidden="true" />
          {content.additional.sidebar.map((block, index) => <div key={block.id}>
            {index > 0 && <hr />}
            <h3>{fill(block.heading)}</h3>
            {block.text && <MobileParagraph>{fill(block.text)}</MobileParagraph>}
            {block.steps.length > 0 && <ol>{block.steps.map((step, i) => <li key={i}>{fill(step)}</li>)}</ol>}
          </div>)}
        </aside>
      </div>
    </section>
    {testimonials.items.length > 0 && <section className="vol-section vol-faq-section">
      <div className="vol-container vol-faq">
        {testimonials.label && <span className="vol-eyebrow">{fill(testimonials.label)}</span>}
        <h2>{fill(testimonials.heading)}</h2>
        <div className="public-faq-grid">
          {testimonials.items.map(item => <details key={item.id}>
            <summary>{fill(item.question)}<ChevronDown size={21} aria-hidden="true" /></summary>
            <MobileParagraph>{fill(item.answer)}</MobileParagraph>
          </details>)}
        </div>
      </div>
    </section>}
  </main>;
}
