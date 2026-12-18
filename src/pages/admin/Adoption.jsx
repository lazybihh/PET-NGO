import { useAdminNavigationGuard } from './AdminLayout';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowDown, ArrowUp, ArrowUpRight, Image as ImageIcon, Plus, Save, Trash2, Upload } from 'lucide-react';
import { adoptionImage, archiveAnimal, getAdminAdoption, getAdminAnimals, getAdminAnimal, saveAnimal, updateAdoption } from '../../services/adoptionService';
import './Adoption.css';

const statusLabels = {
  available: 'Available',
  pending: 'Adoption pending',
  adopted: 'Adopted',
  draft: 'Draft',
  archived: 'Archived',
  sample: 'Example profiles'
};
const emptyAnimal = () => ({
  name: '',
  species: 'Dog',
  age: 'Young',
  gender: 'Male',
  breed: '',
  summary: '',
  description: '',
  careRequirements: '',
  health: {
    vaccination: '',
    sterilisation: '',
    deworming: '',
    medicalNeeds: ''
  },
  compatibility: { dogs: 'Not assessed', cats: 'Not assessed', children: 'Not assessed' },
  specialCare: null,
  images: [],
  published: false,
  featured: false
});
const animalKeys = Object.keys(emptyAnimal());
const pageKeys = ['banner', 'introduction', 'listing', 'process', 'faq', 'metadata', 'revision'];
const pageTabs = [
  ['banner', 'Banner'],
  ['introduction', 'Introduction'],
  ['listing', 'Listing'],
  ['process', 'Adoption process'],
  ['faq', 'FAQs'],
  ['metadata', 'SEO']
];
const labelFor = key => ({
  eyebrow: 'Section label',
  highlightedText: 'Highlighted text',
  ogImage: 'Social sharing image',
  medicalNeeds: 'Medical needs',
  careRequirements: 'Care requirements',
  summary: 'Short description',
  age: 'Age group'
})[key] || key.replace(/([A-Z])/g, ' $1').replace(/^./, c => c.toUpperCase());

function Field({ label, value, onChange, options, multiline, required = false, maxLength = 180 }) {
  return (
    <label className="adm-adoption-field">
      <span>
        {label}
      </span>
      {options
        ? <select value={value ?? ''} onChange={e => onChange(e.target.value)} required={required}>
          {options.map(option => <option key={option} value={option}>
            {option}
          </option>)}
        </select>
        : multiline
          ? <textarea
            rows={4}
            value={value ?? ''}
            onChange={e => onChange(e.target.value)}
            maxLength={maxLength}
            required={required}
          />
          : <input
            value={value ?? ''}
            onChange={e => onChange(e.target.value)}
            maxLength={maxLength}
            required={required}
          />}
    </label>
  );
}

