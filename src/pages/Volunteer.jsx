import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, ArrowUpRight, Image as ImageIcon, ShieldCheck } from 'lucide-react';
import './Volunteer.css';
const categories = ["Animal welfare", "Feeding initiatives", "Human welfare", "Awareness", "Donation drives", "Digital support", "Not sure yet"];
export default function Volunteer() {
  const [age, setAge] = useState('');
  const [selected, setSelected] = useState([]);
  const [imageReady, setImageReady] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const [notice, setNotice] = useState(false);
  const [error, setError] = useState('');
  const toggle = item => setSelected(prev => prev.includes(item) ? prev.filter(x => x !== item) : item === "Not sure yet" ? [item] : [...prev.filter(x => x !== "Not sure yet"), item]);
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
      document.querySelector("#vol-choices summary")?.focus();
      return;
    }
    setError("");
    setNotice(true);
  }
  return <main className="vol-page">
    <section className="vol-hero"><img width="1920" height="427" src="/images/banner-share.jpg" alt="Kind Pet Soul — Every life deserves love" />
    <div className="vol-container vol-hero-inner">
    <h1 className="vol-sr">Volunteer</h1>
    <nav aria-label="Breadcrumb" className="vol-crumb"><Link to="/">Home</Link>
    <span>›</span>
    <span>Volunteer</span>
    </nav>
    </div>
    </section>
    <section className="vol-section">
    <div className="vol-container vol-intro">
    <div>
    <span className="vol-eyebrow">GET INVOLVED / VOLUNTEER</span>
    <h2>Kindness begins with you.</h2>
    <p>Give your time and skills to support animals and people. Whether you enjoy organising supplies, spreading awareness or supporting community initiatives, there are many meaningful ways to contribute.</p>
    <p>Volunteering is about showing up with patience, respect and a willingness to learn. You can offer practical help or contribute behind the scenes, depending on your skills and the opportunities available.</p><a className="vol-button" href="#vol-form">Become a volunteer <ArrowUpRight size={18} /></a>
    </div>
    <div className="vol-photo">{!imageReady && <div className="vol-placeholder"><ImageIcon size={36} /><span>Illustrative photograph</span></div>}{!imageFailed && <img src="/images/volunteer/intro.jpg" alt="Illustrative scene of community volunteers" hidden={!imageReady} onLoad={() => setImageReady(true)} onError={() => setImageFailed(true)} />}</div>
    </div>
    </section>
    <section className="vol-section vol-ivory" id="vol-form">
    <div className="vol-container vol-form-layout">
    <form className="vol-form" onChange={e => {
          e.target.setCustomValidity?.("");
          setNotice(false);
          setError("");
        }} onSubmit={handleSubmit}>
    <span className="vol-eyebrow">YOUR DETAILS</span>
    <h2>Join our team</h2>
    <p>All fields are required unless marked optional. This preview does not send information.</p>
    <fieldset className="vol-choice"><legend>Volunteering interests</legend>
      <details className="vol-dropdown" id="vol-choices" onKeyDown={e => {
              if (e.key === 'Escape') {
                e.currentTarget.open = false;
                e.currentTarget.querySelector('summary').focus();
              }
            }}>
        <summary>{selected.length ? `${selected.length} selected` : 'Select all that apply'}<ChevronDown size={20} aria-hidden="true" /></summary>
        <div className="vol-options">{categories.map(item => <label key={item}><input type="checkbox" name="interests" value={item} checked={selected.includes(item)} onChange={() => {
                    toggle(item);
                    setError('');
                    setNotice(false);
                  }} />{item}</label>)}<button type="button" className="vol-done" onClick={e => {
                  const panel = e.currentTarget.closest("details");
                  panel.open = false;
                  panel.querySelector("summary").focus();
                }}>Done</button></div>
      </details>
      <div className="vol-chips">{selected.map(item => <button key={item} type="button" onClick={() => {
                toggle(item);
                setError("");
                setNotice(false);
              }} aria-label={'Remove ' + item}>{item} ×</button>)}</div>
    </fieldset>
    <div className="vol-fields">
    <label>Full name<input name="fullName" autoComplete="name" type="text" required />
    </label>
    <label>Phone number<input name="phone" type="tel" autoComplete="tel" inputMode="tel" maxLength={16} placeholder="e.g. 98XXXXXXXX" title="10 digits starting with 6–9, optionally preceded by +91" required />
    </label>
    <label>Email (optional)<input name="email" autoComplete="email" type="email" />
    </label>
    <label>City / locality<input name="locality" autoComplete="address-level2" type="text" required />
    </label>
    <label>Age group<select required name="ageGroup" value={age} onChange={e => setAge(e.target.value)}><option value="">Select an option</option><option>Under 18</option><option>18 or older</option></select>
    </label>
    {age === 'Under 18' && <label className="vol-wide vol-guardian"><input type="checkbox" required /> A parent or guardian has agreed to this application. Participation requires team approval and supervision.</label>}<label>Availability<select required name="availability"><option value="">Select an option</option><option>Weekdays</option><option>Weekends</option><option>Flexible</option></select>
    </label>
    <label className="vol-wide">Skills or experience (optional)<textarea name="experience" rows="3" />
    </label>
    </div>
    <label className="vol-consent"><input type="checkbox" required /> I confirm that the information is accurate and agree to be contacted about this request.</label>
    <button className="vol-button" type="submit">Submit application <ArrowUpRight size={18} />
    </button>{error && <p role="alert" className="vol-notice">{error}</p>}{notice && <p role="status" className="vol-notice">Form validated locally. Nothing has been sent because the submission service is not connected yet.</p>}</form>
    <aside className="vol-sidebar"><ShieldCheck size={34} />
    <h3>Before you apply</h3>
    <p>Respect every life. Follow team guidance and participate only in suitable, supervised activities. Applicants under 18 require guardian consent and approved age-appropriate roles.</p><hr /><h3>What happens next?</h3><ol><li>Application review</li><li>Discussion of suitable roles</li><li>Orientation and supervised participation</li></ol>
    </aside>
    </div>
    </section>
    <section className="vol-section vol-faq-section">
    <div className="vol-container vol-faq">
    <span className="vol-eyebrow">Helpful information</span>
    <h2>Frequently asked questions.</h2>
    <details>
    <summary>Do I need previous experience?<ChevronDown size={21} aria-hidden="true" />
    </summary>
    <p>Tell the team about your interests and experience. Suitable roles depend on availability.</p>
    </details>
    <details>
    <summary>Can students participate?<ChevronDown size={21} aria-hidden="true" />
    </summary>
    <p>Age-appropriate opportunities require team approval and guardian consent for minors.</p>
    </details>
    </div>
    </section>
    </main>;
}
