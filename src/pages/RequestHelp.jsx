import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, ArrowUpRight, Image as ImageIcon, ShieldCheck } from 'lucide-react';
import './RequestHelp.css';
const categories = ["Food assistance", "Clothing support", "Essential supplies", "Other assistance"];
export default function RequestHelp() {
  const [selected, setSelected] = useState([]);
  const [imageReady, setImageReady] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const [notice, setNotice] = useState(false);
  const [recipient, setRecipient] = useState('');
  const [error, setError] = useState('');
  const toggle = item => setSelected(prev => prev.includes(item) ? prev.filter(x => x !== item) : [...prev, item]);
  function handleSubmit(e) {
    e.preventDefault();
    const phone = e.currentTarget.querySelector('input[type="tel"]');
    if (!/^[6-9]\d{9}$/.test(phone.value.replace(/\s/g, "").replace(/^\+91/, ""))) {
      phone.setCustomValidity("Enter a valid Indian mobile number: 10 digits starting with 6, 7, 8 or 9.");
      phone.reportValidity();
      return;
    }
    const invalid = Array.from(e.currentTarget.elements).find(el => el.required && ["text", "textarea"].includes(el.type) && !el.value.trim());
    if (invalid) {
      invalid.setCustomValidity("Please enter a meaningful value.");
      invalid.reportValidity();
      invalid.focus();
      return;
    }
    if (!selected.length) {
      setError("Please select at least one option.");
      document.querySelector("#help-choices summary")?.focus();
      return;
    }
    setError("");
    setNotice(true);
  }
  return <main className="help-page">
    <section className="help-hero"><img width="1920" height="427" src="/images/banner-share.jpg" alt="Kind Pet Soul — Every life deserves love" />
    <div className="help-container help-hero-inner">
    <h1 className="help-sr">Request Assistance</h1>
    <nav aria-label="Breadcrumb" className="help-crumb"><Link to="/">Home</Link>
    <span>›</span>
    <span>Request Assistance</span>
    </nav>
    </div>
    </section>
    <section className="help-section">
    <div className="help-container help-intro">
    <div>
    <span className="help-eyebrow">GET INVOLVED / REQUEST ASSISTANCE</span>
    <h2>Everyone deserves dignity.</h2>
    <p>If you or someone in your community needs essential support, tell us what would make a difference. Requests are reviewed according to available resources.</p>
    <p>You do not need to share identity documents or private financial information to describe your initial needs. Tell us what support would be useful in your own words.</p><a className="help-button" href="#help-form">Request support <ArrowUpRight size={18} /></a>
    </div>
    <div className="help-photo">{!imageReady && <div className="help-placeholder"><ImageIcon size={36} /><span>Illustrative photograph</span></div>}{!imageFailed && <img src="/images/request-help/intro.jpg" alt="Illustrative scene of essential supply assistance" hidden={!imageReady} onLoad={() => setImageReady(true)} onError={() => setImageFailed(true)} />}</div>
    </div>
    </section>
    <section className="help-section" id="help-form">
    <div className="help-container help-form-layout">
    <form className="help-form" onChange={e => {
          e.target.setCustomValidity?.("");
          setNotice(false);
          setError("");
        }} onSubmit={handleSubmit}>
    <span className="help-eyebrow">YOUR DETAILS</span>
    <h2>Tell us what you need</h2>
    <p>All fields are required unless marked optional. This preview does not send information.</p>
    <fieldset className="help-choice"><legend>Assistance requested</legend>
      <details className="help-dropdown" id="help-choices" onKeyDown={e => {
              if (e.key === 'Escape') {
                e.currentTarget.open = false;
                e.currentTarget.querySelector('summary').focus();
              }
            }}>
        <summary>{selected.length ? `${selected.length} selected` : 'Select all that apply'}<ChevronDown size={20} aria-hidden="true" /></summary>
        <div className="help-options">{categories.map(item => <label key={item}><input type="checkbox" name="assistanceTypes" value={item} checked={selected.includes(item)} onChange={() => {
                    toggle(item);
                    setError('');
                    setNotice(false);
                  }} />{item}</label>)}<button type="button" className="help-done" onClick={e => {
                  const panel = e.currentTarget.closest("details");
                  panel.open = false;
                  panel.querySelector("summary").focus();
                }}>Done</button></div>
      </details>
      <div className="help-chips">{selected.map(item => <button key={item} type="button" onClick={() => {
                toggle(item);
                setError("");
                setNotice(false);
              }} aria-label={'Remove ' + item}>{item} ×</button>)}</div>
    </fieldset>
    <div className="help-fields">
    <label className="help-wide">Who needs assistance?<select name="recipient" required value={recipient} onChange={e => setRecipient(e.target.value)}><option value="">Select recipient</option>{['Myself', 'My family', 'Someone else'].map(option => <option key={option}>{option}</option>)}</select></label>{recipient === 'Someone else' && <label className="help-wide help-consent"><input type="checkbox" required /> I have permission to share relevant information about this person.</label>}<label>Full name<input name="fullName" autoComplete="name" type="text" required />
    </label>
    <label>Phone number<input name="phone" type="tel" autoComplete="tel" inputMode="tel" maxLength={16} placeholder="e.g. 98XXXXXXXX" title="10 digits starting with 6–9, optionally preceded by +91" required />
    </label>
    <label>Email (optional)<input name="email" autoComplete="email" type="email" />
    </label>
    <label>City / locality<input name="locality" autoComplete="address-level2" type="text" required />
    </label>
    <label>Approximate number of people<select name="beneficiaries" required><option value="">Select number</option>{["1 person", "2–4 people", "5–10 people", "More than 10", "Not sure"].map(x => <option key={x}>{x}</option>)}</select></label>
    <label>Urgency<select required name="urgency"><option value="">Select an option</option><option>As soon as possible</option><option>Flexible</option></select>
    </label>
    <label className="help-wide">Describe the assistance needed (avoid sensitive details)<textarea name="description" rows="4" required />
    </label>
    </div>
    <label className="help-consent"><input type="checkbox" required /> I confirm that the information is accurate and agree to be contacted about this request.</label>
    <button className="help-button" type="submit">Request assistance <ArrowUpRight size={18} />
    </button>{error && <p role="alert" className="help-notice">{error}</p>}{notice && <p role="status" className="help-notice">Form validated locally. Nothing has been sent because the submission service is not connected yet.</p>}</form>
    <aside className="help-sidebar"><ShieldCheck size={34} aria-hidden="true" />
      <h3>Before you apply</h3><p>Tell us what support would make a difference. You do not need to calculate exact supply quantities.</p>
      <hr /><h3>What happens next?</h3><ol><li>Submit your request.</li><li>The team assesses your needs and available resources.</li><li>The team may contact you about suitable support.</li></ol>
      <hr /><h3>Your dignity comes first</h3><p>Share only information necessary for assessment. Avoid identity documents and private financial details.</p>
    </aside></div></section></main>;
}
