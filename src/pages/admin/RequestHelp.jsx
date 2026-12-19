import { useAdminNavigationGuard } from './AdminLayout';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowUp, ArrowUpRight, Image as ImageIcon, Plus, Save, Trash2 } from 'lucide-react';
import { imageUrl } from '../../services/api';
import { getAdminGetInvolved, getInvolvedTypes, updateGetInvolved } from '../../services/getInvolvedService';
import './RequestHelp.css';

const type = 'request-help';
const meta = getInvolvedTypes[type];
const tabs = [['banner', 'Banner'], ['introduction', 'Introduction'], ['form', 'Form'], ['additional', 'Additional Content']];
const tokenHint = 'You can use {organization}, {email}, {phone}, {location} and {address}. These values come from Site Settings.';

function Photo({ source, file, label }) {
  const [preview, setPreview] = useState('');
  const [failed, setFailed] = useState('');
  useEffect(() => {
    if (!file) { setPreview(''); return undefined; }
    const url = URL.createObjectURL(file);
    setPreview(url); setFailed('');
    return () => URL.revokeObjectURL(url);
  }, [file]);
  const src = file ? preview : imageUrl(source);
  return <div className="adm-req-photo">{src && failed !== src ? <img src={src} alt={label} onError={() => setFailed(src)} /> : <><ImageIcon size={28} /><span>No image</span></>}</div>;
}

function ImageField({ label, source, file, onFile, onRemove, onCancel, note }) {
  const [error, setError] = useState('');
  return <div className="adm-req-image-field">
    <strong>{label}</strong>
    <Photo source={source} file={file} label={label} />
    <label className="adm-req-file">{source || file ? 'Replace image' : 'Upload image'}
      <input type="file" accept="image/jpeg,image/png,image/webp" onChange={event => {
        const selected = event.target.files?.[0];
        event.target.value = '';
        if (!selected) return;
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(selected.type) || selected.size > 5 * 1024 * 1024) { setError('Choose a JPEG, PNG or WebP image up to 5 MB.'); return; }
        setError(''); onFile(selected);
      }} />
    </label>
    {note && <p className="adm-req-hint">{note}</p>}
    <div className="adm-req-controls">
      {file && <button type="button" onClick={onCancel}>Cancel upload</button>}
      {onRemove && (source || file) && <button type="button" onClick={onRemove}>Remove image</button>}
    </div>
    {error && <p role="alert" className="adm-req-error">{error}</p>}
  </div>;
}

function Field({ label, value, onChange, multiline = false, maxLength = 180, rows = 3, hint, required = true }) {
  const props = { value: value || '', onChange: event => onChange(event.target.value), maxLength, required };
  return <label className="adm-req-field"><span>{label}</span>{multiline ? <textarea rows={rows} {...props} /> : <input type="text" {...props} />}{hint && <small className="adm-req-hint">{hint}</small>}</label>;
}

