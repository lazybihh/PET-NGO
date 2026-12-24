import { useAdminNavigationGuard } from './AdminLayout';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, ArrowUp, ArrowDown, Image as ImageIcon, Plus, Save, Trash2, Upload, X } from 'lucide-react';
import { getAdminHumanWelfare, updateHumanWelfare } from '../../services/humanWelfareService';
import { imageUrl } from '../../services/api';
import { getAdminMedia } from '../../services/mediaService';
import './HumanWelfare.css';

const tabs = [
  ['banner', 'Banner'],
  ['introduction', 'Introduction'],
  ['assistance', 'Support Areas'],
  ['request', 'Request Assistance'],
  ['related', 'Community Activities'],
  ['giving', 'Ways to Contribute'],
  ['photographs', 'Photographs'],
  ['faq', 'FAQs'],
  ['metadata', 'SEO']
];
const sectionPaths = {
  banner: [['banner']],
  introduction: [['introduction']],
  assistance: [['assistance']],
  request: [['request']],
  related: [['related']],
  giving: [['giving']],
  photographs: [['photographs']],
  faq: [['faq']],
  metadata: [['metadata']]
};
const photoLabels = {
  photo1: 'Introduction',
  photo2: 'Food assistance',
  photo3: 'Essential supplies',
  photo4: 'Community support'
};
const fieldLabels = {
  "sectionLabel": "Section label",
  "heading": "Heading",
  "heading2": "Heading (second line)",
  "highlightedText": "Highlighted heading text",
  "description": "Description",
  "description2": "Second paragraph",
  "buttonText": "Button text",
  "buttonText2": "Second button text",
  "cardButtonText": "Card link text",
  "caption": "Photograph caption",
  "text": "Description",
  "title": "Title",
  "alt": "Image description",
  "question": "Question",
  "answer": "Answer",
  "safetyText": "Safety guidance"
};

function fieldLimit(path) {
  const key = path.at(-1);
  if (path[0] === 'metadata') return key === 'title' ? 120 : 320;
  if (key === 'alt' || key === 'question') return 250;
  if (['text', 'answer', 'safetyText', 'description', 'description2'].includes(key)) return 3000;
  return 180;
}

function Field({ label, value, onChange, maxLength, multiline, required }) {
  const props = {
    value,
    maxLength,
    required,
    onChange: event => onChange(event.target.value)
  };
  return (
    <label className="adm-human-welfare-field">
      <span>
        {label}
      </span>
      {multiline ? <textarea {...props} rows={4} /> : <input type="text" {...props} />}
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
    <div className="adm-human-welfare-image-field">
      <strong>
        {label}
      </strong>
      <div className="adm-human-welfare-image-preview">
        {src && failedSrc !== src
          ? (
            <img src={src} alt={label} onError={() => setFailedSrc(src)} />
          )
          : <ImageIcon size={42} strokeWidth={1.4} aria-hidden="true" />}
      </div>
      <div className="adm-human-welfare-image-actions">
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={select}
          hidden
        />
        <button type="button" className="adm-human-welfare-secondary" onClick={() => inputRef.current?.click()}>
          <Upload size={17} />
          {current || file ? 'Replace image' : 'Upload image'}
        </button>
        {file && <button type="button" className="adm-human-welfare-secondary" onClick={onCancel}><X size={17} /> Cancel selection</button>}
        {onClear && (current || file) && <button type="button" className="adm-human-welfare-secondary" onClick={onClear}>
          <Trash2 size={17} />
          {clearLabel}
        </button>}
      </div>
      <p className="adm-human-welfare-hint">
        {file ? file.name : 'JPEG, PNG or WebP · Up to 5 MB'}
      </p>
      {error && <p className="adm-human-welfare-error" role="alert">
        {error}
      </p>}
    </div>
  );
}


