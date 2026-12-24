import { useEffect, useState } from 'react';
import { Save, RefreshCw, Plus, Trash2, ArrowUp, ArrowDown } from 'lucide-react';
import { useAdminNavigationGuard } from './AdminLayout';
import { getAdminDonationPage, getDonationConfig, saveAdminDonationPage } from '../../services/donationService';
import './DonationPage.css';

const clone = value => structuredClone(value);
const sections = [
  ['introduction', 'Introduction'],
  ['form', 'Donation form'],
  ['impact', 'Impact'],
  ['supporting', 'Supporting information'],
  ['payment', 'Payment information'],
];

export default function DonationPage() {
  const [content, setContent] = useState(null);
  const [original, setOriginal] = useState(null);
  const [activeSection, setActiveSection] = useState('introduction');
  const [config, setConfig] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [presetText, setPresetText] = useState('');
  const dirty = presetText !== (original?.form.amounts.join(', ') || '') || JSON.stringify(content) !== JSON.stringify(original);
  useAdminNavigationGuard(dirty, saving);

  async function load() {
    setLoading(true);
    setError('');
    try {
      const [pageResult, paymentResult] = await Promise.allSettled([getAdminDonationPage(), getDonationConfig()]);
      if (pageResult.status === 'rejected') throw pageResult.reason;
      const page = pageResult.value;
      setContent(page);
      setPresetText(page.form.amounts.join(', '));
      setOriginal(page);
      setConfig(paymentResult.status === 'fulfilled' ? paymentResult.value : { enabled: false, provider: 'configuration error', mode: 'unavailable' });
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }

  useEffect(() => { load(); }, []);

  function update(callback) {
    setContent(previous => {
      const next = clone(previous);
      callback(next);
      return next;
    });
    setNotice('');
  }

  function movePurpose(index, direction) {
    update(data => {
      const [purpose] = data.form.purposes.splice(index, 1);
      data.form.purposes.splice(index + direction, 0, purpose);
    });
  }

  async function save(event) {
    event.preventDefault();
    if (!dirty || saving) return;
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const form = new FormData();
      const { introduction, impact, supporting, revision } = content;
      const amounts = presetText.split(',').map(value => Number(value.trim()));
      form.append('content', JSON.stringify({ introduction, impact, supporting, revision, form: { ...content.form, amounts } }));
      const saved = await saveAdminDonationPage(form);
      setContent(saved);
      setPresetText(saved.form.amounts.join(', '));
      setOriginal(saved);
      setNotice('Donation page content saved.');
    } catch (err) { setError(err.message); }
    finally { setSaving(false); }
  }

  if (loading) return <div className="adm-don-page"><p>Loading donation page content…</p></div>;
  if (!content) return <div className="adm-don-page"><p className="adm-don-error">{error}</p><button type="button" onClick={load}>Try again</button></div>;

  const field = (label, value, onChange, area = false) => <label className="adm-don-field"><span>{label}</span>{area ? <textarea rows="3" value={value || ''} onChange={event => onChange(event.target.value)} /> : <input value={value ?? ''} onChange={event => onChange(event.target.value)} />}</label>;

  return <form inert={saving} className="adm-don-page" onSubmit={save}>
    <header><div><h1>Donation Page</h1><p>Edit the content displayed on the public donation page.</p></div><button type="button" className="adm-don-refresh" onClick={load} disabled={dirty || saving} title={dirty ? 'Save changes before reloading' : undefined}><RefreshCw size={16} /> Reload</button></header>
    {error && <p className="adm-don-error" role="alert">{error}</p>}{notice && <p className="adm-don-success" role="status">{notice}</p>}

    <nav className="adm-don-sections" aria-label="Donation page sections">
      {sections.map(([id, label]) => <button key={id} type="button" aria-pressed={activeSection === id} onClick={() => setActiveSection(id)}>{label}</button>)}
    </nav>

    <section hidden={activeSection !== 'introduction'}><h2>Introduction</h2>
      <p className="adm-don-section-note">Edit the headline and opening message displayed at the top of the donation page.</p>
      {field('Eyebrow', content.introduction.eyebrow, value => update(data => { data.introduction.eyebrow = value; }))}
      <div className="adm-don-grid">{field('Heading', content.introduction.heading, value => update(data => { data.introduction.heading = value; }))}
      {field('Highlighted heading', content.introduction.highlight, value => update(data => { data.introduction.highlight = value; }))}</div>
      {field('Description', content.introduction.description, value => update(data => { data.introduction.description = value; }), true)}

    </section>

    <section hidden={activeSection !== 'form'}><h2>Donation form</h2>
      <p className="adm-don-section-note">Manage suggested contributions, donation limits and the available causes.</p>
      {field('Form heading', content.form.heading, value => update(data => { data.form.heading = value; }))}
      {field('Form supporting text', content.form.description, value => update(data => { data.form.description = value; }), true)}
      <div className="adm-don-grid">{field('Minimum amount (INR)', content.form.minimum, value => update(data => { data.form.minimum = Number(value); }))}{field('Maximum amount (INR)', content.form.maximum, value => update(data => { data.form.maximum = Number(value); }))}</div>
      {field('Preset amounts (comma separated)', presetText, setPresetText)}
      <h3>Form labels and buttons</h3>
      <div className="adm-don-grid">
        {field('Amount section heading', content.form.amountHeading, value => update(data => { data.form.amountHeading = value; }), false)}
        {field('Custom amount label', content.form.customAmountLabel, value => update(data => { data.form.customAmountLabel = value; }), false)}
        {field('Custom amount placeholder', content.form.customAmountPlaceholder, value => update(data => { data.form.customAmountPlaceholder = value; }), false)}
        {field('Donation purpose field label', content.form.purposeLabel, value => update(data => { data.form.purposeLabel = value; }), false)}
        {field('Donor details section heading', content.form.detailsHeading, value => update(data => { data.form.detailsHeading = value; }), false)}
        {field('Full name label', content.form.nameLabel, value => update(data => { data.form.nameLabel = value; }), false)}
        {field('Full name placeholder', content.form.namePlaceholder, value => update(data => { data.form.namePlaceholder = value; }), false)}
        {field('Mobile number label', content.form.phoneLabel, value => update(data => { data.form.phoneLabel = value; }), false)}
        {field('Mobile placeholder', content.form.phonePlaceholder, value => update(data => { data.form.phonePlaceholder = value; }), false)}
        {field('Email label', content.form.emailLabel, value => update(data => { data.form.emailLabel = value; }), false)}
        {field('Email placeholder', content.form.emailPlaceholder, value => update(data => { data.form.emailPlaceholder = value; }), false)}
        {field('Review button label', content.form.reviewText, value => update(data => { data.form.reviewText = value; }), false)}
      </div>
      <div className="adm-don-subheading"><h3>Donation purposes</h3><span>{content.form.purposes.filter(purpose => purpose.active).length} active</span></div>
      {content.form.purposes.map((purpose, index) => <div className="adm-don-purpose" key={purpose.id}><div className="adm-don-purpose-edit"><input aria-label="Purpose label" value={purpose.label} onChange={event => update(data => { data.form.purposes[index].label = event.target.value; })} /><small>ID: {purpose.id}</small></div><label><input type="checkbox" checked={purpose.active} onChange={event => update(data => { data.form.purposes[index].active = event.target.checked; })} /> Active</label><button type="button" disabled={index === 0} onClick={() => movePurpose(index, -1)} aria-label="Move purpose up"><ArrowUp size={16} /></button>
      <button type="button" disabled={index === content.form.purposes.length - 1} onClick={() => movePurpose(index, 1)} aria-label="Move purpose down"><ArrowDown size={16} /></button>
      <button type="button" aria-label="Remove purpose" disabled={content.form.purposes.length <= 1} onClick={() => update(data => { data.form.purposes.splice(index, 1); })}><Trash2 size={16} /></button></div>)}
      <button type="button" className="adm-don-add" onClick={() => update(data => { data.form.purposes.push({ id: `purpose-${crypto.randomUUID().slice(0, 8)}`, label: 'New donation purpose', active: true }); })}><Plus size={16} /> Add purpose</button>
    </section>

    <section hidden={activeSection !== 'impact'}><h2>Impact section</h2>
      <p className="adm-don-section-note">Describe the work that donations help support.</p>
      {field('Heading', content.impact.heading, value => update(data => { data.impact.heading = value; }))}
      {field('Description (optional)', content.impact.description, value => update(data => { data.impact.description = value; }), true)}
      <div className="adm-don-cards">{content.impact.cards.map((card, index) => <div className="adm-don-card" key={card.id}><h3>{card.title}</h3>{field('Card title', card.title, value => update(data => { data.impact.cards[index].title = value; }))}{field('Description', card.description, value => update(data => { data.impact.cards[index].description = value; }), true)}
      <button type="button" className="adm-don-add" onClick={() => { if (window.confirm('Remove this impact card?')) update(data => { data.impact.cards.splice(index, 1); }); }}><Trash2 size={16}/> Remove impact card</button></div>)}</div>
      <button type="button" className="adm-don-add" disabled={content.impact.cards.length >= 20} onClick={() => update(data => { data.impact.cards.push({ id: `impact-${crypto.randomUUID().slice(0, 8)}`, title: 'New impact area', description: 'Describe how contributions support this work.', image: '' }); })}><Plus size={16} /> Add impact card</button>
    </section>

    <section hidden={activeSection !== 'supporting'}><h2>Supporting information</h2>
      <p className="adm-don-section-note">Manage donor notices, checkout messages and FAQs.</p>
      {field('Thank-you heading', content.supporting.thankYou || '', value => update(data => { data.supporting.thankYou = value; }))}
      {field('Checkout notice', content.supporting.paymentNotice || '', value => update(data => { data.supporting.paymentNotice = value; }), true)}
      <p className="adm-don-section-note">Donation contact details come from Site Settings.</p>
      {field('Donation notice', content.supporting.notice, value => update(data => { data.supporting.notice = value; }), true)}
      <h3>Public section labels and other ways to give</h3>
      <div className="adm-don-grid">
        {field('Payment confirmation heading', content.supporting.confirmationHeading, value => update(data => { data.supporting.confirmationHeading = value; }), false)}
        {field('Receipts heading', content.supporting.receiptHeading, value => update(data => { data.supporting.receiptHeading = value; }), false)}
        {field('Assistance heading', content.supporting.assistanceHeading, value => update(data => { data.supporting.assistanceHeading = value; }), false)}
        {field('Other ways heading', content.supporting.otherWaysHeading, value => update(data => { data.supporting.otherWaysHeading = value; }), false)}
        {field('Donate supplies title', content.supporting.suppliesTitle, value => update(data => { data.supporting.suppliesTitle = value; }), false)}
        {field('Donate supplies description', content.supporting.suppliesDescription, value => update(data => { data.supporting.suppliesDescription = value; }), true)}
        {field('Volunteer title', content.supporting.volunteerTitle, value => update(data => { data.supporting.volunteerTitle = value; }), false)}
        {field('Volunteer description', content.supporting.volunteerDescription, value => update(data => { data.supporting.volunteerDescription = value; }), true)}
        {field('FAQ heading', content.supporting.faqHeading, value => update(data => { data.supporting.faqHeading = value; }), false)}
      </div>
      <h3>Frequently asked questions</h3>
      {content.supporting.faqs.map((faq, index) => <div className="adm-don-card" key={faq.id}>{field('Question', faq.question, value => update(data => { data.supporting.faqs[index].question = value; }))}{field('Answer', faq.answer, value => update(data => { data.supporting.faqs[index].answer = value; }), true)}<button type="button" className="adm-don-add" onClick={() => update(data => { data.supporting.faqs.splice(index, 1); })}><Trash2 size={15} /> Remove FAQ</button></div>)}
      <button type="button" className="adm-don-add" disabled={content.supporting.faqs.length >= 30} onClick={() => update(data => { data.supporting.faqs.push({ id: `faq-${crypto.randomUUID().slice(0, 8)}`, question: 'New question', answer: 'Add an answer.' }); })}><Plus size={16} /> Add FAQ</button>
    </section>

    <section hidden={activeSection !== 'payment'}><h2>Payment information</h2><p className="adm-don-payment-note">Payment provider and mode are controlled by secure server environment settings. They cannot be changed from this content editor.</p><div className="adm-don-payment-status"><span>Active provider</span><strong>{config?.provider || 'Unavailable'}</strong><span>Payment mode</span><strong>{config?.mode || 'Unavailable'}</strong><span>Checkout availability</span><strong>{config?.enabled ? 'Enabled' : 'Disabled'}</strong></div><p className="adm-don-payment-note">Official bank-transfer instructions are not configured. Do not publish bank details until the NGO has verified the account ownership and authorized the information.</p></section>

    <footer className="adm-don-save"><span>{dirty ? 'You have unsaved changes.' : 'All changes saved.'}</span><button disabled={!dirty || saving}><Save size={17} />{saving ? 'Saving…' : 'Save changes'}</button></footer>
  </form>;
}
