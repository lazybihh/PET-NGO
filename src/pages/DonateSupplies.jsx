import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, ChevronDown, Image as ImageIcon, ShieldCheck } from 'lucide-react';
import './DonateSupplies.css';
const categories = ["Animal food", "Feeding bowls", "Bedding", "Clean blankets", "Cleaning supplies", "Other animal essentials"];
export default function DonateSupplies() {
  const [selected, setSelected] = useState([]);
  const [imageReady, setImageReady] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const [notice, setNotice] = useState(false);
  const [error, setError] = useState('');
  const [supply, setSupply] = useState('');
  const [amount, setAmount] = useState('1');
  const [unit, setUnit] = useState('pieces');
  function addSupply() {
    const quantity = Number(amount);
    if (!supply || !Number.isFinite(quantity) || quantity <= 0) return;
    setSelected(old => {
      const existing = old.find(item => item.type === supply && item.unit === unit);
      return existing ? old.map(item => item === existing ? {
        ...item,
        quantity: item.quantity + quantity
      } : item) : [...old, {
        type: supply,
        quantity,
        unit
      }];
    });
    setSupply('');
    setAmount('1');
    setError('');
    setNotice(false);
  }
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
    if (supply) {
      setError("Add the pending supply or clear its selection before continuing.");
      e.currentTarget.querySelector(".supplies-choice select").focus();
      return;
    }
    if (!selected.length) {
      setError("Please select at least one option.");
      return;
    }
    setError("");
    setNotice(true);
  }
  return <main className="supplies-page">
    <section className="supplies-hero"><img width="1920" height="427" src="/images/banner-share.jpg" alt="Kind Pet Soul — Every life deserves love" />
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
    <p>Thoughtfully chosen, clean and usable donations are easier to distribute. Please confirm current needs and handover arrangements with the team before bringing supplies.</p><a className="supplies-button" href="#supplies-form">Contribute supplies <ArrowUpRight size={18} /></a>
    </div>
    <div className="supplies-photo">{!imageReady && <div className="supplies-placeholder"><ImageIcon size={36} />{imageFailed && <span>Photograph unavailable</span>}</div>}{!imageFailed && <img src="/images/donate-supplies/intro.jpg" alt="Donated supplies ready for distribution" hidden={!imageReady} onLoad={() => setImageReady(true)} onError={() => setImageFailed(true)} />}</div>
    </div>
    </section>
    <section className="supplies-section supplies-ivory" id="supplies-form">
    <div className="supplies-container supplies-form-layout">
    <form className="supplies-form" onChange={e => {
          e.target.setCustomValidity?.("");
          setNotice(false);
          setError("");
        }} onSubmit={handleSubmit}>
    <span className="supplies-eyebrow">YOUR DETAILS</span>
    <h2>Plan your contribution</h2>
    <p>All fields are required unless marked optional. This form cannot send contributions. Contact the team to arrange a handover.</p>
    <div className="supplies-choice"><label>Supply type<select value={supply} onChange={e => {
                setSupply(e.target.value);
                setNotice(false);
              }}><option value="">Choose a supply</option><optgroup label="Animal welfare">{categories.map(x => <option key={x}>{x}</option>)}</optgroup><optgroup label="Human welfare">{['Dry groceries', 'Clothing', 'Blankets', 'Hygiene items', 'Stationery', 'Other human essentials'].map(x => <option key={x}>{x}</option>)}</optgroup></select></label>
    <div className="supplies-add"><label>Quantity<input type="number" min="0.01" step="any" disabled={!supply} value={amount} onChange={e => setAmount(e.target.value)} /></label><label>Unit<select value={unit} onChange={e => setUnit(e.target.value)}>{['pieces', 'kg', 'packets', 'boxes', 'bags', 'litres'].map(x => <option key={x}>{x}</option>)}</select></label><button type="button" disabled={!supply || !Number.isFinite(Number(amount)) || Number(amount) < 0.01} onClick={addSupply}>Add supply</button></div>
    <div className="supplies-chips">{selected.map(item => <button type="button" key={item.type + item.unit} onClick={() => {
                setSelected(old => old.filter(x => x !== item));
                setNotice(false);
                setError("");
              }} aria-label={'Remove ' + item.type}>{item.type} — {item.quantity} {item.unit} ×</button>)}</div></div>
    <div className="supplies-fields">
    <label>Full name<input name="fullName" autoComplete="name" type="text" required />
    </label>
    <label>Phone number<input name="phone" type="tel" autoComplete="tel" inputMode="tel" maxLength={16} placeholder="e.g. 98XXXXXXXX" title="10 digits starting with 6–9, optionally preceded by +91" required />
    </label>
    <label>Email (optional)<input name="email" autoComplete="email" type="email" />
    </label>
    <label>City / locality<input name="locality" autoComplete="address-level2" type="text" required />
    </label>
    <label>Preferred handover<select required name="handover"><option value="">Select an option</option><option>Drop-off by arrangement</option><option>Request pickup</option></select>
    </label>
    <label className="supplies-wide">Item condition and additional information (optional)<textarea name="notes" rows="3" />
    </label>
    </div>
    <label className="supplies-consent"><input type="checkbox" required /> I confirm that the information is accurate and agree to be contacted about this request.</label>
    <button className="supplies-button" type="submit">Review contribution <ArrowUpRight size={18} />
    </button>{error && <p role="alert" className="supplies-notice">{error}</p>}{notice && <p role="status" className="supplies-notice">Nothing was sent. Contact the team to arrange a handover.</p>}</form>
    <aside className="supplies-sidebar"><ShieldCheck size={34} />
    <h3>Give responsibly</h3><p>Offer clean, usable supplies and sealed, unexpired food. Avoid damaged items and unsolicited medicines.</p><hr /><h3>Arrange your handover</h3><p>Tell us your preferred method. Please wait for confirmation before travelling or arranging transport.</p><hr />
    <h3>After you contact the team</h3>
    <ol>
    <li>Choose supplies</li>
    <li>Discuss items</li>
    <li>Confirmation</li>
    <li>Handover</li>
    </ol>
    </aside>
    </div>
    </section>
    <section className="supplies-section supplies-faq-section">
    <div className="supplies-container supplies-faq">
    <span className="supplies-eyebrow">Helpful information</span>
    <h2>Frequently asked questions.</h2>
    <details>
    <summary>Can I donate used items?<ChevronDown size={21} aria-hidden="true" />
    </summary>
    <p>Clean, usable items may be considered. Confirm suitability with the team.</p>
    </details>
    <details>
    <summary>Is pickup available?<ChevronDown size={21} aria-hidden="true" />
    </summary>
    <p>You can request pickup, but arrangements must be confirmed.</p>
    </details>
    </div>
    </section>
    </main>;
}
