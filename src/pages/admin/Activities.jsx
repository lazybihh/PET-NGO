import { useAdminNavigationGuard } from './AdminLayout';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowDown, ArrowUp, ArrowLeft, ExternalLink, Image as ImageIcon, Lock, Plus, Save, Search, Trash2, Upload } from 'lucide-react';
import { getAdminMedia, updateMedia, mediaImage } from '../../services/mediaService';
import './Activities.css';

const kind = 'activities';
const isGallery = kind === 'gallery';
const isStory = kind === 'stories';
const prefix = 'adm-activities';
const clone = value => structuredClone(value);
const blankPhoto = () => ({ src: '', alt: '', caption: '' });
const blankBlock = () => ({ heading: '', paragraphs: [''] });

function prepareRecord(record) {
  const value = clone(record);
  if (isStory) {
    while (value.images.length < value.content.length) value.images.push(blankPhoto());
  } else if (!isGallery) {
    while (value.images.length < value.additionalPhotoSlots) value.images.push(blankPhoto());
  }
  return value;
}
function newRecord() {
  return prepareRecord({
    id: '', slug: '', title: '', categoryId: 'other', summary: '', coverImage: '', coverAlt: '',
    src: '', alt: '', images: [], content: isGallery ? [] : [blankBlock()], imageSlots: isStory ? [0] : [],
    additionalPhotoSlots: 0, portrait: false, involvement: '', outcomeTitle: '', outcome: '', location: '',
    eventDate: null, publishedAt: null, featured: false, published: false, sample: false,
  });
}
function Field({ label, value, onChange, multiline = false, type = 'text', required = false, maxLength = 240, readOnly = false }) {
  return (
    <label className={`${prefix}-field`}>
      <span>{label}</span>
      {multiline ? <textarea
        rows={4}
        value={value ?? ''}
        maxLength={maxLength}
        readOnly={readOnly}
        onChange={event => onChange(event.target.value)}
        required={required}
      /> :
        <input
          type={type}
          value={value ?? ''}
          maxLength={maxLength}
          readOnly={readOnly}
          onChange={event => onChange(event.target.value)}
          required={required}
        />}
    </label>
  );
}
function Photograph({ label, source, file, onSelect, onRemove }) {
  const [preview, setPreview] = useState('');
  const [failed, setFailed] = useState('');
  const [error, setError] = useState('');
  const input = useRef(null);
  useEffect(() => {
    if (!file) { setPreview(''); return; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  const url = file ? preview : mediaImage(kind, source, true);
  return (
    <div className={`${prefix}-photo`}>
      <strong>{label}</strong>
      <div className={`${prefix}-photo-frame`}>
        {url && failed !== url ? <img src={url} alt={label} onError={() => setFailed(url)} /> : <ImageIcon size={32} aria-hidden="true" />}
      </div>
      <div className={`${prefix}-actions`}>
        <input
          ref={input}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          hidden
          onChange={event => {
            const selected = event.target.files?.[0];
            event.target.value = '';
            if (!selected) return;
            if (!['image/jpeg', 'image/png', 'image/webp'].includes(selected.type) || selected.size > 5 * 1024 * 1024) { setError('Select a JPEG, PNG or WebP image up to 5 MB.'); return; }
            setError(''); setFailed(''); onSelect(selected);
          }}
        />
        <button type="button" onClick={() => input.current?.click()}><Upload size={18} /> {source || file ? 'Replace image' : 'Upload image'}</button>
        {(source || file) && <button type="button" onClick={() => { onRemove(); setError(''); }}>Remove image</button>}
      </div>
      {error && <p role="alert" className={`${prefix}-error`}>{error}</p>}
    </div>
  );
}
function move(items, index, direction) {
  const next = [...items];
  const target = index + direction;
  if (target >= 0 && target < next.length) [next[index], next[target]] = [next[target], next[index]];
  return next;
}

export default function Activities() {
  const location = useLocation();
  const requestedRecord = useRef(location.state?.editRecordId || null);
  const [data, setData] = useState(null);
  const [tab, setTab] = useState('records');
  const [form, setForm] = useState(null);
  const [baseline, setBaseline] = useState(null);
  const [files, setFiles] = useState({});
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [attempt, setAttempt] = useState(0);
  const dirty = Boolean(form && (JSON.stringify(form) !== JSON.stringify(baseline) || Object.keys(files).length));
  useAdminNavigationGuard(dirty, busy);

  useEffect(() => {
    const controller = new AbortController();
    getAdminMedia(kind, controller.signal).then(result => {
      if (controller.signal.aborted) return;
      setData(result);
      if (requestedRecord.current) {
        const record = result.records.find(item => item.id === requestedRecord.current);
        requestedRecord.current = null;
        if (record) {
          const prepared = prepareRecord(record);
          setForm(clone(prepared));
          setBaseline(clone(prepared));
        } else setError('Selected record is no longer available.');
      }
    }).catch(err => { if (!controller.signal.aborted) setError(err.message); });
    return () => controller.abort();
  }, [attempt]);
  useEffect(() => {
    if (!dirty) return;
    function warn(event) { event.preventDefault(); event.returnValue = ''; }
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  function start(value) {
    setForm(clone(value));
    setBaseline(clone(value));
    setFiles({});
    setError('');
    setMessage('');
  }
  function pageForm(source) {
    return { heading: source.heading, intro: source.intro, metadata: clone(source.metadata), pageCopy: clone(source.pageCopy || {}) };
  }
  function switchTab(next) {
    if (busy || (dirty && !window.confirm('Discard unsaved changes?'))) return;
    setTab(next);
    if (next === 'categories') start(data.categories);
    else if (next === 'page') start(pageForm(data));
    else start(null);
  }
  function openRecord(record) {
    if (busy || (dirty && !window.confirm('Discard unsaved changes?'))) return;
    setTab('records');
    start(record ? prepareRecord(record) : newRecord());
  }
  function setField(key, value) { setForm(previous => ({ ...previous, [key]: value })); }
  function chooseFile(slot, file) { setFiles(previous => ({ ...previous, [slot]: file })); }
  function clearFile(slot) { setFiles(previous => { const next = { ...previous }; delete next[slot]; return next; }); }
  function removePhoto(index) {
    const images = form.images.filter((_, position) => position !== index);
    setForm(previous => ({ ...previous, images, additionalPhotoSlots: isStory ? previous.additionalPhotoSlots : images.length }));
    setFiles(previous => {
      const next = {};
      Object.entries(previous).forEach(([slot, file]) => {
        const match = /^photo(\d+)$/.exec(slot);
        if (!match) next[slot] = file;
        else if (+match[1] !== index) next[`photo${+match[1] > index ? +match[1] - 1 : +match[1]}`] = file;
      });
      return next;
    });
  }
  function reorderPhoto(index, direction) {
    setField('images', move(form.images, index, direction));
    setFiles(previous => {
      const next = { ...previous };
      const first = `photo${index}`, second = `photo${index + direction}`;
      delete next[first]; delete next[second];
      if (previous[first]) next[second] = previous[first];
      if (previous[second]) next[first] = previous[second];
      return next;
    });
  }
  function setPhoto(index, key, value) {
    setForm(previous => ({ ...previous, images: previous.images.map((photo, position) => position === index ? { ...photo, [key]: value } : photo) }));
  }
  function addBlock() {
    if (!isStory) { setField('content', [...form.content, blankBlock()]); return; }
    // Insert a reserved image slot before any extra gallery photographs.
    const index = form.content.length;
    const images = [...form.images];
    images.splice(index, 0, blankPhoto());
    setForm(previous => ({ ...previous, content: [...previous.content, blankBlock()], images, imageSlots: [...previous.imageSlots, index] }));
    setFiles(previous => Object.fromEntries(Object.entries(previous).map(([slot, file]) => {
      const match = /^photo(\d+)$/.exec(slot);
      return [match && +match[1] >= index ? `photo${+match[1] + 1}` : slot, file];
    })));
  }
  function removeBlock(index) {
    if (!window.confirm('Remove this article section and its attached photograph?')) return;
    if (isStory) removePhoto(index);
    setForm(previous => ({ ...previous, content: previous.content.filter((_, position) => position !== index), imageSlots: previous.imageSlots.filter(slot => slot !== index).map(slot => slot > index ? slot - 1 : slot) }));
  }
  function updateBlock(index, patch) {
    setForm(previous => ({ ...previous, content: previous.content.map((block, position) => position === index ? { ...block, ...patch } : block) }));
  }
  async function save(event) {
    event.preventDefault();
    if (!dirty || busy) return;
    const action = tab === 'records' ? 'record' : tab;
    const content = { revision: data.revision, action, ...(action === 'record' ? { record: form } : action === 'categories' ? { categories: form } : form) };
    setBusy(true); setError(''); setMessage('');
    try {
      const saved = await updateMedia(kind, content, files);
      setData(saved);
      if (categoryFilter !== 'all' && !saved.categories.some(category => category.id === categoryFilter)) setCategoryFilter('all');
      if (tab === 'categories') start(saved.categories);
      else if (tab === 'page') start(pageForm(saved));
      else {
        const record = form.id ? saved.records.find(item => item.id === form.id) : saved.records[0];
        start(prepareRecord(record));
      }
      setMessage('Changes saved.');
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  async function deleteRecord(record) {
    if (busy || !window.confirm(`Permanently delete “${record.title}”? This removes the record, not its category.`)) return;
    setBusy(true); setError('');
    try {
      setData(await updateMedia(kind, { action: 'delete', revision: data.revision, id: record.id }));
      start(null); setMessage('Record deleted.');
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  if (!data) return (
    <section className={prefix}><h1>Activities</h1><p role="status">{error || 'Loading content…'}</p>{error && <button type="button" onClick={() => { setError(''); setAttempt(value => value + 1); }}>Try again</button>}</section>
  );
  const filtered = data.records.filter(record => (categoryFilter === 'all' || record.categoryId === categoryFilter) &&
    (statusFilter === 'all' || (statusFilter === 'published' ? record.published : !record.published)) && record.title.toLowerCase().includes(search.trim().toLowerCase()));
  const editing = tab !== 'records' || form;
  const removed = tab === 'categories' ? data.records.filter(record => !form.some(category => category.id === record.categoryId)).length : 0;
  function photoFields(photo, index) {
    const slot = `photo${index}`;
    return <>
      <Photograph
        label={`Photograph ${index + 1}`}
        source={photo.src}
        file={files[slot]}
        onSelect={file => chooseFile(slot, file)}
        onRemove={() => { clearFile(slot); setPhoto(index, 'src', ''); }}
      />
      <Field label="Alternative text" value={photo.alt} onChange={value => setPhoto(index, 'alt', value)} maxLength={300} />
      <Field label="Caption" value={photo.caption} onChange={value => setPhoto(index, 'caption', value)} maxLength={500} />
    </>;
  }
  return (
    <section className={prefix} aria-busy={busy}>
      <header className={`${prefix}-heading`}>
        <div><span className={`${prefix}-kicker`}>MEDIA MANAGEMENT</span><h1>Activities</h1><p>Manage welfare initiatives and activity updates.</p></div>
        <Link className={`${prefix}-button`} to="/activities" target="_blank" rel="noopener">View website <ExternalLink size={18} /></Link>
      </header>
      <nav className={`${prefix}-tabs`} aria-label="Editor sections">
        {[['records', 'Activities'], ['categories', 'Categories'], ['page', 'Page content']].map(([key, label]) => <button key={key} type="button" aria-pressed={tab === key} disabled={busy} onClick={() => switchTab(key)}>{label}</button>)}
      </nav>
      {error && <p className={`${prefix}-error`} role="alert">{error}</p>}
      {message && <p className={`${prefix}-message`} role="status">{message}</p>}
      {!editing ? <>
        <div className={`${prefix}-stats`}>
          <div><strong>{data.records.length}</strong><span>Total records</span></div><div><strong>{data.records.filter(record => record.published).length}</strong><span>Published</span></div><div><strong>{data.records.filter(record => !record.published).length}</strong><span>Drafts</span></div>
        </div>
        <div className={`${prefix}-panel`}>
          <div className={`${prefix}-toolbar`}>
            <label className={`${prefix}-search`}><Search size={20} /><input
              type="search"
              placeholder="Search records…"
              aria-label="Search records"
              value={search}
              onChange={event => setSearch(event.target.value)}
            /></label>
            <select aria-label="Filter category" value={categoryFilter} onChange={event => setCategoryFilter(event.target.value)}><option value="all">All categories</option>{data.categories.map(category => <option key={category.id} value={category.id}>{category.label}</option>)}</select>
            <select aria-label="Filter status" value={statusFilter} onChange={event => setStatusFilter(event.target.value)}><option value="all">All statuses</option><option value="published">Published</option><option value="draft">Drafts</option></select>
            <button type="button" className={`${prefix}-primary`} onClick={() => openRecord(null)} disabled={busy}><Plus size={20} /> Add activity</button>
          </div>
          <div className={`${prefix}-records`}>
            {filtered.map(record => <article key={record.id} className={`${prefix}-row`}>
              <div className={`${prefix}-thumb`}>{(isGallery ? record.src : record.coverImage) ? <img
                src={mediaImage(kind, isGallery ? record.src : record.coverImage, true)}
                alt=""
                onError={event => { event.currentTarget.style.visibility = 'hidden'; }}
              /> : <ImageIcon size={23} />}</div>
              <div className={`${prefix}-record-title`}><strong>{record.title}</strong><span>{data.categories.find(category => category.id === record.categoryId)?.label || 'Other'} · {record.published ? 'Published' : 'Draft'}{record.sample ? ' · Example' : ''}</span></div>
              <div className={`${prefix}-actions`}><button type="button" disabled={busy} onClick={() => openRecord(record)}>Edit</button><button type="button" disabled={busy} aria-label={`Delete ${record.title}`} onClick={() => deleteRecord(record)}><Trash2 size={18} /></button></div>
            </article>)}
            {!filtered.length && <p>No matching records.</p>}
          </div>
        </div>
      </> : <form onSubmit={save} className={`${prefix}-form`}>
        <fieldset disabled={busy} className={`${prefix}-fieldset`}>
          {tab === 'categories' && <div className={`${prefix}-panel`}>
            <div className={`${prefix}-section-head`}><div><h2>Manage categories</h2><p>Deleting a category moves its records to Other. No content or photographs are deleted.</p></div><button
              type="button"
              className={`${prefix}-primary`}
              disabled={form.length >= 80}
              onClick={() => setForm(previous => [...previous, { id: crypto.randomUUID(), label: '' }])}
            ><Plus size={18} /> Add category</button></div>
            <div className={`${prefix}-category-list`}>
              {form.map((category, index) => <div className={`${prefix}-category`} key={category.id}>
                <Field
                  label={category.id === 'other' ? 'Protected category' : 'Category name'}
                  value={category.label}
                  onChange={value => { if (category.id !== 'other') setForm(previous => previous.map(item => item.id === category.id ? { ...item, label: value } : item)); }}
                  required
                  maxLength={80}
                  readOnly={category.id === 'other'}
                />
                <span>{data.records.filter(record => record.categoryId === category.id).length} records</span>
                <div className={`${prefix}-actions`}>
                  <button
                    type="button"
                    disabled={index === 0}
                    aria-label={`Move ${category.label} up`}
                    onClick={() => setForm(previous => move(previous, index, -1))}
                  ><ArrowUp size={18} /></button>
                  <button
                    type="button"
                    disabled={index === form.length - 1}
                    aria-label={`Move ${category.label} down`}
                    onClick={() => setForm(previous => move(previous, index, 1))}
                  ><ArrowDown size={18} /></button>
                  {category.id === 'other' ? <span title="Other is permanent"><Lock size={20} /></span> : <button
                    type="button"
                    aria-label={`Delete ${category.label}`}
                    onClick={() => setForm(previous => previous.filter(item => item.id !== category.id))}
                  ><Trash2 size={18} /></button>}
                </div>
              </div>)}
            </div>
            {removed > 0 && <p role="status" className={`${prefix}-message`}>{removed} {removed === 1 ? 'record will' : 'records will'} move to Other when saved.</p>}
          </div>}
          {tab === 'page' && <>
            <div className={`${prefix}-panel`}><h2>Page introduction</h2><Field label="Heading" value={form.heading} onChange={value => setField('heading', value)} required maxLength={200} /><Field
              label="Description (optional)"
              value={form.intro}
              onChange={value => setField('intro', value)}
              multiline
              maxLength={2000}
            /></div>
            <div className={`${prefix}-panel`}><h2>Display text</h2>
              <Field label="Section label" value={form.pageCopy.eyebrow} onChange={value => setField('pageCopy', { ...form.pageCopy, eyebrow: value })} required maxLength={120} />
              <Field label="Featured label" value={form.pageCopy.featuredLabel} onChange={value => setField('pageCopy', { ...form.pageCopy, featuredLabel: value })} required maxLength={120} />
              <Field label="Activity link label" value={form.pageCopy.cardLinkText} onChange={value => setField('pageCopy', { ...form.pageCopy, cardLinkText: value })} required maxLength={120} />
              <Field label="Activity detail heading" value={form.pageCopy.detailHeading} onChange={value => setField('pageCopy', { ...form.pageCopy, detailHeading: value })} required maxLength={120} />
              <Field label="Detail photograph gallery heading" value={form.pageCopy.galleryHeading} onChange={value => setField('pageCopy', { ...form.pageCopy, galleryHeading: value })} required maxLength={120} />
              <Field label="Involvement heading" value={form.pageCopy.involvementHeading} onChange={value => setField('pageCopy', { ...form.pageCopy, involvementHeading: value })} required maxLength={120} />
            </div>
            {!isGallery && <div className={`${prefix}-panel`}><h2>Search engine optimization</h2>
              <Field
                label="Page title"
                value={form.metadata.title}
                onChange={value => setField('metadata', { ...form.metadata, title: value })}
                required
                maxLength={200}
              />
              <Field
                label="Meta description"
                value={form.metadata.description}
                onChange={value => setField('metadata', { ...form.metadata, description: value })}
                required
                multiline
                maxLength={500}
              />
              <Photograph
                label="Sharing image"
                source={form.metadata.ogImage}
                file={files.ogImage}
                onSelect={file => chooseFile('ogImage', file)}
                onRemove={() => { clearFile('ogImage'); setField('metadata', { ...form.metadata, ogImage: '' }); }}
              />
            </div>}
          </>}
          {tab === 'records' && form && <>
            <div className={`${prefix}-panel`}>
              <div className={`${prefix}-section-head`}><h2>{form.id ? 'Edit record' : 'Add activity'}</h2><button type="button" onClick={() => switchTab('records')}><ArrowLeft size={18} /> Back to records</button></div>
              <div className={`${prefix}-grid`}><Field label="Title" value={form.title} onChange={value => setField('title', value)} required />
                <label className={`${prefix}-field`}><span>Category</span><select value={form.categoryId} onChange={event => setField('categoryId', event.target.value)}>{data.categories.map(category => <option key={category.id} value={category.id}>{category.label}</option>)}</select></label></div>
              {!isGallery && <Field
                label="Summary"
                value={form.summary}
                onChange={value => setField('summary', value)}
                multiline
                required
                maxLength={3000}
              />}
              {isGallery ? <><Photograph
                label="Photograph"
                source={form.src}
                file={files.src}
                onSelect={file => chooseFile('src', file)}
                onRemove={() => { clearFile('src'); setField('src', ''); }}
              /><Field label="Alternative text" value={form.alt} onChange={value => setField('alt', value)} maxLength={300} /></> : <><Photograph
                label="Cover photograph"
                source={form.coverImage}
                file={files.coverImage}
                onSelect={file => chooseFile('coverImage', file)}
                onRemove={() => { clearFile('coverImage'); setField('coverImage', ''); }}
              /><Field
                  label="Cover alternative text"
                  value={form.coverAlt}
                  onChange={value => setField('coverAlt', value)}
                  maxLength={300}
                /></>}
              <div className={`${prefix}-checks`}>
                <label><input type="checkbox" checked={form.published} onChange={event => setField('published', event.target.checked)} /> Published</label>
                <label><input
                  type="checkbox"
                  checked={form.sample}
                  onChange={event => { const checked = event.target.checked; if (checked || window.confirm('Confirm that this record and its photographs are verified NGO content before removing example status.')) setField('sample', checked); }}
                /> Example content</label>
                {!isGallery && <label><input type="checkbox" checked={form.featured} onChange={event => setField('featured', event.target.checked)} /> Featured</label>}
                {(isStory || isGallery) && <label><input type="checkbox" checked={form.portrait} onChange={event => setField('portrait', event.target.checked)} /> Portrait layout</label>}
              </div>
              {!isGallery && <div className={`${prefix}-grid`}>
                {!isStory && <><Field label="Location" value={form.location} onChange={value => setField('location', value)} /><Field
                  label="Activity date"
                  type="date"
                  value={form.eventDate}
                  onChange={value => setField('eventDate', value || null)}
                /></>}
                <Field
                  label="Publication date"
                  type="date"
                  value={form.publishedAt}
                  onChange={value => setField('publishedAt', value || null)}
                />
              </div>}
            </div>
            {!isGallery && <>
              <div className={`${prefix}-panel`}>
                <div className={`${prefix}-section-head`}><h2>Article sections</h2><button
                  type="button"
                  disabled={form.content.length >= (isStory ? 15 : 25) || (isStory && form.images.length >= 15)}
                  onClick={addBlock}
                ><Plus size={18} /> Add section</button></div>
                {form.content.map((block, index) => <section className={`${prefix}-subpanel`} key={index}>
                  <div className={`${prefix}-section-head`}><h3>Section {index + 1}</h3><button type="button" disabled={form.content.length <= 1} onClick={() => removeBlock(index)}><Trash2 size={18} /> Remove section</button></div>
                  <Field
                    label="Heading"
                    value={block.heading}
                    onChange={value => updateBlock(index, { heading: value })}
                    required
                    maxLength={200}
                  />
                  {block.paragraphs.map((paragraph, position) => <div className={`${prefix}-paragraph`} key={position}><Field
                    label={`Paragraph ${position + 1}`}
                    value={paragraph}
                    onChange={value => updateBlock(index, { paragraphs: block.paragraphs.map((item, i) => i === position ? value : item) })}
                    multiline
                    required
                    maxLength={12000}
                  /><button
                    type="button"
                    disabled={block.paragraphs.length <= 1}
                    onClick={() => updateBlock(index, { paragraphs: block.paragraphs.filter((_, i) => i !== position) })}
                    aria-label="Remove paragraph"
                  ><Trash2 size={18} /></button></div>)}
                  <button
                    type="button"
                    disabled={block.paragraphs.length >= 15}
                    onClick={() => updateBlock(index, { paragraphs: [...block.paragraphs, ''] })}
                  ><Plus size={18} /> Add paragraph</button>
                  {isStory && <><label className={`${prefix}-checks`}><input
                    type="checkbox"
                    checked={form.imageSlots.includes(index)}
                    disabled={Boolean(form.images[index]?.src || files[`photo${index}`])}
                    onChange={event => setField('imageSlots', event.target.checked ? [...form.imageSlots, index] : form.imageSlots.filter(slot => slot !== index))}
                  /> Include photograph slot</label>{form.imageSlots.includes(index) && photoFields(form.images[index], index)}</>}
                </section>)}
              </div>
              <div className={`${prefix}-panel`}>
                <div className={`${prefix}-section-head`}><h2>Additional photographs</h2><button
                  type="button"
                  disabled={form.images.length >= 15}
                  onClick={() => setForm(previous => ({ ...previous, images: [...previous.images, blankPhoto()], additionalPhotoSlots: isStory ? previous.additionalPhotoSlots : previous.images.length + 1 }))}
                ><Plus size={18} /> Add photograph</button></div>
                <div className={`${prefix}-grid`}>
                  {form.images.map((photo, index) => isStory && index < form.content.length ? null : <div className={`${prefix}-subpanel`} key={index}>
                    {photoFields(photo, index)}
                    <div className={`${prefix}-actions`}><button
                      type="button"
                      disabled={index <= (isStory ? form.content.length : 0)}
                      onClick={() => reorderPhoto(index, -1)}
                      aria-label="Move photograph up"
                    ><ArrowUp size={18} /></button><button
                      type="button"
                      disabled={index === form.images.length - 1}
                      onClick={() => reorderPhoto(index, 1)}
                      aria-label="Move photograph down"
                    ><ArrowDown size={18} /></button><button type="button" onClick={() => removePhoto(index)}><Trash2 size={18} /> Remove slot</button></div>
                  </div>)}
                </div>
              </div>
              <div className={`${prefix}-panel`}><h2>{isStory ? 'Story outcome' : 'How visitors can help'}</h2>{isStory ? <><Field
                label="Outcome heading"
                value={form.outcomeTitle}
                onChange={value => setField('outcomeTitle', value)}
                maxLength={200}
              /><Field label="Outcome" value={form.outcome} onChange={value => setField('outcome', value)} multiline maxLength={6000} /></> : <Field
                label="Involvement guidance"
                value={form.involvement}
                onChange={value => setField('involvement', value)}
                multiline
                maxLength={3000}
              />}</div>
            </>}
          </>}
        </fieldset>
        <div className={`${prefix}-savebar`}><span role="status">{error ? error : busy ? 'Saving…' : dirty ? 'Unsaved changes' : 'All changes saved'}</span><div className={`${prefix}-actions`}><button type="button" disabled={!dirty || busy} onClick={() => { start(baseline); }}>Discard</button><button type="submit" disabled={!dirty || busy} className={`${prefix}-primary`}><Save size={19} /> Save changes</button></div></div>
      </form>}
    </section>
  );
}