export default function HumanWelfare() {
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
  const [mediaRecords, setMediaRecords] = useState([]);
  const [mediaStatus, setMediaStatus] = useState('loading');
  const [mediaAttempt, setMediaAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    getAdminMedia('activities', controller.signal).then(result => {
      if (controller.signal.aborted) return;
      setMediaRecords(result.records.map(record => ({
        ...record,
        category: result.categories.find(category => category.id === record.categoryId)?.label || 'Other'
      })));
      setMediaStatus('ready');
    }).catch(() => {
      if (!controller.signal.aborted) setMediaStatus('error');
    });
    return () => controller.abort();
  }, [mediaAttempt]);

  useEffect(() => {
    const controller = new AbortController();
    getAdminHumanWelfare(controller.signal).then(data => {
      if (controller.signal.aborted) return;
      if (!Array.isArray(data.introduction?.highlights) || data.introduction.highlights.length !== 3 || typeof data.introduction.highlightedText !== 'string' || !Array.isArray(data.giving?.linkDescriptions) || data.giving.linkDescriptions.length !== 3 || typeof data.giving.fundButtonText !== 'string') {
        throw new Error('The backend is returning an older page schema. Apply the matching server update and restart the backend, then try again.');
      }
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

  function get(path) {
    return path.reduce((object, key) => object[key], content);
  }

  function field(path, label) {
    const key = path.at(-1);
    const limit = fieldLimit(path);
    return <Field
      key={path.join('.')}
      label={label || fieldLabels[key] || String(key)}
      value={get(path)}
      maxLength={limit}
      multiline={limit > 250}
      required={!(path[0] === 'banner' && key === 'alt') && !(path[0] === 'introduction' && key === 'highlightedText')}
      onChange={value => change(path, value)}
    />;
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
        current={get(path)}
        file={files[slot]}
        onSelect={file => {
          setFiles(previous => ({ ...previous, [slot]: file }));
          setDirty(true);
          setSuccess('');
        }}
        onCancel={() => discardFile(slot)}
        onClear={slot === 'ogImage' ? () => {
          discardFile(slot);
          change(path, '');
        } : null}
      />
    );
  }

  function fields(section, keys) {
    return keys.map(key => field([section, key]));
  }

  function rows(path, label) {
    return get(path).map((item, index) => (
      <section className="adm-human-welfare-subcard" key={index}>
        <h3>{label} {index + 1}</h3>
        {field([...path, index, 'title'])}
        {field([...path, index, 'text'])}
      </section>
    ));
  }

  function moveFaq(index, delta) {
    const items = [...content.faq.items];
    const target = index + delta;
    if (target < 0 || target >= items.length) return;
    [items[index], items[target]] = [items[target], items[index]];
    change(['faq', 'items'], items);
  }

  function renderRelatedSelection() {
    const selected = content.related.recordIds || [];
    return (
      <div className="adm-human-welfare-fields">
        <p className="adm-human-welfare-hint">Choose up to two activities to display, in order. Category changes do not affect these selections. Only published records visible on the website will appear.</p>
        {mediaStatus === 'error' && (
          <div role="alert">
            Unable to load the media list. Existing selections are preserved.
            <button type="button" className="adm-human-welfare-secondary" onClick={() => {
              setMediaStatus('loading');
              setMediaAttempt(value => value + 1);
            }}>Retry</button>
          </div>
        )}
        {[0, 1].map(index => {
          const current = selected[index] || '';
          return (
            <label className="adm-human-welfare-field" key={index}>
              <span>Related activity {index + 1}</span>
              <select
                value={current}
                disabled={mediaStatus !== 'ready'}
                onChange={event => {
                  const next = [...selected];
                  next[index] = event.target.value;
                  change(['related', 'recordIds'], next.filter(Boolean));
                }}
              >
                <option value="">None</option>
                {current && !mediaRecords.some(record => record.id === current) && (
                  <option value={current}>{mediaStatus === 'loading' ? 'Loading current selection…' : 'Unavailable record'}</option>
                )}
                {mediaRecords.map(record => (
                  <option key={record.id} value={record.id} disabled={selected.includes(record.id) && record.id !== current}>
                    {record.title} · {record.category}{!record.published ? ' · Draft' : ''}{record.sample ? ' · Example' : ''}
                  </option>
                ))}
              </select>
            </label>
          );
        })}
      </div>
    );
  }

  function renderPhotographs(keys) {
    return (
      <div className="adm-human-welfare-fields">
        {keys.map(key => (
          <section className="adm-human-welfare-subcard" key={key}>
            <h3>{photoLabels[key]}</h3>
            <div className="adm-human-welfare-editor-grid">
              {imageField(['photographs', key, 'src'], `${photoLabels[key]} photograph`, key)}
              <div className="adm-human-welfare-fields">
                {field(['photographs', key, 'alt'])}
                {field(['photographs', key, 'caption'], 'Photo viewer caption')}
              </div>
            </div>
          </section>
        ))}
      </div>
    );
  }

  function renderSection() {
    if (tab === 'banner') return (
      <div className="adm-human-welfare-fields">
        {imageField(['banner', 'image'], 'Banner photograph', 'banner')}
        {field(['banner', 'alt'])}
      </div>
    );
    if (tab === 'introduction') return (
      <div className="adm-human-welfare-fields">
        {fields('introduction', ['sectionLabel', 'heading', 'highlightedText', 'description', 'buttonText', 'caption'])}
        <section className="adm-human-welfare-subcard">
          <h3>Highlights</h3>
          {content.introduction.highlights.map((_, i) => field(['introduction', 'highlights', i], `Highlight ${i + 1}`))}
        </section>
      </div>
    );
    if (tab === 'assistance') return (
      <div className="adm-human-welfare-fields">
        {fields('assistance', ['sectionLabel', 'heading'])}
        {rows(['assistance', 'cards'], 'Support card')}
      </div>
    );
    if (tab === 'request') return (
      <div className="adm-human-welfare-fields">
        {fields('request', ['sectionLabel', 'heading', 'description', 'buttonText'])}
        {rows(['request', 'steps'], 'Step')}
      </div>
    );
    if (tab === 'giving') return (
      <div className="adm-human-welfare-fields">
        {fields('giving', ['sectionLabel', 'heading'])}
        {[
          ['Volunteer', 'buttonText2'],
          ['Donate supplies', 'buttonText'],
          ['Donate funds', 'fundButtonText']
        ].map(([label, key], i) => (
          <section className="adm-human-welfare-subcard" key={key}>
            <h3>{label}</h3>
            {field(['giving', key], 'Link label')}
            {field(['giving', 'linkDescriptions', i], 'Link description')}
          </section>
        ))}
      </div>
    );
    if (tab === 'related') return (
      <div className="adm-human-welfare-fields">
        {fields('related', ['sectionLabel', 'heading', 'buttonText', 'cardButtonText'])}
        {renderRelatedSelection()}
      </div>
    );
    if (tab === 'photographs') return renderPhotographs(Object.keys(photoLabels));
    if (tab === 'metadata') return (
      <div className="adm-human-welfare-fields">
        {field(['metadata', 'title'], 'Page title')}
        {field(['metadata', 'description'], 'Meta description')}
        {imageField(['metadata', 'ogImage'], 'Social sharing image', 'ogImage')}
      </div>
    );
    if (tab === 'faq') return (
      <div className="adm-human-welfare-fields">
        {field(['faq', 'heading'])}
        <div className="adm-human-welfare-row">
          <h3>Questions ({content.faq.items.length})</h3>
          <button
            type="button"
            className="adm-human-welfare-secondary"
            disabled={content.faq.items.length >= 30}
            onClick={() => change(['faq', 'items'], [
              ...content.faq.items,
              { question: '', answer: '' }
            ])}
          ><Plus size={19} /> Add question</button>
        </div>
        <p className="adm-human-welfare-hint">Use <code>
          {"{{phone}}"}
        </code> and <code>
            {"{{organisation}}"}
          </code> to insert the current contact number and organisation name.</p>
        {content.faq.items.length === 0 && <div className="adm-human-welfare-empty">No questions added.</div>}
        {content.faq.items.map((item, index) => (
          <section className="adm-human-welfare-subcard" key={index}>
            <div className="adm-human-welfare-row">
              <h3>Question {index + 1}</h3>
              <div className="adm-human-welfare-member-actions">
                <button
                  type="button"
                  className="adm-human-welfare-icon-button"
                  aria-label={`Move question ${index + 1} up`}
                  disabled={index === 0}
                  onClick={() => moveFaq(index, -1)}
                >
                  <ArrowUp size={18} />
                </button>
                <button
                  type="button"
                  className="adm-human-welfare-icon-button"
                  aria-label={`Move question ${index + 1} down`}
                  disabled={index === content.faq.items.length - 1}
                  onClick={() => moveFaq(index, 1)}
                >
                  <ArrowDown size={18} />
                </button>
                <button
                  type="button"
                  className="adm-human-welfare-icon-button adm-human-welfare-delete"
                  aria-label={`Remove question ${index + 1}`}
                  onClick={() => change(['faq', 'items'], content.faq.items.filter((_, i) => i !== index))}
                >
                  <Trash2 size={18} />
                </button>
              </div>
            </div>
            {field(['faq', 'items', index, 'question'])}
            {field(['faq', 'items', index, 'answer'])}
          </section>
        ))}
      </div>
    );
    return null;
  }

  async function save(event) {
    event.preventDefault();
    if (!content || busy.current) return;
    // Validate the complete draft, including sections outside the active tab.
    function invalid(value, path = []) {
      if (typeof value === 'string') {
        if (['image', 'src', 'ogImage'].includes(path.at(-1))) return false;
        if (path[0] === 'banner' && path.at(-1) === 'alt') return value.length > 250;
        if (path[0] === 'introduction' && path.at(-1) === 'highlightedText') return value.length > 180;
        return !value.trim() || value.length > fieldLimit(path);
      }
      if (value && typeof value === 'object') return Object.entries(value).some(([key, item]) => invalid(item, [...path, key]));
      return false;
    }
    const badTab = tabs.find(([key]) => sectionPaths[key].some(path => {
      const value = path.reduce((object, part) => object[part], content);
      return invalid(value, path);
    }));
    if (badTab) {
      setTab(badTab[0]);
      setError(`Check the required fields in ${badTab[1]}.`);
      setSuccess('');
      return;
    }
    busy.current = true;
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const saved = await updateHumanWelfare(content, files);
      setContent(saved);
      setFiles({});
      setDirty(false);
      setSuccess('Changes saved.');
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

  return (
    <div className="adm-human-welfare">
      <header className="adm-human-welfare-heading">
        <div>
          <span className="adm-human-welfare-kicker">OUR WORK / HUMAN WELFARE</span>
          <h1>Human Welfare</h1>
          <p>Manage page content, photographs, related activities and frequently asked questions.</p>
        </div>
        <Link
          className="adm-human-welfare-secondary"
          to="/human-welfare"
          target="_blank"
          rel="noopener noreferrer"
        >View page <ArrowUpRight size={18} /></Link>
      </header>
      {!content
        ? (
          <div className="adm-human-welfare-panel">
            {error
              ? <>
                <p role="alert" className="adm-human-welfare-error">
                  {error}
                </p>
                <button className="adm-human-welfare-secondary" type="button" onClick={reload}>Try again</button>
              </>
              : <p role="status">Loading page content…</p>}
          </div>
        )
        : (
          <form onSubmit={save} className="adm-human-welfare-form" noValidate>
            <nav className="adm-human-welfare-tabs" aria-label="Page sections">
              {tabs.map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  disabled={saving}
                  aria-pressed={tab === key}
                  className={tab === key ? 'adm-human-welfare-tab adm-human-welfare-tab--active' : 'adm-human-welfare-tab'}
                  onClick={() => setTab(key)}
                >
                  {label}
                </button>
              ))}
            </nav>
            <section className="adm-human-welfare-panel" aria-labelledby="adm-human-welfare-section-title">
              <div className="adm-human-welfare-panel-head">
                <h2 id="adm-human-welfare-section-title">
                  {tabs.find(([key]) => key === tab)?.[1]}
                </h2>
                <span>
                  {dirty ? 'Unsaved changes' : 'Up to date'}
                </span>
              </div>
              <fieldset disabled={saving} className="adm-human-welfare-fieldset">
                {renderSection()}
              </fieldset>
            </section>
            <div className="adm-human-welfare-savebar">
              <div>
                {success && <p className="adm-human-welfare-success" role="status">
                  {success}
                </p>}
                {error && <p className="adm-human-welfare-error" role="alert">
                  {error}
                </p>}
                {!success && !error && <p>
                  {dirty ? 'Unsaved changes' : 'All changes saved'}
                </p>}
                {content.updatedAt && <span className="adm-human-welfare-hint">Last saved: {new Date(content.updatedAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}</span>}
              </div>
              <div className="adm-human-welfare-save-actions">
                <button
                  type="button"
                  className="adm-human-welfare-secondary"
                  disabled={!dirty || saving}
                  onClick={() => {
                    if (window.confirm('Discard unsaved changes?')) reload();
                  }}
                >Discard changes</button>
                <button type="submit" className="adm-human-welfare-primary" disabled={!dirty || saving}>
                  <Save size={19} />
                  {saving ? 'Saving…' : 'Save changes'}
                </button>
              </div>
            </div>
          </form>
        )}
    </div>
  );
}
