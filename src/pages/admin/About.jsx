import { useAdminNavigationGuard } from './AdminLayout';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowUp, ArrowUpRight, Image as ImageIcon, Plus, Save, Trash2, Upload, X } from 'lucide-react';
import { getAdminAbout, updateAbout } from '../../services/aboutService';
import { imageUrl } from '../../services/api';
import './About.css';

const tabs = [
  ['banner', 'Banner'],
  ['who', 'Who We Are'],
  ['introduction', 'Animal Welfare'],
  ['story', 'Human Welfare'],
  ['purpose', 'Mission & vision'],
  ['values', 'Core values'],
  ['team', 'Team'],
  ['metadata', 'SEO'],
];

function Field({ label, value, onChange, multiline = false, maxLength = 180, required = true }) {
  const props = {
    value: value || '',
    onChange: event => onChange(event.target.value),
    maxLength,
    required,
  };
  return (
    <label className="adm-about-field">
      <span>{label}</span>
      {multiline ? <textarea {...props} rows={4} /> : <input {...props} type="text" />}
    </label>
  );
}

function ImageField({ label, current, file, onSelect, onClear, onCancel }) {
  const [preview, setPreview] = useState('');
  const [failedSrc, setFailedSrc] = useState('');
  const [error, setError] = useState('');
  const inputRef = useRef(null);

  useEffect(() => {
    if (!file) {
      setPreview('');
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const src = file ? preview : imageUrl(current, true);

  function select(event) {
    const selected = event.target.files?.[0];
    event.target.value = '';
    if (!selected) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(selected.type) || selected.size > 5 * 1024 * 1024) {
      setError('Choose a JPEG, PNG or WebP image up to 5 MB.');
      return;
    }
    setError('');
    onSelect(selected);
  }

  return (
    <div className="adm-about-image-field">
      <strong>{label}</strong>
      <div className="adm-about-image-preview">
        {src && failedSrc !== src ? (
          <img src={src} alt={label} onError={() => setFailedSrc(src)} />
        ) : <ImageIcon size={42} strokeWidth={1.4} aria-hidden="true" />}
      </div>
      <div className="adm-about-image-actions">
        <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={select} hidden />
        <button type="button" className="adm-about-secondary" onClick={() => inputRef.current?.click()}>
          <Upload size={17} /> {current || file ? 'Replace image' : 'Upload image'}
        </button>
        {file && <button type="button" className="adm-about-secondary" onClick={onCancel}><X size={17} /> Cancel selection</button>}
        {(current || file) && <button type="button" className="adm-about-secondary" onClick={onClear}><Trash2 size={17} /> Remove</button>}
      </div>
      <p className="adm-about-hint">{file ? file.name : 'JPEG, PNG or WebP · Up to 5 MB'}</p>
      {error && <p className="adm-about-error" role="alert">{error}</p>}
    </div>
  );
}

export default function About() {
  const [content, setContent] = useState(null);
  const [files, setFiles] = useState({});
  const [tab, setTab] = useState('banner');
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [attempt, setAttempt] = useState(0);
  const busy = useRef(false);
  useAdminNavigationGuard(dirty, saving);

  useEffect(() => {
    const controller = new AbortController();
    getAdminAbout(controller.signal)
      .then(data => {
        setContent(data);
        setDirty(false);
        setFiles({});
        setError('');
      })
      .catch(error => {
        if (!controller.signal.aborted) setError(error.message);
      });
    return () => controller.abort();
  }, [attempt]);

  useEffect(() => {
    if (!dirty) return;
    function beforeUnload(event) {
      event.preventDefault();
      event.returnValue = '';
    }
    window.addEventListener('beforeunload', beforeUnload);
    return () => window.removeEventListener('beforeunload', beforeUnload);
  }, [dirty]);

  function change(update) {
    setContent(previous => {
      const next = structuredClone(previous);
      update(next);
      return next;
    });
    setDirty(true);
    setSuccess('');
  }

  function patch(section, key, value) {
    change(next => { next[section][key] = value; });
  }

  function selectFile(slot, file) {
    setFiles(previous => ({ ...previous, [slot]: file }));
    setDirty(true);
    setSuccess('');
  }

  function discardFile(slot) {
    setFiles(previous => {
      const next = { ...previous };
      delete next[slot];
      return next;
    });
  }

  function imageField(section, key, label, slot = section) {
    return (
      <ImageField
        label={label}
        current={content[section][key]}
        file={files[slot]}
        onSelect={file => selectFile(slot, file)}
        onCancel={() => discardFile(slot)}
        onClear={() => {
          discardFile(slot);
          patch(section, key, '');
        }}
      />
    );
  }

  function field(section, key, label, options = {}) {
    return <Field label={label} value={content[section][key]} onChange={value => patch(section, key, value)} {...options} />;
  }

  function memberChange(id, key, value) {
    change(next => {
      next.team.members = next.team.members.map(member => member.id === id ? { ...member, [key]: value } : member);
    });
  }

  function addMember() {
    const id = crypto.randomUUID();
    change(next => {
      next.team.members.push({ id, name: '', designation: '', image: '', verified: false, order: next.team.members.length });
    });
  }

  function removeMember(id) {
    if (!window.confirm('Remove this team member? Changes are applied when you save.')) return;
    discardFile(`team:${id}`);
    change(next => {
      next.team.members = next.team.members.filter(member => member.id !== id).map((member, order) => ({ ...member, order }));
    });
  }

  function moveMember(index, delta) {
    change(next => {
      const members = next.team.members;
      [members[index], members[index + delta]] = [members[index + delta], members[index]];
      members.forEach((member, order) => { member.order = order; });
    });
  }

  async function save(event) {
    event.preventDefault();
    if (!content || busy.current) return;
    busy.current = true;
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const invalid = content.team.members.find(member => member.verified && (!member.name.trim() || !member.designation.trim()));
      if (invalid) {
        setTab('team');
        throw new Error('Every published team member needs a name and designation.');
      }
      const saved = await updateAbout(content, files);
      setContent(saved);
      setFiles({});
      setDirty(false);
      setSuccess('Changes saved. The public About Us page is now updated.');
    } catch (error) {
      setError(error.message);
    } finally {
      setSaving(false);
      busy.current = false;
    }
  }

  function textSection(section) {
    return (
      <>
        <div className="adm-about-editor-grid">
          <div className="adm-about-fields">
            {field(section, 'eyebrow', 'Section label', { maxLength: 80 })}
            {field(section, 'heading', 'Heading')}
            {field(section, 'highlightedText', 'Highlighted heading text', { required: false })}
          </div>
          <div className="adm-about-fields">
            {imageField(section, 'image', 'Section photograph')}
            {field(section, 'imageAlt', 'Image description', { maxLength: 250 })}
          </div>
        </div>
        <div className="adm-about-fields">
          {content[section].paragraphs.map((paragraph, index) => (
            <div key={index} className="adm-about-fields">
              <Field label={`Paragraph ${index + 1}`} value={paragraph} multiline maxLength={3000} onChange={value => change(next => { next[section].paragraphs[index] = value; })} />
              {content[section].paragraphs.length > 1 && <button type="button" className="adm-about-icon-button" aria-label={`Remove paragraph ${index + 1}`} onClick={() => change(next => { next[section].paragraphs.splice(index, 1); })}><Trash2 size={18} /></button>}
            </div>
          ))}
          {content[section].paragraphs.length < 6 && <button type="button" className="adm-about-icon-button" aria-label="Add paragraph" onClick={() => change(next => { next[section].paragraphs.push(''); })}><Plus size={18} /></button>}
          {field(section, 'caption', 'Photograph caption', { required: false })}
          {field(section, 'buttonText', 'Button label', { maxLength: 100 })}
          {content[section].points.map((point, index) => <Field key={index} label={`Service highlight ${index + 1}`} value={point} maxLength={100} onChange={value => change(next => { next[section].points[index] = value; })} />)}
        </div>
      </>
    );
  }

  function renderSection() {
    switch (tab) {
      case 'banner':
        return (
          <div className="adm-about-fields adm-about-banner">
            {imageField('banner', 'image', 'About Us banner')}
            {field('banner', 'alt', 'Image description', { maxLength: 250 })}
            <p className="adm-about-hint">The public banner keeps its current full-image layout, location and breadcrumb.</p>
          </div>
        );
      case 'who':
      case 'introduction':
      case 'story':
        return textSection(tab);
      case 'purpose':
        return (
          <div className="adm-about-fields">
            {field('purpose', 'eyebrow', 'Section label', { maxLength: 80 })}
            {field('purpose', 'heading', 'Heading')}
            <div className="adm-about-editor-grid">
              {['mission', 'vision'].map(key => (
                <section key={key} className="adm-about-subcard">
                  <h3>{key === 'mission' ? 'Mission' : 'Vision'}</h3>
                  <Field label="Title" value={content.purpose[key].title} onChange={value => change(next => { next.purpose[key].title = value; })} />
                  <Field label="Description" value={content.purpose[key].description} multiline maxLength={3000} onChange={value => change(next => { next.purpose[key].description = value; })} />
                </section>
              ))}
            </div>
          </div>
        );
      case 'values':
        return (
          <div className="adm-about-fields">
            {field('values', 'eyebrow', 'Section label', { maxLength: 80 })}
            {field('values', 'heading', 'Heading')}
            {field('values', 'highlightedText', 'Highlighted heading text', { required: false })}

            <div className="adm-about-editor-grid">
              {content.values.items.map((item, index) => (
                <section className="adm-about-subcard" key={item.key}>
                  <h3>Value {String(index + 1).padStart(2, '0')}</h3>
                  <Field label="Title" value={item.title} onChange={value => change(next => { next.values.items[index].title = value; })} />
                  <Field label="Description" value={item.description} multiline maxLength={1000} onChange={value => change(next => { next.values.items[index].description = value; })} />
                </section>
              ))}
            </div>
          </div>
        );
      case 'team':
        return (
          <div className="adm-about-fields">
            {field('team', 'eyebrow', 'Section label', { maxLength: 80 })}
            {field('team', 'heading', 'Heading')}
            {field('team', 'description', 'Introduction', { multiline: true, maxLength: 1000 })}
            <div className="adm-about-row">
              <h3>Team members ({content.team.members.length})</h3>
              <button type="button" className="adm-about-secondary" onClick={addMember}><Plus size={19} /> Add member</button>
            </div>
            <p className="adm-about-hint">Publish only confirmed team members who have agreed to appear on the website. Published profiles and their photographs are visible on the public website. Do not upload private documents or confidential images.</p>
            {!content.team.members.length && <div className="adm-about-empty">No team profiles yet. Add a member to begin.</div>}
            {content.team.members.map((member, index) => (
              <section key={member.id} className="adm-about-subcard">
                <div className="adm-about-row">
                  <h3>{member.name || `New member ${index + 1}`}</h3>
                  <div className="adm-about-member-actions">
                    <button type="button" className="adm-about-icon-button" aria-label="Move member up" disabled={!index} onClick={() => moveMember(index, -1)}><ArrowUp size={18} /></button>
                    <button type="button" className="adm-about-icon-button" aria-label="Move member down" disabled={index === content.team.members.length - 1} onClick={() => moveMember(index, 1)}><ArrowDown size={18} /></button>
                    <button type="button" className="adm-about-icon-button adm-about-delete" aria-label="Remove member" onClick={() => removeMember(member.id)}><Trash2 size={18} /></button>
                  </div>
                </div>
                <div className="adm-about-editor-grid">
                  <div className="adm-about-fields">
                    <Field label="Full name" value={member.name} maxLength={120} required={member.verified} onChange={value => memberChange(member.id, 'name', value)} />
                    <Field label="Designation" value={member.designation} maxLength={120} required={member.verified} onChange={value => memberChange(member.id, 'designation', value)} />
                    <Field label="Short biography" value={member.description || ""} multiline maxLength={1000} required={false} onChange={value => memberChange(member.id, "description", value)} />
                    <label className="adm-about-check">
                      <input type="checkbox" checked={member.verified} disabled={member.demo} onChange={event => memberChange(member.id, 'verified', event.target.checked)} />
                      {member.demo ? "Demonstration profile — not publicly publishable" : "Verified and approved for public display"}
                    </label>
                  </div>
                  <ImageField label="Team photograph" current={member.image} file={files[`team:${member.id}`]} onSelect={file => selectFile(`team:${member.id}`, file)} onCancel={() => discardFile(`team:${member.id}`)} onClear={() => {
                    discardFile(`team:${member.id}`);
                    memberChange(member.id, 'image', '');
                  }} />
                </div>
              </section>
            ))}
          </div>
        );
      case 'metadata':
        return (
          <div className="adm-about-fields">
            {field('metadata', 'title', 'Page title', { maxLength: 120 })}
            {field('metadata', 'description', 'Meta description', { multiline: true, maxLength: 320 })}
            {imageField('metadata', 'ogImage', 'Social sharing photograph')}
          </div>
        );
      default:
        return null;
    }
  }

  return (
    <div className="adm-about">
      <header className="adm-about-heading">
        <div>
          <span className="adm-about-kicker">WEBSITE / ABOUT US</span>
          <h1>About Us</h1>
          <p>Manage animal and human welfare content, purpose and team.</p>
        </div>
        <Link className="adm-about-secondary" to="/about" target="_blank" rel="noopener noreferrer">View page <ArrowUpRight size={18} /></Link>
      </header>
      {!content ? (
        <div className="adm-about-panel">
          {error ? <><p role="alert" className="adm-about-error">{error}</p><button className="adm-about-secondary" type="button" onClick={() => { setError(''); setAttempt(value => value + 1); }}>Try again</button></> : <p role="status">Loading page content…</p>}
        </div>
      ) : (
        <form onSubmit={save} className="adm-about-form">
          <nav className="adm-about-tabs" aria-label="About Us sections">
            {tabs.map(([key, label]) => (
              <button key={key} type="button" disabled={saving} aria-pressed={tab === key} className={tab === key ? 'adm-about-tab adm-about-tab--active' : 'adm-about-tab'} onClick={() => setTab(key)}>{label}</button>
            ))}
          </nav>
          <section className="adm-about-panel" aria-labelledby="adm-about-section-title">
            <div className="adm-about-panel-head">
              <h2 id="adm-about-section-title">{tabs.find(([key]) => key === tab)?.[1]}</h2>
              <span>{dirty ? 'Unsaved changes' : 'Up to date'}</span>
            </div>
            <fieldset disabled={saving} className="adm-about-fieldset">
              {renderSection()}
            </fieldset>
          </section>
          <div className="adm-about-savebar">
            <div>
              {success && <p className="adm-about-success" role="status">{success}</p>}
              {error && <p className="adm-about-error" role="alert">{error}</p>}
              {!error && !success && <p>{dirty ? 'Changes will be published when you save.' : 'No unsaved changes.'}</p>}
              {content.updatedAt && <span className="adm-about-hint">Last saved: {new Date(content.updatedAt).toLocaleString()}</span>}
            </div>
            <div className="adm-about-save-actions">
              <button type="button" className="adm-about-secondary" disabled={!dirty || saving} onClick={() => {
                if (!window.confirm('Discard unsaved edits and reload the saved page?')) return;
                setContent(null);
                setError('');
                setSuccess('');
                setAttempt(value => value + 1);
              }}>Discard changes</button>
              <button type="submit" className="adm-about-primary" disabled={!dirty || saving}><Save size={19} /> {saving ? 'Saving…' : 'Save changes'}</button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
