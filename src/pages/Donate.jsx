import MobileParagraph from '../components/MobileParagraph';
import { useSettings, contactDetails } from '../services/settingsService';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowUpRight, ArrowRight, PawPrint, Utensils, HeartHandshake, Phone, Mail, Package, Users, ChevronDown, Info, X, ShieldCheck, LoaderCircle, CheckCircle2 } from 'lucide-react';
import { completeDemoPayment, createDonationOrder, getDonationConfig, getDonationPage, verifyDonationPayment } from '../services/donationService';
import './Donate.css';

const fallbackAmounts = [250, 500, 1000, 2500];
const fallbackPurposes = [{ id: 'general', label: 'Wherever needed most', active: true }, { id: 'animal-rescue', label: 'Animal rescue & care', active: true }, { id: 'animal-feeding', label: 'Animal feeding', active: true }, { id: 'human-welfare', label: 'Human welfare', active: true }];
const causes = [{ Icon: PawPrint, title: 'Animal rescue & care', text: 'Support treatment, recovery and everyday care for animals in need.' }, { id: 'feeding', Icon: Utensils, title: 'Animal feeding', text: 'Help sustain feeding initiatives for street animals.' }, { id: 'welfare', Icon: HeartHandshake, title: 'Human welfare', text: 'Support essential assistance for individuals and families.' }];
const fallbackFaqs = [['How will my contribution be used?', 'Contributions support our animal and human welfare initiatives. Contact our team for information about current needs and allocation.'], ['Can I choose a cause?', 'You can indicate your preferred cause in the form.'], ['Can I donate supplies instead?', 'Yes. Visit our Donate Supplies page to learn how to offer food and essential items.']];
const money = value => Number(value || 0).toLocaleString('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });

function Modal({ title, children, footer, error, onClose, busy = false }) {

  const dialog = useRef(null);
  useEffect(() => {
    const previous = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialog.current.focus();
    return () => {
      document.body.style.overflow = overflow;
      previous?.focus();
    };
  }, []);
  function handleKey(event) {
    if (event.key === 'Escape' && !busy) onClose();
    if (event.key !== 'Tab') return;
    const buttons = [...dialog.current.querySelectorAll('button:enabled, a[href]')];
    if (!buttons.length) { event.preventDefault(); return; }
    const first = buttons[0];
    const last = buttons.at(-1);
    if (event.target === dialog.current || event.target === (event.shiftKey ? first : last)) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    }
  }
  return (
    <div className="don-modal-backdrop" role="presentation" onMouseDown={e => { if (e.target === e.currentTarget && !busy) onClose(); }}>
      <section ref={dialog} tabIndex={-1} onKeyDown={handleKey} className="don-modal" role="dialog" aria-modal="true" aria-labelledby="don-modal-title">
        <header className="don-modal-header">
          <div>
            <span className="don-eyebrow">Kind Pet Soul</span>
            <h2 id="don-modal-title">{title}</h2>
          </div>
          <button className="don-modal-close" type="button" onClick={onClose} disabled={busy} aria-label="Close dialog"><X size={18}/></button>
        </header>
        <div className="don-modal-body">{children}</div>
        {footer && (
          <footer className="don-modal-footer">
            {error && <p className="don-modal-error" role="alert">{error}</p>}
            {footer}
          </footer>
        )}
      </section>
    </div>
  );
}

function savedCheckout() {
  try {
    const saved = JSON.parse(sessionStorage.getItem('kps-checkout'));
    if (saved && Date.now() - saved.timestamp < 86400000) return saved;
    sessionStorage.removeItem('kps-checkout');
  } catch { return null; }
  return null;
}

