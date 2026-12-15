import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Image as ImageIcon, ShieldCheck, PawPrint, HeartHandshake, Package, Megaphone, Monitor, Plus, X, Check, Utensils } from 'lucide-react';
import './Volunteer.css';
const categories = ["Animal welfare", "Feeding initiatives", "Human welfare", "Awareness", "Donation drives", "Digital support"];
const icons = [PawPrint, Utensils, HeartHandshake, Megaphone, Package, Monitor];
const descriptions = ["Support supervised animal care and welfare activities.", "Help organise food and feeding supplies.", "Support respectful community assistance initiatives.", "Share responsible welfare information.", "Sort and coordinate useful donated essentials.", "Contribute creative, technical or administrative skills."];
export default function Volunteer() {
    const [age, setAge] = useState('');
    const [selected, setSelected] = useState([]);
    const [imageReady, setImageReady] = useState(false);
    const [imageFailed, setImageFailed] = useState(false);
    const [notice, setNotice] = useState(false);
    const [error, setError] = useState('');
    const items = categories;
    const toggle = item => setSelected(prev => prev.includes(item) ? prev.filter(x => x !== item) : [...prev, item]);
    return <main className="vol-page">
    <section className="vol-hero"><img width="1920" height="427" src="/images/banner-share.jpg" alt="Kind Pet Soul — Every life deserves love"/>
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
    <p>Volunteering is about showing up with patience, respect and a willingness to learn. You can offer practical help or contribute behind the scenes, depending on your skills and the opportunities available.</p><a className="vol-button" href="#vol-form">Become a volunteer <ArrowUpRight size={18}/></a>
    </div>
    <div className="vol-photo">{!imageReady && <div className="vol-placeholder"><ImageIcon size={36}/><span>Illustrative photograph</span></div>}{!imageFailed && <img src="/images/volunteer/intro.jpg" alt="Illustration of community welfare" hidden={!imageReady} onLoad={() => setImageReady(true)} onError={() => setImageFailed(true)}/>}</div>
    </div>
    </section>
    <section className="vol-section vol-ivory">
    <div className="vol-container">
    <header className="vol-heading">
    <span className="vol-eyebrow">CHOOSE YOUR AREA</span>
    <h2>Find where you belong.</h2>
    </header>
    <div className="vol-cards">{items.map((item, i) => {
            const Icon = icons[i % icons.length];
            return <button type="button" key={item} aria-pressed={selected.includes(item)} className="vol-card" onClick={() => { toggle(item); setError(''); setNotice(false); }}>
            <span className="vol-icon"><Icon size={26}/>
            </span>
            <span><strong>{item}</strong><small>{descriptions[i]}</small><small className="vol-select-label">{selected.includes(item) ? 'Selected' : 'Select interest'}</small>
            </span>{selected.includes(item) ? <Check size={18}/> : <Plus size={18}/>}</button>;
        })}</div>
    </div>
    </section>
    <section className="vol-section">
    <div className="vol-container">
    <header className="vol-heading">
    <span className="vol-eyebrow">FROM INTEREST TO ACTION</span>
    <h2>Your volunteering journey.</h2>
    </header>
    <ol className="vol-timeline">
    <li>
    <span>01</span>
    <h3>Apply</h3>
    <p>Tell us about your interests.</p>
    </li>
    <li>
    <span>02</span>
    <h3>Review</h3>
    <p>The team considers suitable roles.</p>
    </li>
    <li>
    <span>03</span>
    <h3>Orientation</h3>
    <p>Learn the relevant guidelines.</p>
    </li>
    <li>
    <span>04</span>
    <h3>Participate</h3>
    <p>Contribute with team guidance.</p>
    </li>
    </ol>
    </div>
    </section>
    <section className="vol-section vol-ivory" id="vol-form">
    <div className="vol-container vol-form-layout">
    <form className="vol-form" onChange={e => { e.target.setCustomValidity?.(""); setNotice(false); }} onSubmit={e => { e.preventDefault(); const invalid = Array.from(e.currentTarget.elements).find(el => el.required && ["text", "textarea"].includes(el.type) && !el.value.trim()); if (invalid) {
        invalid.setCustomValidity("Please enter a meaningful value.");
        invalid.reportValidity();
        invalid.focus();
        return;
    } if (!selected.length) {
        setError("Please select at least one option.");
        return;
    } setError(""); setNotice(true); }}>
    <span className="vol-eyebrow">YOUR DETAILS</span>
    <h2>Join our team</h2>
    <p>All fields are required unless marked optional. This preview does not send information.</p>
    <div className="vol-selection"><strong>Your volunteering interests</strong>{selected.length ? selected.map(item => <div key={item}>
        <span>{item}</span>
        <button type="button" onClick={() => { toggle(item); setError(''); setNotice(false); }} aria-label={"Remove " + item}><X size={18}/>
        </button>
        </div>) : <p>Select an option above.</p>}</div>
    <div className="vol-fields">
    <label>Full name<input name="Full name" type="text" required/>
    </label>
    <label>Phone number<input name="Phone number" type="tel" autoComplete="tel" pattern="[+]?[0-9]{10,15}" title="Enter 10–15 digits, optionally starting with +" required/>
    </label>
    <label>Email (optional)<input name="Email (optional)" type="email"/>
    </label>
    <label>City / locality<input name="City / locality" type="text" required/>
    </label>
    <label>Age group<select required name="Age group" value={age} onChange={e => setAge(e.target.value)}><option value="">Select an option</option><option>Under 18</option><option>18 or older</option></select>
    </label>
    {age === 'Under 18' && <label className="vol-wide vol-guardian"><input type="checkbox" required/> A parent or guardian has agreed to this application. Participation requires team approval and supervision.</label>}<label>Availability<select required name="Availability"><option value="">Select an option</option><option>Weekdays</option><option>Weekends</option><option>Flexible</option></select>
    </label>
    <label className="vol-wide">Tell us about your interests and experience<textarea name="Tell us about your interests and experience" rows="4" required/>
    </label>
    </div>
    <label className="vol-consent"><input type="checkbox" required/> I confirm that the information is accurate and agree to be contacted about this request.</label>
    <button className="vol-button" type="submit">Submit application <ArrowUpRight size={18}/>
    </button>{error && <p role="alert" className="vol-notice">{error}</p>}{notice && <p role="status" className="vol-notice">Form validated locally. Nothing has been sent because the submission service is not connected yet.</p>}</form>
    <aside className="vol-sidebar"><ShieldCheck size={34}/>
    <h3>Before you apply</h3>
    <p>Respect every life. Follow team guidance and participate only in suitable, supervised activities. Applicants under 18 require guardian consent and approved age-appropriate roles.</p><hr /><h3>Ways to prepare</h3><p>Think about your availability, interests and the skills you would like to share. The team can discuss suitable roles with you.</p>
    </aside>
    </div>
    </section>
    <section className="vol-section vol-ivory">
    <div className="vol-container vol-faq">
    <span className="vol-eyebrow">GOOD TO KNOW</span>
    <h2>Frequently asked questions</h2>
    <details>
    <summary>Do I need previous experience?<Plus size={18}/>
    </summary>
    <p>Tell the team about your interests and experience. Suitable roles depend on availability.</p>
    </details>
    <details>
    <summary>Can students participate?<Plus size={18}/>
    </summary>
    <p>Age-appropriate opportunities require team approval and guardian consent for minors.</p>
    </details>
    </div>
    </section>
    </main>;
}
