import { useEffect, useState } from 'react';
import { Save, RefreshCw, Plus, Trash2, ImagePlus, X } from 'lucide-react';
import { useAdminNavigationGuard } from './AdminLayout';
import { getAdminDonationPage, getDonationConfig, saveAdminDonationPage } from '../../services/donationService';
import { imageUrl } from '../../services/api';
import './DonationPage.css';

const clone = value => structuredClone(value);

export default function DonationPage() {
  const [content, setContent] = useState(null);
  const [original, setOriginal] = useState(null);
  const [files, setFiles] = useState({});
  const [config, setConfig] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const dirty = JSON.stringify(content) !== JSON.stringify(original) || Object.keys(files).length > 0;
  useAdminNavigationGuard(dirty, saving);

  async function load() {
    setLoading(true);
    setError('');
    try {
      const [pageResult, paymentResult] = await Promise.allSettled([getAdminDonationPage(), getDonationConfig()]);
      if (pageResult.status === 'rejected') throw pageResult.reason;
      const page = pageResult.value;
      setContent(page);
      setOriginal(page);
      setFiles({});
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

  function setImageFile(key, file) {
    setFiles(previous => {
      const next = { ...previous };
      if (file) next[key] = file;
      else delete next[key];
      return next;
    });
    setNotice('');
  }

  async function save(event) {
    event.preventDefault();
    if (!dirty || saving) return;
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const form = new FormData();
      form.append('content', JSON.stringify(content));
      Object.entries(files).forEach(([key, file]) => form.append(key, file));
      const saved = await saveAdminDonationPage(form);
      setContent(saved);
      setOriginal(saved);
      setFiles({});
      setNotice('Donation page content saved.');
    } catch (err) { setError(err.message); }
    finally { setSaving(false); }
  }

  if (loading) return <div className="adm-don-page"><p>Loading donation page content…</p></div>;
  if (!content) return <div className="adm-don-page"><p className="adm-don-error">{error}</p><button type="button" onClick={load}>Try again</button></div>;

  const field = (label, value, onChange, area = false) => <label className="adm-don-field"><span>{label}</span>{area ? <textarea rows="3" value={value || ''} onChange={event => onChange(event.target.value)} /> : <input value={value ?? ''} onChange={event => onChange(event.target.value)} />}</label>;
  const imageField = (label, key, currentUrl, onRemove) => <div className="adm-don-image-field">
    <span>{label}</span>
    {currentUrl && <div className="adm-don-image-preview"><img src={imageUrl(currentUrl)} alt="Current donation page image" /><button type="button" onClick={onRemove} aria-label={`Remove ${label}`}><X size={15} /> Remove</button></div>}
    {files[key] && <p className="adm-don-file-name">Selected: {files[key].name}</p>}
    <label className="adm-don-upload"><ImagePlus size={16} /> {currentUrl || files[key] ? 'Replace image' : 'Upload image'}<input type="file" accept="image/jpeg,image/png,image/webp" onChange={event => setImageFile(key, event.target.files?.[0] || null)} /></label>
    <small>JPEG, PNG or WebP · Maximum 5 MB</small>
  </div>;

  return <form className="adm-don-page" onSubmit={save}>
    <header><div><span>WEBSITE CONTENT</span><h1>Donation Page</h1><p>Edit the content displayed on the public donation page.</p></div><button type="button" className="adm-don-refresh" onClick={load} disabled={dirty || saving} title={dirty ? 'Save changes before reloading' : undefined}><RefreshCw size={16} /> Reload</button></header>
    {error && <p className="adm-don-error" role="alert">{error}</p>}{notice && <p className="adm-don-success" role="status">{notice}</p>}

    <section><h2>Introduction</h2>
      {field('Eyebrow', content.introduction.eyebrow, value => update(data => { data.introduction.eyebrow = value; }))}
      {field('Heading', content.introduction.heading, value => update(data => { data.introduction.heading = value; }))}
      {field('Highlighted heading', content.introduction.highlight, value => update(data => { data.introduction.highlight = value; }))}
      {field('Description', content.introduction.description, value => update(data => { data.introduction.description = value; }), true)}
      {imageField('Introduction image', 'introductionImage', content.introduction.image, () => { update(data => { data.introduction.image = ''; }); setImageFile('introductionImage', null); })}
    </section>

    <section><h2>Donation form</h2>
      {field('Form heading', content.form.heading, value => update(data => { data.form.heading = value; }))}
      {field('Form supporting text', content.form.description, value => update(data => { data.form.description = value; }), true)}
      <div className="adm-don-grid">{field('Minimum amount (INR)', content.form.minimum, value => update(data => { data.form.minimum = Number(value); }))}{field('Maximum amount (INR)', content.form.maximum, value => update(data => { data.form.maximum = Number(value); }))}</div>
      {field('Preset amounts (comma separated)', content.form.amounts.join(', '), value => update(data => { data.form.amounts = value.split(',').map(item => Number(item.trim())).filter(Number.isInteger); }))}
      <h3>Donation purposes</h3>
      {content.form.purposes.map((purpose, index) => <div className="adm-don-purpose" key={purpose.id}><div className="adm-don-purpose-edit"><input aria-label="Purpose label" value={purpose.label} onChange={event => update(data => { data.form.purposes[index].label = event.target.value; })} /><small>ID: {purpose.id}</small></div><label><input type="checkbox" checked={purpose.active} onChange={event => update(data => { data.form.purposes[index].active = event.target.checked; })} /> Active</label><button type="button" aria-label="Remove purpose" disabled={content.form.purposes.length <= 1} onClick={() => update(data => { data.form.purposes.splice(index, 1); })}><Trash2 size={16} /></button></div>)}
      <button type="button" className="adm-don-add" onClick={() => update(data => { data.form.purposes.push({ id: `purpose-${crypto.randomUUID().slice(0, 8)}`, label: 'New donation purpose', active: true }); })}><Plus size={16} /> Add purpose</button>
    </section>

    <section><h2>Impact section</h2>
      {field('Heading', content.impact.heading, value => update(data => { data.impact.heading = value; }))}
      {field('Description', content.impact.description, value => update(data => { data.impact.description = value; }), true)}
      {content.impact.cards.map((card, index) => <div className="adm-don-card" key={card.id}><h3>{card.title}</h3>{field('Card title', card.title, value => update(data => { data.impact.cards[index].title = value; }))}{field('Description', card.description, value => update(data => { data.impact.cards[index].description = value; }), true)}{imageField('Impact image', `impact:${card.id}`, card.image, () => { update(data => { data.impact.cards[index].image = ''; }); setImageFile(`impact:${card.id}`, null); })}</div>)}
      <button type="button" className="adm-don-add" disabled={content.impact.cards.length >= 20} onClick={() => update(data => { data.impact.cards.push({ id: `impact-${crypto.randomUUID().slice(0, 8)}`, title: 'New impact area', description: 'Describe how contributions support this work.', image: '' }); })}><Plus size={16} /> Add impact card</button>
    </section>

    <section><h2>Supporting information</h2>
      {field('Donation notice', content.supporting.notice, value => update(data => { data.supporting.notice = value; }), true)}
      {content.supporting.faqs.map((faq, index) => <div className="adm-don-card" key={faq.id}>{field('Question', faq.question, value => update(data => { data.supporting.faqs[index].question = value; }))}{field('Answer', faq.answer, value => update(data => { data.supporting.faqs[index].answer = value; }), true)}<button type="button" className="adm-don-add" onClick={() => update(data => { data.supporting.faqs.splice(index, 1); })}><Trash2 size={15} /> Remove FAQ</button></div>)}
      <button type="button" className="adm-don-add" disabled={content.supporting.faqs.length >= 30} onClick={() => update(data => { data.supporting.faqs.push({ id: `faq-${crypto.randomUUID().slice(0, 8)}`, question: 'New question', answer: 'Add an answer.' }); })}><Plus size={16} /> Add FAQ</button>
    </section>

    <section><h2>Payment information</h2><p className="adm-don-payment-note">Payment provider and mode are controlled by secure server environment settings. They cannot be changed from this content editor.</p><div className="adm-don-payment-status"><span>Active provider</span><strong>{config?.provider || 'Unavailable'}</strong><span>Payment mode</span><strong>{config?.mode || 'Unavailable'}</strong><span>Checkout availability</span><strong>{config?.enabled ? 'Enabled' : 'Disabled'}</strong></div><p className="adm-don-payment-note">Official bank-transfer instructions are not configured. Do not publish bank details until the NGO has verified the account ownership and authorized the information.</p></section>

    <footer className="adm-don-save"><span>{dirty ? 'You have unsaved changes.' : 'All changes saved.'}</span><button disabled={!dirty || saving}><Save size={17} />{saving ? 'Saving…' : 'Save changes'}</button></footer>
  </form>;
}
