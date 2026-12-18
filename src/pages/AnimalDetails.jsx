import { useState, useRef, useEffect } from 'react';
import { Link, useParams, useLocation } from 'react-router-dom';
import { PawPrint, ArrowLeft, ArrowUpRight, ChevronLeft, ChevronRight, ChevronDown, House, Heart, Stethoscope, Users } from 'lucide-react';
import { getAnimal, useAnimals, submitApplication, adoptionImage } from '../services/adoptionService';
import { useSettings, usePageMetadata } from '../services/settingsService';
import './AnimalDetails.css';
function Gallery({ animal }) {
  const [index, setIndex] = useState(0);
  const [failed, setFailed] = useState([]);
  const touch = useRef(null);
  const photos = (animal.images || []).slice(0, 5);
  const active = photos[index];
  function move(delta) {
    setIndex(i => (i + delta + photos.length) % photos.length);
  }
  return (
    <div
      className="and-gallery"
      role="region"
      aria-label="Animal photographs"
      onKeyDown={e => {
        if (photos.length > 1 && ['ArrowLeft', 'ArrowRight'].includes(e.key)) {
          e.preventDefault();
          move(e.key === 'ArrowLeft' ? -1 : 1);
        }
      }}
    >
      <div
        className="and-main-photo"
        onTouchStart={e => {
          touch.current = e.touches[0].clientX;
        }}
        onTouchCancel={() => {
          touch.current = null;
        }}
        onTouchEnd={e => {
          if (touch.current !== null && photos.length > 1) {
            const delta = e.changedTouches[0].clientX - touch.current;
            if (Math.abs(delta) > 45)
              move(delta < 0 ? 1 : -1);
          }
          touch.current = null;
        }}
      >
        {!active || failed.includes(active)
          ? <div className="and-placeholder">
            <PawPrint size={48} />
            <span>Photograph unavailable</span>
          </div>
          : <img
            src={adoptionImage(active)}
            alt={`${animal.name}, photograph ${index + 1}`}
            onError={() => setFailed(old => [...old, active])}
          />}
        {photos.length > 1 && <>
          <button
            type="button"
            className="and-prev"
            aria-label="Previous photograph"
            onClick={() => move(-1)}
          >
            <ChevronLeft />
          </button>
          <button
            type="button"
            className="and-next"
            aria-label="Next photograph"
            onClick={() => move(1)}
          >
            <ChevronRight />
          </button>
        </>}
      </div>
      {photos.length > 1 && <div className="and-thumbs">
        {photos.map((src, i) => <button
          type="button"
          key={src}
          aria-label={`View photograph ${i + 1}`}
          aria-pressed={index === i}
          onClick={() => setIndex(i)}
        >
          {failed.includes(src)
            ? <PawPrint />
            : <img src={adoptionImage(src)} alt="" onError={() => setFailed(old => [...old, src])} />}
        </button>)}
      </div>}
      {photos.length > 0 && <p className="and-counter" aria-live="polite">Photograph {index + 1} of {photos.length}</p>}
    </div>
  );
}
function SelectField({ label, name, options, value, onChange, onSelect, error }) {
  const [open, setOpen] = useState(false);
  const trigger = useRef(null);
  const selected = value || '';
  const id = `and-${name}`;
  return (
    <div className={`and-select-field${open ? ' and-select-field--open' : ''}`} onBlur={e => {
      if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
    }}>
      <label id={`${id}-label`} htmlFor={`${id}-trigger`}>{label}</label>
      <input
        className="and-select-value"
        type="hidden"
        name={name}
        value={value}
        readOnly
      />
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
        onClick={() => setOpen(value => !value)}
        onKeyDown={e => {
          if (e.key === 'Escape' && open) {
            e.preventDefault();
            setOpen(false);
          }
          if (e.key === 'ArrowDown' && !open) {
            e.preventDefault();
            setOpen(true);
          }
        }}
      >
        <span>{selected || 'Select an option'}</span>
        <ChevronDown size={18} aria-hidden="true" />
      </button>
      {open && <div id={`${id}-options`} className="and-select-options" role="group" aria-labelledby={`${id}-label`}>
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
    </div>
  );
}
function Application({ animal }) {
  const [housing, setHousing] = useState('');
  const [experience, setExperience] = useState('');
  const [permission, setPermission] = useState('');
  const [householdAgreement, setHouseholdAgreement] = useState('');
  const [notice, setNotice] = useState('');
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);
  const lock = useRef(false);
  const attempt = useRef(null);
  const [errors, setErrors] = useState({});
  const [reason, setReason] = useState('');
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
      setSent(true);
      form.reset();
      setHousing('');
      setExperience('');
      setPermission('');
      setHouseholdAgreement('');
      setReason('');
      setNotice('Form checked successfully. No application has been sent.');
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
      setSent(true);
      form.reset();
      setHousing('');
      setExperience('');
      setPermission('');
      setHouseholdAgreement('');
      setReason('');
      setNotice('Your application has been received. The team can contact you about the next steps.');
    } catch (err) {
      setNotice(err.message);
    } finally {
      lock.current = false;
      setSending(false);
    }
  }
  return (
    <section className="and-section and-application" id="adoption-application">
      <div className="and-container and-form-layout">
        <form
          className="and-form"
          noValidate
          onSubmit={submit}
          onInput={e => {
            e.target.setAttribute?.('aria-invalid', 'false');
            setErrors(old => {
              const next = { ...old };
              delete next[e.target.name];
              return next;
            });
            if (!sent) setNotice('');
          }}
        >
          <span className="and-eyebrow">Adoption application</span>
          <h2>Give a forever home.</h2>
          <p className="and-app-animal"><PawPrint size={22} /> Adoption enquiry for {animal.name}</p>
          {animal.sample && <p className="and-note">Use fictional details to try this form. No application will be sent.</p>}
          <p className="and-req">All fields are required except email.</p>
          {Object.keys(errors).length > 0 && <div className="and-errors" role="alert">
            <strong>Please check these fields:</strong>
            {Object.entries(errors).map(([key, message]) => <p key={key}>
              <button type="button" onClick={e => focusField(e.currentTarget.closest('form'), key)}>{({
                fullName: 'Full name',
                phone: 'Mobile number',
                locality: 'City / locality',
                housing: 'Living arrangement',
                experience: 'Pet experience',
                permission: 'Landlord permission',
                householdAgreement: 'Household agreement',
                existingPets: 'Existing pets',
                adult: 'Adult eligibility',
                consent: 'Contact consent'
              })[key] || key}: {message}</button>
            </p>)}
          </div>}
          <fieldset>
            <legend>01 — Personal details</legend>
            <div className="and-fields">
              <label>Full name<input
                name="fullName"
                autoComplete="name"
                required
                maxLength={100}
              /></label>
              <label>Mobile number<input
                name="phone"
                type="tel"
                autoComplete="tel"
                required
                maxLength={18}
                placeholder="+91 98765 43210"
              /><small>10 digits starting with 6–9; +91 optional.</small></label>
              <label>Email (optional)<input
                name="email"
                type="email"
                autoComplete="email"
                maxLength={254}
              /></label>
              <label>City / locality<input
                name="locality"
                autoComplete="address-level2"
                required
                maxLength={120}
              /></label>
            </div>
          </fieldset>
          <fieldset>
            <legend>02 — Home and experience</legend>
            <div className="and-fields">
              <SelectField
                label="Living arrangement"
                name="housing"
                options={['Owned home', 'Rented home', 'Family home', 'Other']}
                value={housing}
                error={errors.housing}
                onChange={value => {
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
                onChange={setPermission}
                onSelect={() => clearFieldErrors('permission')}
              />}
              {experience === 'Currently have pets' && <label>Tell us about your existing pets<input name="existingPets" required maxLength={300} /></label>}
              <SelectField
                label="Household agreement"
                name="householdAgreement"
                options={['Everyone agrees', 'Still discussing', 'Not sure yet']}
                value={householdAgreement}
                error={errors.householdAgreement}
                onChange={setHouseholdAgreement}
                onSelect={() => clearFieldErrors('householdAgreement')}
              />
              <label className="and-wide">Why would you like to adopt?<textarea
                name="reason"
                rows={4}
                required
                maxLength={1500}
                value={reason}
                onChange={e => setReason(e.target.value)}
              /><small>{reason.length} / 1500 characters</small></label>
            </div>
          </fieldset>
          <label className="and-check"><input type="checkbox" name="adult" required />I am 18 or older. Younger adopters should involve a parent or guardian.</label>
          <label className="and-check"><input type="checkbox" name="consent" required />I agree to be contacted about this application.</label>
          <p>Read our <Link to="/privacy-policy">privacy policy</Link> before submitting.</p>
          <button className="and-button" type="submit" disabled={sending || sent}>
            {sending ? 'Sending…' : sent ? (animal.sample ? 'Form checked' : 'Application received') : animal.sample ? 'Review application' : 'Submit application'}
            <ArrowUpRight size={20} />
          </button>
          {notice && <p role={sent ? "status" : "alert"} className="and-notice">
            {notice}
          </p>}
        </form>
        <aside className="and-sidebar">
          <span className="and-eyebrow">Before you apply</span>
          <h2>Love is a lifetime commitment.</h2>
          <p>Think about the care and stability you can offer before welcoming an animal home.</p>
          {[
            [House, 'A safe and suitable home'],
            [Heart, 'Daily care and companionship'],
            [Stethoscope, 'Regular veterinary care'],
            [Users, 'Household agreement']
          ].map(([Icon, label]) => <div className="and-side-item" key={label}>
            <Icon size={24} />
            <span>
              {label}
            </span>
          </div>)}
          <p>Applications do not guarantee adoption. Confirm adoption requirements with the team.</p>
          <Link to="/contact">Contact the team <ArrowUpRight size={18} /></Link>
        </aside>
      </div>
    </section>
  );
}
export default function AnimalDetails() {
  const { slug } = useParams();
  const location = useLocation();
  const { settings } = useSettings();
  const { items: visibleAnimals } = useAnimals();
  const [profile, setProfile] = useState({
    slug: '',
    animal: null,
    error: '',
    loading: true
  });
  useEffect(() => {
    const controller = new AbortController();
    setProfile({
      slug,
      animal: null,
      error: '',
      loading: true
    });
    getAnimal(slug, controller.signal).then(animal => {
      if (!controller.signal.aborted) setProfile({
        slug,
        animal,
        error: '',
        loading: false
      });
    }).catch(err => {
      if (!controller.signal.aborted) setProfile({
        slug,
        animal: null,
        error: err.status === 404 ? '' : err.message,
        loading: false
      });
    });
    return () => controller.abort();
  }, [slug]);
  const animal = profile.slug === slug ? profile.animal : null;
  const loading = profile.slug !== slug || profile.loading;
  usePageMetadata(animal
    ? {
      title: `${animal.name} | ${settings.branding.name}`,
      description: animal.summary || animal.description?.slice(0, 300) || `Learn about ${animal.name} and responsible adoption.`,
      ogImage: animal.images?.[0] || settings.metadata.ogImage
    }
    : settings.metadata);
  const back = '/adoption' + (location.state?.returnSearch ? '?' + location.state.returnSearch : '');
  return (
    <div className="and-page">
      <section className="and-crumbbar">
        <div className="and-container">
          <nav className="and-crumb" aria-label="Breadcrumb">
            <Link to="/">Home</Link>
            <span>›</span>
            <Link to="/adoption">Adopt</Link>
            <span>›</span>
            <span>
              {animal?.name || 'Profile'}
            </span>
          </nav>
        </div>
      </section>
      {loading
        ? <section className="and-section">
          <div className="and-container">
            <p role="status">Loading animal profile…</p>
          </div>
        </section>
        : !animal
          ? <section className="and-section">
            <div className="and-container">
              <h1>Animal profile unavailable.</h1>
              <p>
                {profile.error || 'This profile may have been removed or is not currently published.'}
              </p>
              {profile.error && <button className="and-button" onClick={() => window.location.reload()}>Try again</button>}
              <Link className="and-button" to="/adoption">Browse animals</Link>
            </div>
          </section>
          : <div key={animal.id}>
            <section className="and-section">
              <div className="and-container">
                <Link className="and-back" to={back}><ArrowLeft size={19} /> Back to animals</Link>
                <div className="and-overview">
                  <Gallery animal={animal} />
                  <div className="and-profile">
                    <span className="and-eyebrow">Adoption</span>
                    <h1>Meet {animal.name}.</h1>
                    {animal.sample ? (
                      <p className="and-note">Example adoption profile; this animal is not available for adoption.</p>
                    ) : (
                      <span className={`and-status${animal.status === 'pending' ? ' and-status--pending' : ''}`}>
                        {animal.status === 'pending' ? 'Adoption pending' : 'Available for adoption'}
                      </span>
                    )}
                    <div className="and-facts">
                      {[
                        ['Species', animal.species],
                        ['Age group', animal.age],
                        ['Gender', animal.gender],
                        ['Breed', animal.breed || 'Not confirmed']
                      ].map(([label, value]) => <div key={label}>
                        <span>
                          {label}
                        </span>
                        <strong>
                          {value}
                        </strong>
                      </div>)}
                    </div>
                    <div className="and-cta">
                      {animal.status === 'available'
                        ? <a className="and-button" href="#adoption-application">{animal.sample ? 'Explore application' : 'Apply to adopt'} <ArrowUpRight size={20} /></a>
                        : <>
                          <p>New applications for {animal.name} are currently paused.</p>
                          <Link className="and-button" to="/adoption">Browse other animals <ArrowUpRight size={20} /></Link>
                        </>}
                    </div>
                    {animal.description && <p>
                      {animal.description}
                    </p>}
                  </div>
                </div>
              </div>
            </section>
            <section className="and-section and-info">
              <div className="and-container">
                <span className="and-eyebrow">Care and compatibility</span>
                <h2>Get to know {animal.name}.</h2>
                <div className="and-info-grid">
                  <article>
                    <h3>Health & care</h3>
                    {[
                      ['Vaccination', 'vaccination'],
                      ['Sterilisation', 'sterilisation'],
                      ['Deworming', 'deworming'],
                      ['Medical needs', 'medicalNeeds']
                    ].map(([label, key]) => <div className="and-info-row" key={key}>
                      <span>
                        {label}
                      </span>
                      <strong className={animal.health?.[key] ? '' : 'and-unknown'}>
                        {animal.health?.[key] || 'Not confirmed'}
                      </strong>
                    </div>)}
                  </article>
                  <article>
                    <h3>The right home</h3>
                    {[['Other dogs', 'dogs'], ['Cats', 'cats'], ['Children', 'children'], ['Care requirements', 'care']].map(([label, key]) => <div className="and-info-row" key={key}>
                      <span>
                        {label}
                      </span>
                      <strong
                        className={(key === 'care' ? animal.careRequirements : animal.compatibility?.[key]) ? '' : 'and-unknown'}
                      >
                        {(key === 'care' ? animal.careRequirements : animal.compatibility?.[key]) || 'Not assessed'}
                      </strong>
                    </div>)}
                  </article>
                </div>
                <p className="and-note">Unknown information should be discussed with the team before making an adoption decision.</p>
              </div>
            </section>
            {animal.status === 'available' && <Application animal={animal} />}
            {visibleAnimals.some(a => a.id !== animal.id) && <section className="and-section and-more">
              <div className="and-container">
                <span className="and-eyebrow">More companions</span>
                <h2>Meet other little souls.</h2>
                {visibleAnimals.some(a => a.id !== animal.id && a.sample) && <p className="and-note">Example profiles are not available for adoption.</p>}
                <div className="and-more-grid">
                  {visibleAnimals.filter(a => a.id !== animal.id).slice(0, 3).map(a => <Link key={a.id} className="and-more-card" to={`/adoption/${a.slug}`}>
                    <img src={adoptionImage(a.images?.[0]) || undefined} alt="" loading="lazy" />
                    <div>
                      <strong>
                        {a.name}
                      </strong>
                      <span>{a.species} · {a.age} · {a.gender}{a.sample && visibleAnimals.some(item => item.id !== animal.id && !item.sample) ? ' · Example profile' : ''}</span>
                    </div>
                  </Link>)}
                </div>
                <Link className="and-back and-all" to="/adoption">View all animals <ArrowUpRight size={19} /></Link>
              </div>
            </section>}
          </div>}
    </div>
  );
}
