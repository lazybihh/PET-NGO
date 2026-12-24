import { useAdminNavigationGuard } from './AdminLayout';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowDown, ArrowUp, ArrowUpRight, Image as ImageIcon, Plus, Save, Trash2, Upload } from 'lucide-react';
import { adoptionImage, archiveAnimal, getAdminAdoption, getAdminAdoptionOptions, getAdminAnimals, getAdminAnimal, saveAdminAdoptionOptions, saveAnimal, updateAdoption } from '../../services/adoptionService';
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
  profileFields: [],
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
        ? <select aria-label={label} value={value ?? ''} onChange={e => onChange(e.target.value)} required={required}>
          {options.map(option => {
            const optionValue = typeof option === 'string' ? option : option.value;
            const optionLabel = typeof option === 'string' ? option : option.label;
            return <option key={optionValue} value={optionValue}>{optionLabel}</option>;
          })}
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

// The same inline controls edit templates and independent animal snapshots.
const noSelection = {value:'',label:'Not assessed / not provided'};
function moved(items,index,delta) {
  const next=[...items];
  [next[index],next[index+delta]]=[next[index+delta],next[index]];
  return next;
}
function newOption(label) { return {id:crypto.randomUUID(),label}; }
function ProfileFieldsEditor({ fields, onChange, template=false }) {
  const [expanded,setExpanded]=useState(null);
  const patch=(id,values)=>onChange(fields.map(f=>f.id===id?{...f,...values}:f));
  function add(group) {
    const id=crypto.randomUUID();
    const type=group==='health'?'shortText':'dropdown';
    onChange([...fields,{id,group,label:'',type,value:'',options:type==='dropdown'?[newOption('Not assessed'),newOption('Yes'),newOption('No')]:[]}]);
    setExpanded(id);
  }
  function moveField(group,index,delta) {
    const groupFields=fields.filter(f=>f.group===group);
    const updated=moved(groupFields,index,delta);
    let i=0;
    onChange(fields.map(f=>f.group===group?updated[i++]:f));
  }
  function changeType(f,type) {
    if (type===f.type) return;
    if ((f.value || f.options.length) && !window.confirm('Changing the field type clears its current value and options. Continue?')) return;
    patch(f.id,{type,value:'',options:type==='dropdown'?[newOption('Not assessed'),newOption('Yes'),newOption('No')]:[]});
  }
  return <div className="adm-adoption-profile-fields">
    {['health','compatibility'].map(group=>{
      const items=fields.filter(f=>f.group===group);
      const title=group==='health'?'Health & medical information':'Compatibility & care';
      return <section className="adm-adoption-field-section" key={group}>
        <div className="adm-adoption-heading"><h3>{title}</h3><button type="button" disabled={fields.length>=50} onClick={()=>add(group)}><Plus size={18}/>Add field</button></div>
        {!items.length && <p>No fields in this section.</p>}
        <div className="adm-adoption-field-list">
          {items.map((f,index)=>{
            const open=expanded===f.id;
            return <article className="adm-adoption-profile-field" key={f.id}>
              <div className="adm-adoption-field-header">
                <strong>{f.label || 'New field'}</strong>
                <div className="adm-adoption-actions">
                  <button type="button" disabled={index===0} aria-label={'Move '+(f.label||'field')+' earlier'} onClick={()=>moveField(group,index,-1)}><ArrowUp size={17}/></button>
                  <button type="button" disabled={index===items.length-1} aria-label={'Move '+(f.label||'field')+' later'} onClick={()=>moveField(group,index,1)}><ArrowDown size={17}/></button>
                  <button type="button" aria-expanded={open} onClick={()=>setExpanded(open?null:f.id)}>{open?'Done':'Edit field'}</button>
                  <button type="button" aria-label={'Delete '+(f.label||'field')} onClick={()=>{if(window.confirm('Remove this field '+(template?'from future profiles':'from this animal')+'?')) onChange(fields.filter(item=>item.id!==f.id));}}><Trash2 size={17}/></button>
                </div>
              </div>
              <Field label={template?'Default value':f.label || 'Field value'} value={f.value} onChange={value=>patch(f.id,{value})}
                options={f.type==='dropdown'?[noSelection,...f.options.map(o=>({value:o.id,label:o.label||'Unnamed option'}))]:undefined}
                multiline={f.type==='longText'} maxLength={f.type==='shortText'?250:3000}/>
              {open && <div className="adm-adoption-inline-options">
                <div className="adm-adoption-grid">
                  <Field label="Field name" value={f.label} maxLength={100} onChange={label=>patch(f.id,{label})}/>
                  <Field label="Field type" value={f.type} options={[{value:'shortText',label:'Short text'},{value:'longText',label:'Long text'},{value:'dropdown',label:'Dropdown'}]} onChange={type=>changeType(f,type)}/>
                </div>
                {f.type==='dropdown' && <>
                  <h4>Dropdown options</h4>
                  {f.options.map((option,i)=><div className="adm-adoption-inline-option" key={option.id}>
                    <Field label={'Option '+(i+1)} value={option.label} maxLength={100} onChange={label=>patch(f.id,{options:f.options.map(o=>o.id===option.id?{...o,label}:o)})}/>
                    <div className="adm-adoption-actions">
                      <button type="button" disabled={i===0} aria-label={'Move option '+(i+1)+' earlier'} onClick={()=>patch(f.id,{options:moved(f.options,i,-1)})}><ArrowUp size={17}/></button>
                      <button type="button" disabled={i===f.options.length-1} aria-label={'Move option '+(i+1)+' later'} onClick={()=>patch(f.id,{options:moved(f.options,i,1)})}><ArrowDown size={17}/></button>
                      <button type="button" disabled={f.options.length===1} aria-label={'Delete option '+(i+1)} onClick={()=>patch(f.id,{options:f.options.filter(o=>o.id!==option.id),value:f.value===option.id?'':f.value})}><Trash2 size={17}/></button>
                    </div>
                  </div>)}
                  <button type="button" disabled={f.options.length>=30} onClick={()=>patch(f.id,{options:[...f.options,newOption('')]})}><Plus size={17}/>Add dropdown option</button>
                </>}
              </div>}
            </article>;
          })}
        </div>
      </section>;
    })}
  </div>;
}

