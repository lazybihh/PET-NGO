import PhotoPicker from '../components/PhotoPicker';
import MobileParagraph from '../components/MobileParagraph';
import PageLoading from '../components/PageLoading';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Phone, ShieldCheck, PawPrint, Heart, HeartHandshake } from 'lucide-react';
import { useSettings, contactDetails, fillSettingsTokens } from '../services/settingsService';
import { submitInvolvement, useGetInvolved } from '../services/getInvolvedService';
import './ReportAnimal.css';

const normalizePhone = value => String(value || '').trim().replace(/[\s()-]/g, '').replace(/^\+91/, '');

function validate(values, form, photoError, human) {
  const errors = {};
  if (!human && !form.animalTypes.some(item => item.id === values.animalTypeId)) errors.animalTypeId = 'Please choose an animal type.';
  if (!human && values.animalTypeId === 'other' && !values.otherAnimal.trim()) errors.otherAnimal = 'Please specify the animal.';
  else if (!human && values.otherAnimal.trim().length > 120) errors.otherAnimal = 'Animal description must be 120 characters or fewer.';
  if (!form.reportCategories.some(item => item.id === values.reportCategoryId)) errors.reportCategoryId = 'Please choose a report category.';
  if (!human && values.animalCount.trim() && (!/^\d+$/.test(values.animalCount.trim()) || Number(values.animalCount) < 1 || Number(values.animalCount) > 1000)) errors.animalCount = 'Enter a whole number from 1 to 1000, or leave blank.';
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

function AnimalReportForm({ form, fill, human }) {
  const [values, setValues] = useState({
    animalTypeId: '', otherAnimal: '', reportCategoryId: '', animalCount: '1', locality: '',
    landmark: '', locationDetails: '', description: '', fullName: '', phone: '', consent: false,
  });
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
    setValues(previous => ({
      ...previous,
      animalTypeId: !human && form.animalTypes.some(item => item.id === previous.animalTypeId) ? previous.animalTypeId : '',
      reportCategoryId: form.reportCategories.some(item => item.id === previous.reportCategoryId) ? previous.reportCategoryId : '',
    }));
  }, [form, human]);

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
    const next = validate(values, form, photoError, human);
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
      const result = await submitInvolvement(human ? 'report-human' : 'report-animal', {
        requestId: requestId.current,
        fullName: values.fullName.trim(),
        phone: values.phone.trim(),
        locality: values.locality.trim(),
        ...(!human ? { animalTypeId: values.animalTypeId, otherAnimal: values.animalTypeId === 'other' ? values.otherAnimal.trim() : '', animalCount: values.animalCount.trim() } : {}),
        reportCategoryId: values.reportCategoryId,
        landmark: values.landmark.trim(),
        locationDetails: values.locationDetails.trim(),
        description: values.description.trim(),
        consent: values.consent,
        website: honeypot,
      }, photos.map(photo => photo.file));
      setStatus('success');
      setReference(result.reference || '');
      setValues({ animalTypeId: '', otherAnimal: '', reportCategoryId: '', animalCount: '1', locality: '', landmark: '', locationDetails: '', description: '', fullName: '', phone: '', consent: false });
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
    <MobileParagraph>{fill(form.description)}</MobileParagraph>
    <div className="report-fields">
      <h3 className="report-wide report-group">01 — {fill(form.detailsHeading || (human ? "Report details" : "Animal details"))}</h3>
      {!human && <><label htmlFor="report-animalTypeId">{fill(form.animalTypeLabel)}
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
      </>}
      <label htmlFor="report-reportCategoryId">{fill(form.reportCategoryLabel)}
        <select id="report-reportCategoryId" name="reportCategoryId" required value={values.reportCategoryId} onChange={set('reportCategoryId')} aria-invalid={errors.reportCategoryId ? 'true' : 'false'} aria-describedby={described('reportCategoryId')}>
          <option value="">{fill(form.reportCategoryPlaceholder)}</option>
          {form.reportCategories.map(item => <option key={item.id} value={item.id}>{fill(item.label)}</option>)}
        </select>
        {errors.reportCategoryId && <small id="report-reportCategoryId-error" className="report-error" role="alert">{errors.reportCategoryId}</small>}
      </label>
      {!human && <label htmlFor="report-animalCount">{fill(form.animalCountLabel)}
        <input id="report-animalCount" name="animalCount" type="number" min="1" max="1000" step="1" value={values.animalCount} onChange={set('animalCount')} aria-invalid={errors.animalCount ? 'true' : 'false'} aria-describedby={described('animalCount')} />
        {errors.animalCount && <small id="report-animalCount-error" className="report-error" role="alert">{errors.animalCount}</small>}
      </label>
      }
      <h3 className="report-wide report-group">02 — {fill(form.locationHeading || 'Location and situation')}</h3>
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
      <h3 className="report-wide report-group">{fill(form.photosHeading || 'Photographs')}</h3>
      <div className="report-wide report-upload">
        <label htmlFor="report-photo">{fill(form.photoLabel || (human ? 'Location photographs (optional)' : 'Photographs (optional)'))}</label>
        <PhotoPicker kind={human ? 'human' : 'animal'} guideId="report-photo-guide" loading={photoLoading} count={photos.length}>
          <input id="report-photo" name="photo" ref={uploadRef} type="file" multiple accept="image/jpeg,image/png" onChange={handlePhoto} disabled={photoLoading || status === 'submitting' || photos.length >= 3} aria-invalid={Boolean(photoError || errors.photo) ? 'true' : 'false'} aria-describedby={photoError || errors.photo ? 'report-photo-guide report-photo-error' : 'report-photo-guide'} />
        </PhotoPicker>
        {(photoError || errors.photo) && <div>
          <p id="report-photo-error" role="alert" className="report-error">{photoError || errors.photo}</p>
          <button type="button" disabled={status === 'submitting'} onClick={() => { setPhotoError(''); markEdited(['photo']); }}>Dismiss message</button>
        </div>}
        {photos.length > 0 && <div className="report-photo-grid">
          {photos.map((photo, index) => <div className="report-preview" key={index}>
            <img src={photo.src} alt={`Selected photograph ${index + 1}`} />
            <span>{photo.name}</span>
            <button type="button" disabled={photoLoading || status === 'submitting'} onClick={() => removePhoto(index)} aria-label={`Remove photograph ${index + 1}`}>Remove</button>
          </div>)}
        </div>}
        {photos.length > 0 && <button type="button" disabled={status === 'submitting'} onClick={clearPhotos}>Remove all photographs</button>}
      </div>
      <h3 className="report-wide report-group">03 — {fill(form.contactHeading || 'Contact details')}</h3>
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

