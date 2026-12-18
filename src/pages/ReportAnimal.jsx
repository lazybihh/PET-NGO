import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Phone, ShieldCheck } from 'lucide-react';
import { useSettings, contactDetails, fillSettingsTokens } from '../services/settingsService';
import { imageUrl } from '../services/api';
import { submitInvolvement, useGetInvolved } from '../services/getInvolvedService';
import './ReportAnimal.css';

const normalizePhone = value => String(value || '').trim().replace(/[\s()-]/g, '').replace(/^\+91/, '');

function validate(values, form, photoError) {
  const errors = {};
  if (!form.animalTypes.some(item => item.id === values.animalTypeId)) errors.animalTypeId = 'Please choose an animal type.';
  if (values.animalTypeId === 'other' && !values.otherAnimal.trim()) errors.otherAnimal = 'Please specify the animal.';
  else if (values.otherAnimal.trim().length > 120) errors.otherAnimal = 'Animal description must be 120 characters or fewer.';
  if (!form.reportCategories.some(item => item.id === values.reportCategoryId)) errors.reportCategoryId = 'Please choose a report category.';
  if (values.animalCount.trim() && (!/^\d+$/.test(values.animalCount.trim()) || Number(values.animalCount) < 1 || Number(values.animalCount) > 1000)) errors.animalCount = 'Enter a whole number from 1 to 1000, or leave blank.';
  if (!values.locality.trim()) errors.locality = 'Please enter the locality.';
  else if (values.locality.trim().length > 150) errors.locality = 'Locality must be 150 characters or fewer.';
  if (values.landmark.trim().length > 200) errors.landmark = 'Landmark must be 200 characters or fewer.';
  if (values.locationDetails.trim().length > 500) errors.locationDetails = 'Location details must be 500 characters or fewer.';
  if (values.description.trim().length < 10) errors.description = 'Please write at least a short description (10 characters).';
  else if (values.description.trim().length > 2000) errors.description = 'Description must be 2000 characters or fewer.';
  if (!values.fullName.trim()) errors.fullName = 'Please enter your full name.';
  else if (values.fullName.trim().length > 100) errors.fullName = 'Full name must be 100 characters or fewer.';
  const rawPhone = values.phone.trim();
  if (!rawPhone) errors.phone = 'Please enter your mobile number.';
  else if (rawPhone.length > 18 || !/^[6-9]\d{9}$/.test(normalizePhone(rawPhone))) errors.phone = 'Enter 10 digits starting with 6, 7, 8 or 9.';
  if (!values.consent) errors.consent = 'Please confirm that the information is accurate and agree to be contacted.';
  if (photoError) errors.photo = photoError;
  return errors;
}

