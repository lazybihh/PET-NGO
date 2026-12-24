import MobileParagraph from '../components/MobileParagraph';
import PageLoading from '../components/PageLoading';
import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowUpRight, ChevronDown, ShieldCheck } from 'lucide-react';
import { useSettings, fillSettingsTokens } from '../services/settingsService';
import { submitInvolvement, useGetInvolved } from '../services/getInvolvedService';
import './DonateSupplies.css';

const normalizePhone = value => String(value || '').trim().replace(/[\s()-]/g, '').replace(/^\+91/, '');
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validate(values, selected, supplies, units, groups, form) {
  const errors = {};
  if (!values.fullName.trim()) errors.fullName = 'Please enter your full name.';
  else if (values.fullName.trim().length > 100) errors.fullName = 'Full name must be 100 characters or fewer.';
  const rawPhone = values.phone.trim();
  if (!rawPhone) errors.phone = 'Please enter your mobile number.';
  else if (rawPhone.length > 18 || !/^[6-9]\d{9}$/.test(normalizePhone(rawPhone))) errors.phone = 'Enter 10 digits starting with 6, 7, 8 or 9.';
  if (values.email.trim() && (values.email.trim().length > 254 || !emailPattern.test(values.email.trim()))) errors.email = 'Enter a valid email address.';
  if (!values.locality.trim()) errors.locality = 'Please enter your city or locality.';
  else if (values.locality.trim().length > 150) errors.locality = 'City or locality must be 150 characters or fewer.';
  if (values.supplyId) errors.items = 'Add the pending supply or clear its selection before continuing.';
  else if (!selected.length) errors.items = 'Please select at least one supply item.';
  else if (selected.some(item => !supplies.some(supply => supply.id === item.itemId && supply.unitIds.includes(item.unitId)) || !units.some(unit => unit.id === item.unitId))) errors.items = 'A selected supply or unit is no longer available. Please review your items.';
  if (!form.handoverOptions.some(item => item.id === values.handoverId)) errors.handoverId = 'Please choose a handover preference.';
  if (values.supplyNotes.trim().length > 1000) errors.supplyNotes = 'Additional information must be 1000 characters or fewer.';
  if (!values.consent) errors.consent = 'Please confirm that the information is accurate and agree to be contacted.';
  return errors;
}