function Photograph({ label, url, file, onSelect, onRemove }) {
  const [preview, setPreview] = useState('');
  const [failed, setFailed] = useState('');
  const [error, setError] = useState('');
  const input = useRef(null);
  useEffect(() => {
    if (!file) {
      setPreview('');
      return;
    }
    const objectUrl = URL.createObjectURL(file);
    setPreview(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);
  const source = file ? preview : adoptionImage(url, true);
  function select(e) {
    const chosen = e.target.files?.[0];
    e.target.value = '';
    if (!chosen) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(chosen.type) || chosen.size > 5 * 1024 * 1024) {
      setError('Choose a JPEG, PNG or WebP photograph up to 5 MB.');
      return;
    }
    setError('');
    onSelect(chosen);
  }
  return (
    <div className="adm-adoption-photo">
      <strong>
        {label}
      </strong>
      <div className="adm-adoption-image">
        {source && source !== failed
          ? <img src={source} alt={label} onError={() => setFailed(source)} />
          : <ImageIcon size={36} aria-hidden="true" />}
      </div>
      <div className="adm-adoption-actions">
        <input
          ref={input}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={select}
          hidden
        />
        <button type="button" onClick={() => input.current?.click()}>
          <Upload size={18} />
          {source ? 'Replace' : 'Upload'}
        </button>
        {onRemove && <button type="button" onClick={onRemove}><Trash2 size={18} />Remove</button>}
      </div>
      {error && <p role="alert" className="adm-adoption-error">
        {error}
      </p>}
    </div>
  );
}

function SaveBar({ dirty, busy, onDiscard, onSave }) {
  return (
    <div className="adm-adoption-savebar">
      <span>
        {dirty ? 'Unsaved changes' : 'All changes saved'}
      </span>
      <div className="adm-adoption-actions">
        <button type="button" disabled={busy || !dirty} onClick={onDiscard}>Discard</button>
        <button
          type="submit"
          className="adm-adoption-primary"
          disabled={busy || !dirty}
          onClick={onSave}
        >
          <Save size={18} />
          {busy ? 'Saving…' : 'Save changes'}
        </button>
      </div>
    </div>
  );
}

function useUnsaved(dirty, busy) {
  useAdminNavigationGuard(dirty, busy);
  useEffect(() => {
    if (!dirty) return;
    function warn(e) {
      e.preventDefault();
      e.returnValue = '';
    }
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
}

function AnimalEditor({ initial, onClose, onSaved }) {
  const [draft, setDraft] = useState(() => ({ ...emptyAnimal(), ...initial }));
  const [photos, setPhotos] = useState(() => (initial.images || []).map(url => ({ key: crypto.randomUUID(), url, file: null })));
  const [tab, setTab] = useState('profile');
  const [dirty, setDirty] = useState(!initial.id);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);
  useUnsaved(dirty, busy);
  function change(key, value) {
    setDraft(old => ({ ...old, [key]: value }));
    setDirty(true);
  }
  function updatePhotos(next) {
    setPhotos(next);
    setDirty(true);
  }
  function move(i, delta) {
    const next = [...photos];
    [next[i], next[i + delta]] = [next[i + delta], next[i]];
    updatePhotos(next);
  }
  function close() {
    if (!dirty || window.confirm('Discard unsaved changes?')) onClose();
  }
  async function submit(e) {
    e?.preventDefault();
    if (lock.current) return;
    if (!draft.name.trim()) {
      setError('Enter the animal name.');
      setTab('profile');
      return;
    }
    if (photos.some(photo => !photo.url && !photo.file)) {
      setError('Upload a photograph or remove the empty slot.');
      setTab('photos');
      return;
    }
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      const body = Object.fromEntries(animalKeys.map(key => [key, draft[key]]));
      body.images = photos.map(photo => photo.url || '');
      if (initial.id) body.revision = initial.revision;
      const files = Object.fromEntries(photos.map((photo, i) => [`photo${i}`, photo.file]).filter(([, file]) => file));
      await saveAnimal(initial.id, body, files);
      setDirty(false);
      onSaved();
    } catch (err) {
      setError(err.message);
    }
    finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <form className="adm-adoption-editor" onSubmit={submit}>
      <div className="adm-adoption-heading">
        <div>
          <h2>
            {initial.id ? `Edit ${initial.name}` : 'Add animal'}
          </h2>
          <p>{initial.sample ? 'Example profile — not eligible for live applications.' : 'Manage the profile, care information and publication.'}</p>
        </div>
        <button type="button" onClick={close} disabled={busy}>Back to profiles</button>
      </div>
      <div className="adm-adoption-tabs" aria-label="Animal editor sections">
        {[
          ['profile', 'Profile'],
          ['care', 'Health & care'],
          ['photos', 'Photographs'],
          ['publish', 'Publication']
        ].map(([key, title]) => <button
          type="button"
          key={key}
          aria-pressed={tab === key}
          onClick={() => setTab(key)}
        >
          {title}
        </button>)}
      </div>
      {error && <p className="adm-adoption-error" role="alert">
        {error}
      </p>}
      <fieldset disabled={busy} className="adm-adoption-panel">
        {tab === 'profile' && <>
          <h3>Animal information</h3>
          <div className="adm-adoption-grid">
            <Field
              label="Name"
              value={draft.name}
              onChange={v => change('name', v)}
              maxLength={100}
              required
            />
            <Field
              label="Species"
              value={draft.species}
              onChange={v => change('species', v)}
              options={['Dog', 'Cat']}
            />
            <Field
              label="Age group"
              value={draft.age}
              onChange={v => change('age', v)}
              options={['Young', 'Adult', 'Senior']}
            />
            <Field
              label="Gender"
              value={draft.gender}
              onChange={v => change('gender', v)}
              options={['Male', 'Female']}
            />
            <Field
              label="Breed"
              value={draft.breed}
              onChange={v => change('breed', v)}
              maxLength={120}
            />
          </div>
          <Field
            label="Short description"
            value={draft.summary}
            onChange={v => change('summary', v)}
            multiline
            maxLength={300}
          />
          <Field
            label="Background and personality"
            value={draft.description}
            onChange={v => change('description', v)}
            multiline
            maxLength={6000}
          />
        </>}
        {tab === 'care' && <>
          <h3>Health and compatibility</h3>
          <div className="adm-adoption-grid">
            {Object.keys(emptyAnimal().health).map(key => <Field
              key={key}
              label={labelFor(key)}
              value={draft.health?.[key]}
              onChange={v => change('health', { ...draft.health, [key]: v })}
              maxLength={key === 'medicalNeeds' ? 1500 : 250}
            />)}
            {Object.keys(emptyAnimal().compatibility).map(key => <Field
              key={key}
              label={`Compatible with ${key}`}
              value={draft.compatibility?.[key]}
              onChange={v => change('compatibility', { ...draft.compatibility, [key]: v })}
              options={['Not assessed', 'Yes', 'No']}
            />)}
            <Field
              label="Special care"
              value={draft.specialCare == null ? 'Not assessed' : draft.specialCare ? 'Yes' : 'No'}
              options={['Not assessed', 'Yes', 'No']}
              onChange={v => change('specialCare', v === 'Not assessed' ? null : v === 'Yes')}
            />
          </div>
          <Field
            label="Care requirements"
            value={draft.careRequirements}
            onChange={v => change('careRequirements', v)}
            multiline
            maxLength={3000}
          />
        </>}
        {tab === 'photos' && <>
          <div className="adm-adoption-heading">
            <h3>Animal photographs ({photos.length}/5)</h3>
            <button
              type="button"
              disabled={photos.length >= 5}
              onClick={() => updatePhotos([
                ...photos,
                { key: crypto.randomUUID(), url: '', file: null }
              ])}
            ><Plus size={18} />Add photograph</button>
          </div>
          <p>The first photograph is the cover image. Reorder photographs to change the gallery.</p>
          <div className="adm-adoption-grid">
            {photos.map((photo, i) => <div className="adm-adoption-photo-card" key={photo.key}>
              <Photograph
                label={i === 0 ? 'Cover photograph' : `Photograph ${i + 1}`}
                url={photo.url}
                file={photo.file}
                onSelect={file => updatePhotos(photos.map((p, index) => index === i ? { ...p, file } : p))}
                onRemove={() => updatePhotos(photos.filter((_, index) => index !== i))}
              />
              <div className="adm-adoption-actions">
                <button type="button" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp size={17} />Earlier</button>
                <button type="button" disabled={i === photos.length - 1} onClick={() => move(i, 1)}><ArrowDown size={17} />Later</button>
              </div>
            </div>)}
          </div>
        </>}
        {tab === 'publish' && <>
          <h3>Publication and availability</h3>
          <p>Adoption status: <strong>
            {initial.sample ? 'Example profile' : statusLabels[initial.status || 'available']}
          </strong>. Manage adoption decisions through Adoption Applications.</p>
          <label className="adm-adoption-check"><input type="checkbox" checked={draft.published} onChange={e => change('published', e.target.checked)} />Publish verified animal profile</label>
          <label className="adm-adoption-check"><input
            type="checkbox"
            checked={draft.featured && draft.published}
            disabled={!draft.published || initial.status === 'adopted'}
            onChange={e => change('featured', e.target.checked)}
          />Feature on the homepage</label>
          <p>Confirm all profile information and photographs before publishing. Unknown medical or compatibility details can remain unassessed.</p>
        </>}
      </fieldset>
      <SaveBar dirty={dirty} busy={busy} onDiscard={close} />
    </form>
  );
}

function PageEditor({ onDirty }) {
  const [data, setData] = useState(null);
  const [original, setOriginal] = useState(null);
  const [files, setFiles] = useState({});
  const [tab, setTab] = useState('banner');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [retry, setRetry] = useState(0);
  const dirty = JSON.stringify(data) !== JSON.stringify(original) || Object.values(files).some(Boolean);
  useUnsaved(dirty, busy);
  useEffect(() => {
    onDirty(dirty);
    return () => onDirty(false);
  }, [dirty, onDirty]);
  useEffect(() => {
    const controller = new AbortController();
    setError('');
    getAdminAdoption(controller.signal).then(value => {
      if (!controller.signal.aborted) {
        setData(value);
        setOriginal(value);
        setFiles({});
      }
    }).catch(err => {
      if (!controller.signal.aborted) setError(err.message);
    });
    return () => controller.abort();
  }, [retry]);
  function change(key, value) {
    setData(old => ({ ...old, [tab]: { ...old[tab], [key]: value } }));
    setNotice('');
  }
  function discard() {
    setData(original);
    setFiles({});
    setNotice('');
    setError('');
  }
  async function submit(e) {
    e.preventDefault();
    if (busy || !dirty) return;
    setBusy(true);
    setNotice('');
    setError('');
    try {
      const saved = await updateAdoption(Object.fromEntries(pageKeys.map(key => [key, data[key]])), files);
      setData(saved);
      setOriginal(saved);
      setFiles({});
      setNotice('Adoption page saved.');
    } catch (err) {
      setError(err.message);
    }
    finally {
      setBusy(false);
    }
  }
  if (!data) return (
    <div className="adm-adoption-panel">
      {error
        ? <>
          <p role="alert">
            {error}
          </p>
          <button onClick={() => setRetry(n => n + 1)}>Try again</button>
        </>
        : <p role="status">Loading page content…</p>}
    </div>
  );
  const section = data[tab];
  function field(key, maxLength, multiline = false) {
    return <Field
      key={key}
      label={labelFor(key)}
      value={section[key]}
      onChange={v => change(key, v)}
      maxLength={maxLength}
      multiline={multiline}
      required={key !== 'highlightedText'}
    />;
  }
  function image(key, slot) {
    return <Photograph
      label={labelFor(key)}
      url={section[key]}
      file={files[slot]}
      onSelect={file => setFiles(old => ({ ...old, [slot]: file }))}
      onRemove={key === 'ogImage'
        ? () => {
          change(key, '');
          setFiles(old => ({ ...old, [slot]: null }));
        }
        : undefined}
    />;
  }
  return (
    <form className="adm-adoption-editor" onSubmit={submit}>
      <div className="adm-adoption-tabs">
        {pageTabs.map(([key, title]) => <button
          type="button"
          key={key}
          aria-pressed={tab === key}
          onClick={() => setTab(key)}
        >
          {title}
        </button>)}
      </div>
      {error && <p className="adm-adoption-error" role="alert">
        {error}
      </p>}
      {notice && <p className="adm-adoption-success" role="status">
        {notice}
      </p>}
      <fieldset disabled={busy} className="adm-adoption-panel">
        <h3>
          {pageTabs.find(([key]) => key === tab)?.[1]}
        </h3>
        {tab === 'banner' && <>
          {image('image', 'banner')}
          {field('alt', 250)}
        </>}
        {['introduction', 'listing', 'process', 'faq'].includes(tab) && <div className="adm-adoption-grid">
          {field('eyebrow', 180)}
          {field('heading', 180)}
        </div>}
        {tab === 'introduction' && <>
          {field('highlightedText', 180)}
          {field('description', 3000, true)}
        </>}
        {tab === 'process' && <>
          {section.steps.map((step, i) => <div className="adm-adoption-item" key={i}>
            <h4>Step {i + 1}</h4>
            {['title', 'description'].map(key => <Field
              key={key}
              label={labelFor(key)}
              value={step[key]}
              maxLength={key === 'title' ? 180 : 3000}
              multiline={key === 'description'}
              required
              onChange={v => change('steps', section.steps.map((item, index) => index === i ? { ...item, [key]: v } : item))}
            />)}
          </div>)}
          {field('note', 3000, true)}
        </>}
        {tab === 'faq' && <>
          <button
            type="button"
            disabled={section.items.length >= 30}
            onClick={() => change('items', [
              ...section.items,
              { question: '', answer: '' }
            ])}
          ><Plus size={18} />Add FAQ</button>
          {section.items.map((item, i) => <div className="adm-adoption-item" key={i}>
            <Field
              label="Question"
              value={item.question}
              required
              maxLength={250}
              onChange={v => change('items', section.items.map((row, index) => index === i ? { ...row, question: v } : row))}
            />
            <Field
              label="Answer"
              value={item.answer}
              required
              multiline
              maxLength={3000}
              onChange={v => change('items', section.items.map((row, index) => index === i ? { ...row, answer: v } : row))}
            />
            <div className="adm-adoption-actions">
              {[-1, 1].map(delta => <button
                type="button"
                key={delta}
                disabled={i + delta < 0 || i + delta >= section.items.length}
                onClick={() => {
                  const next = [...section.items];
                  [next[i], next[i + delta]] = [next[i + delta], next[i]];
                  change('items', next);
                }}
              >
                {delta === -1 ? <ArrowUp size={18} /> : <ArrowDown size={18} />}
                {delta === -1 ? 'Earlier' : 'Later'}
              </button>)}
              <button type="button" onClick={() => change('items', section.items.filter((_, index) => index !== i))}><Trash2 size={18} />Remove</button>
            </div>
          </div>)}
        </>}
        {tab === 'metadata' && <>
          {field('title', 120)}
          {field('description', 320, true)}
          {image('ogImage', 'ogImage')}
        </>}
      </fieldset>
      <SaveBar dirty={dirty} busy={busy} onDiscard={discard} />
    </form>
  );
}

export default function Adoption() {
  const location = useLocation();
  const requestedRecord = useRef(location.state?.editRecordId || null);
  const [tab, setTab] = useState('animals');
  const [pageDirty, setPageDirty] = useState(false);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [editor, setEditor] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    setError('');
    setData(null);
    getAdminAnimals({ q: query, status, page }, controller.signal).then(value => {
      if (!controller.signal.aborted) setData(value);
    }).catch(err => {
      if (!controller.signal.aborted) setError(err.message);
    });
    return () => controller.abort();
  }, [query, status, page, refresh]);
  useEffect(() => {
    if (!requestedRecord.current) return;
    const controller = new AbortController();
    setBusy(true);
    getAdminAnimal(requestedRecord.current, controller.signal).then(record => {
      if (!controller.signal.aborted) {
        requestedRecord.current = null;
        setEditor(record);
      }
    }).catch(error => {
      if (!controller.signal.aborted) {
        requestedRecord.current = null;
        setError(error.message);
      }
    }).finally(() => { if (!controller.signal.aborted) setBusy(false); });
    return () => controller.abort();
  }, []);
  function changeTab(next) {
    if (editor || (pageDirty && !window.confirm('Discard unsaved page changes?'))) return;
    setTab(next);
  }
  async function edit(id) {
    setBusy(true);
    setError('');
    try {
      setEditor(await getAdminAnimal(id));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  async function archive(animal) {
    if (!window.confirm(`Archive ${animal.name}? Existing application records will be retained.`)) return;
    setBusy(true);
    setError('');
    try {
      await archiveAnimal(animal.id, animal.revision);
      setNotice('Animal archived.');
      setRefresh(n => n + 1);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="adm-adoption-page">
      <header className="adm-adoption-heading">
        <div>
          <span className="adm-adoption-eyebrow">Adoption / Management</span>
          <h1>Animal Profiles</h1>
          <p>Manage adoption listings and page content.</p>
        </div>
        <div className="adm-adoption-actions">
          <Link to="/adoption" target="_blank" rel="noopener noreferrer">View website <ArrowUpRight size={18} /></Link>
          {tab === 'animals' && !editor && <button
            className="adm-adoption-primary"
            type="button"
            disabled={busy}
            onClick={() => setEditor(emptyAnimal())}
          ><Plus size={20} />Add animal</button>}
        </div>
      </header>
      {!editor && <div className="adm-adoption-tabs">
        <button aria-pressed={tab === 'animals'} onClick={() => changeTab('animals')}>Animal Profiles</button>
        <button aria-pressed={tab === 'content'} onClick={() => changeTab('content')}>Page Content</button>
      </div>}
      {tab === 'content'
        ? <PageEditor onDirty={setPageDirty} />
        : editor
          ? <AnimalEditor
            key={editor.id || 'new'}
            initial={editor}
            onClose={() => setEditor(null)}
            onSaved={() => {
              setEditor(null);
              setNotice('Animal profile saved.');
              setRefresh(n => n + 1);
            }}
          />
          : <>
            {error && <p className="adm-adoption-error" role="alert">
              {error}
              <button onClick={() => setRefresh(n => n + 1)}>Retry</button>
            </p>}
            {notice && <p className="adm-adoption-success" role="status">
              {notice}
            </p>}
            <div className="adm-adoption-stats">
              {['available', 'pending', 'adopted', 'sample'].map(key => <div key={key}>
                <span>
                  {statusLabels[key]}
                </span>
                <strong>
                  {data ? data.counts[key] || 0 : '—'}
                </strong>
              </div>)}
            </div>
            <section className="adm-adoption-panel">
              <div className="adm-adoption-grid">
                <Field label="Search by name" value={query} onChange={v => {
                  setQuery(v);
                  setPage(1);
                }} />
                <label className="adm-adoption-field">Status<select value={status} onChange={e => {
                  setStatus(e.target.value);
                  setPage(1);
                }}>
                  <option value="">All active profiles</option>
                  {Object.entries(statusLabels).map(([key, title]) => <option key={key} value={key}>
                    {title}
                  </option>)}
                </select></label>
              </div>
              {!data
                ? <p role="status">
                  {error ? 'Unable to load profiles.' : 'Loading animals…'}
                </p>
                : !data.items.length
                  ? <p>No animal profiles match these filters.</p>
                  : <div className="adm-adoption-table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Animal</th>
                          <th>Availability</th>
                          <th>Publication</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.items.map(animal => <tr key={animal.id}>
                          <td>
                            <div className="adm-adoption-animal">
                              {animal.images[0]
                                ? <img src={adoptionImage(animal.images[0], true)} alt="" />
                                : <ImageIcon size={30} />}
                              <div>
                                <strong>
                                  {animal.name}
                                </strong>
                                <p>{animal.species} · {animal.age} · {animal.gender}</p>
                              </div>
                            </div>
                          </td>
                          <td>
                            {animal.sample ? 'Example profile' : statusLabels[animal.status]}
                          </td>
                          <td>
                            {animal.archived ? 'Archived' : animal.published ? 'Published' : 'Draft'}
                            {animal.featured && ' · Featured'}
                          </td>
                          <td>
                            <div className="adm-adoption-actions">
                              {!animal.archived && <>
                                <button disabled={busy} onClick={() => edit(animal.id)}>Edit</button>
                                <button disabled={busy} onClick={() => archive(animal)}>Archive</button>
                              </>}
                              {!animal.sample && <Link to={`/admin/adoption/applications?animal=${animal.id}`}>Applications</Link>}
                            </div>
                          </td>
                        </tr>)}
                      </tbody>
                    </table>
                  </div>}
              {data && <div className="adm-adoption-pagination">
                <button disabled={page <= 1} onClick={() => setPage(n => n - 1)}>Previous</button>
                <span>Page {page} · {data.total} profiles</span>
                <button disabled={page * data.limit >= data.total} onClick={() => setPage(n => n + 1)}>Next</button>
              </div>}
            </section>
          </>}
    </div>
  );
}
