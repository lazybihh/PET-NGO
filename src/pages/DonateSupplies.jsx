import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Image as ImageIcon, ShieldCheck, HeartHandshake, Package, Plus, X, Check, Utensils, BedDouble, Shirt, Droplets, BookOpen } from 'lucide-react';
import './DonateSupplies.css';
const categories = ["Animal food", "Feeding bowls", "Bedding", "Clean blankets", "Cleaning supplies", "Other animal essentials"];
const animalIcons = [Package, Utensils, BedDouble, Shirt, Droplets, HeartHandshake];
const humanIcons = [Utensils, Shirt, BedDouble, Droplets, BookOpen, Package];
export default function DonateSupplies() {
    const [selected, setSelected] = useState([]);
    const [imageReady, setImageReady] = useState(false);
    const [imageFailed, setImageFailed] = useState(false);
    const [notice, setNotice] = useState(false);
    const [quantities, setQuantities] = useState({});
    const [error, setError] = useState('');
    const [tab, setTab] = useState('animal');
    const items = tab === "human" ? ["Dry groceries", "Clothing", "Blankets", "Hygiene items", "Stationery", "Other human essentials"] : categories;
    const toggle = item => { if (selected.includes(item)) {
        setQuantities(prev => { const next = { ...prev }; delete next[item]; return next; });
    } setSelected(prev => prev.includes(item) ? prev.filter(x => x !== item) : [...prev, item]); };
    return <main className="supplies-page">
    <section className="supplies-hero"><img width="1920" height="427" src="/images/banner-share.jpg" alt="Kind Pet Soul — Every life deserves love"/>
    <div className="supplies-container supplies-hero-inner">
    <h1 className="supplies-sr">Donate Supplies</h1>
    <nav aria-label="Breadcrumb" className="supplies-crumb"><Link to="/">Home</Link>
    <span>›</span>
    <span>Donate Supplies</span>
    </nav>
    </div>
    </section>
    <section className="supplies-section">
    <div className="supplies-container supplies-intro">
    <div>
    <span className="supplies-eyebrow">GET INVOLVED / DONATE SUPPLIES</span>
    <h2>Small gifts. Meaningful care.</h2>
    <p>Useful essentials can bring comfort to animals and people. Choose the supplies you would like to contribute and tell us how we can coordinate a handover.</p>
    <p>Thoughtfully chosen, clean and usable donations are easier to distribute. Please confirm current needs and handover arrangements with the team before bringing supplies.</p><a className="supplies-button" href="#supplies-form">Contribute supplies <ArrowUpRight size={18}/></a>
    </div>
    <div className="supplies-photo">{!imageReady && <div className="supplies-placeholder"><ImageIcon size={36}/><span>Illustrative photograph</span></div>}{!imageFailed && <img src="/images/donate-supplies/intro.jpg" alt="Illustration of community welfare" hidden={!imageReady} onLoad={() => setImageReady(true)} onError={() => setImageFailed(true)}/>}</div>
    </div>
    </section>
    <section className="supplies-section supplies-ivory">
    <div className="supplies-container">
    <header className="supplies-heading">
    <span className="supplies-eyebrow">CHOOSE YOUR AREA</span>
    <h2>What you can give.</h2>
    </header>
    <div className="supplies-tabs">
    <button type="button" aria-pressed={tab === 'animal'} onClick={() => setTab('animal')}>Animal welfare</button>
    <button type="button" aria-pressed={tab === 'human'} onClick={() => setTab('human')}>Human welfare</button>
    </div>
    <p className="supplies-count" aria-live="polite">{selected.length} supply types selected · <a href="#supplies-form">Review contribution</a></p><div className="supplies-cards">{items.map((item, i) => {
            const Icon = (tab === 'animal' ? animalIcons : humanIcons)[i];
            return <button type="button" key={item} aria-pressed={selected.includes(item)} className="supplies-card" onClick={() => { toggle(item); setError(''); setNotice(false); }}>
            <span className="supplies-icon"><Icon size={26}/>
            </span>
            <span><strong>{item}</strong><small>{selected.includes(item) ? 'Selected' : 'Select this option'}</small>
            </span>{selected.includes(item) ? <Check size={18}/> : <Plus size={18}/>}</button>;
        })}</div>
    </div>
    </section>
    <section className="supplies-section">
    <div className="supplies-container">
    <header className="supplies-heading">
    <span className="supplies-eyebrow">THOUGHTFUL CONTRIBUTIONS</span>
    <h2>Give responsibly.</h2>
    </header>
    <div className="supplies-guidelines">
    <article>
    <h3>Suitable items</h3>
    <p>Clean clothing and bedding, usable supplies, sealed and unexpired food.</p>
    </article>
    <article>
    <h3>Please avoid</h3>
    <p>Expired food, damaged or unhygienic items, and unsolicited medicines.</p>
    </article>
    </div>
    </div>
    </section>
    <section className="supplies-section supplies-ivory" id="supplies-form">
    <div className="supplies-container supplies-form-layout">
    <form className="supplies-form" onChange={e => { e.target.setCustomValidity?.(""); setNotice(false); }} onSubmit={e => { e.preventDefault(); const invalid = Array.from(e.currentTarget.elements).find(el => el.required && ["text", "textarea"].includes(el.type) && !el.value.trim()); if (invalid) {
        invalid.setCustomValidity("Please enter a meaningful value.");
        invalid.reportValidity();
        invalid.focus();
        return;
    } if (!selected.length) {
        setError("Please select at least one option.");
        return;
    } setError(""); setNotice(true); }}>
    <span className="supplies-eyebrow">YOUR DETAILS</span>
    <h2>Register your contribution</h2>
    <p>All fields are required unless marked optional. This preview does not send information.</p>
    <div className="supplies-selection"><strong>Your contribution</strong>{selected.length ? selected.map(item => <div key={item}>
        <span>{item}</span><input type="number" min="1" step="1" required value={quantities[item] ?? 1} onChange={e => setQuantities(prev => ({ ...prev, [item]: e.target.value }))} aria-label={"Quantity for " + item}/>
        <button type="button" onClick={() => { toggle(item); setError(''); setNotice(false); }} aria-label={"Remove " + item}><X size={18}/>
        </button>
        </div>) : <p>Select an option above.</p>}</div>
    <div className="supplies-fields">
    <label>Full name<input name="Full name" type="text" required/>
    </label>
    <label>Phone number<input name="Phone number" type="tel" autoComplete="tel" pattern="[+]?[0-9]{10,15}" title="Enter 10–15 digits, optionally starting with +" required/>
    </label>
    <label>Email (optional)<input name="Email (optional)" type="email"/>
    </label>
    <label>City / locality<input name="City / locality" type="text" required/>
    </label>
    <label>Preferred handover<select required name="Preferred handover"><option value="">Select an option</option><option>Drop-off by arrangement</option><option>Request pickup</option></select>
    </label>
    <label className="supplies-wide">Item condition and additional information<textarea name="Item condition and additional information" rows="4" required/>
    </label>
    </div>
    <label className="supplies-consent"><input type="checkbox" required/> I confirm that the information is accurate and agree to be contacted about this request.</label>
    <button className="supplies-button" type="submit">Register contribution <ArrowUpRight size={18}/>
    </button>{error && <p role="alert" className="supplies-notice">{error}</p>}{notice && <p role="status" className="supplies-notice">Form validated locally. Nothing has been sent because the submission service is not connected yet.</p>}</form>
    <aside className="supplies-sidebar"><ShieldCheck size={34}/>
    <h3>Arrange your handover</h3><p>Tell us your preferred method. Please wait for confirmation before travelling or arranging transport.</p><hr />
    <h3>What happens next?</h3>
    <ol>
    <li>Choose supplies</li>
    <li>Register items</li>
    <li>Confirmation</li>
    <li>Handover</li>
    </ol>
    </aside>
    </div>
    </section>
    <section className="supplies-section supplies-ivory">
    <div className="supplies-container supplies-faq">
    <span className="supplies-eyebrow">GOOD TO KNOW</span>
    <h2>Frequently asked questions</h2>
    <details>
    <summary>Can I donate used items?<Plus size={18}/>
    </summary>
    <p>Clean, usable items may be considered. Confirm suitability with the team.</p>
    </details>
    <details>
    <summary>Is pickup available?<Plus size={18}/>
    </summary>
    <p>You can request pickup, but arrangements must be confirmed.</p>
    </details>
    </div>
    </section>
    </main>;
}
