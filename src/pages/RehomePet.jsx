import PhotoPicker from '../components/PhotoPicker';
import MobileParagraph from '../components/MobileParagraph';
import PageLoading from '../components/PageLoading';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, ShieldCheck } from 'lucide-react';
import { useSettings, fillSettingsTokens } from '../services/settingsService';
import { submitInvolvement, useGetInvolved } from '../services/getInvolvedService';
import './RehomePet.css';

const normalizePhone = value => String(value || '').trim().replace(/[\s()-]/g, '').replace(/^\+91/, '');

const emptyValues = { fullName: '', phone: '', email: '', locality: '', petName: '', animalTypeId: '', breed: '', petAge: '', petGenderId: '', vaccinationId: '', description: '', careRequirements: '', consent: false };
const optionGroups = { animalTypeId: 'animalTypes', petGenderId: 'petGenders', vaccinationId: 'vaccinations' };
function validate(values, form, photoError) {
  const errors = {};
  for (const [key, group] of Object.entries(optionGroups)) {
    if (!form[group].some(item => item.id === values[key])) errors[key] = 'Please choose an option.';
  }
  for (const key of ['fullName','locality','petName','petAge']) if (!values[key].trim()) errors[key] = 'This field is required.';
  if (!/^[6-9]\d{9}$/.test(normalizePhone(values.phone)) || values.phone.length > 18) errors.phone = 'Enter a valid 10-digit mobile number.';
  if (values.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) errors.email = 'Enter a valid email address.';
  if (values.description.trim().length < 10) errors.description = 'Please provide at least 10 characters.';
  if (!values.consent) errors.consent = 'Confirm ownership or authorisation and consent to contact.';
  if (photoError) errors.photo = photoError;
  return errors;
}
function RehomeForm({ form, fill }) {
  const [values, setValues] = useState(emptyValues);
  const [photos, setPhotos] = useState([]);
  const [photoLoading, setPhotoLoading] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState('idle');
  const [errorMessage, setErrorMessage] = useState('');
  const [reference, setReference] = useState('');
  const uploadRef = useRef(null);
  const readVersion = useRef(0);
  const requestId = useRef(null);
  const submitLock = useRef(false);

  useEffect(() => () => { readVersion.current += 1; }, []);

  useEffect(() => {
    setValues(previous => ({ ...previous, ...Object.fromEntries(Object.entries(optionGroups).map(([key, group]) => [key, form[group].some(item => item.id === previous[key]) ? previous[key] : ''])) }));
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
      markEdited([key]);
    };
  }

  function clearPhotos() {
    readVersion.current += 1;
    setPhotoLoading(false);
    setPhotos([]);
    setPhotoError('');
    markEdited(['photo']);
    if (uploadRef.current) uploadRef.current.value = '';
  }

  function removePhoto(index) {
    setPhotos(previous => previous.filter((_, i) => i !== index));
    setPhotoError('');
    markEdited(['photo']);
  }

  async function handlePhoto(event) {
    const files = Array.from(event.target.files || []);
    event.target.value = '';
    if (!files.length || photoLoading || submitLock.current) return;
    setPhotoError('');
    markEdited(['photo']);
    if (photos.length + files.length > 3) {
      setPhotoError('You can attach up to three photographs. Remove one before adding more.');
      return;
    }
    if (files.some(file => !['image/jpeg', 'image/png'].includes(file.type) || !file.size || file.size > 5 * 1024 * 1024)) {
      setPhotoError('Choose readable JPG or PNG photographs up to 5 MB each.');
      return;
    }
    const version = ++readVersion.current;
    setPhotoLoading(true);
    try {
      const previews = [];
      for (const file of files) {
        const src = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onerror = reject;
          reader.onload = () => {
            const image = new Image();
            image.onerror = reject;
            image.onload = () => image.naturalWidth * image.naturalHeight <= 30_000_000 ? resolve(reader.result) : reject(new Error('Image too large'));
            image.src = reader.result;
          };
          reader.readAsDataURL(file);
        });
        if (version !== readVersion.current) return;
        previews.push({ file, name: file.name, src });
      }
      if (version === readVersion.current) setPhotos(previous => [...previous, ...previews]);
    } catch {
      if (version === readVersion.current) setPhotoError('Choose readable JPG or PNG photographs up to 5 MB and 30 megapixels each.');
    } finally {
      if (version === readVersion.current) setPhotoLoading(false);
    }
  }

  async function submit(event) {
    event.preventDefault();
    if (submitLock.current || photoLoading) return;
    const next = validate(values, form, photoError);
    setErrors(next);
    if (Object.keys(next).length) {
      setStatus('idle');
      const first = Object.keys(next)[0];
      document.getElementById(first === 'photo' ? 'rehome-photo' : `rehome-${first}`)?.focus();
      return;
    }
    submitLock.current = true;
    if (!requestId.current) requestId.current = crypto.randomUUID();
    setStatus('submitting');
    setErrorMessage('');
    setReference('');
    try {
      const result = await submitInvolvement('rehome-pet', {
        ...Object.fromEntries(Object.entries(values).map(([key, value]) => [key, typeof value === 'string' ? value.trim() : value])),
        requestId: requestId.current, website: honeypot,
      }, photos.map(photo => photo.file));
      setStatus('success');
      setReference(result.reference || '');
      setValues(emptyValues);
      setPhotos([]);
      setPhotoError('');
      setErrors({});
      setHoneypot('');
      if (uploadRef.current) uploadRef.current.value = '';
      requestId.current = null;
    } catch (error) {
      if (error.fields) {
        const { photo: photoMessage, ...rest } = error.fields;
        if (Object.keys(rest).length) setErrors(previous => ({ ...previous, ...rest }));
        if (photoMessage) setPhotoError(photoMessage);
        const first = Object.keys(error.fields)[0];
        if (first) setTimeout(() => document.getElementById(first === 'photo' ? 'rehome-photo' : `rehome-${first}`)?.focus(), 0);
      }
      setStatus('error');
      setErrorMessage(error.message || 'Your request could not be sent. Please try again.');
    } finally {
      submitLock.current = false;
    }
  }

  const described = (key, hint) => (errors[key] ? `rehome-${key}-error` : (hint ? `rehome-${key}-help` : undefined));

  const field = (key, label, maxLength, { required = true, kind = 'text' } = {}) => <label className={kind === 'textarea' ? 'rehome-wide' : undefined} htmlFor={`rehome-${key}`}>
    {fill(form[label])}
    {kind === 'textarea' ? <textarea id={`rehome-${key}`} value={values[key]} onChange={set(key)} required={required} maxLength={maxLength} rows={4} aria-invalid={Boolean(errors[key])} aria-describedby={described(key)} /> :
      <input id={`rehome-${key}`} type={kind} value={values[key]} onChange={set(key)} required={required} maxLength={maxLength} aria-invalid={Boolean(errors[key])} aria-describedby={described(key)} />}
    {errors[key] && <small id={`rehome-${key}-error`} className="rehome-error" role="alert">{errors[key]}</small>}
  </label>;
  const select = (key, label) => <label htmlFor={`rehome-${key}`}>{fill(form[label])}
    <select id={`rehome-${key}`} value={values[key]} onChange={set(key)} required aria-invalid={Boolean(errors[key])} aria-describedby={described(key)}>
      <option value="">Select an option</option>
      {form[optionGroups[key]].map(item => <option key={item.id} value={item.id}>{fill(item.label)}</option>)}
    </select>
    {errors[key] && <small id={`rehome-${key}-error`} className="rehome-error" role="alert">{errors[key]}</small>}
  </label>;
  return <form className="rehome-form" noValidate onSubmit={submit}>
    <span className="rehome-eyebrow">{fill(form.label)}</span>
    <h2>{fill(form.heading)}</h2><MobileParagraph>{fill(form.description)}</MobileParagraph>
    <fieldset disabled={status === 'submitting'} className="rehome-form-fields">
    <div className="rehome-fields">
      <h3 className="rehome-wide rehome-group">{fill(form.detailsHeading || 'Pet details')}</h3>
      {field('petName','petNameLabel',100)}
      {select('animalTypeId','animalTypeLabel')}
      {field('breed','breedLabel',120,{required:false})}
      {field('petAge','petAgeLabel',100)}
      {select('petGenderId','petGenderLabel')}
      <h3 className="rehome-wide rehome-group">{fill(form.careHeading || 'Health and behaviour')}</h3>
      {select('vaccinationId','vaccinationLabel')}
      {field('description','descriptionLabel',2000,{kind:'textarea'})}
      {field('careRequirements','careLabel',2000,{kind:'textarea',required:false})}
      <h3 className="rehome-wide rehome-group">{fill(form.photosHeading || 'Photographs')}</h3>
      <div className="rehome-wide rehome-upload">
        <label htmlFor="rehome-photo">{fill(form.photoLabel)}</label>
        <PhotoPicker kind={'pet'} guideId="rehome-photo-guide" loading={photoLoading} count={photos.length}>
          <input id="rehome-photo" name="photo" ref={uploadRef} type="file" multiple accept="image/jpeg,image/png" onChange={handlePhoto} disabled={photoLoading || status === 'submitting' || photos.length >= 3} aria-invalid={Boolean(photoError || errors.photo) ? 'true' : 'false'} aria-describedby={photoError || errors.photo ? 'rehome-photo-guide rehome-photo-error' : 'rehome-photo-guide'} />
        </PhotoPicker>
        {(photoError || errors.photo) && <div>
          <p id="rehome-photo-error" role="alert" className="rehome-error">{photoError || errors.photo}</p>
          <button type="button" disabled={status === 'submitting'} onClick={() => { setPhotoError(''); markEdited(['photo']); }}>Dismiss message</button>
        </div>}
        {photos.length > 0 && <div className="rehome-photo-grid">
          {photos.map((photo, index) => <div className="rehome-preview" key={index}>
            <img src={photo.src} alt={`Selected photograph ${index + 1}`} />
            <span>{photo.name}</span>
            <button type="button" disabled={photoLoading || status === 'submitting'} onClick={() => removePhoto(index)} aria-label={`Remove photograph ${index + 1}`}>Remove</button>
          </div>)}
        </div>}
        {photos.length > 0 && <button type="button" disabled={status === 'submitting'} onClick={clearPhotos}>Remove all photographs</button>}
      </div>
      <h3 className="rehome-wide rehome-group">{fill(form.contactHeading || 'Contact details')}</h3>
      <label htmlFor="rehome-fullName">{fill(form.fullNameLabel)}
        <input id="rehome-fullName" name="fullName" autoComplete="name" type="text" maxLength={100} required value={values.fullName} onChange={set('fullName')} aria-invalid={errors.fullName ? 'true' : 'false'} aria-describedby={described('fullName')} />
        {errors.fullName && <small id="rehome-fullName-error" className="rehome-error" role="alert">{errors.fullName}</small>}
      </label>
      <label htmlFor="rehome-phone">{fill(form.phoneLabel)}
        <input id="rehome-phone" name="phone" type="tel" autoComplete="tel" inputMode="tel" maxLength={18} placeholder={fill(form.phonePlaceholder)} required value={values.phone} onChange={set('phone')} aria-invalid={errors.phone ? 'true' : 'false'} aria-describedby={described('phone', true)} />
        {errors.phone ? <small id="rehome-phone-error" className="rehome-error" role="alert">{errors.phone}</small> : form.phoneHelp && <small id="rehome-phone-help" className="rehome-help">{fill(form.phoneHelp)}</small>}
      </label>
      {field('email','emailLabel',254,{required:false,kind:'email'})}
      {field('locality','localityLabel',150)}
    </div>
    <label className="rehome-consent" htmlFor="rehome-consent">
      <input id="rehome-consent" type="checkbox" required checked={values.consent} onChange={set('consent')} aria-invalid={errors.consent ? 'true' : 'false'} aria-describedby={errors.consent ? 'rehome-consent-error' : undefined} />
      <span>{fill(form.consentText)}</span>
    </label>
    {errors.consent && <p id="rehome-consent-error" className="rehome-error" role="alert">{errors.consent}</p>}
    <p className="rehome-privacy">{fill(form.privacyNotice)} <Link to="/privacy-policy">{fill(form.privacyLinkText)}</Link>.</p>
    <div className="rehome-hp" aria-hidden="true">
      <label htmlFor="rehome-website">Website</label>
      <input id="rehome-website" name="website" tabIndex={-1} autoComplete="off" value={honeypot} onChange={event => setHoneypot(event.target.value)} />
    </div>
    </fieldset>
    <button className="rehome-button" type="submit" disabled={photoLoading || status === 'submitting'}>
      {status === 'submitting' ? 'Submitting…' : fill(form.submitText)} <ArrowUpRight size={18} />
    </button>
    {status === 'error' && <p className="rehome-notice rehome-notice--error" role="alert">{errorMessage}</p>}
    {status === 'success' && <p className="rehome-notice rehome-notice--success" role="status">
      {fill(form.successMessage)}{reference && <> <strong>Reference: {reference}</strong></>}
    </p>}
  </form>;
}