function OptionGroup({ title, hint, items, onChange, placeholder = 'Select an option', multi = false }) {
  const active = items.filter(item => item.active);
  const update = (index, patch) => onChange(items.map((item, i) => i === index ? { ...item, ...patch } : item));
  const move = (index, delta) => { const next = [...items]; [next[index], next[index + delta]] = [next[index + delta], next[index]]; onChange(next); };
  const remove = index => {
    if (items.length <= 1) return;
    if (!window.confirm('Remove this option? Historical submissions keep their original labels.')) return;
    onChange(items.filter((_, i) => i !== index));
  };
  const add = () => {
    if (items.length >= 30) return;
    onChange([...items, { id: `opt-${crypto.randomUUID().slice(0, 8)}`, label: 'New option', active: true }]);
  };
  return <div className="adm-req-subcard">
    <div className="adm-req-row"><h4>{title} ({items.length})</h4><button type="button" onClick={add} disabled={items.length >= 30}><Plus size={17} /> Add option</button></div>
    <p className="adm-req-hint">{hint}</p>
    {items.map((item, index) => <div className="adm-req-option" key={item.id}>
      <div className="adm-req-option-head">
        <code>{item.id}</code>
        <div className="adm-req-controls">
          <button type="button" aria-label={`Move ${item.label} up`} disabled={index === 0} onClick={() => move(index, -1)}><ArrowUp size={17} /></button>
          <button type="button" aria-label={`Move ${item.label} down`} disabled={index === items.length - 1} onClick={() => move(index, 1)}><ArrowDown size={17} /></button>
          <label className="adm-req-check"><input type="checkbox" checked={item.active} onChange={event => update(index, { active: event.target.checked })} /> Active</label>
          <button type="button" className="adm-req-danger" aria-label={`Remove ${item.label}`} disabled={items.length <= 1} onClick={() => remove(index)}><Trash2 size={17} /></button>
        </div>
      </div>
      <Field label="Option label" value={item.label} maxLength={100} onChange={value => update(index, { label: value })} />
    </div>)}
    <div className="adm-req-preview">
      <strong>Preview {multi ? 'selection list' : 'dropdown'}</strong>
      {multi
        ? <div className="adm-req-preview-list">{active.length ? active.map(item => <label key={item.id}><input type="checkbox" disabled />{item.label || '(empty label)'}</label>) : <span>No active options</span>}</div>
        : <select disabled><option value="">{placeholder}</option>{active.map(item => <option key={item.id}>{item.label || '(empty label)'}</option>)}</select>}
      {active.length === 0 && <p className="adm-req-error" role="alert">Keep at least one active option before saving.</p>}
    </div>
  </div>;
}

function SidebarEditor({ blocks, onChange }) {
  const update = (index, patch) => onChange(blocks.map((block, i) => i === index ? { ...block, ...patch } : block));
  const move = (index, delta) => { const next = [...blocks]; [next[index], next[index + delta]] = [next[index + delta], next[index]]; onChange(next); };
  const remove = index => {
    if (blocks.length <= 1) return;
    if (!window.confirm('Remove this sidebar block?')) return;
    onChange(blocks.filter((_, i) => i !== index));
  };
  const add = () => {
    if (blocks.length >= 8) return;
    onChange([...blocks, { id: `block-${crypto.randomUUID().slice(0, 8)}`, heading: 'New block', text: '', steps: [] }]);
  };
  return <>
    <div className="adm-req-row"><h3>Sidebar blocks and steps ({blocks.length})</h3><button type="button" onClick={add} disabled={blocks.length >= 8}><Plus size={17} /> Add block</button></div>
    {blocks.map((block, index) => <div className="adm-req-subcard" key={block.id}>
      <div className="adm-req-row"><code>{block.id}</code><div className="adm-req-controls">
        <button type="button" aria-label="Move block up" disabled={index === 0} onClick={() => move(index, -1)}><ArrowUp size={17} /></button>
        <button type="button" aria-label="Move block down" disabled={index === blocks.length - 1} onClick={() => move(index, 1)}><ArrowDown size={17} /></button>
        <button type="button" className="adm-req-danger" aria-label="Remove block" disabled={blocks.length <= 1} onClick={() => remove(index)}><Trash2 size={17} /></button>
      </div></div>
      <Field label="Block heading" value={block.heading} maxLength={120} onChange={value => update(index, { heading: value })} />
      <Field label="Supporting text (optional)" value={block.text} multiline maxLength={1000} required={false} onChange={value => update(index, { text: value })} />
      <Field label="Ordered steps (one per line, optional)" value={(block.steps || []).join('\n')} multiline maxLength={3000} required={false} onChange={value => update(index, { steps: value.split('\n') })} />
    </div>)}
  </>;
}

