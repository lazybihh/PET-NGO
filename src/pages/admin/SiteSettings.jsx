import { useAdminNavigationGuard } from './AdminLayout';
import { createElement, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDown, ArrowUp, ArrowUpRight, Image as ImageIcon, Save, Trash2, Upload, X,
} from 'lucide-react';
import {
  getAdminSettings, socialPlatformIcon, socialPlatformOptions, updateSettings, useSettings,
} from '../../services/settingsService';
import { imageUrl } from '../../services/api';
import './SiteSettings.css';

const tabs = [
  ['branding', 'Branding'],
  ['contact', 'Contact information'],
  ['emergencyContact', 'Emergency & Quick Contact'],
  ['socialLinks', 'Social media'],
  ['headerFooter', 'Header & Footer'],
  ['metadata', 'SEO defaults'],
];

function Field({ label, value, onChange, multiline = false, maxLength = 180, required = true, type = "text", placeholder = '' }) {
  const props = {
    value: value || '',
    onChange: event => onChange(event.target.value),
    maxLength,
    required,
    placeholder,
  };
  return (
    <label className="adm-settings-field">
      <span>{label}</span>
      {multiline ? <textarea {...props} rows={4} /> : <input {...props} type={type} />}
    </label>
  );
}

function ImageField({ label, current, file, onSelect, onClear, onCancel, clearLabel = "Remove" }) {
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
    <div className="adm-settings-image-field">
      <strong>{label}</strong>
      <div className="adm-settings-image-preview">
        {src && failedSrc !== src ? (
          <img src={src} alt={label} onError={() => setFailedSrc(src)} />
        ) : <ImageIcon size={42} strokeWidth={1.4} aria-hidden="true" />}
      </div>
      <div className="adm-settings-image-actions">
        <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={select} hidden />
        <button type="button" className="adm-settings-secondary" onClick={() => inputRef.current?.click()}>
          <Upload size={17} /> {current || file ? 'Replace image' : 'Upload image'}
        </button>
        {file && <button type="button" className="adm-settings-secondary" onClick={onCancel}><X size={17} /> Cancel selection</button>}
        {(current || file) && <button type="button" className="adm-settings-secondary" onClick={onClear}><Trash2 size={17} /> {clearLabel}</button>}
      </div>
      <p className="adm-settings-hint">{file ? file.name : 'JPEG, PNG or WebP · Up to 5 MB'}</p>
      {error && <p className="adm-settings-error" role="alert">{error}</p>}
    </div>
  );
}

