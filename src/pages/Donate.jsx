import { useSettings, contactDetails } from '../services/settingsService';
import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, ArrowRight, PawPrint, Utensils, HeartHandshake, Phone, Mail, Package, Users, ChevronDown, Info } from 'lucide-react';
import './Donate.css';

const amounts = [250, 500, 1000, 2500];
const purposes = ['Wherever needed most', 'Animal rescue & care', 'Animal feeding', 'Human welfare'];
const causes = [
  { Icon: PawPrint, title: 'Animal rescue & care', text: 'Support treatment, recovery and everyday care for animals in need.' },
  { Icon: Utensils, title: 'Animal feeding', text: 'Help sustain feeding initiatives for street animals.' },
  { Icon: HeartHandshake, title: 'Human welfare', text: 'Support essential assistance for individuals and families.' },
];
const faqs = [
  ['How will my contribution be used?', 'Contributions are intended to support our animal and human welfare initiatives. Contact our team for information about current needs and allocation.'],
  ['Can I choose a cause?', 'You can indicate your preferred cause in the form. Our team can explain how designated contributions are handled.'],
  ['Can I donate supplies instead?', 'Yes. Visit our Donate Supplies page to learn how to offer food and essential items.'],
  ['Will I receive a receipt?', 'Please contact our team to confirm the receipt process and any applicable tax documentation before donating.'],
  ['What payment methods are available?', 'Online payments are not yet enabled on this website. Contact our team for verified donation arrangements.'],
];
const money = value => Number(value).toLocaleString('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });

export default function Donate() {
  const { settings } = useSettings();
  const contact = contactDetails(settings.contact);
  const [selected, setSelected] = useState(500);
  const [custom, setCustom] = useState('');
  const [values, setValues] = useState({ purpose: purposes[0], name: '', phone: '', email: '', anonymous: false, consent: false });
  const [errors, setErrors] = useState({});
  const [review, setReview] = useState(false);
  const formRef = useRef(null);
  const noticeRef = useRef(null);
  const raw = selected === 'custom' ? custom : String(selected);
  const validAmount = /^\d{1,9}$/.test(raw) && Number(raw) > 0;
  const total = validAmount ? Number(raw) : 0;

  function clear(key) {
    setErrors(old => { const next = { ...old }; delete next[key]; return next; });
    setReview(false);
  }
  function change(key, value) {
    setValues(old => ({ ...old, [key]: value }));
    clear(key);
  }
  function submit(event) {
    event.preventDefault();
    const next = {};
    if (!validAmount) next.amount = 'Enter a positive whole-rupee amount (up to nine digits).';
    if (!values.name.trim()) next.name = 'Enter your full name.';
    if (!/^(?:\+91)?[6-9]\d{9}$/.test(values.phone.replace(/[\s-]/g, ''))) next.phone = 'Enter a valid 10-digit Indian mobile number.';
    if (values.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) next.email = 'Enter a valid email address.';
    if (!values.consent) next.consent = 'Please confirm that you understand this is a preview.';
    setErrors(next);
    setReview(!Object.keys(next).length);
    requestAnimationFrame(() => {
      if (Object.keys(next).length) formRef.current?.querySelector('[aria-invalid="true"]')?.focus();
      else noticeRef.current?.focus();
    });
  }
  const fieldProps = key => ({ id: `don-${key}`, 'aria-invalid': !!errors[key], 'aria-describedby': errors[key] ? `don-${key}-error` : undefined });
  const error = key => errors[key] && <small className="don-error" id={`don-${key}-error`}>{errors[key]}</small>;

  return (
    <div className="don-page">
      <header className="don-intro">
        <div className="don-container">
          <nav className="don-crumb" aria-label="Breadcrumb"><Link to="/">Home</Link><span aria-hidden="true">/</span><span aria-current="page">Donate</span></nav>
          <span className="don-eyebrow">Give with compassion</span>
          <h1>Kindness begins <em>with you.</em></h1>
          <p>Help us care for animals and support people in need. Your contribution can help sustain the everyday work that makes compassion possible.</p>
        </div>
      </header>
      <section className="don-section don-container don-layout" aria-label="Donation information and form">
        <form className="don-form" ref={formRef} onSubmit={submit} noValidate>
          <div className="don-form-heading"><h2>Make a contribution</h2><span>One-time donation</span></div>
          <div className="don-preview"><Info size={21} /><p>Online payments are unavailable. You can review your contribution here. No information or money is sent.</p></div>
          <fieldset>
            <legend><span>01</span> Your contribution</legend>
            <label className="don-label">Select an amount</label>
            <div className="don-amounts" role="group" aria-label="Suggested donation amounts">
              {amounts.map(amount => <button key={amount} type="button" aria-pressed={selected === amount} onClick={() => { setSelected(amount); setCustom(''); clear('amount'); }}>{money(amount)}</button>)}
            </div>
            <div className="don-field"><label htmlFor="don-amount">Custom amount (₹)</label><input {...fieldProps('amount')} inputMode="numeric" maxLength={9} value={custom} placeholder="Enter another amount" onChange={e => { setCustom(e.target.value); setSelected('custom'); clear('amount'); }} />{error('amount')}</div>
            <div className="don-field"><label htmlFor="don-purpose">Donation purpose</label><select id="don-purpose" value={values.purpose} onChange={e => change('purpose', e.target.value)}>{purposes.map(p => <option key={p}>{p}</option>)}</select></div>
          </fieldset>
          <fieldset>
            <legend><span>02</span> Your information</legend>
            <div className="don-field"><label htmlFor="don-name">Full name *</label><input {...fieldProps('name')} autoComplete="name" maxLength={100} required value={values.name} onChange={e => change('name', e.target.value)} placeholder="Enter your full name" />{error('name')}</div>
            <div className="don-fields-row">
              <div className="don-field"><label htmlFor="don-phone">Mobile number *</label><input {...fieldProps('phone')} type="tel" autoComplete="tel" maxLength={20} required value={values.phone} onChange={e => change('phone', e.target.value)} placeholder="+91" />{error('phone')}</div>
              <div className="don-field"><label htmlFor="don-email">Email <small>(optional)</small></label><input {...fieldProps('email')} type="email" autoComplete="email" maxLength={254} value={values.email} onChange={e => change('email', e.target.value)} placeholder="Email address" />{error('email')}</div>
            </div>
            <label className="don-check"><input type="checkbox" checked={values.anonymous} onChange={e => change('anonymous', e.target.checked)} />Keep my name private in public acknowledgements.</label>
            <label className="don-check"><input {...fieldProps('consent')} type="checkbox" required checked={values.consent} onChange={e => change('consent', e.target.checked)} />I understand that this is a preview and no donation will be processed.</label>{error('consent')}
          </fieldset>
          <div className="don-total"><span>Donation total</span><strong>{money(total)}</strong></div>
          <button className="don-submit" type="submit">Review contribution <ArrowRight size={21} /></button>
          {review && <div className="don-preview don-review" ref={noticeRef} tabIndex={-1} role="status"><Info size={21}/><p>No payment has been made. Contact our team for verified donation arrangements.</p></div>}
        </form>
        <aside className="don-sidebar">
          <div className="don-side-card"><span className="don-eyebrow">Where kindness goes</span><h2>Your support in action.</h2><p>Help sustain care and assistance across our welfare initiatives.</p>
            {causes.map(({ Icon, title, text }) => <div className="don-cause" key={title}><span className="don-icon"><Icon size={25}/></span><div><h3>{title}</h3><p>{text}</p></div></div>)}
            <div className="don-summary"><h3>Donation summary</h3><dl><div><dt>Contribution</dt><dd>One-time</dd></div><div><dt>Purpose</dt><dd>{values.purpose}</dd></div><div><dt>Total</dt><dd>{money(total)}</dd></div></dl></div>
            <div className="don-assistance"><h3>Need assistance?</h3><p>Contact our team for donation enquiries.</p><a href={contact.phoneLink}><Phone size={19}/> {contact.phone}</a><a href={contact.emailLink}><Mail size={19}/> {contact.email}</a></div>
          </div>
        </aside>
      </section>
      <section className="don-alternatives don-section"><div className="don-container"><span className="don-eyebrow">Beyond financial support</span><h2>Other ways to give.</h2><div className="don-other-grid">{[{ Icon: Package, title: 'Donate supplies', text: 'Offer food and essential items.', to: '/donate-supplies' }, { Icon: Users, title: 'Volunteer', text: 'Give your time to meaningful work.', to: '/volunteer' }].map(({ Icon, title, text, to }) => <Link className="don-other" key={to} to={to}><span className="don-icon"><Icon size={28}/></span><div><h3>{title}</h3><p>{text}</p></div><ArrowUpRight size={22}/></Link>)}</div></div></section>
      <section className="don-container don-section don-faq"><span className="don-eyebrow">Helpful information</span><h2>Frequently asked questions.</h2>{faqs.map(([q,a]) => <details key={q}><summary>{q}<ChevronDown size={21}/></summary><p>{a}</p></details>)}</section>
    </div>
  );
}