export default function AdminRequestHelp() {
  const [content, setContent] = useState(null);
  const [saved, setSaved] = useState(null);
  const [files, setFiles] = useState({});
  const [tab, setTab] = useState('banner');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [attempt, setAttempt] = useState(0);
  const busy = useRef(false);
  const dirty = Boolean(content && (JSON.stringify(content) !== JSON.stringify(saved) || Object.keys(files).length));
  useAdminNavigationGuard(dirty, saving);

  useEffect(() => {
    const controller = new AbortController();
    setContent(null); setError('');
    getAdminGetInvolved(type, controller.signal)
      .then(data => { if (!controller.signal.aborted) { setContent(data); setSaved(data); setSuccess(''); } })
      .catch(err => { if (!controller.signal.aborted) setError(err.message); });
    return () => controller.abort();
  }, [attempt]);

  useEffect(() => {
    if (!dirty && !saving) return undefined;
    const warn = event => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty, saving]);

  function change(update) {
    setContent(previous => { const next = structuredClone(previous); update(next); return next; });
    setSuccess(''); setError('');
  }
  const patch = (section, key, value) => change(next => { next[section][key] = value; });
  const field = (section, key, label, options = {}) => <Field key={`${section}.${key}`} label={label} value={content[section][key]} onChange={value => patch(section, key, value)} {...options} />;
  function setFile(slot, file) {
    setFiles(previous => { const next = { ...previous }; if (file) next[slot] = file; else delete next[slot]; return next; });
    setSuccess('');
  }
  function discard() {
    if (!dirty || !window.confirm('Discard unsaved Request Help changes?')) return;
    setContent(saved);
    if (saved) setSaved(structuredClone(saved));
    setFiles({}); setError(''); setSuccess('');
  }

  async function save(event) {
    event.preventDefault();
    if (!content || busy.current) return;
    busy.current = true; setSaving(true); setError(''); setSuccess('');
    try {
      const payload = structuredClone(content);
      payload.additional.sidebar.forEach(block => { block.steps = (block.steps || []).map(step => String(step).trim()).filter(Boolean); });
      payload.introduction.paragraphs = payload.introduction.paragraphs.map(paragraph => String(paragraph).trim());
      const result = await updateGetInvolved(type, payload, files);
      setContent(result); setSaved(structuredClone(result)); setFiles({});
      setSuccess('Request Help page saved. The public page is now updated.');
    } catch (err) { setError(err.message); }
    finally { busy.current = false; setSaving(false); }
  }

  if (!content) {
    return <div className="adm-req">
      <header className="adm-req-heading"><div><span className="adm-req-kicker">GET INVOLVED / REQUEST HELP</span><h1>Request Help</h1><p>Manage Request Help page content and form options.</p></div></header>
      <div className="adm-req-panel">{error ? <><p role="alert" className="adm-req-error">{error}</p><button type="button" className="adm-req-secondary" onClick={() => { setError(''); setAttempt(value => value + 1); }}>Try again</button></> : <p role="status">Loading Request Help page content…</p>}</div>
    </div>;
  }

  const form = content.form;
  return <div className="adm-req">
    <header className="adm-req-heading">
      <div><span className="adm-req-kicker">GET INVOLVED / REQUEST HELP</span><h1>Request Help</h1><p>Manage page text, assistance options, recipient choices and supporting information.</p></div>
      <Link className="adm-req-secondary" to={meta.pagePath} target="_blank" rel="noopener noreferrer">View page <ArrowUpRight size={18} /></Link>
    </header>
    <form onSubmit={save} className="adm-req-form">
      <nav className="adm-req-tabs" aria-label="Request Help page sections">
        {tabs.map(([key, label]) => <button key={key} type="button" disabled={saving} aria-pressed={tab === key} className={tab === key ? 'adm-req-tab adm-req-tab--active' : 'adm-req-tab'} onClick={() => setTab(key)}>{label}</button>)}
      </nav>
      <section className="adm-req-panel">
        <div className="adm-req-panel-head"><h2>{tabs.find(([key]) => key === tab)?.[1]}</h2><span>{dirty ? 'Unsaved changes' : 'Up to date'}</span></div>
        <fieldset disabled={saving} className="adm-req-fieldset">
          {tab === 'banner' && <div className="adm-req-fields">
            {field('banner', 'title', 'Page title and breadcrumb label', { maxLength: 100 })}
            <div className="adm-req-grid">
              <ImageField label="Banner image" source={content.banner.image} file={files.banner} onFile={file => setFile('banner', file)} onCancel={() => setFile('banner', null)} note="Keep the existing wide banner proportions (1920 × 427). JPEG, PNG or WebP up to 5 MB." />
              <div className="adm-req-fields">
                {field('banner', 'alt', 'Banner alt text', { maxLength: 300, multiline: true, rows: 3 })}
                <p className="adm-req-hint">Alt text describes the banner for people who use screen readers.</p>
              </div>
            </div>
          </div>}

          {tab === 'introduction' && <div className="adm-req-fields">
            {field('introduction', 'label', 'Section label', { maxLength: 100 })}
            {field('introduction', 'heading', 'Main heading', { maxLength: 150 })}
            <div className="adm-req-subcard">
              <div className="adm-req-row"><h3>Introduction paragraphs ({content.introduction.paragraphs.length})</h3><button type="button" disabled={content.introduction.paragraphs.length >= 4} onClick={() => change(next => { next.introduction.paragraphs.push('New paragraph'); })}><Plus size={17} /> Add paragraph</button></div>
              {content.introduction.paragraphs.map((paragraph, index) => <div className="adm-req-row" key={index}>
                <Field label={`Paragraph ${index + 1}`} value={paragraph} multiline maxLength={1500} onChange={value => change(next => { next.introduction.paragraphs[index] = value; })} hint={tokenHint} />
                {content.introduction.paragraphs.length > 1 && <button type="button" className="adm-req-danger" aria-label={`Remove paragraph ${index + 1}`} onClick={() => { if (window.confirm('Remove this paragraph?')) change(next => { next.introduction.paragraphs.splice(index, 1); }); }}><Trash2 size={17} /></button>}
              </div>)}
            </div>
            {field('introduction', 'buttonText', 'Introduction button label', { maxLength: 80 })}
            <div className="adm-req-subcard">
              <h3>Introduction photograph</h3>
              <div className="adm-req-grid">
                <ImageField label="Photograph" source={content.introduction.image} file={files.intro} onFile={file => setFile('intro', file)} onCancel={() => setFile('intro', null)} onRemove={() => { patch('introduction', 'image', ''); setFile('intro', null); }} note="Existing square/gold-shadow frame is preserved." />
                {field('introduction', 'imageAlt', 'Photograph alt text', { maxLength: 300, multiline: true, rows: 3, hint: 'Required when a photograph is set.' })}
              </div>
            </div>
          </div>}

          {tab === 'form' && <div className="adm-req-fields">
            <div className="adm-req-subcard">
              <h3>Form heading</h3>
              <div className="adm-req-grid">{field('form', 'label', 'Section label', { maxLength: 80 })}{field('form', 'heading', 'Form heading', { maxLength: 120 })}</div>
              {field('form', 'description', 'Form description', { multiline: true, maxLength: 1500, hint: tokenHint })}
            </div>
            <div className="adm-req-subcard">
              <h3>Field labels, placeholders and help text</h3>
              <p className="adm-req-hint">Full name, mobile number, locality, assistance types, recipient, number of people, urgency and description are required. Email is optional. Permission confirmation is required when someone else is selected.</p>
              <div className="adm-req-grid">
                {field('form', 'fullNameLabel', 'Full name label', { maxLength: 80 })}
                {field('form', 'phoneLabel', 'Mobile number label', { maxLength: 80 })}
                {field('form', 'phonePlaceholder', 'Mobile placeholder', { maxLength: 100 })}
                {field('form', 'phoneHelp', 'Mobile help text', { maxLength: 300 })}
                {field('form', 'emailLabel', 'Email label', { maxLength: 80 })}
                {field('form', 'localityLabel', 'City or locality label', { maxLength: 80 })}
                {field('form', 'assistanceLabel', 'Assistance label', { maxLength: 100 })}
                {field('form', 'assistancePlaceholder', 'Assistance placeholder', { maxLength: 100 })}
                {field('form', 'recipientLabel', 'Recipient label', { maxLength: 100 })}
                {field('form', 'recipientPlaceholder', 'Recipient placeholder', { maxLength: 100 })}
                {field('form', 'beneficiariesLabel', 'Number of people label', { maxLength: 100 })}
                {field('form', 'beneficiariesPlaceholder', 'Number of people placeholder', { maxLength: 100 })}
                {field('form', 'urgencyLabel', 'Urgency label', { maxLength: 80 })}
                {field('form', 'urgencyPlaceholder', 'Urgency placeholder', { maxLength: 100 })}
                {field('form', 'descriptionLabel', 'Description label', { maxLength: 120 })}
              </div>
              {field('form', 'permissionText', 'Permission confirmation text', { multiline: true, maxLength: 400, hint: 'Shown when the “someone-else” recipient option is selected. Permission is then required.' })}
            </div>
            <OptionGroup title="Assistance types" hint="Only active options appear in the public selection list." items={form.assistanceTypes} multi placeholder={form.assistancePlaceholder} onChange={items => patch('form', 'assistanceTypes', items)} />
            <OptionGroup title="Recipient options" hint="Stable ID “someone-else” activates the permission confirmation checkbox and backend requirement. Keep it active if people may request help for someone else." items={form.recipientOptions} placeholder={form.recipientPlaceholder} onChange={items => patch('form', 'recipientOptions', items)} />
            <OptionGroup title="Number of people options" hint="Only active options appear in the public dropdown." items={form.beneficiaryOptions} placeholder={form.beneficiariesPlaceholder} onChange={items => patch('form', 'beneficiaryOptions', items)} />
            <OptionGroup title="Urgency options" hint="Only active options appear in the public dropdown. Do not promise guaranteed assistance." items={form.urgencyOptions} placeholder={form.urgencyPlaceholder} onChange={items => patch('form', 'urgencyOptions', items)} />
            <div className="adm-req-subcard">
              <h3>Privacy notice and submission</h3>
              <div className="adm-req-grid">{field('form', 'privacyLinkText', 'Privacy Policy link text', { maxLength: 80 })}{field('form', 'submitText', 'Submit button text', { maxLength: 80 })}</div>
              {field('form', 'privacyNotice', 'Privacy notice', { multiline: true, maxLength: 500, hint: 'The Privacy Policy link is added after this text.' })}
              {field('form', 'consentText', 'Consent checkbox text', { multiline: true, maxLength: 500 })}
              {field('form', 'successMessage', 'Success message', { multiline: true, maxLength: 800, hint: 'Shown only after the request is saved. Include that this does not guarantee assistance.' })}
            </div>
          </div>}

          {tab === 'additional' && <div className="adm-req-fields">
            <SidebarEditor blocks={content.additional.sidebar} onChange={blocks => patch('additional', 'sidebar', blocks)} />
            <div className="adm-req-subcard"><h3>FAQs</h3><p className="adm-req-hint">This page does not have an FAQ section. Keep dignity, privacy and review guidance in the sidebar blocks above. Collect only information needed to review the request.</p></div>
          </div>}
        </fieldset>
      </section>
      <div className="adm-req-savebar">
        <div>
          {success && <p className="adm-req-success" role="status">{success}</p>}
          {error && <p className="adm-req-error" role="alert">{error}</p>}
          {!error && !success && <p>{dirty ? 'Changes are published when you save.' : 'No unsaved changes.'}</p>}
          {content.updatedAt && <span className="adm-req-hint">Last saved: {new Date(content.updatedAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' })}</span>}
        </div>
        <div className="adm-req-save-actions">
          <button type="button" className="adm-req-secondary" disabled={!dirty || saving} onClick={discard}>Discard changes</button>
          <button type="submit" className="adm-req-primary" disabled={!dirty || saving}><Save size={19} /> {saving ? 'Saving…' : 'Save changes'}</button>
        </div>
      </div>
    </form>
  </div>;
}
