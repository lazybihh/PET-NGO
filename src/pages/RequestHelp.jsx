import MobileParagraph from '../components/MobileParagraph';
import PageLoading from '../components/PageLoading';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, ArrowUpRight, Image as ImageIcon, ShieldCheck } from 'lucide-react';
import { useSettings, fillSettingsTokens } from '../services/settingsService';
import { imageUrl } from '../services/api';
import { submitInvolvement, useGetInvolved } from '../services/getInvolvedService';
import './RequestHelp.css';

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
  if (!values.assistanceTypes.length) errors.assistanceTypes = 'Please select at least one assistance type.';
  else if (values.assistanceTypes.some(id => !form.assistanceTypes.some(item => item.id === id))) errors.assistanceTypes = 'Some selected options are no longer available. Please review your choices.';
  if (!form.recipientOptions.some(item => item.id === values.recipientId)) errors.recipientId = 'Please choose who needs assistance.';
  if (values.recipientId === 'someone-else' && !values.permissionConfirmed) errors.permissionConfirmed = 'Please confirm that you have permission to share information about this person.';
  if (!form.beneficiaryOptions.some(item => item.id === values.beneficiaryId)) errors.beneficiaryId = 'Please choose the approximate number of people.';
  if (!form.urgencyOptions.some(item => item.id === values.urgencyId)) errors.urgencyId = 'Please choose urgency.';
  if (values.description.trim().length < 10) errors.description = 'Please write at least a short description (10 characters).';
  else if (values.description.trim().length > 1500) errors.description = 'Description must be 1500 characters or fewer.';
  if (!values.consent) errors.consent = 'Please confirm that the information is accurate and agree to be contacted.';
  return errors;
}