function SocialLinkRow({ link, index, count, onChange, onMove, onDelete }) {
  const Icon = socialPlatformIcon(link.platform);
  return (
    <div className="adm-social-link-row">
      <span className="adm-social-link-icon" aria-hidden="true">
        {createElement(Icon, { size: 22 })}
      </span>
      <div className="adm-social-link-fields">
        <label className="adm-settings-field">
          <span>Platform</span>
          <select
            value={link.platform}
            onChange={event => onChange(index, 'platform', event.target.value)}
          >
            {socialPlatformOptions.map(option => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </label>
        {link.platform === 'other' && (
          <label className="adm-settings-field">
            <span>Custom platform name</span>
            <input
              value={link.label}
              onChange={event => onChange(index, 'label', event.target.value)}
              maxLength={80}
              required
            />
          </label>
        )}
      </div>
      <label className="adm-settings-field adm-social-link-url">
        <span>Profile URL</span>
        <input
          type="url"
          value={link.url}
          onChange={event => onChange(index, 'url', event.target.value)}
          maxLength={500}
          placeholder="https://"
          required
        />
      </label>
      <div className="adm-social-link-actions">
        <button
          type="button"
          className="adm-settings-icon-button"
          aria-label={`Move ${link.label || 'social link'} up`}
          disabled={index === 0}
          onClick={() => onMove(index, -1)}
        >
          <ArrowUp size={18} />
        </button>
        <button
          type="button"
          className="adm-settings-icon-button"
          aria-label={`Move ${link.label || 'social link'} down`}
          disabled={index === count - 1}
          onClick={() => onMove(index, 1)}
        >
          <ArrowDown size={18} />
        </button>
        <button
          type="button"
          className="adm-settings-icon-button adm-settings-delete"
          aria-label={`Delete ${link.label || 'social link'}`}
          onClick={() => onDelete(index)}
        >
          <Trash2 size={18} />
        </button>
      </div>
    </div>
  );
}

export default function SiteSettings() {
  const { applySettings } = useSettings();
  const [content, setContent] = useState(null);
  const [files, setFiles] = useState({});
  const [tab, setTab] = useState('branding');
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [attempt, setAttempt] = useState(0);
  const busy = useRef(false);
  useAdminNavigationGuard(dirty, saving);

  useEffect(() => {
    const controller = new AbortController();
    getAdminSettings(controller.signal).then(data => {
      setContent(data);
      setFiles({});
      setDirty(false);
      setError('');
    }).catch(error => {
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

  function change(path, value) {
    setContent(previous => {
      const next = structuredClone(previous);
      const parent = path.slice(0, -1).reduce((object, key) => object[key], next);
      parent[path.at(-1)] = value;
      return next;
    });
    setDirty(true);
    setSuccess('');
  }

  function field(path, label, options = {}) {
    const value = path.reduce((object, key) => object[key], content);
    return <Field label={label} value={value} onChange={value => change(path, value)} {...options} />;
  }

  function discardFile(slot) {
    setFiles(previous => {
      const next = { ...previous };
      delete next[slot];
      return next;
    });
  }

  function imageField(path, label, slot) {
    return (
      <ImageField
        label={label}
        clearLabel={slot === "logo" ? "Restore default" : "Remove"}
        current={path.reduce((object, key) => object[key], content)}
        file={files[slot]}
        onSelect={file => {
          setFiles(previous => ({ ...previous, [slot]: file }));
          setDirty(true);
          setSuccess('');
        }}
        onCancel={() => discardFile(slot)}
        onClear={() => {
          discardFile(slot);
          change(path, '');
        }}
      />
    );
  }

  async function save(event) {
    event.preventDefault();
    if (!content || busy.current) return;
    busy.current = true;
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const saved = await updateSettings(content, files);
      setContent(saved);
      applySettings(saved);
      setFiles({});
      setDirty(false);
      setSuccess('Settings saved. Shared website information has been updated.');
    } catch (error) {
      setError(error.message);
    } finally {
      setSaving(false);
      busy.current = false;
    }
  }

  function reload() {
    setContent(null);
    setError('');
    setSuccess('');
    setAttempt(value => value + 1);
  }

  function changeSocialLinks(links) {
    change(['socialLinks'], links.map((link, order) => ({ ...link, order })));
  }

  function updateSocialLink(index, key, value) {
    const links = [...content.socialLinks].sort((a, b) => a.order - b.order);
    if (key === 'platform') {
      const option = socialPlatformOptions.find(item => item.value === value);
      links[index] = {
        ...links[index],
        platform: value,
        label: value === 'other' ? '' : option.label,
      };
    } else {
      links[index] = { ...links[index], [key]: value };
    }
    changeSocialLinks(links);
  }

  function moveSocialLink(index, offset) {
    const links = [...content.socialLinks].sort((a, b) => a.order - b.order);
    const destination = index + offset;
    if (destination < 0 || destination >= links.length) return;
    [links[index], links[destination]] = [links[destination], links[index]];
    changeSocialLinks(links);
  }

  function addSocialLink() {
    const links = [...content.socialLinks].sort((a, b) => a.order - b.order);
    changeSocialLinks([
      ...links,
      { platform: 'facebook', label: 'Facebook', url: '', order: links.length },
    ]);
  }

  function deleteSocialLink(index) {
    const links = [...content.socialLinks].sort((a, b) => a.order - b.order);
    links.splice(index, 1);
    changeSocialLinks(links);
  }

  function renderSection() {
    switch (tab) {
      case 'branding':
        return (
          <div className="adm-settings-editor-grid">
            <div className="adm-settings-fields">
              {field(['branding', 'name'], 'Organisation name', { maxLength: 80 })}
              {field(['branding', 'tagline'], 'Tagline', { maxLength: 100 })}
              {field(['branding', 'logoAlt'], 'Logo alternative text', { maxLength: 200 })}
            </div>
            <div className="adm-settings-fields">
              {imageField(['branding', 'logo'], 'Organisation logo', 'logo')}
              <p className="adm-settings-hint">The original logo is used if no custom logo is selected.</p>
            </div>
          </div>
        );
      case 'contact':
        return (
          <div className="adm-settings-editor-grid">
            <div className="adm-settings-fields">
              {field(['contact', 'phone'], 'Phone number (include country code)', { maxLength: 30, type: 'tel' })}
              {field(['contact', 'email'], 'Public email address', { maxLength: 254, type: 'email' })}
              {field(['contact', 'city'], 'City', { maxLength: 80 })}
            </div>
            <div className="adm-settings-fields">
              {field(['contact', 'state'], 'State', { maxLength: 80 })}
              {field(['contact', 'country'], 'Country', { maxLength: 80 })}
              {field(['contact', 'postalCode'], 'Postal code', { maxLength: 20, required: false })}
            </div>
          </div>
        );
      case 'emergencyContact':
        return (
          <div className="adm-settings-fields">
            <section className="adm-settings-subcard">
              <h3>Emergency call button</h3>
              <p className="adm-settings-hint">The homepage and floating buttons share this emergency phone number.</p>
              <label className="adm-settings-check">
                <input
                  type="checkbox"
                  checked={content.emergencyContact.enabled}
                  onChange={event => change(['emergencyContact', 'enabled'], event.target.checked)}
                />
                Show the homepage emergency call button
              </label>
              <label className="adm-settings-check">
                <input type="checkbox" checked={content.emergencyContact.floatingEnabled} onChange={event => change(['emergencyContact', 'floatingEnabled'], event.target.checked)} />
                Show the floating emergency button
              </label>
              {field(['emergencyContact', 'phone'], 'Emergency phone number', {
                maxLength: 30,
                required: false,
                type: 'tel',
                placeholder: '+91 98765 43210',
              })}
              <p className="adm-settings-hint">Enter 7–15 digits, optionally with a leading +, spaces, parentheses or hyphens.</p>
              {field(['emergencyContact', 'buttonLabel'], 'Button label', { maxLength: 40 })}
              {field(['emergencyContact', 'supportingText'], 'Supporting text', { multiline: true, maxLength: 200 })}
            </section>
            <section className="adm-settings-subcard">
              <h3>WhatsApp</h3>
              <label className="adm-settings-check">
                <input type="checkbox" checked={content.whatsappContact.enabled} onChange={event => change(['whatsappContact', 'enabled'], event.target.checked)} />
                Show the floating WhatsApp button
              </label>
              {field(['whatsappContact', 'phone'], 'WhatsApp phone number (include country code)', { type: 'tel', maxLength: 30, required: false, placeholder: '+91 98765 43210' })}
              <p className="adm-settings-hint">Use the full international number, including country code. Leave blank to hide the button.</p>
              {field(['whatsappContact', 'message'], 'Default WhatsApp message', { multiline: true, maxLength: 500, required: false })}
            </section>
          </div>
        );
      case 'socialLinks': {
        const links = [...content.socialLinks].sort((a, b) => a.order - b.order);
        return (
          <div className="adm-settings-fields">
            <p>Add the social profiles you want to show on the public website.</p>
            {links.length > 0 && (
              <div className="adm-social-link-list">
                {links.map((link, index) => (
                  <SocialLinkRow
                    key={index}
                    link={link}
                    index={index}
                    count={links.length}
                    onChange={updateSocialLink}
                    onMove={moveSocialLink}
                    onDelete={deleteSocialLink}
                  />
                ))}
              </div>
            )}
            <button type="button" className="adm-settings-secondary" onClick={addSocialLink}>
              Add Social Link
            </button>
          </div>
        );
      }
      case 'headerFooter':
        return (
          <div className="adm-settings-fields">
            <section className="adm-settings-subcard">
              <h3>Header mission statement</h3>
              {field(['navbar', 'missionLabel'], 'Mission label', { maxLength: 80 })}
              {field(['navbar', 'missionLineOne'], 'First line', { maxLength: 120 })}
              {field(['navbar', 'missionLineTwo'], 'Second line', { maxLength: 120 })}
            </section>
            <section className="adm-settings-subcard">
              <h3>Footer</h3>
              {field(['footer', 'description'], 'Organisation description', { multiline: true, maxLength: 500 })}
              {field(['footer', 'cta', 'eyebrow'], 'Donation section label', { maxLength: 80 })}
              {field(['footer', 'cta', 'heading'], 'Donation heading', { maxLength: 150 })}
              {field(['footer', 'cta', 'description'], 'Donation description', { multiline: true, maxLength: 500 })}
              {field(['footer', 'cta', 'buttonText'], 'Donation button text', { maxLength: 80 })}
            </section>
          </div>
        );
      case 'metadata':
        return (
          <div className="adm-settings-fields">
            {field(['metadata', 'title'], 'Default page title', { maxLength: 120 })}
            {field(['metadata', 'description'], 'Default meta description', { multiline: true, maxLength: 320 })}
            {imageField(['metadata', 'ogImage'], 'Default social sharing image', 'ogImage')}
            <p className="adm-settings-hint">Individual page metadata overrides these defaults when available.</p>
          </div>
        );
      default: return null;
    }
  }

  return (
    <div className="adm-settings">
      <header className="adm-settings-heading">
        <div>
          <span className="adm-settings-kicker">SETTINGS / WEBSITE</span>
          <h1>Site Settings</h1>
          <p>Manage shared branding, contact information and website-wide defaults.</p>
        </div>
        <Link className="adm-settings-secondary" to="/" target="_blank" rel="noopener noreferrer">View website <ArrowUpRight size={18} /></Link>
      </header>
      {!content ? (
        <div className="adm-settings-panel">
          {error ? (
            <><p role="alert" className="adm-settings-error">{error}</p><button className="adm-settings-secondary" type="button" onClick={reload}>Try again</button></>
          ) : <p role="status">Loading site settings…</p>}
        </div>
      ) : (
        <form onSubmit={save} className="adm-settings-form">
          <nav className="adm-settings-tabs" aria-label="Site settings sections">
            {tabs.map(([key, label]) => (
              <button key={key} type="button" disabled={saving} aria-pressed={tab === key} className={`adm-settings-tab${tab === key ? ' adm-settings-tab--active' : ''}`} onClick={() => setTab(key)}>{label}</button>
            ))}
          </nav>
          <section className="adm-settings-panel" aria-labelledby="adm-settings-section-title">
            <div className="adm-settings-panel-head">
              <h2 id="adm-settings-section-title">{tabs.find(([key]) => key === tab)?.[1]}</h2>
              <span>{dirty ? 'Unsaved changes' : 'Up to date'}</span>
            </div>
            <fieldset disabled={saving} className="adm-settings-fieldset">{renderSection()}</fieldset>
          </section>
          <div className="adm-settings-savebar">
            <div className="adm-settings-save-status">
              {error ? <p role="alert" className="adm-settings-error">{error}</p> : success ? <p role="status" className="adm-settings-success">{success}</p> : <p>{dirty ? 'Unsaved changes' : 'All changes saved'}</p>}
              {content.updatedAt && <span className="adm-settings-hint">Last saved: {new Date(content.updatedAt).toLocaleString()}</span>}
            </div>
            <div className="adm-settings-save-actions">
              <button className="adm-settings-secondary" type="button" disabled={!dirty || saving} onClick={() => {
                if (window.confirm('Discard unsaved changes?')) reload();
              }}>Discard changes</button>
              <button className="adm-settings-primary" type="submit" disabled={!dirty || saving}><Save size={19} /> {saving ? 'Saving…' : 'Save changes'}</button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