function DonateSuppliesForm({ form, fill, initialCategory }) {
  const activeGroups = form.supplyGroups;
  const activeSupplies = form.supplies;
  const units = form.units;
  const availableGroups = activeGroups.filter(group => activeSupplies.some(item => item.groupId === group.id));
  const [categoryId, setCategoryId] = useState(() => availableGroups.some(group => group.id === initialCategory) ? initialCategory : '');
  const categorySupplies = activeSupplies.filter(item => item.groupId === categoryId);
  const [values, setValues] = useState({
    fullName: '', phone: '', email: '', locality: '', supplyId: '', quantity: '1',
    unitId: '', handoverId: '', supplyNotes: '', consent: false,
  });
  const [selected, setSelected] = useState([]);
  const selectedSupply = categorySupplies.find(item => item.id === values.supplyId);
  const availableUnits = units.filter(unit => selectedSupply?.unitIds.includes(unit.id));
  const [honeypot, setHoneypot] = useState('');
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState('idle');
  const [errorMessage, setErrorMessage] = useState('');
  const [reference, setReference] = useState('');
  const requestId = useRef(null);
  const submitLock = useRef(false);

  useEffect(() => {
    setCategoryId(previous => availableGroups.some(group => group.id === previous) ? previous : '');
    setValues(previous => ({
      ...previous,
      supplyId: activeSupplies.some(item => item.id === previous.supplyId) ? previous.supplyId : '',
      unitId: units.some(unit => unit.id === previous.unitId && activeSupplies.find(item => item.id === previous.supplyId)?.unitIds.includes(unit.id)) ? previous.unitId : '',
      handoverId: form.handoverOptions.some(item => item.id === previous.handoverId) ? previous.handoverId : '',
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
      setValues(previous => ({ ...previous, [key]: value, ...(key === 'supplyId' ? { unitId: units.find(unit => categorySupplies.find(item => item.id === value)?.unitIds.includes(unit.id))?.id || '' } : {}) }));
      markEdited([key, ...(key === 'supplyId' ? ['items'] : [])]);
    };
  }

  function addSupply() {
    const quantity = Number(values.quantity);
    const item = categorySupplies.find(entry => entry.id === values.supplyId);
    const unit = availableUnits.find(entry => entry.id === values.unitId);
    if (!item || !unit || !Number.isFinite(quantity) || quantity < 0.01) return;
    const rounded = Math.round(quantity * 100) / 100;
    setSelected(previous => {
      const existing = previous.find(entry => entry.itemId === item.id && entry.unitId === unit.id);
      return existing
        ? previous.map(entry => entry === existing ? { ...entry, quantity: Math.round((entry.quantity + rounded) * 100) / 100 } : entry)
        : [...previous, { itemId: item.id, itemLabel: item.label, unitId: unit.id, unitLabel: unit.label, quantity: rounded }];
    });
    setValues(previous => ({ ...previous, supplyId: '', unitId: '', quantity: '1' }));
    markEdited(['items']);
  }

  function removeSupply(index) {
    setSelected(previous => previous.filter((_, i) => i !== index));
    markEdited(['items']);
  }

  async function submit(event) {
    event.preventDefault();
    if (submitLock.current) return;
    const next = validate(values, selected, activeSupplies, units, activeGroups, form);
    setErrors(next);
    if (Object.keys(next).length) {
      setStatus('idle');
      const first = Object.keys(next)[0];
      document.getElementById(first === 'items' ? (categoryId ? 'supplies-supplyId' : 'supplies-category') : `supplies-${first}`)?.focus();
      return;
    }
    submitLock.current = true;
    if (!requestId.current) requestId.current = crypto.randomUUID();
    setStatus('submitting');
    setErrorMessage('');
    setReference('');
    try {
      const result = await submitInvolvement('donate-supplies', {
        requestId: requestId.current,
        fullName: values.fullName.trim(),
        phone: values.phone.trim(),
        email: values.email.trim(),
        locality: values.locality.trim(),
        items: selected.map(({ itemId, unitId, quantity }) => ({ itemId, unitId, quantity })),
        handoverId: values.handoverId,
        supplyNotes: values.supplyNotes.trim(),
        consent: values.consent,
        website: honeypot,
      });
      setStatus('success');
      setReference(result.reference || '');
      setValues({ fullName: '', phone: '', email: '', locality: '', supplyId: '', quantity: '1', unitId: '', handoverId: '', supplyNotes: '', consent: false });
      setSelected([]);
      setCategoryId('');
      setErrors({});
      setHoneypot('');
      requestId.current = null;
    } catch (error) {
      if (error.fields) {
        setErrors(previous => ({ ...previous, ...error.fields }));
        const first = Object.keys(error.fields)[0];
        if (first) setTimeout(() => document.getElementById(first === 'items' ? (categoryId ? 'supplies-supplyId' : 'supplies-category') : `supplies-${first}`)?.focus(), 0);
      }
      setStatus('error');
      setErrorMessage(error.message || 'Your contribution could not be sent. Please try again.');
    } finally {
      submitLock.current = false;
    }
  }

  const quantityNumber = Number(values.quantity);
  const canAdd = Boolean(selectedSupply && availableUnits.some(unit => unit.id === values.unitId)) && Number.isFinite(quantityNumber) && quantityNumber >= 0.01 && quantityNumber <= 1000000;
  const described = (key, hint) => (errors[key] ? `supplies-${key}-error` : (hint ? `supplies-${key}-help` : undefined));

  return <form className="supplies-form" noValidate onSubmit={submit}>
    <span className="supplies-eyebrow">{fill(form.label)}</span>
    <h2>{fill(form.heading)}</h2>
    <MobileParagraph>{fill(form.description)}</MobileParagraph>
    <div className="supplies-choice">
      <label className="supplies-category" htmlFor="supplies-category">{fill(form.categoryLabel || 'Supply category')}
        <select id="supplies-category" value={categoryId} aria-invalid={!!errors.items && !categoryId} aria-describedby={errors.items && !categoryId ? 'supplies-items-error' : undefined} onChange={event => {
          setCategoryId(event.target.value);
          setValues(previous => ({ ...previous, supplyId: '', unitId: '', quantity: '1' }));
          markEdited(['items']);
        }}>
          <option value="">{fill(form.categoryPlaceholder || 'Choose a category')}</option>
          {availableGroups.map(group => <option key={group.id} value={group.id}>{fill(group.label)}</option>)}
        </select>
      </label>
      <label htmlFor="supplies-supplyId">{fill(form.supplyLabel)}
        <select id="supplies-supplyId" disabled={!categoryId} value={values.supplyId} onChange={set('supplyId')} aria-invalid={errors.items ? 'true' : 'false'} aria-describedby={errors.items ? 'supplies-items-error' : undefined}>
          <option value="">{categoryId ? fill(form.supplyPlaceholder) : fill(form.categoryRequiredPlaceholder || 'Choose a category first')}</option>
          {categorySupplies.map(item => <option key={item.id} value={item.id}>{fill(item.label)}</option>)}
        </select>
      </label>
      <div className="supplies-add">
        <label htmlFor="supplies-quantity">{fill(form.quantityLabel)}<input id="supplies-quantity" type="number" min="0.01" step="any" inputMode="decimal" disabled={!values.supplyId} value={values.quantity} onChange={event => { setValues(previous => ({ ...previous, quantity: event.target.value })); markEdited(['items']); }} /></label>
        <label htmlFor="supplies-unitId">{fill(form.unitLabel)}<select id="supplies-unitId" value={values.unitId} onChange={event => { setValues(previous => ({ ...previous, unitId: event.target.value })); markEdited(['items']); }} disabled={!values.supplyId}><option value="" disabled>{values.supplyId ? fill(form.unitPlaceholder || 'Choose a unit') : fill(form.supplyRequiredPlaceholder || 'Choose a supply first')}</option>{availableUnits.map(item => <option key={item.id} value={item.id}>{fill(item.label)}</option>)}</select></label>
        <button type="button" disabled={!canAdd} onClick={addSupply}>{fill(form.addButtonText)}</button>
      </div>
      {selected.length > 0 && <div className="supplies-chips">{selected.map((item, index) => <button type="button" key={item.itemId + item.unitId} onClick={() => removeSupply(index)} aria-label={`Remove ${item.itemLabel}`}>{item.itemLabel} — {item.quantity} {item.unitLabel} ×</button>)}</div>}
      {errors.items && <p id="supplies-items-error" className="supplies-error" role="alert">{errors.items}</p>}
    </div>
    <div className="supplies-fields">
      <label htmlFor="supplies-fullName">{fill(form.fullNameLabel)}
        <input id="supplies-fullName" name="fullName" autoComplete="name" type="text" maxLength={100} required value={values.fullName} onChange={set('fullName')} aria-invalid={errors.fullName ? 'true' : 'false'} aria-describedby={described('fullName')} />
        {errors.fullName && <small id="supplies-fullName-error" className="supplies-error" role="alert">{errors.fullName}</small>}
      </label>
      <label htmlFor="supplies-phone">{fill(form.phoneLabel)}
        <input id="supplies-phone" name="phone" type="tel" autoComplete="tel" inputMode="tel" maxLength={18} placeholder={fill(form.phonePlaceholder)} required value={values.phone} onChange={set('phone')} aria-invalid={errors.phone ? 'true' : 'false'} aria-describedby={described('phone', true)} />
        {errors.phone ? <small id="supplies-phone-error" className="supplies-error" role="alert">{errors.phone}</small> : form.phoneHelp && <small id="supplies-phone-help" className="supplies-help">{fill(form.phoneHelp)}</small>}
      </label>
      <label htmlFor="supplies-email">{fill(form.emailLabel)}
        <input id="supplies-email" name="email" autoComplete="email" type="email" maxLength={254} value={values.email} onChange={set('email')} aria-invalid={errors.email ? 'true' : 'false'} aria-describedby={described('email')} />
        {errors.email && <small id="supplies-email-error" className="supplies-error" role="alert">{errors.email}</small>}
      </label>
      <label htmlFor="supplies-locality">{fill(form.localityLabel)}
        <input id="supplies-locality" name="locality" autoComplete="address-level2" type="text" maxLength={150} required value={values.locality} onChange={set('locality')} aria-invalid={errors.locality ? 'true' : 'false'} aria-describedby={described('locality')} />
        {errors.locality && <small id="supplies-locality-error" className="supplies-error" role="alert">{errors.locality}</small>}
      </label>
      <label htmlFor="supplies-handoverId">{fill(form.handoverLabel)}
        <select id="supplies-handoverId" name="handoverId" required value={values.handoverId} onChange={set('handoverId')} aria-invalid={errors.handoverId ? 'true' : 'false'} aria-describedby={described('handoverId')}>
          <option value="">{fill(form.handoverPlaceholder)}</option>
          {form.handoverOptions.map(item => <option key={item.id} value={item.id}>{fill(item.label)}</option>)}
        </select>
        {errors.handoverId && <small id="supplies-handoverId-error" className="supplies-error" role="alert">{errors.handoverId}</small>}
      </label>
      <label className="supplies-wide" htmlFor="supplies-supplyNotes">{fill(form.notesLabel)}
        <textarea id="supplies-supplyNotes" name="supplyNotes" rows={3} maxLength={1000} value={values.supplyNotes} onChange={set('supplyNotes')} aria-invalid={errors.supplyNotes ? 'true' : 'false'} aria-describedby={described('supplyNotes')} />
        {errors.supplyNotes && <small id="supplies-supplyNotes-error" className="supplies-error" role="alert">{errors.supplyNotes}</small>}
      </label>
    </div>
    <label className="supplies-consent" htmlFor="supplies-consent">
      <input id="supplies-consent" type="checkbox" required checked={values.consent} onChange={set('consent')} aria-invalid={errors.consent ? 'true' : 'false'} aria-describedby={errors.consent ? 'supplies-consent-error' : undefined} />
      <span>{fill(form.consentText)}</span>
    </label>
    {errors.consent && <p id="supplies-consent-error" className="supplies-error" role="alert">{errors.consent}</p>}
    <p className="supplies-privacy">{fill(form.privacyNotice)} <Link to="/privacy-policy">{fill(form.privacyLinkText)}</Link>.</p>
    <div className="supplies-hp" aria-hidden="true">
      <label htmlFor="supplies-website">Website</label>
      <input id="supplies-website" name="website" tabIndex={-1} autoComplete="off" value={honeypot} onChange={event => setHoneypot(event.target.value)} />
    </div>
    <button className="supplies-button" type="submit" disabled={status === 'submitting'}>
      {status === 'submitting' ? 'Submitting…' : fill(form.submitText)} <ArrowUpRight size={18} />
    </button>
    {status === 'error' && <p className="supplies-notice supplies-notice--error" role="alert">{errorMessage}</p>}
    {status === 'success' && <p className="supplies-notice supplies-notice--success" role="status">
      {fill(form.successMessage)}{reference && <> <strong>Reference: {reference}</strong></>}
    </p>}
  </form>;
}

export default function DonateSupplies() {
  const [searchParams] = useSearchParams();
  const initialCategory = searchParams.get('category') || '';
  const { settings } = useSettings();
  const { content, error, retry } = useGetInvolved('donate-supplies');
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
    return <main className="supplies-page">
      <section className="supplies-section">
        <div className="supplies-container">
          {error
            ? <p className="supplies-notice supplies-notice--error" role="alert">{error} <button type="button" className="supplies-button" onClick={retry}>Try again</button></p>
            : <p role="status">Loading donate supplies page…</p>}
        </div>
      </section>
    </main>;
  }

  const banner = content.banner;
  const intro = content.introduction;
  const testimonials = content.additional.faqs;
  return <main className="supplies-page">
    <section className="supplies-hero">
      <div className="supplies-container">
        <nav aria-label="Breadcrumb" className="supplies-crumb"><Link to="/">Home</Link><span aria-hidden="true">/</span><span aria-current="page">{fill(banner.title)}</span></nav>
        <div className="supplies-intro">
          <div>
            <span className="supplies-eyebrow">{fill(intro.label)}</span>
            <h1>{fill(intro.heading)}</h1>
            {intro.paragraphs.map((paragraph, index) => <MobileParagraph key={index}>{fill(paragraph)}</MobileParagraph>)}
          </div>
          <svg className="supplies-draw" viewBox="0 0 220 150" aria-hidden="true"><path className="supplies-blob" d="M30 80C10 20 90-5 140 15s90 50 55 100S45 160 30 80Z"/><path d="M62 82h96v58H62zM62 82l-14-20h48l14 20 14-20h48l-14 20M110 82v58M110 34c-7-12-27-2-15 11l15 13 15-13c12-13-8-23-15-11z"/><path className="supplies-leaf" d="M14 142q4-40 24-64M20 120q-18-2-18-18 18 0 18 18M27 101q18-1 21-17-19-1-21 17"/></svg>
        </div>
      </div>
    </section>
    <section className="supplies-section supplies-ivory" id="supplies-form">
      <div className="supplies-container supplies-form-layout">
        <DonateSuppliesForm key={initialCategory} form={content.form} fill={fill} initialCategory={initialCategory} />
        <aside ref={setSide} className="supplies-sidebar">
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
    {testimonials.items.length > 0 && <section className="supplies-section supplies-faq-section">
      <div className="supplies-container supplies-faq">
        {testimonials.label && <span className="supplies-eyebrow">{fill(testimonials.label)}</span>}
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