function RequestHelpForm({ form, fill }) {
  const [values, setValues] = useState({
    fullName: '', phone: '', email: '', locality: '', assistanceTypes: [], recipientId: '',
    permissionConfirmed: false, beneficiaryId: '', urgencyId: '', description: '', consent: false,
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
      assistanceTypes: previous.assistanceTypes.filter(id => form.assistanceTypes.some(item => item.id === id)),
      recipientId: form.recipientOptions.some(item => item.id === previous.recipientId) ? previous.recipientId : '',
      beneficiaryId: form.beneficiaryOptions.some(item => item.id === previous.beneficiaryId) ? previous.beneficiaryId : '',
      urgencyId: form.urgencyOptions.some(item => item.id === previous.urgencyId) ? previous.urgencyId : '',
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
      setValues(previous => ({ ...previous, [key]: value, ...(key === 'recipientId' && value !== 'someone-else' ? { permissionConfirmed: false } : {}) }));
      markEdited([key, ...(key === 'recipientId' ? ['permissionConfirmed'] : [])]);
    };
  }

  function toggleAssistance(id) {
    setValues(previous => ({
      ...previous,
      assistanceTypes: previous.assistanceTypes.includes(id) ? previous.assistanceTypes.filter(item => item !== id) : [...previous.assistanceTypes, id],
    }));
    markEdited(['assistanceTypes']);
  }

  async function submit(event) {
    event.preventDefault();
    if (submitLock.current) return;
    const next = validate(values, form);
    setErrors(next);
    if (Object.keys(next).length) {
      setStatus('idle');
      const first = Object.keys(next)[0];
      document.getElementById(first === 'assistanceTypes' ? 'help-choices-summary' : `help-${first}`)?.focus();
      return;
    }
    submitLock.current = true;
    if (!requestId.current) requestId.current = crypto.randomUUID();
    setStatus('submitting');
    setErrorMessage('');
    setReference('');
    try {
      const result = await submitInvolvement('request-help', {
        requestId: requestId.current,
        fullName: values.fullName.trim(),
        phone: values.phone.trim(),
        email: values.email.trim(),
        locality: values.locality.trim(),
        assistanceTypes: values.assistanceTypes,
        recipientId: values.recipientId,
        permissionConfirmed: values.permissionConfirmed,
        beneficiaryId: values.beneficiaryId,
        urgencyId: values.urgencyId,
        description: values.description.trim(),
        consent: values.consent,
        website: honeypot,
      });
      setStatus('success');
      setReference(result.reference || '');
      setValues({ fullName: '', phone: '', email: '', locality: '', assistanceTypes: [], recipientId: '', permissionConfirmed: false, beneficiaryId: '', urgencyId: '', description: '', consent: false });
      setErrors({});
      setHoneypot('');
      requestId.current = null;
    } catch (error) {
      if (error.fields) {
        setErrors(previous => ({ ...previous, ...error.fields }));
        const first = Object.keys(error.fields)[0];
        if (first) setTimeout(() => document.getElementById(first === 'assistanceTypes' ? 'help-choices-summary' : `help-${first}`)?.focus(), 0);
      }
      setStatus('error');
      setErrorMessage(error.message || 'Your request could not be sent. Please try again.');
    } finally {
      submitLock.current = false;
    }
  }

  const assistanceLabel = id => form.assistanceTypes.find(item => item.id === id)?.label || id;
  const described = (key, hint) => (errors[key] ? `help-${key}-error` : (hint ? `help-${key}-help` : undefined));

  return <form className="help-form" noValidate onSubmit={submit}>
    <span className="help-eyebrow">{fill(form.label)}</span>
    <h2>{fill(form.heading)}</h2>
    <MobileParagraph>{fill(form.description)}</MobileParagraph>
    <fieldset className="help-choice">
      <legend>{fill(form.assistanceLabel)}</legend>
      <details className="help-dropdown" id="help-choices" onKeyDown={event => {
        if (event.key === 'Escape') {
          event.currentTarget.open = false;
          event.currentTarget.querySelector('summary')?.focus();
        }
      }}>
        <summary id="help-choices-summary" aria-describedby={errors.assistanceTypes ? 'help-assistanceTypes-error' : undefined}>
          {values.assistanceTypes.length ? `${values.assistanceTypes.length} selected` : fill(form.assistancePlaceholder)}
          <ChevronDown size={20} aria-hidden="true" />
        </summary>
        <div className="help-options">
          {form.assistanceTypes.map(item => <label key={item.id}>
            <input type="checkbox" checked={values.assistanceTypes.includes(item.id)} onChange={() => toggleAssistance(item.id)} />
            {fill(item.label)}
          </label>)}
          <button type="button" className="help-done" onClick={event => {
            const panel = event.currentTarget.closest('details');
            panel.open = false;
            panel.querySelector('summary')?.focus();
          }}>Done</button>
        </div>
      </details>
      {values.assistanceTypes.length > 0 && <div className="help-chips">{values.assistanceTypes.map(id => <button key={id} type="button" onClick={() => { toggleAssistance(id); }} aria-label={`Remove ${assistanceLabel(id)}`}>{assistanceLabel(id)} ×</button>)}</div>}
      {errors.assistanceTypes && <p id="help-assistanceTypes-error" className="help-error" role="alert">{errors.assistanceTypes}</p>}
    </fieldset>
    <div className="help-fields">
      <label className="help-wide" htmlFor="help-recipientId">{fill(form.recipientLabel)}
        <select id="help-recipientId" name="recipientId" required value={values.recipientId} onChange={set('recipientId')} aria-invalid={errors.recipientId ? 'true' : 'false'} aria-describedby={described('recipientId')}>
          <option value="">{fill(form.recipientPlaceholder)}</option>
          {form.recipientOptions.map(item => <option key={item.id} value={item.id}>{fill(item.label)}</option>)}
        </select>
        {errors.recipientId && <small id="help-recipientId-error" className="help-error" role="alert">{errors.recipientId}</small>}
      </label>
      {values.recipientId === 'someone-else' && <div className="help-wide help-permission">
        <label htmlFor="help-permissionConfirmed">
          <input id="help-permissionConfirmed" type="checkbox" required checked={values.permissionConfirmed} onChange={set('permissionConfirmed')} aria-invalid={errors.permissionConfirmed ? 'true' : 'false'} aria-describedby={errors.permissionConfirmed ? 'help-permissionConfirmed-error' : undefined} />
          <span>{fill(form.permissionText)}</span>
        </label>
        {errors.permissionConfirmed && <p id="help-permissionConfirmed-error" className="help-error" role="alert">{errors.permissionConfirmed}</p>}
      </div>}
      <label htmlFor="help-fullName">{fill(form.fullNameLabel)}
        <input id="help-fullName" name="fullName" autoComplete="name" type="text" maxLength={100} required value={values.fullName} onChange={set('fullName')} aria-invalid={errors.fullName ? 'true' : 'false'} aria-describedby={described('fullName')} />
        {errors.fullName && <small id="help-fullName-error" className="help-error" role="alert">{errors.fullName}</small>}
      </label>
      <label htmlFor="help-phone">{fill(form.phoneLabel)}
        <input id="help-phone" name="phone" type="tel" autoComplete="tel" inputMode="tel" maxLength={18} placeholder={fill(form.phonePlaceholder)} required value={values.phone} onChange={set('phone')} aria-invalid={errors.phone ? 'true' : 'false'} aria-describedby={described('phone', true)} />
        {errors.phone ? <small id="help-phone-error" className="help-error" role="alert">{errors.phone}</small> : form.phoneHelp && <small id="help-phone-help" className="help-help">{fill(form.phoneHelp)}</small>}
      </label>
      <label htmlFor="help-email">{fill(form.emailLabel)}
        <input id="help-email" name="email" autoComplete="email" type="email" maxLength={254} value={values.email} onChange={set('email')} aria-invalid={errors.email ? 'true' : 'false'} aria-describedby={described('email')} />
        {errors.email && <small id="help-email-error" className="help-error" role="alert">{errors.email}</small>}
      </label>
      <label htmlFor="help-locality">{fill(form.localityLabel)}
        <input id="help-locality" name="locality" autoComplete="address-level2" type="text" maxLength={150} required value={values.locality} onChange={set('locality')} aria-invalid={errors.locality ? 'true' : 'false'} aria-describedby={described('locality')} />
        {errors.locality && <small id="help-locality-error" className="help-error" role="alert">{errors.locality}</small>}
      </label>
      <label htmlFor="help-beneficiaryId">{fill(form.beneficiariesLabel)}
        <select id="help-beneficiaryId" name="beneficiaryId" required value={values.beneficiaryId} onChange={set('beneficiaryId')} aria-invalid={errors.beneficiaryId ? 'true' : 'false'} aria-describedby={described('beneficiaryId')}>
          <option value="">{fill(form.beneficiariesPlaceholder)}</option>
          {form.beneficiaryOptions.map(item => <option key={item.id} value={item.id}>{fill(item.label)}</option>)}
        </select>
        {errors.beneficiaryId && <small id="help-beneficiaryId-error" className="help-error" role="alert">{errors.beneficiaryId}</small>}
      </label>
      <label htmlFor="help-urgencyId">{fill(form.urgencyLabel)}
        <select id="help-urgencyId" name="urgencyId" required value={values.urgencyId} onChange={set('urgencyId')} aria-invalid={errors.urgencyId ? 'true' : 'false'} aria-describedby={described('urgencyId')}>
          <option value="">{fill(form.urgencyPlaceholder)}</option>
          {form.urgencyOptions.map(item => <option key={item.id} value={item.id}>{fill(item.label)}</option>)}
        </select>
        {errors.urgencyId && <small id="help-urgencyId-error" className="help-error" role="alert">{errors.urgencyId}</small>}
      </label>
      <label className="help-wide" htmlFor="help-description">{fill(form.descriptionLabel)}
        <textarea id="help-description" name="description" rows={4} maxLength={1500} required value={values.description} onChange={set('description')} aria-invalid={errors.description ? 'true' : 'false'} aria-describedby={described('description')} />
        {errors.description && <small id="help-description-error" className="help-error" role="alert">{errors.description}</small>}
      </label>
    </div>
    <label className="help-consent" htmlFor="help-consent">
      <input id="help-consent" type="checkbox" required checked={values.consent} onChange={set('consent')} aria-invalid={errors.consent ? 'true' : 'false'} aria-describedby={errors.consent ? 'help-consent-error' : undefined} />
      <span>{fill(form.consentText)}</span>
    </label>
    {errors.consent && <p id="help-consent-error" className="help-error" role="alert">{errors.consent}</p>}
    <p className="help-privacy">{fill(form.privacyNotice)} <Link to="/privacy-policy">{fill(form.privacyLinkText)}</Link>.</p>
    <div className="help-hp" aria-hidden="true">
      <label htmlFor="help-website">Website</label>
      <input id="help-website" name="website" tabIndex={-1} autoComplete="off" value={honeypot} onChange={event => setHoneypot(event.target.value)} />
    </div>
    <button className="help-button" type="submit" disabled={status === 'submitting'}>
      {status === 'submitting' ? 'Submitting…' : fill(form.submitText)} <ArrowUpRight size={18} />
    </button>
    {status === 'error' && <p className="help-notice help-notice--error" role="alert">{errorMessage}</p>}
    {status === 'success' && <p className="help-notice help-notice--success" role="status">
      {fill(form.successMessage)}{reference && <> <strong>Reference: {reference}</strong></>}
    </p>}
  </form>;
}

