import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Image as ImageIcon, ShieldCheck, HeartHandshake, Package, Plus, X, Check, Utensils, Shirt } from 'lucide-react';
import './RequestHelp.css';
const categories = ["Food assistance", "Clothing support", "Essential supplies", "Other assistance"];
const icons = [Utensils, Shirt, Package, HeartHandshake];
export default function RequestHelp() {
    const [selected, setSelected] = useState([]);
    const [imageReady, setImageReady] = useState(false);
    const [imageFailed, setImageFailed] = useState(false);
    const [notice, setNotice] = useState(false);
    const [recipient, setRecipient] = useState('');
    const [error, setError] = useState('');
    const items = categories;
    const toggle = item => setSelected(prev => prev.includes(item) ? prev.filter(x => x !== item) : [item]);
    return <main className="help-page">
    <section className="help-hero"><img width="1920" height="427" src="/images/banner-share.jpg" alt="Kind Pet Soul — Every life deserves love"/>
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
    <p>You do not need to share identity documents or private financial information to describe your initial needs. Tell us what support would be useful in your own words.</p><a className="help-button" href="#help-form">Request support <ArrowUpRight size={18}/></a>
    </div>
    <div className="help-photo">{!imageReady && <div className="help-placeholder"><ImageIcon size={36}/><span>Illustrative photograph</span></div>}{!imageFailed && <img src="/images/request-help/intro.jpg" alt="Illustration of community welfare" hidden={!imageReady} onLoad={() => setImageReady(true)} onError={() => setImageFailed(true)}/>}</div>
    </div>
    </section>
    <section className="help-section help-ivory">
    <div className="help-container">
    <header className="help-heading">
    <span className="help-eyebrow">CHOOSE YOUR AREA</span>
    <h2>How can we help?</h2>
    </header>
    <div className="help-cards">{items.map((item, i) => {
            const Icon = icons[i % icons.length];
            return <button type="button" key={item} aria-pressed={selected.includes(item)} className="help-card" onClick={() => { toggle(item); setError(''); setNotice(false); }}>
            <span className="help-icon"><Icon size={26}/>
            </span>
            <span><strong>{item}</strong><small>{selected.includes(item) ? 'Selected' : 'Select this option'}</small>
            </span>{selected.includes(item) ? <Check size={18}/> : <Plus size={18}/>}</button>;
        })}</div>
    </div>
    </section>
    <section className="help-section" id="help-form">
    <div className="help-container help-form-layout">
    <form className="help-form" onChange={e => { e.target.setCustomValidity?.(""); setNotice(false); }} onSubmit={e => { e.preventDefault(); const invalid = Array.from(e.currentTarget.elements).find(el => el.required && ["text", "textarea"].includes(el.type) && !el.value.trim()); if (invalid) {
        invalid.setCustomValidity("Please enter a meaningful value.");
        invalid.reportValidity();
        invalid.focus();
        return;
    } if (!selected.length) {
        setError("Please select at least one option.");
        return;
    } setError(""); setNotice(true); }}>
    <span className="help-eyebrow">YOUR DETAILS</span>
    <h2>Tell us what you need</h2>
    <p>All fields are required unless marked optional. This preview does not send information.</p>
    <div className="help-selection"><strong>Assistance requested</strong>{selected.length ? selected.map(item => <div key={item}>
        <span>{item}</span>
        <button type="button" onClick={() => { toggle(item); setError(''); setNotice(false); }} aria-label={"Remove " + item}><X size={18}/>
        </button>
        </div>) : <p>Select an option above.</p>}</div>
    <div className="help-fields">
    <fieldset className="help-wide help-recipient"><legend>Who needs assistance?</legend><div>{['Myself', 'My family', 'Someone else'].map(option => <label key={option}><input type="radio" name="recipient" required value={option} checked={recipient === option} onChange={e => setRecipient(e.target.value)}/>{option}</label>)}</div></fieldset>{recipient === 'Someone else' && <label className="help-wide help-consent"><input type="checkbox" required/> I have permission to share relevant information about this person.</label>}<label>Full name<input name="Full name" type="text" required/>
    </label>
    <label>Phone number<input name="Phone number" type="tel" autoComplete="tel" pattern="[+]?[0-9]{10,15}" title="Enter 10–15 digits, optionally starting with +" required/>
    </label>
    <label>Email (optional)<input name="Email (optional)" type="email"/>
    </label>
    <label>City / locality<input name="City / locality" type="text" required/>
    </label>
    <label>Number of people<input name="Number of people" type="number" min="1" step="1" required/>
    </label>
    <label>Urgency<select required name="Urgency"><option value="">Select an option</option><option>As soon as possible</option><option>Flexible</option></select>
    </label>
    <label className="help-wide">Describe the assistance needed (avoid sensitive details)<textarea name="Describe the assistance needed (avoid sensitive details)" rows="4" required/>
    </label>
    </div>
    <label className="help-consent"><input type="checkbox" required/> I confirm that the information is accurate and agree to be contacted about this request.</label>
    <button className="help-button" type="submit">Request assistance <ArrowUpRight size={18}/>
    </button>{error && <p role="alert" className="help-notice">{error}</p>}{notice && <p role="status" className="help-notice">Form validated locally. Nothing has been sent because the submission service is not connected yet.</p>}</form>
    <aside className="help-sidebar"><ShieldCheck size={34}/>
    <h3>Your dignity comes first</h3>
    <p>Share only information needed to assess your request. If requesting help for someone else, obtain their permission before sharing personal details.</p></aside></div></section><section className="help-section help-ivory"><div className="help-container help-review"><h2>What happens next?</h2>
    <ol>
    <li>Submit</li>
    <li>Review</li>
    <li>Follow-up</li>
    </ol></div></section>
    <section className="help-section help-ivory">
    <div className="help-container help-faq">
    <span className="help-eyebrow">GOOD TO KNOW</span>
    <h2>Frequently asked questions</h2>
    <details>
    <summary>Is assistance guaranteed?<Plus size={18}/>
    </summary>
    <p>Requests depend on review and available resources.</p>
    </details>
    <details>
    <summary>Can I request help for someone else?<Plus size={18}/>
    </summary>
    <p>Yes, with their permission to share relevant information.</p>
    </details>
    </div>
    </section>
    </main>;
}