export default function RehomePet() {
  const { settings } = useSettings();
  const { content, error, retry } = useGetInvolved('rehome-pet');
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
    return <main className="rehome-page">
      <section className="rehome-section">
        <div className="rehome-container">
          {error
            ? <p className="rehome-notice rehome-notice--error" role="alert">{error} <button type="button" className="rehome-button" onClick={retry}>Try again</button></p>
            : <p role="status">Loading rehoming page…</p>}
        </div>
      </section>
    </main>;
  }

  const banner = content.banner;
  const intro = content.introduction;
  return <main className="rehome-page">
    <section className="rehome-hero">
      <div className="rehome-container">
        <nav aria-label="Breadcrumb" className="rehome-crumb"><Link to="/">Home</Link><span aria-hidden="true">/</span><span aria-current="page">{fill(banner.title)}</span></nav>
      </div>
      <div className="rehome-container rehome-intro">
        <div>
          <span className="rehome-eyebrow">{fill(intro.label)}</span>
          <h1 className="rehome-page-title">{fill(intro.heading)}</h1>
          {intro.paragraphs.map((paragraph, index) => <MobileParagraph key={index}>{fill(paragraph)}</MobileParagraph>)}
          <p className="rehome-notice">A request doesn’t guarantee acceptance. Keep caring for your pet until an arrangement is confirmed.</p>
        </div>
        <svg className="rehome-draw" viewBox="0 0 220 150" aria-hidden="true"><path className="rehome-blob" d="M30 80C10 20 90-5 140 15s90 50 55 100S45 160 30 80Z"/><path d="M50 80l60-46 60 46M66 70v70h88V70M92 140c-6-24 0-32 10-37l-3-18 9 8h6l9-8-3 18q10 8 6 37M96 34c-8-14-30-4-18 10l18 16 18-16c12-14-10-24-18-10z"/><path className="rehome-leaf" d="M14 142q4-40 24-64M20 120q-18-2-18-18 18 0 18 18M27 101q18-1 21-17-19-1-21 17"/></svg>
      </div>
    </section>
    <section className="rehome-section" id="rehome-form">
      <div className="rehome-container rehome-form-layout">
        <RehomeForm form={content.form} fill={fill} />
        <aside ref={setSide} className="rehome-sidebar">
          <ShieldCheck size={34} aria-hidden="true" />
          {(content.additional.featured || [{ id: 'next', heading: 'What happens next', text: '', steps: ['Send your pet’s details', 'The team reviews your request', 'We may discuss possible arrangements'] }]).map(block => <div key={block.id}>
            <h3>{fill(block.heading)}</h3>
            {block.text && <MobileParagraph>{fill(block.text)}</MobileParagraph>}
            {block.steps.length > 0 && <ol className="rehome-steps">{block.steps.map((step, index) => <li key={index}>{fill(step)}</li>)}</ol>}
          </div>)}
          <details><summary>More guidance</summary>
          {content.additional.sidebar.map((block, index) => <div key={block.id}>
            {index > 0 && <hr />}
            <h3>{fill(block.heading)}</h3>
            {block.text && <MobileParagraph>{fill(block.text)}</MobileParagraph>}
            {block.steps.length > 0 && <ol>{block.steps.map((step, i) => <li key={i}>{fill(step)}</li>)}</ol>}
          </div>)}
          </details>
        </aside>
      </div>
    </section>
  </main>;
}