export default function Donate() {
  const { settings } = useSettings(); const contact = contactDetails(settings.contact); const navigate = useNavigate(); const location = useLocation(); const [saved] = useState(savedCheckout);
  const restored = saved?.draft || location.state?.draft;
  const [page, setPage] = useState(null); const [config, setConfig] = useState(null); const [loadError, setLoadError] = useState('');
  const [selected, setSelected] = useState(saved?.selected ?? location.state?.selected ?? 500); const [custom, setCustom] = useState(saved?.custom || location.state?.custom || '');
  const [values, setValues] = useState(restored || { purpose: 'general', name: '', phone: '', email: '', anonymous: false, consent: false });
  const [errors, setErrors] = useState({}); const [modal, setModal] = useState(''); const [busy, setBusy] = useState(false); const [error, setError] = useState(''); const [order, setOrder] = useState(null);
  const formRef = useRef(null); const lock = useRef(false); const requestRef = useRef(saved?.request || null);
  useEffect(() => { const controller = new AbortController(); Promise.all([getDonationPage(controller.signal), getDonationConfig(controller.signal)]).then(([p,c]) => { if (!controller.signal.aborted) { setPage(p); setConfig(c); const active = p.form.purposes.filter(item => item.active);
      setValues(current => active.some(item => item.id === current.purpose) ? current : { ...current, purpose: active[0]?.id || '' });
      if (!restored && !p.form.amounts.includes(500)) setSelected(p.form.amounts[0] ?? 'custom'); } }).catch(e => { if (!controller.signal.aborted) setLoadError(e.message); }); return () => controller.abort(); }, []);
  const [aside, setAside] = useState(null);
  const [more, setMore] = useState(null);
  useEffect(() => {
    const columns = [aside, more].filter(Boolean);
    const header = document.querySelector('header');
    const fit = () => {
      const top = (header?.getBoundingClientRect().height || 90) + 12;
      columns.forEach(column => {
        column.style.setProperty('--top', `${top}px`);
        column.classList.toggle('is-sticky', window.innerWidth > 900 && column.offsetHeight <= window.innerHeight - top - 16);
      });
    };
    const observer = new ResizeObserver(fit);
    columns.forEach(column => observer.observe(column));
    if (header) observer.observe(header);
    window.addEventListener('resize', fit);
    fit();
    return () => { observer.disconnect(); window.removeEventListener('resize', fit); };
  }, [aside, more]);
  const amounts = page?.form?.amounts?.length ? page.form.amounts : fallbackAmounts; const purposes = page?.form?.purposes?.filter(p => p.active) || fallbackPurposes; const min = page?.form?.minimum || 50; const max = page?.form?.maximum || 1000000;
  const raw = selected === 'custom' ? custom : String(selected); const validAmount = /^\d{1,9}$/.test(raw) && Number(raw) >= min && Number(raw) <= max; const total = validAmount ? Number(raw) : 0;
  const formText = (key, fallback) => page?.form?.[key] || fallback;
  const supportText = (key, fallback) => page?.supporting?.[key] || fallback;
  const faqs = page?.supporting?.faqs?.map(f => [f.question, f.answer, f.id]) || fallbackFaqs;
  function clear(key) { setErrors(old => { const next = { ...old }; delete next[key]; return next; }); setError(''); }
  function change(key, value) { setValues(old => ({ ...old, [key]: value })); requestRef.current = null; clear(key); }
  function submit(event) { event.preventDefault(); const next = {}; if (!validAmount) next.amount = `Enter an amount between ${money(min)} and ${money(max)}.`; if (!values.name.trim() || values.name.trim().length > 100) next.name = 'Enter your full name.'; if (!/^(?:\+91)?[6-9]\d{9}$/.test(values.phone.replace(/[\s()-]/g, ''))) next.phone = 'Enter a valid 10-digit Indian mobile number.'; if (values.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) next.email = 'Enter a valid email address.'; if (!values.consent) next.consent = 'Please accept the donation and privacy policy notice.'; if (!purposes.some(p => p.id === values.purpose)) next.purpose = 'Choose an available donation purpose.'; setErrors(next); if (!Object.keys(next).length) { setError(''); setModal('review'); } else requestAnimationFrame(() => formRef.current?.querySelector('[aria-invalid="true"]')?.focus()); }
  const fieldProps = key => ({ id: `don-${key}`, 'aria-invalid': !!errors[key], 'aria-describedby': errors[key] ? `don-${key}-error` : undefined });
  const fieldError = key => errors[key] && <small className="don-error" id={`don-${key}-error`}>{errors[key]}</small>;
  async function startPayment() {
    if (lock.current || !config?.enabled) return; lock.current = true; setBusy(true); setError('');
    try {
      if (!requestRef.current) requestRef.current = { requestId: crypto.randomUUID(), accessToken: Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2,'0')).join('') };
      const pending = savedCheckout();
      if (pending?.reference && pending.request.requestId !== requestRef.current.requestId) {
        navigate('/donation/result?reference=' + encodeURIComponent(pending.reference));
        return;
      }
      const draft = { request: requestRef.current, draft: values, selected, custom, timestamp: Date.now() };
      sessionStorage.setItem('kps-checkout', JSON.stringify(draft));
      const { requestId, accessToken } = requestRef.current; const created = await createDonationOrder({ requestId, accessToken, amount: total, purposeId: values.purpose, name: values.name.trim(), phone: values.phone, email: values.email.trim(), anonymous: values.anonymous, consent: true });
      setOrder(created); sessionStorage.setItem(`kps-donation-${created.donation.reference}`, created.accessToken);
      sessionStorage.setItem('kps-checkout', JSON.stringify({ ...draft, reference: created.donation.reference }));
      const resultPath = '/donation/result?reference=' + encodeURIComponent(created.donation.reference);
      if (!['pending','failed'].includes(created.donation.status)) {
        navigate(resultPath);
        return;
      }
      if (created.provider === 'demo') { setModal('demo'); setBusy(false); lock.current = false; return; }
      setModal('processing');
      const script = document.createElement('script'); script.src = 'https://checkout.razorpay.com/v1/checkout.js'; script.async = true;
      let settled = false;
      const timeout = window.setTimeout(unavailable, 20000);
      function unavailable() {
        if (settled) return;
        settled = true;
        window.clearTimeout(timeout);
        setBusy(false);
        lock.current = false;
        setModal('processing-error');
        setError('Checkout could not open. Your original order is saved.');
      }
      script.onerror = unavailable;
      script.onload = () => {
        if (settled || !formRef.current) return;
        window.clearTimeout(timeout);
        try {
          const checkout = new window.Razorpay({
            key: created.keyId, amount: Math.round(created.donation.amount * 100),
            currency: created.donation.currency, name: 'Kind Pet Soul',
            description: created.donation.purposeLabel, order_id: created.orderId,
            prefill: { name: created.name, email: created.email, contact: created.phone },
            theme: { color: '#315c42' },
            handler: async response => {
              if (settled) return;
              settled = true;
              setModal('processing');
              try {
                await verifyDonationPayment({ ...response, reference: created.donation.reference, accessToken });
              } catch {
                // Fetch the server status even if the verification response was lost.
              } finally {
                setBusy(false);
                lock.current = false;
                navigate(resultPath, { replace: true });
              }
            },
            modal: { ondismiss: () => {
              if (settled) return;
              settled = true;
              setBusy(false);
              lock.current = false;
              navigate(resultPath, { replace: true });
            } },
          });
          setModal('');
          checkout.open();
        } catch { unavailable(); }
      };
      document.body.appendChild(script);
    } catch (e) { setError(e.message); setBusy(false); lock.current = false; }
  }
  async function demoOutcome(outcome) { if (!order || lock.current) return; lock.current = true; setBusy(true); setError(''); try { const result = await completeDemoPayment({ reference: order.donation.reference, accessToken: order.accessToken, outcome }); navigate(`/donation/result?reference=${encodeURIComponent(order.donation.reference)}`, { state: { donation: result.donation, draft: values, selected, custom } }); } catch (e) { setError(e.message); setBusy(false); lock.current = false; } }

  return <div className="don-page">
    <section className="don-container don-hero" aria-label="Donation information and form">
      <div className="don-intro"><nav className="don-crumb" aria-label="Breadcrumb"><Link to="/">Home</Link><span aria-hidden="true">/</span><span aria-current="page">Donate</span></nav><span className="don-eyebrow">{page?.introduction?.eyebrow || 'Give with compassion'}</span><h1>{page?.introduction?.heading || 'Kindness begins'} <em>{page?.introduction?.highlight || 'with you.'}</em></h1><MobileParagraph>{page?.introduction?.description || 'Help us care for animals and support people in need. Your contribution can help sustain the everyday work that makes compassion possible.'}</MobileParagraph></div>
      <form className="don-form" ref={formRef} onSubmit={submit} noValidate>
        <div className="don-form-heading"><h2>{page?.form?.heading || 'Make a contribution'}</h2><span>One-time donation</span></div>
        {page?.form?.description && <MobileParagraph>{page.form.description}</MobileParagraph>}
        {config?.mode === 'test' && <div className="don-preview" role="status"><Info size={18}/><p>Razorpay test checkout. No real funds are collected.</p></div>}
        {saved?.reference && <p><Link to={'/donation/result?reference=' + encodeURIComponent(saved.reference)}>Check your existing payment</Link></p>}
        {loadError && <div className="don-preview" role="alert"><Info size={21}/><MobileParagraph>{loadError} Donation settings could not be loaded. Please refresh or contact the team.</MobileParagraph></div>}
        {!config?.enabled && <div className="don-preview" role="status"><Info size={21}/><p>Online donations are temporarily unavailable. Please contact our team for verified donation arrangements.</p></div>}
        {config?.mode === 'demo' && <div className="don-preview" role="status"><Info size={21}/><p><strong>Demo payment environment.</strong> No real money will be transferred. Simulated outcomes are clearly marked.</p></div>}
        <fieldset><legend>{formText('amountHeading', 'Choose an amount')}</legend><div className="don-amounts" role="group" aria-label="Suggested donation amounts">{amounts.map(amount => <button key={amount} type="button" aria-pressed={selected === amount} onClick={() => { setSelected(amount); setCustom(''); requestRef.current = null; clear('amount'); }}>{money(amount)}</button>)}</div>
          <div className="don-fields-row"><div className="don-field"><label htmlFor="don-amount">{formText('customAmountLabel', 'Custom amount (₹)')}</label><input {...fieldProps('amount')} id="don-amount" inputMode="numeric" maxLength={9} value={custom} placeholder={formText('customAmountPlaceholder', 'Enter another amount')} onChange={e => { setCustom(e.target.value.replace(/\D/g, '')); setSelected('custom'); requestRef.current = null; clear('amount'); }} />{fieldError('amount')}</div>
          <div className="don-field"><label htmlFor="don-purpose">{formText('purposeLabel', 'Donation purpose')}</label><select id="don-purpose" aria-invalid={!!errors.purpose} value={values.purpose} onChange={e => change('purpose', e.target.value)}>{purposes.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}</select>{fieldError('purpose')}</div></div>
        </fieldset>
        <fieldset><legend>{formText('detailsHeading', 'Your details')}</legend><div className="don-field"><label htmlFor="don-name">{formText('nameLabel', 'Full name')} *</label><input {...fieldProps('name')} autoComplete="name" maxLength={100} required value={values.name} onChange={e => change('name', e.target.value)} placeholder={formText('namePlaceholder', 'Enter your full name')} />{fieldError('name')}</div>
          <div className="don-fields-row"><div className="don-field"><label htmlFor="don-phone">{formText('phoneLabel', 'Mobile number')} *</label><input {...fieldProps('phone')} type="tel" autoComplete="tel" maxLength={20} required value={values.phone} onChange={e => change('phone', e.target.value)} placeholder={formText('phonePlaceholder', '+91')} />{fieldError('phone')}</div><div className="don-field"><label htmlFor="don-email">{formText('emailLabel', 'Email')} <small>(optional)</small></label><input {...fieldProps('email')} type="email" autoComplete="email" maxLength={254} value={values.email} onChange={e => change('email', e.target.value)} placeholder={formText('emailPlaceholder', 'Email address')} />{fieldError('email')}</div></div>
          <label className="don-check"><input type="checkbox" checked={values.anonymous} onChange={e => change('anonymous', e.target.checked)} />Keep my name private in public acknowledgements.</label>
          <label className="don-check"><input {...fieldProps('consent')} type="checkbox" required checked={values.consent} onChange={e => change('consent', e.target.checked)} />I have read and agree to the <Link to="/terms" target="_blank" rel="noreferrer">Terms</Link> and <Link to="/privacy-policy" target="_blank" rel="noreferrer">Privacy Policy</Link> for this donation.</label>{fieldError('consent')}
        </fieldset>
        <div className="don-total" aria-live="polite"><div><span>Your one-time donation</span><small>{purposes.find(p => p.id === values.purpose)?.label || 'Choose a purpose'}</small></div><strong key={total}>{money(total)}</strong></div>
        {page?.supporting?.notice && <div className="don-preview"><Info size={21}/><p>{page.supporting.notice}</p></div>}
        <button className="don-submit" type="submit" disabled={busy || !config?.enabled || !!loadError}>{formText('reviewText', 'Review contribution')} <ArrowRight size={21}/></button>
      </form>
      <div ref={setAside} className="don-action">
        <h2>{page?.impact?.heading || 'Your support in action'}</h2>
        {page?.impact?.description && <MobileParagraph>{page.impact.description}</MobileParagraph>}
        <ul className="don-causes">{(page?.impact?.cards ?? causes).map((cause, i) => { const Icon = causes[i % causes.length].Icon; return <li key={cause.id || cause.title}><span className="don-icon"><Icon size={20} aria-hidden="true" /></span><div><h3>{cause.title}</h3><p>{cause.description || cause.text}</p></div></li>; })}</ul>
      </div>
    </section>
    <section className="don-trust" aria-label="Payment information"><div className="don-container">
      <div><ShieldCheck aria-hidden="true" /><div><h2>{supportText('confirmationHeading', 'Payment confirmation')}</h2><p>You’ll get a confirmation once your payment is verified.</p></div></div>
      <div><Info aria-hidden="true" /><div><h2>{supportText('receiptHeading', 'Receipts and records')}</h2><p>Download your receipt from a verified donation’s result page.</p><p className="don-links"><Link to="/transparency">Transparency</Link><Link to="/privacy-policy">Privacy</Link><Link to="/terms">Terms</Link></p></div></div>
      <div><Phone aria-hidden="true" /><div><h2>{supportText('assistanceHeading', 'Need assistance?')}</h2><p className="don-links"><a href={contact.phoneLink}>{contact.phone}</a><a href={contact.emailLink}>{contact.email}</a></p></div></div>
    </div></section>
    <section className="don-container don-more">
      <div ref={setMore} className="don-ways"><h2>{supportText('otherWaysHeading', 'Other ways to give')}</h2><div className="don-other-grid">{[{ Icon: Package, title: supportText('suppliesTitle', 'Donate supplies'), text: supportText('suppliesDescription', 'Offer food and essential items.'), to: '/donate-supplies' }, { Icon: Users, title: supportText('volunteerTitle', 'Volunteer'), text: supportText('volunteerDescription', 'Give your time to meaningful work.'), to: '/volunteer' }].map(({ Icon, title, text, to }) => <Link className="don-other" key={to} to={to}><span className="don-icon"><Icon size={20} aria-hidden="true"/></span><div><h3>{title}</h3><p>{text}</p></div><ArrowUpRight size={20} aria-hidden="true"/></Link>)}</div></div>
      {faqs.length > 0 && <div className="don-faq"><h2>{supportText('faqHeading', 'Frequently asked questions')}</h2>
      <div className="public-faq-grid">
        {faqs.map(([q,a,id]) => <details key={id || q}><summary>{q}<ChevronDown size={21}/></summary><MobileParagraph>{a}</MobileParagraph></details>)}
      </div>
      </div>}
    </section>
    {modal === 'review' && (
      <Modal
        title="Review your contribution"
        busy={busy}
        error={error}
        onClose={() => !busy && setModal('')}
        footer={
          <div className="don-modal-actions">
            <button type="button" className="don-secondary" disabled={busy} onClick={() => setModal('')}>Edit donation</button>
            <button type="button" className="don-primary" disabled={busy} onClick={startPayment}>
              {busy ? <>Connecting to payment gateway <LoaderCircle className="don-spin" size={18}/></> : <>Proceed to payment <ArrowRight size={18}/></>}
            </button>
          </div>
        }
      >
        <div className="don-modal-summary">
          <div><span>Donation amount</span><strong>{money(total)}</strong></div>
          <dl>
            <div><dt>Purpose</dt><dd>{purposes.find(p => p.id === values.purpose)?.label}</dd></div>
            <div><dt>Name</dt><dd>{values.name}</dd></div>
            <div><dt>Email</dt><dd>{values.email || 'Not provided'}</dd></div>
            <div><dt>Mobile</dt><dd>{values.phone}</dd></div>
            <div><dt>Public acknowledgement</dt><dd>{values.anonymous ? 'Anonymous' : 'Name may be acknowledged'}</dd></div>
          </dl>
        </div>
        {page?.supporting?.paymentNotice && <p className="don-modal-notice">{page.supporting.paymentNotice}</p>}
        <p className="don-modal-note"><ShieldCheck size={17}/> Secure checkout. Your card, UPI PIN and banking credentials are never collected by this website.</p>
        {config?.mode === 'demo' && <p className="don-demo-label">Demo payment · No money will be transferred.</p>}
      </Modal>
    )}
    {modal === 'demo' && (
      <Modal
        title="Demo checkout"
        busy={busy}
        error={error}
        onClose={() => !busy && setModal('')}
        footer={
          <div className="don-demo-actions">
            <button type="button" onClick={() => demoOutcome('success')} disabled={busy}><CheckCircle2 size={18}/> Simulate success</button>
            <button type="button" onClick={() => demoOutcome('failed')} disabled={busy}>Simulate failure</button>
            <button type="button" onClick={() => demoOutcome('pending')} disabled={busy}>Simulate pending</button>
            <button type="button" onClick={() => demoOutcome('cancelled')} disabled={busy}>Cancel payment</button>
          </div>
        }
      >
        <div className="don-modal-summary">
          <div><span>Donation amount</span><strong>{money(order?.donation?.amount)}</strong></div>
          <dl>
            <div><dt>Purpose</dt><dd>{order?.donation?.purposeLabel}</dd></div>
            <div><dt>Order reference</dt><dd className="don-mono">{order?.orderId}</dd></div>
          </dl>
        </div>
        <p className="don-modal-note"><Info size={17}/> Demo only. No money will be transferred. Do not enter payment credentials.</p>
        {busy && <p className="don-modal-note"><LoaderCircle className="don-spin" size={17}/> Processing simulated result…</p>}
      </Modal>
    )}
    {modal === 'processing' && <Modal title="Verifying your payment" busy onClose={() => {}}><div className="don-processing"><LoaderCircle className="don-spin" size={38}/><p>Please wait while we verify your payment securely. Do not start another payment while confirmation is in progress.</p></div></Modal>}
    {modal === 'processing-error' && <Modal title="Payment confirmation pending" onClose={() => setModal('')}><p className="don-modal-error" role="alert">{error}</p><p>Your original transaction may still be processing. Please check its status before attempting another payment.</p><button type="button" className="don-primary" onClick={() => navigate(`/donation/result?reference=${encodeURIComponent(order?.donation?.reference || '')}`)}>Check payment status</button></Modal>}
  </div>;
}