function AnimalReportForm({ form, fill }) {
  const [values, setValues] = useState({
    animalTypeId: '', otherAnimal: '', reportCategoryId: '', animalCount: '1', locality: '',
    landmark: '', locationDetails: '', description: '', fullName: '', phone: '', consent: false,
  });
  const [photo, setPhoto] = useState(null);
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
    setValues(previous => ({
      ...previous,
      animalTypeId: form.animalTypes.some(item => item.id === previous.animalTypeId) ? previous.animalTypeId : '',
      reportCategoryId: form.reportCategories.some(item => item.id === previous.reportCategoryId) ? previous.reportCategoryId : '',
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
      markEdited([key]);
    };
  }

  function clearPhoto() {
    readVersion.current += 1;
    setPhotoLoading(false);
    setPhoto(null);
    setPhotoError('');
    markEdited(['photo']);
    if (uploadRef.current) uploadRef.current.value = '';
  }

  function handlePhoto(event) {
    const file = event.target.files?.[0];
    const version = ++readVersion.current;
    setPhoto(null);
    setPhotoError('');
    markEdited(['photo']);
    setPhotoLoading(Boolean(file));
    if (!file) return;
    const fail = message => {
      if (version !== readVersion.current) return;
      setPhotoLoading(false);
      setPhotoError(message);
      if (uploadRef.current) uploadRef.current.value = '';
    };
    if (!['image/jpeg', 'image/png'].includes(file.type) || file.size > 5 * 1024 * 1024) {
      fail('Choose a readable JPG or PNG up to 5 MB.');
      return;
    }
    if (typeof FileReader === 'undefined') {
      setPhotoLoading(false);
      setPhoto({ file, name: file.name, src: '' });
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => fail('Choose a readable JPG or PNG up to 5 MB.');
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => fail('Choose a readable JPG or PNG up to 5 MB.');
      img.onload = () => {
        if (version === readVersion.current) {
          setPhotoLoading(false);
          setPhoto({ file, name: file.name, src: reader.result });
        }
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  async function submit(event) {
    event.preventDefault();
    if (submitLock.current || photoLoading) return;
    const next = validate(values, form, photoError);
    setErrors(next);
    if (Object.keys(next).length) {
      setStatus('idle');
      const first = Object.keys(next)[0];
      document.getElementById(first === 'photo' ? 'report-photo' : `report-${first}`)?.focus();
      return;
    }
    submitLock.current = true;
    if (!requestId.current) requestId.current = crypto.randomUUID();
    setStatus('submitting');
    setErrorMessage('');
    setReference('');
    try {
      const result = await submitInvolvement('report-animal', {
        requestId: requestId.current,
        fullName: values.fullName.trim(),
        phone: values.phone.trim(),
        locality: values.locality.trim(),
        animalTypeId: values.animalTypeId,
        otherAnimal: values.animalTypeId === 'other' ? values.otherAnimal.trim() : '',
        reportCategoryId: values.reportCategoryId,
        animalCount: values.animalCount.trim(),
        landmark: values.landmark.trim(),
        locationDetails: values.locationDetails.trim(),
        description: values.description.trim(),
        consent: values.consent,
        website: honeypot,
      }, photo?.file || null);
      setStatus('success');
      setReference(result.reference || '');
      setValues({ animalTypeId: '', otherAnimal: '', reportCategoryId: '', animalCount: '1', locality: '', landmark: '', locationDetails: '', description: '', fullName: '', phone: '', consent: false });
      setPhoto(null);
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
        if (first) setTimeout(() => document.getElementById(first === 'photo' ? 'report-photo' : `report-${first}`)?.focus(), 0);
      }
      setStatus('error');
      setErrorMessage(error.message || 'Your report could not be sent. Please try again.');
    } finally {
      submitLock.current = false;
    }
  }

  const described = (key, hint) => (errors[key] ? `report-${key}-error` : (hint ? `report-${key}-help` : undefined));

  return <form className="report-form" noValidate onSubmit={submit}>
    <span className="report-eyebrow">{fill(form.label)}</span>
    <h2>{fill(form.heading)}</h2>
    <p>{fill(form.description)}</p>
    <div className="report-fields">
      <h3 className="report-wide report-group">01 — Animal details</h3>
      <label htmlFor="report-animalTypeId">{fill(form.animalTypeLabel)}
        <select id="report-animalTypeId" name="animalTypeId" required value={values.animalTypeId} onChange={set('animalTypeId')} aria-invalid={errors.animalTypeId ? 'true' : 'false'} aria-describedby={described('animalTypeId')}>
          <option value="">{fill(form.animalTypePlaceholder)}</option>
          {form.animalTypes.map(item => <option key={item.id} value={item.id}>{fill(item.label)}</option>)}
        </select>
        {errors.animalTypeId && <small id="report-animalTypeId-error" className="report-error" role="alert">{errors.animalTypeId}</small>}
      </label>
      {values.animalTypeId === 'other' && <label htmlFor="report-otherAnimal">{fill(form.otherAnimalLabel)}
        <input id="report-otherAnimal" name="otherAnimal" type="text" maxLength={120} required value={values.otherAnimal} onChange={set('otherAnimal')} aria-invalid={errors.otherAnimal ? 'true' : 'false'} aria-describedby={described('otherAnimal')} />
        {errors.otherAnimal && <small id="report-otherAnimal-error" className="report-error" role="alert">{errors.otherAnimal}</small>}
      </label>}
      <label htmlFor="report-reportCategoryId">{fill(form.reportCategoryLabel)}
        <select id="report-reportCategoryId" name="reportCategoryId" required value={values.reportCategoryId} onChange={set('reportCategoryId')} aria-invalid={errors.reportCategoryId ? 'true' : 'false'} aria-describedby={described('reportCategoryId')}>
          <option value="">{fill(form.reportCategoryPlaceholder)}</option>
          {form.reportCategories.map(item => <option key={item.id} value={item.id}>{fill(item.label)}</option>)}
        </select>
        {errors.reportCategoryId && <small id="report-reportCategoryId-error" className="report-error" role="alert">{errors.reportCategoryId}</small>}
      </label>
      <label htmlFor="report-animalCount">{fill(form.animalCountLabel)}
        <input id="report-animalCount" name="animalCount" type="number" min="1" max="1000" step="1" value={values.animalCount} onChange={set('animalCount')} aria-invalid={errors.animalCount ? 'true' : 'false'} aria-describedby={described('animalCount')} />
        {errors.animalCount && <small id="report-animalCount-error" className="report-error" role="alert">{errors.animalCount}</small>}
      </label>
      <h3 className="report-wide report-group">02 — Location and situation</h3>
      <label htmlFor="report-locality">{fill(form.localityLabel)}
        <input id="report-locality" name="locality" type="text" autoComplete="address-level2" maxLength={150} required value={values.locality} onChange={set('locality')} aria-invalid={errors.locality ? 'true' : 'false'} aria-describedby={described('locality')} />
        {errors.locality && <small id="report-locality-error" className="report-error" role="alert">{errors.locality}</small>}
      </label>
      <label htmlFor="report-landmark">{fill(form.landmarkLabel)}
        <input id="report-landmark" name="landmark" type="text" maxLength={200} value={values.landmark} onChange={set('landmark')} aria-invalid={errors.landmark ? 'true' : 'false'} aria-describedby={described('landmark')} />
        {errors.landmark && <small id="report-landmark-error" className="report-error" role="alert">{errors.landmark}</small>}
      </label>
      <label className="report-wide" htmlFor="report-locationDetails">{fill(form.locationDetailsLabel)}
        <input id="report-locationDetails" name="locationDetails" type="text" maxLength={500} value={values.locationDetails} onChange={set('locationDetails')} aria-invalid={errors.locationDetails ? 'true' : 'false'} aria-describedby={described('locationDetails')} />
        {errors.locationDetails && <small id="report-locationDetails-error" className="report-error" role="alert">{errors.locationDetails}</small>}
      </label>
      <label className="report-wide" htmlFor="report-description">{fill(form.descriptionLabel)}
        <textarea id="report-description" name="description" rows={4} maxLength={2000} required value={values.description} onChange={set('description')} aria-invalid={errors.description ? 'true' : 'false'} aria-describedby={described('description')} />
        {errors.description && <small id="report-description-error" className="report-error" role="alert">{errors.description}</small>}
      </label>
      <div className="report-wide report-upload">
        <label htmlFor="report-photo">{fill(form.photoLabel)}</label>
        <input id="report-photo" name="photo" ref={uploadRef} type="file" accept="image/jpeg,image/png" onChange={handlePhoto} aria-invalid={Boolean(photoError || errors.photo) ? 'true' : 'false'} aria-describedby={photoError || errors.photo ? 'report-photo-error' : undefined} />
        {photoLoading && <p role="status">Checking photograph…</p>}
        {(photoError || errors.photo) && <div>
          <p id="report-photo-error" role="alert" className="report-error">{photoError || errors.photo}</p>
          <button type="button" onClick={clearPhoto}>Continue without photo</button>
        </div>}
        {photo && <div className="report-preview">
          {photo.src && <img src={photo.src} alt="Selected report photograph" />}
          <span>{photo.name}</span>
          <button type="button" onClick={clearPhoto}>Remove</button>
        </div>}
      </div>
      <h3 className="report-wide report-group">03 — Contact details</h3>
      <label htmlFor="report-fullName">{fill(form.fullNameLabel)}
        <input id="report-fullName" name="fullName" autoComplete="name" type="text" maxLength={100} required value={values.fullName} onChange={set('fullName')} aria-invalid={errors.fullName ? 'true' : 'false'} aria-describedby={described('fullName')} />
        {errors.fullName && <small id="report-fullName-error" className="report-error" role="alert">{errors.fullName}</small>}
      </label>
      <label htmlFor="report-phone">{fill(form.phoneLabel)}
        <input id="report-phone" name="phone" type="tel" autoComplete="tel" inputMode="tel" maxLength={18} placeholder={fill(form.phonePlaceholder)} required value={values.phone} onChange={set('phone')} aria-invalid={errors.phone ? 'true' : 'false'} aria-describedby={described('phone', true)} />
        {errors.phone ? <small id="report-phone-error" className="report-error" role="alert">{errors.phone}</small> : form.phoneHelp && <small id="report-phone-help" className="report-help">{fill(form.phoneHelp)}</small>}
      </label>
    </div>
    <label className="report-consent" htmlFor="report-consent">
      <input id="report-consent" type="checkbox" required checked={values.consent} onChange={set('consent')} aria-invalid={errors.consent ? 'true' : 'false'} aria-describedby={errors.consent ? 'report-consent-error' : undefined} />
      <span>{fill(form.consentText)}</span>
    </label>
    {errors.consent && <p id="report-consent-error" className="report-error" role="alert">{errors.consent}</p>}
    <p className="report-privacy">{fill(form.privacyNotice)} <Link to="/privacy-policy">{fill(form.privacyLinkText)}</Link>.</p>
    <div className="report-hp" aria-hidden="true">
      <label htmlFor="report-website">Website</label>
      <input id="report-website" name="website" tabIndex={-1} autoComplete="off" value={honeypot} onChange={event => setHoneypot(event.target.value)} />
    </div>
    <button className="report-button" type="submit" disabled={photoLoading || status === 'submitting'}>
      {status === 'submitting' ? 'Submitting…' : fill(form.submitText)} <ArrowUpRight size={18} />
    </button>
    {status === 'error' && <p className="report-notice report-notice--error" role="alert">{errorMessage}</p>}
    {status === 'success' && <p className="report-notice report-notice--success" role="status">
      {fill(form.successMessage)}{reference && <> <strong>Reference: {reference}</strong></>}
    </p>}
  </form>;
}

export default function ReportAnimal() {
  const { settings } = useSettings();
  const contact = contactDetails(settings.contact);
  const { content, error, retry } = useGetInvolved('report-animal');
  const fill = value => fillSettingsTokens(value, settings);

  if (!content) {
    return <main className="report-page">
      <section className="report-section">
        <div className="report-container">
          {error
            ? <p className="report-notice report-notice--error" role="alert">{error} <button type="button" className="report-button" onClick={retry}>Try again</button></p>
            : <p role="status">Loading report page…</p>}
        </div>
      </section>
    </main>;
  }

  const banner = content.banner;
  const intro = content.introduction;
  return <main className="report-page">
    <section className="report-hero">
      <img width="1920" height="427" src={imageUrl(banner.image)} alt={banner.alt} />
      <div className="report-container report-hero-inner">
        <h1 className="report-sr">{fill(banner.title)}</h1>
        <nav aria-label="Breadcrumb" className="report-crumb"><Link to="/">Home</Link><span>›</span><span>{fill(banner.title)}</span></nav>
      </div>
    </section>
    <section className="report-section">
      <div className="report-container report-intro">
        <div>
          <span className="report-eyebrow">{fill(intro.label)}</span>
          <h2>{fill(intro.heading)}</h2>
          {intro.paragraphs.map((paragraph, index) => <p key={index}>{fill(paragraph)}</p>)}
          <a className="report-button" href="#report-form">{fill(intro.buttonText)} <ArrowUpRight size={18} /></a>
        </div>
        <aside className="report-urgent">
          <Phone size={28} aria-hidden="true" />
          <h3>{fill(intro.urgentHeading)}</h3>
          <p>{fill(intro.urgentText)}</p>
          <a href={contact.phoneLink}>{contact.phone}</a>
        </aside>
      </div>
    </section>
    <section className="report-section" id="report-form">
      <div className="report-container report-form-layout">
        <AnimalReportForm form={content.form} fill={fill} />
        <aside className="report-sidebar">
          <ShieldCheck size={34} aria-hidden="true" />
          {content.additional.sidebar.map((block, index) => <div key={block.id}>
            {index > 0 && <hr />}
            <h3>{fill(block.heading)}</h3>
            {block.text && <p>{fill(block.text)}</p>}
            {block.steps.length > 0 && <ol>{block.steps.map((step, i) => <li key={i}>{fill(step)}</li>)}</ol>}
          </div>)}
        </aside>
      </div>
    </section>
  </main>;
}
