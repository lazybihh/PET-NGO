import { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { PawPrint, ArrowUpRight, ChevronDown, X, Check } from 'lucide-react';
import { submitApplication, adoptionImage } from '../services/adoptionService';

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]):not([type=hidden]),textarea:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])';

/* A photograph is always shown at its natural proportions: never stretched, never cropped. */
function Photo({ src, alt, onFail, eager }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) return null;
  return <img
    src={adoptionImage(src)}
    alt={alt}
    loading={eager ? undefined : 'lazy'}
    onError={() => {
      setFailed(true);
      onFail?.(src);
    }}
  />;
}

/* ------------------------------------------------------------------ */
/* Application form (rendered inside the modal)                        */
/* ------------------------------------------------------------------ */
function SelectField({ label, name, options, value, onChange, onSelect, error }) {
  const [open, setOpen] = useState(false);
  const trigger = useRef(null);
  const list = useRef(null);
  const selected = value || '';
  const id = `and-${name}`;
  useEffect(() => {
    if (open) list.current?.scrollIntoView({ block: 'nearest' });
  }, [open]);
  function handleKey(e) {
    if (e.key === 'Escape' && open) {
      e.preventDefault();
      setOpen(false);
      trigger.current?.focus();
    } else if (e.key === 'ArrowDown' && !open && e.target === trigger.current) {
      e.preventDefault();
      setOpen(true);
    } else if (open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      const items = [trigger.current, ...(list.current?.querySelectorAll('button') || [])];
      const at = items.indexOf(document.activeElement);
      if (at < 0) return;
      e.preventDefault();
      items[(at + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length].focus();
    }
  }
  return (
    <div
      className={`and-select-field${open ? ' and-select-field--open' : ''}`}
      onKeyDown={handleKey}
      onBlur={e => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <label id={`${id}-label`} htmlFor={`${id}-trigger`}>{label}</label>
      <input className="and-select-value" type="hidden" name={name} value={value} readOnly />
      <button
        ref={trigger}
        id={`${id}-trigger`}
        className="and-select-trigger"
        type="button"
        data-focus-name={name}
        aria-label={`${label}: ${selected || 'Select an option'}`}
        aria-expanded={open}
        aria-controls={open ? `${id}-options` : undefined}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={error ? `${id}-err` : undefined}
        onClick={() => setOpen(v => !v)}
      >
        <span className={selected ? '' : 'and-placeholder-text'}>{selected || 'Select an option'}</span>
        <ChevronDown size={18} aria-hidden="true" />
      </button>
      {open && <div ref={list} id={`${id}-options`} className="and-select-options" role="group" aria-labelledby={`${id}-label`}>
        {options.map(option => <button
          key={option}
          type="button"
          className="and-select-option"
          aria-pressed={selected === option}
          onClick={() => {
            onChange(option);
            onSelect();
            setOpen(false);
            trigger.current?.focus();
          }}
        >{option}</button>)}
      </div>}
      {error && <span id={`${id}-err`} className="and-err">{error}</span>}
    </div>
  );
}

function TextField({ label, name, error, hint, optional, wide, multiline, ...props }) {
  const id = `and-f-${name}`;
  const Tag = multiline ? 'textarea' : 'input';
  const describedBy = [hint && `${id}-hint`, error && `${id}-err`].filter(Boolean).join(' ') || undefined;
  return (
    <div className={`and-field${wide ? ' and-field--wide' : ''}`}>
      <label htmlFor={id}>{label}{optional && <span className="and-opt"> (optional)</span>}</label>
      <Tag id={id} name={name} aria-invalid={error ? 'true' : 'false'} aria-describedby={describedBy} {...props} />
      {hint && <span id={`${id}-hint`} className="and-hint">{hint}</span>}
      {error && <span id={`${id}-err`} className="and-err">{error}</span>}
    </div>
  );
}

export default function ApplicationModal({ animal, onClose, returnFocus }) {
  const [housing, setHousing] = useState('');
  const [experience, setExperience] = useState('');
  const [permission, setPermission] = useState('');
  const [householdAgreement, setHouseholdAgreement] = useState('');
  const [notice, setNotice] = useState('');
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [thumbFailed, setThumbFailed] = useState(false);
  const lock = useRef(false);
  const attempt = useRef(null);
  const dialog = useRef(null);
  const success = useRef(null);
  const confirmLayer = useRef(null);
  const [errors, setErrors] = useState({});
  const [reason, setReason] = useState('');
  const thumb = animal.images?.[0];

  function requestClose() {
    if (sending) return;
    if (dirty && !sent) setConfirming(true);
    else onClose();
  }
  const closeRef = useRef(requestClose);
  closeRef.current = requestClose;
  const confirmingRef = useRef(confirming);
  confirmingRef.current = confirming;

  /* Prevent background scrolling while the dialog is open. */
  useEffect(() => {
    const html = document.documentElement;
    const prev = {
      htmlOverflow: html.style.overflow,
      bodyOverflow: document.body.style.overflow,
      bodyPadding: document.body.style.paddingRight
    };
    const scrollbar = window.innerWidth - html.clientWidth;
    html.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    if (scrollbar > 0) document.body.style.paddingRight = `${scrollbar}px`;
    return () => {
      html.style.overflow = prev.htmlOverflow;
      document.body.style.overflow = prev.bodyOverflow;
      document.body.style.paddingRight = prev.bodyPadding;
    };
  }, []);

  /* Focus management: move focus in, keep it inside, give it back on close. */
  useEffect(() => {
    const opener = returnFocus.current || document.activeElement;
    dialog.current?.focus();
    function onKey(e) {
      if (e.key === 'Escape' && !e.defaultPrevented) {
        e.preventDefault();
        if (confirmingRef.current) setConfirming(false);
        else closeRef.current();
        return;
      }
      if (e.key !== 'Tab' || !dialog.current) return;
      const items = Array.from(dialog.current.querySelectorAll(FOCUSABLE)).filter(el => !el.closest('[inert],[hidden]'));
      if (!items.length) {
        e.preventDefault();
        dialog.current.focus();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (!dialog.current.contains(active) || active === dialog.current) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      } else if (e.shiftKey && active === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    }
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      if (opener && document.contains(opener)) opener.focus();
    };
  }, [returnFocus]);

  /* While the discard confirmation is showing, the form behind it is inert. */
  useEffect(() => {
    dialog.current?.querySelectorAll('[data-behind-confirm]').forEach(el => {
      el.inert = confirming;
    });
    if (confirming) confirmLayer.current?.querySelector('button')?.focus();
  }, [confirming]);

  useEffect(() => {
    if (sent) success.current?.focus();
  }, [sent]);

  /* Warn before the browser tab is closed with unsaved answers. */
  useEffect(() => {
    if (!dirty || sent) return undefined;
    const warn = e => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty, sent]);

  function clearFieldErrors(...names) {
    setErrors(old => {
      const next = { ...old };
      names.forEach(name => delete next[name]);
      return next;
    });
    if (!sent) setNotice('');
  }
  function focusField(form, name) {
    const customField = Array.from(form.querySelectorAll('[data-focus-name]')).find(field => field.dataset.focusName === name);
    (customField || form.elements.namedItem(name))?.focus();
  }
  function finish(form, message) {
    form.reset();
    setHousing('');
    setExperience('');
    setPermission('');
    setHouseholdAgreement('');
    setReason('');
    setDirty(false);
    setSent(true);
    setNotice(message);
  }
  async function submit(e) {
    e.preventDefault();
    if (lock.current || sent) return;
    const form = e.currentTarget;
    const next = {};
    for (const field of Array.from(form.elements)) {
      if (!field.name || !field.willValidate)
        continue;
      if (field.required && ['text', 'textarea'].includes(field.type) && !field.value.trim())
        next[field.name] = 'Please enter a value.';
      else if (!field.validity.valid)
        next[field.name] = field.validity.typeMismatch ? 'Enter a valid email address.' : 'Please complete this field.';
    }
    for (const [name, value] of Object.entries({
      housing,
      experience,
      householdAgreement,
      ...(housing === 'Rented home' ? { permission } : {}),
    })) {
      if (!value) next[name] = 'Choose an option.';
    }
    const phone = form.elements.phone.value.replace(/\s/g, '').replace(/^\+91/, '');
    if (!/^[6-9]\d{9}$/.test(phone))
      next.phone = 'Enter 10 digits starting with 6, 7, 8 or 9.';
    for (const field of Array.from(form.elements)) {
      if (field.name) field.setAttribute('aria-invalid', next[field.name] ? 'true' : 'false');
    }
    setErrors(next);
    setNotice('');
    if (Object.keys(next).length) {
      focusField(form, Object.keys(next)[0]);
      return;
    }
    if (animal.sample) {
      finish(form, 'Form checked successfully. No application has been sent.');
      return;
    }
    const data = new FormData(form);
    const fields = [
      'fullName',
      'phone',
      'email',
      'locality',
      'housing',
      'experience',
      'permission',
      'existingPets',
      'householdAgreement',
      'reason'
    ];
    const body = Object.fromEntries(fields.map(key => [key, String(data.get(key) || '').trim()]));
    body.phone = phone;
    body.animalId = animal.id;
    body.adult = data.has('adult');
    body.consent = data.has('consent');
    const signature = JSON.stringify(body);
    if (attempt.current?.signature !== signature) attempt.current = { signature, requestId: crypto.randomUUID() };
    lock.current = true;
    setSending(true);
    try {
      await submitApplication({ ...body, requestId: attempt.current.requestId });
      finish(form, 'Your application has been received. The team can contact you about the next steps.');
    } catch (err) {
      setNotice(err.message);
    } finally {
      lock.current = false;
      setSending(false);
    }
  }

  const errorCount = Object.keys(errors).length;
  return createPortal(
    <div
      className="and-modal-backdrop"
      role="presentation"
      onMouseDown={e => {
        if (e.target === e.currentTarget) requestClose();
      }}
    >
      <div
        ref={dialog}
        className="and-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="and-modal-title"
        tabIndex={-1}
      >
        <header className="and-modal-head" data-behind-confirm>
          <div className="and-modal-pet">
            <span className="and-modal-thumb">
              {thumb && !thumbFailed
                ? <img src={adoptionImage(thumb)} alt="" onError={() => setThumbFailed(true)} />
                : <PawPrint size={24} aria-hidden="true" />}
            </span>
            <div>
              <span className="and-modal-eyebrow">Adoption application</span>
              <h2 id="and-modal-title">Apply to adopt {animal.name}</h2>
            </div>
          </div>
          <button type="button" className="and-modal-close" onClick={requestClose} disabled={sending} aria-label="Close application">
            <X size={22} aria-hidden="true" />
          </button>
        </header>

        {sent && <div className="and-success" ref={success} tabIndex={-1} role="status">
          <span className="and-success-icon"><Check size={30} aria-hidden="true" /></span>
          <h3>{animal.sample ? 'Form checked' : 'Application received'}</h3>
          <p>{notice}</p>
          <button type="button" className="and-cta-btn" onClick={onClose}>Close</button>
        </div>}

        <form
          className="and-modal-form"
          noValidate
          hidden={sent}
          onSubmit={submit}
          onInput={e => {
            setDirty(true);
            e.target.setAttribute?.('aria-invalid', 'false');
            setErrors(old => {
              const next = { ...old };
              delete next[e.target.name];
              return next;
            });
            if (!sent) setNotice('');
          }}
        >
          <div className="and-modal-scroll" data-behind-confirm>
            {animal.sample && !(import.meta.env.DEV || import.meta.env.VITE_CLIENT_PREVIEW === 'true') && <p className="and-modal-demo">Demonstration profile: please use fictional details. No application will be sent.</p>}
            <p className="and-req">All fields are required except email.</p>
            <fieldset>
              <legend>Personal details</legend>
              <div className="and-fields">
                <TextField label="Full name" name="fullName" autoComplete="name" required maxLength={100} error={errors.fullName} />
                <TextField
                  label="Mobile number"
                  name="phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  required
                  maxLength={18}
                  placeholder="+91 98765 43210"
                  hint="10 digits starting with 6–9; +91 optional."
                  error={errors.phone}
                />
                <TextField label="Email" optional name="email" type="email" autoComplete="email" maxLength={254} error={errors.email} />
                <TextField label="City / locality" name="locality" autoComplete="address-level2" required maxLength={120} error={errors.locality} />
              </div>
            </fieldset>
            <fieldset>
              <legend>Home and experience</legend>
              <div className="and-fields">
                <SelectField
                  label="Living arrangement"
                  name="housing"
                  options={['Owned home', 'Rented home', 'Family home', 'Other']}
                  value={housing}
                  error={errors.housing}
                  onChange={value => {
                    setDirty(true);
                    setHousing(value);
                    if (value !== 'Rented home') {
                      setPermission('');
                      clearFieldErrors('permission');
                    }
                  }}
                  onSelect={() => clearFieldErrors('housing')}
                />
                <SelectField
                  label="Pet experience"
                  name="experience"
                  options={['First-time adopter', 'Currently have pets', 'Previously had pets']}
                  value={experience}
                  error={errors.experience}
                  onChange={value => {
                    setDirty(true);
                    setExperience(value);
                    if (value !== 'Currently have pets') clearFieldErrors('existingPets');
                  }}
                  onSelect={() => clearFieldErrors('experience')}
                />
                {housing === 'Rented home' && <SelectField
                  label="Landlord permission"
                  name="permission"
                  options={['Confirmed', 'Not yet confirmed']}
                  value={permission}
                  error={errors.permission}
                  onChange={value => {
                    setDirty(true);
                    setPermission(value);
                  }}
                  onSelect={() => clearFieldErrors('permission')}
                />}
                {experience === 'Currently have pets' && <TextField
                  label="Tell us about your existing pets"
                  name="existingPets"
                  required
                  maxLength={300}
                  error={errors.existingPets}
                />}
                <SelectField
                  label="Household agreement"
                  name="householdAgreement"
                  options={['Everyone agrees', 'Still discussing', 'Not sure yet']}
                  value={householdAgreement}
                  error={errors.householdAgreement}
                  onChange={value => {
                    setDirty(true);
                    setHouseholdAgreement(value);
                  }}
                  onSelect={() => clearFieldErrors('householdAgreement')}
                />
                <TextField
                  wide
                  multiline
                  label="Why would you like to adopt?"
                  name="reason"
                  rows={4}
                  required
                  maxLength={1500}
                  value={reason}
                  onChange={e => setReason(e.target.value)}
                  hint={`${reason.length} / 1500 characters`}
                  error={errors.reason}
                />
              </div>
            </fieldset>
            <div className="and-checks">
              <label className="and-check"><input type="checkbox" name="adult" required />I am 18 or older. Younger adopters should involve a parent or guardian.</label>
              {errors.adult && <span className="and-err">{errors.adult}</span>}
              <label className="and-check"><input type="checkbox" name="consent" required />I agree to be contacted about this application.</label>
              {errors.consent && <span className="and-err">{errors.consent}</span>}
            </div>
          </div>
          <footer className="and-modal-foot" data-behind-confirm>
            {errorCount > 0 && <p className="and-errsum" role="alert">
              Please check {errorCount === 1 ? 'the highlighted field' : `the ${errorCount} highlighted fields`} above.
            </p>}
            {notice && !sent && <p role="alert" className="and-notice">{notice}</p>}
            <div className="and-foot-row">
              <p className="and-privacy">Read our <Link to="/privacy-policy" target="_blank" rel="noopener noreferrer">privacy policy</Link> before submitting.</p>
              <button className="and-cta-btn" type="submit" disabled={sending || sent}>
                {sending ? 'Sending…' : animal.sample ? 'Review application' : 'Submit application'}
                <span className="and-cta-arrow"><ArrowUpRight size={18} aria-hidden="true" /></span>
              </button>
            </div>
          </footer>
        </form>

        {confirming && <div className="and-confirm" ref={confirmLayer} role="alertdialog" aria-modal="true" aria-labelledby="and-confirm-title" aria-describedby="and-confirm-text">
          <div className="and-confirm-card">
            <h3 id="and-confirm-title">Leave this application?</h3>
            <p id="and-confirm-text">What you have entered has not been submitted and will be lost.</p>
            <div className="and-confirm-actions">
              <button type="button" className="and-cta-btn" onClick={() => setConfirming(false)}>Keep editing</button>
              <button type="button" className="and-ghost-btn" onClick={onClose}>Discard and close</button>
            </div>
          </div>
        </div>}
      </div>
    </div>,
    document.body
  );
}