export default function RequestHelp() {
  const { settings } = useSettings();
  const { content, error, retry } = useGetInvolved('request-help');
  const [imageReady, setImageReady] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const fill = value => fillSettingsTokens(value, settings);

  if (!content && !error) return <PageLoading />;
  if (!content) {
    return <main className="help-page">
      <section className="help-section">
        <div className="help-container">
          {error
            ? <p className="help-notice help-notice--error" role="alert">{error} <button type="button" className="help-button" onClick={retry}>Try again</button></p>
            : <p role="status">Loading request help page…</p>}
        </div>
      </section>
    </main>;
  }

  const introImage = content.introduction.image ? imageUrl(content.introduction.image) : '';
  const banner = content.banner;
  const intro = content.introduction;
  return <main className="help-page">
    <section className="help-hero">
      <img width="1920" height="427" src={imageUrl(banner.image)} alt={banner.alt} />
      <div className="help-container help-hero-inner">
        <h1 className="help-sr">{fill(banner.title)}</h1>
        <nav aria-label="Breadcrumb" className="help-crumb"><Link to="/">Home</Link><span>›</span><span>{fill(banner.title)}</span></nav>
      </div>
    </section>
    <section className="help-section">
      <div className="help-container help-intro">
        <div>
          <span className="help-eyebrow">{fill(intro.label)}</span>
          <h2>{fill(intro.heading)}</h2>
          {intro.paragraphs.map((paragraph, index) => <MobileParagraph key={index}>{fill(paragraph)}</MobileParagraph>)}
          <a className="help-button" href="#help-form">{fill(intro.buttonText)} <ArrowUpRight size={18} /></a>
        </div>
        <div className="help-photo">
          {(!imageReady || imageFailed || !introImage) && <div className="help-placeholder"><ImageIcon size={36} />{imageFailed && <span>Photograph unavailable</span>}</div>}
          {introImage && !imageFailed && <img key={introImage} src={introImage} alt={intro.imageAlt} hidden={!imageReady} onLoad={() => setImageReady(true)} onError={() => setImageFailed(true)} />}
        </div>
      </div>
    </section>
    <section className="help-section" id="help-form">
      <div className="help-container help-form-layout">
        <RequestHelpForm form={content.form} fill={fill} />
        <aside className="help-sidebar">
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
  </main>;
}