function GlobalFieldsEditor({ optionState, onSaved, onDirty, onBusy }) {
  const [fields,setFields]=useState(()=>structuredClone(optionState.templates));
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const lock=useRef(false);
  const dirty=JSON.stringify(fields)!==JSON.stringify(optionState.templates);
  useUnsaved(dirty,busy);
  useEffect(()=>{onDirty(dirty);return ()=>onDirty(false);},[dirty,onDirty]);
  useEffect(()=>{onBusy(busy);return ()=>onBusy(false);},[busy,onBusy]);
  function change(next){setFields(next);setError('');setNotice('');}
  async function save(event) {
    event.preventDefault();
    if(lock.current || !dirty) return;
    lock.current=true;setBusy(true);setError('');setNotice('');
    try {
      const saved=await saveAdminAdoptionOptions({templates:fields,revision:optionState.revision});
      setFields(structuredClone(saved.templates));
      onSaved(saved);setNotice('Global fields saved. Existing animal profiles are unchanged.');
    } catch(err){setError(err.message);}
    finally{lock.current=false;setBusy(false);}
  }
  return <form onSubmit={save} className="adm-adoption-editor">
    <div className="adm-adoption-heading"><div><h2>Global Fields</h2><p>New animal profiles receive independent copies of these fields. Existing profiles are not changed.</p></div></div>
    {error&&<p className="adm-adoption-error" role="alert">{error}</p>}
    {notice&&<p className="adm-adoption-success" role="status">{notice}</p>}
    <fieldset disabled={busy} className="adm-adoption-panel">
      <ProfileFieldsEditor fields={fields} onChange={change} template/>
    </fieldset>
    <SaveBar dirty={dirty} busy={busy} onDiscard={()=>{if(window.confirm('Discard unsaved template changes?'))change(structuredClone(optionState.templates));}}/>
  </form>;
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

function AnimalEditor({ initial, optionState, onClose, onSaved }) {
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
      else body.templateRevision = initial.templateRevision;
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
          <p>Customize the fields and dropdown choices for this animal only.</p>
          <ProfileFieldsEditor fields={draft.profileFields} onChange={value=>change('profileFields',value)}/>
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
  const [globalBusy,setGlobalBusy] = useState(false);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [editor, setEditor] = useState(null);
  const [optionState, setOptionState] = useState(null);
  const [optionError, setOptionError] = useState('');
  const [optionRetry, setOptionRetry] = useState(0);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    getAdminAdoptionOptions(controller.signal).then(value => {
      if (!controller.signal.aborted) {
        setOptionState(value);
        setOptionError('');
      }
    }).catch(err => {
      if (!controller.signal.aborted) setOptionError(err.message);
    });
    return () => controller.abort();
  }, [optionRetry]);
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
    if (editor || globalBusy || (pageDirty && !window.confirm('Discard unsaved page changes?'))) return;
    setTab(next);
  }
  async function edit(id) {
    if (!optionState) {
      setOptionError('Health and compatibility options are still loading. Try again shortly.');
      return;
    }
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
            disabled={busy || !optionState}
            onClick={() => setEditor({...emptyAnimal(),profileFields:structuredClone(optionState.templates),templateRevision:optionState.revision})}
          ><Plus size={20} />Add animal</button>}
        </div>
      </header>
      {optionError && <p className="adm-adoption-error" role="alert">
        {optionError}
        <button type="button" onClick={() => setOptionRetry(value => value + 1)}>Retry options</button>
      </p>}
      {!editor && <div className="adm-adoption-tabs">
        <button disabled={globalBusy} aria-pressed={tab === 'animals'} onClick={() => changeTab('animals')}>Animal Profiles</button>
        <button disabled={globalBusy} aria-pressed={tab === 'global'} onClick={() => changeTab('global')}>Global Fields</button>
        <button disabled={globalBusy} aria-pressed={tab === 'content'} onClick={() => changeTab('content')}>Page Content</button>
      </div>}
      {tab === 'content'
        ? <PageEditor onDirty={setPageDirty} />
        : tab === 'global'
          ? optionState ? <GlobalFieldsEditor optionState={optionState} onSaved={setOptionState} onDirty={setPageDirty} onBusy={setGlobalBusy}/> : <div className="adm-adoption-panel" role="status">Loading global fields…</div>
        : editor
          ? optionState
            ? <AnimalEditor
            key={editor.id || 'new'}
            initial={editor}
            optionState={optionState}
            onClose={() => {setEditor(null);setOptionRetry(v=>v+1);}}
            onSaved={() => {
              setEditor(null);
              setNotice('Animal profile saved.');
              setRefresh(n => n + 1);
            }}
          />
            : <div className="adm-adoption-panel" role="status">Loading Health &amp; Care options…</div>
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