export default function ReportAnimal({ human = false }) {
  const { settings } = useSettings();
  const contact = contactDetails(settings.contact);
  const { content, error, retry } = useGetInvolved(human ? 'report-human' : 'report-animal');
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
  return <main className={human ? "report-page is-human" : "report-page"}>
    <section className="report-hero">
      <div className="report-container">
        <nav aria-label="Breadcrumb" className="report-crumb"><Link to="/">Home</Link><span aria-hidden="true">/</span><span aria-current="page">{fill(banner.title)}</span></nav>
      </div>
      <div className="report-container report-type-selector" aria-label="Rescue type">
        <Link className="report-button" aria-current={!human ? 'page' : undefined} to="/report-animal">Animal Rescue</Link>
        <Link className="report-button" aria-current={human ? 'page' : undefined} to="/report-human">Human Rescue</Link>
      </div>
      {human && <div className="report-container"><p className="report-notice report-notice--error" role="note"><strong>Immediate danger or medical emergency?</strong> Call <a href="tel:112">112</a> first. Do not wait for an NGO response. Do not share identifying details of affected people or medical records.</p></div>}
      <div className="report-container report-intro">
        <div>
          <span className="report-eyebrow">{fill(intro.label)}</span>
          <h1 className="report-page-title">{fill(intro.heading)}</h1>
          {intro.paragraphs.map((paragraph, index) => <MobileParagraph key={index}>{fill(paragraph)}</MobileParagraph>)}
        </div>
        {human ? <svg className="report-draw" viewBox="0 0 220 150" aria-hidden="true"><path className="report-blob" d="M30 80C10 20 90-5 140 15s90 50 55 100S45 160 30 80Z"/><path d="M70 140v-30q4-22 24-22t22 22v30M94 82a14 14 0 1 0 .1 0M124 140v-24q4-20 22-20t20 20v24M146 90a13 13 0 1 0 .1 0M108 112q12 10 22 2M96 34c-8-14-30-4-18 10l18 16 18-16c12-14-10-24-18-10z"/><path className="report-leaf" d="M14 142q4-40 24-64M20 120q-18-2-18-18 18 0 18 18M27 101q18-1 21-17-19-1-21 17"/></svg> : <svg className="report-draw" viewBox="0 0 220 150" aria-hidden="true"><path className="report-blob" d="M30 80C10 20 90-5 140 15s90 50 55 100S45 160 30 80Z"/><path d="M110 66l48 16v26q-6 26-48 38-42-12-48-38V82zM110 94c-7-12-27-2-15 11l15 13 15-13c12-13-8-23-15-11zM96 34c-8-14-30-4-18 10l18 16 18-16c12-14-10-24-18-10z"/><path className="report-leaf" d="M14 142q4-40 24-64M20 120q-18-2-18-18 18 0 18 18M27 101q18-1 21-17-19-1-21 17"/></svg>}
        <aside className="report-urgent">
          <Phone size={28} aria-hidden="true" />
          <h3>{fill(intro.urgentHeading)}</h3>
          <p>{fill(intro.urgentText)}</p>
          <a href={human ? "tel:112" : contact.phoneLink}>{human ? "112" : contact.phone}</a>
        </aside>
      </div>
    </section>
    <section className="report-section" id="report-form">
      <div className="report-container report-form-layout">
        <AnimalReportForm key={human ? "human" : "animal"} form={content.form} fill={fill} human={human} />
        <aside ref={setSide} className="report-sidebar">
          {(content.additional.featured || [
            { id: 'safety', heading: 'Stay safe', text: human ? 'Keep yourself safe. In immediate danger, call 112.' : 'Keep your distance. Do not handle or treat a distressed animal.', steps: [] },
            { id: 'report', heading: 'What to report', text: human ? 'A person who may need support.' : 'An injured, sick or at-risk animal.', steps: [] },
            { id: 'share', heading: 'What to share', text: 'The exact place, a landmark, what you saw and your mobile number.', steps: [] },
            { id: 'next', heading: 'After you submit', text: 'Keep your reference number. Sending a report does not guarantee a response or rescue.', steps: [] },
          ]).map(block => {
            const Icon = new Map([['safety', ShieldCheck], ['report', PawPrint], ['share', Phone], ['next', HeartHandshake]]).get(block.id) || HeartHandshake;
            return <section className="report-tip" key={block.id}><Icon size={20} aria-hidden="true" /><div><h3>{fill(block.heading)}</h3>{block.text && <p>{fill(block.text)}</p>}{block.steps.length > 0 && <ol>{block.steps.map((step, index) => <li key={index}>{fill(step)}</li>)}</ol>}</div></section>;
          })}
          {!human && contact.phone && <p>Contact: <a href={contact.phoneLink}>{contact.phone}</a></p>}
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
