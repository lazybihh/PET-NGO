import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowUp, ArrowUpRight, Image as ImageIcon, Plus, Save, Trash2 } from 'lucide-react';
import { getAdminHome, saveHome, resolveHomeImage, selectHomeAnimals, selectHomeGallery } from '../../services/homeService';
import { getAdminAnimals, getAnimals, adoptionImage } from '../../services/adoptionService';
import { getAdminMedia, getMedia, mediaImage } from '../../services/mediaService';
import { useAdminNavigationGuard } from './AdminLayout';
import './Home.css';

const tabs = ['Hero', 'Compassion Strip', 'Welfare Panels', 'Adoption', 'Gallery', 'SEO'];
const limits = { animals: 4, gallery: 5 };
const names = { animals: 'Animal profiles', gallery: 'Gallery photographs' };
const destinations = { animals: '/admin/adoption', gallery: '/admin/gallery' };
const labelFor = key => ({ eyebrow: 'Section label', imageAlt: 'Photograph description', insetAlt: 'Inset photograph description', exampleHeading: 'Heading for example records', highlight: 'Highlighted heading text', ogImage: 'Social sharing image', description2: 'Second paragraph', button: 'Button text', tag: 'Banner alternative text', alt: 'Photograph description', adoptionDescription: 'Section description', adoptionProfileButton: 'Animal profile button label', adoptionSummaryFallback: 'Fallback animal description', adoptionEmptyMessage: 'No featured animals message', adoptionUnavailableMessage: 'Unavailable animals message' }[key] || key[0].toUpperCase() + key.slice(1));

function Photo({ source, file, label, panoramic = false }) {
  const [preview, setPreview] = useState('');
  const [failed, setFailed] = useState('');
  useEffect(() => {
    if (!file) { setPreview(''); return; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  const src = file ? preview : source;
  return <div className={`adm-home-photo${panoramic ? " adm-home-photo-panoramic" : ""}`}>
    {src && failed !== src ? <img src={src} alt={label} onError={() => setFailed(src)} /> : <><ImageIcon size={28} /><span>No image</span></>}
  </div>;
}

function ImageField({ label, source, file, onFile, onRemove, onCancel, panoramic = false }) {
  const [error, setError] = useState('');
  return <div className="adm-home-image-field">
    <strong>{label}</strong>
    <Photo source={resolveHomeImage(source)} file={file} label={label} panoramic={panoramic} />
    <label className="adm-home-file">
      {source || file ? 'Replace image' : 'Upload image'}
      <input type="file" accept="image/jpeg,image/png,image/webp" onChange={event => {
        const selected = event.target.files?.[0];
        event.target.value = '';
        if (!selected) return;
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(selected.type) || selected.size > 5 * 1024 * 1024) {
          setError('Choose a JPEG, PNG or WebP image up to 5 MB.');
          return;
        }
        setError(''); onFile(selected);
      }} />
    </label>
    <div className="adm-home-controls">
      {file && <button type="button" onClick={onCancel}>Cancel upload</button>}
      {onRemove && (source || file) && <button type="button" onClick={onRemove}>Remove image</button>}
    </div>
    {error && <p role="alert">{error}</p>}
  </div>;
}

function Field({ name, value, onChange, limit }) {
  const multiline = ['description', 'description2', 'text','adoptionDescription','adoptionSummaryFallback','adoptionEmptyMessage','adoptionUnavailableMessage'].includes(name);
  const props = { value, onChange: event => onChange(event.target.value), maxLength: limit || (['imageAlt', 'insetAlt','alt'].includes(name) ? 250 : name === 'value' ? 40 : multiline ? 3000 : 200) };
  return <label className="adm-home-field">
    <span>{labelFor(name)}</span>
    {multiline ? <textarea rows={4} {...props} /> : <input {...props} />}
  </label>;
}

function OrderedControls({ index, length, onMove, onRemove }) {
  return <div className="adm-home-controls">
    <button type="button" disabled={index === 0} onClick={() => onMove(-1)} aria-label="Move up"><ArrowUp size={18} /> Up</button>
    <button type="button" disabled={index === length - 1} onClick={() => onMove(1)} aria-label="Move down"><ArrowDown size={18} /> Down</button>
    <button type="button" disabled={!onRemove} onClick={onRemove}><Trash2 size={18} /> Remove</button>
  </div>;
}

function RecordPreview({ kind, record, eligible }) {
  if (!record) return <p className="adm-home-missing">Selected record is unavailable. Choose a replacement or remove it.</p>;
  const source = kind === 'animals' ? adoptionImage(record.images?.[0], true) : mediaImage(kind, kind === 'gallery' ? record.src : record.coverImage, true);
  const status = record.archived ? 'Archived' : !record.published ? 'Draft' : kind === 'animals' ? record.status : 'Published';
  return <div className="adm-home-record-preview">
    <Photo source={source} label={record.name || record.title || 'Gallery photo'} />
    <div>
      <h3>{record.name || record.title || 'Gallery photo'}</h3>
      <p>{record.species || record.category}</p>
      <p>{record.summary || record.description || record.caption || ''}</p>
      <span className="adm-home-status">{status}{record.sample ? ' · Example' : ''}{!eligible ? ' · Not currently visible on Home' : ''}</span>
      <Link to={destinations[kind]} state={{ editRecordId: record.id }}>Edit original record <ArrowUpRight size={16} /></Link>
    </div>
  </div>;
}

async function allAnimals(signal) {
  const first = await getAdminAnimals({ page: 1 }, signal);
  const items = [...first.items];
  for (let page = 2; page <= Math.ceil(first.total / first.limit); page++) {
    const next = await getAdminAnimals({ page }, signal);
    items.push(...next.items);
  }
  return items;
}

function FeaturedEditor({ home, change, kind }) {
  const [catalog, setCatalog] = useState({ options: [], publicRecords: [], publicAnimals: [] });
  const [status, setStatus] = useState('loading');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;
    setStatus('loading');
    setCatalog({ options: [], publicRecords: [], publicAnimals: [] });
    const load = kind === 'animals'
      ? Promise.all([allAnimals(signal), getAnimals(signal)]).then(([options, records]) => ({
        options, publicRecords: records.filter(record=>record.status==='available'), publicAnimals: records,
      }))
      : Promise.all([getAdminMedia('gallery',signal),getMedia('gallery',signal),getAnimals(signal).catch(()=>[])]).then(([media,published,animals])=>({
        options:media.records.map(record=>({...record,category:media.categories.find(category=>category.id===record.categoryId)?.label||'Other'})),
        publicRecords:published.records.filter(record=>record.src),publicAnimals:animals,
      }));
    load.then(result=>{
      if(!signal.aborted){setCatalog(result);setStatus('ready');}
    }).catch(()=>{if(!signal.aborted)setStatus('error');});
    return ()=>controller.abort();
  },[kind,attempt]);

  const selection = home.featured[kind];
  const {options,publicRecords,publicAnimals} = catalog;
  const eligible = new Set(publicRecords.map(record=>record.id));
  const eligibleOptions = options.filter(record=>eligible.has(record.id));
  const autoRecords = kind === 'animals'
    ? selectHomeAnimals(publicRecords,{...selection,automatic:true})
    : selectHomeGallery(publicRecords,{...home,featured:{...home.featured,gallery:{...selection,automatic:true}}},selectHomeAnimals(publicAnimals,home.featured.animals),resolveHomeImage);
  const ids = selection.automatic ? autoRecords.map(record=>record.id) : selection.ids;
  const update = patch => change([kind],{...selection,...patch});
  const setIds = next => update({automatic:false,ids:next});
  return <section className="adm-home-panel">
    <h2>{names[kind]}</h2>
    <div className="adm-home-grid">{Object.entries(selection).filter(([key,value])=>typeof value==='string').map(([key,value])=><Field key={key} name={key} value={value} onChange={value=>change([kind,key],value)}/>)}</div>
    {status==='loading' && <p role="status">Loading shared records…</p>}
    {status==='error' && <p role="alert">Shared records could not be loaded. Selections are preserved. <button type="button" onClick={()=>setAttempt(n=>n+1)}>Retry</button></p>}
    <label className="adm-home-check"><input type="checkbox" checked={selection.automatic} disabled={status!=='ready'} onChange={event=>update({automatic:event.target.checked,ids:event.target.checked?selection.ids:ids})}/>Automatically select published records</label>
    <p>{kind==='animals' ? 'Only available, publicly visible animals appear on Home. Automatic selection uses featured animals.' : 'Automatic first picks alternate categories and avoid photos already shown above the gallery. Selected photographs lead the carousel; other public gallery photographs follow.'}</p>
    {status==='ready' && !ids.length && <p>{selection.automatic?'No eligible records for automatic selection.':'No records selected.'}</p>}
    {ids.map((id,index)=>{
      const record=options.find(record=>record.id===id)||publicRecords.find(record=>record.id===id);
      return <div className="adm-home-record" key={id}>
        <RecordPreview kind={kind} record={record} eligible={eligible.has(id)}/>
        {!selection.automatic && <>
          <label className="adm-home-field"><span>Change selection</span><select value={id} disabled={status!=='ready'} onChange={event=>setIds(ids.map((old,i)=>i===index?event.target.value:old))}>
            {!eligibleOptions.some(record=>record.id===id)&&<option value={id}>{record?.name||record?.title||'Unavailable record'} — not currently public</option>}
            {eligibleOptions.map(record=><option key={record.id} value={record.id} disabled={record.id!==id&&ids.includes(record.id)}>{record.name||record.title} · {record.category||record.species||''}</option>)}
          </select></label>
          <OrderedControls index={index} length={ids.length} onMove={direction=>{const next=[...ids];[next[index],next[index+direction]]=[next[index+direction],next[index]];setIds(next);}} onRemove={()=>setIds(ids.filter(item=>item!==id))}/>
        </>}
      </div>;
    })}
    {!selection.automatic && ids.length<limits[kind] && <label className="adm-home-field"><span>Add {names[kind].toLowerCase()} ({ids.length}/{limits[kind]})</span>
      <select value="" disabled={status!=='ready'} onChange={event=>{if(event.target.value)setIds([...ids,event.target.value]);}}>
        <option value="">Select a record</option>
        {eligibleOptions.filter(record=>!ids.includes(record.id)).map(record=><option key={record.id} value={record.id}>{record.name||record.title} · {record.category||record.species||''}</option>)}
      </select>
    </label>}
  </section>;
}

export default function Home() {
  const [content, setContent] = useState(null);
  const [saved, setSaved] = useState(null);
  const [files, setFiles] = useState({});
  const [tab, setTab] = useState(tabs[0]);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const busy = useRef(false);
  const dirty = Boolean(content && (JSON.stringify(content) !== JSON.stringify(saved) || Object.keys(files).length));
  useAdminNavigationGuard(dirty, saving);

  useEffect(() => {
    const controller = new AbortController();
    getAdminHome(controller.signal).then(data => {
      if (!controller.signal.aborted) { setContent(data); setSaved(data); }
    }).catch(error => { if (!controller.signal.aborted) setError(error.message); });
    return () => controller.abort();
  }, [attempt]);

  useEffect(() => {
    if (!dirty && !saving) return;
    const warn = event => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty, saving]);

  function change(path, value) {
    setMessage('');
    setContent(previous => {
      const next = structuredClone(previous);
      let target = next;
      path.slice(0, -1).forEach(key => { target = target[key]; });
      target[path.at(-1)] = value;
      return next;
    });
  }
  function setFile(slot, file) {
    setMessage('');
    setFiles(previous => {
      const next = { ...previous };
      if (file) next[slot] = file; else delete next[slot];
      return next;
    });
  }
  function discard() {
    if (!dirty || !window.confirm('Discard unsaved Home changes?')) return;
    setContent(saved); setFiles({}); setError(''); setMessage('');
  }
  async function save(event) {
    event.preventDefault();
    if (!dirty || busy.current) return;
    busy.current = true; setSaving(true); setError(''); setMessage('');
    try {
      const uploads = {};
      Object.entries(files).forEach(([slot, file]) => {
        if (slot.startsWith('banner:')) {
          const index = content.banners.findIndex(banner => banner.id === slot.slice(7));
          if (index !== -1) uploads[`banner${index}`] = file;
        } else uploads[slot] = file;
      });
      const result = await saveHome(content, uploads);
      setContent(result); setSaved(result); setFiles({}); setMessage('Home changes saved.');
    } catch (error) { setError(error.message); }
    finally { busy.current = false; setSaving(false); }
  }
  if (!content) return <div className="adm-home"><h1>Home</h1>{error ? <p role="alert">{error} <button onClick={() => { setError(''); setAttempt(n => n + 1); }}>Retry</button></p> : <p role="status">Loading Home content…</p>}</div>;

  const fields = (object, path, exclude = []) => Object.entries(object).filter(([key, value]) => typeof value === 'string' && !exclude.includes(key)).map(([key, value]) => <Field key={key} name={key} value={value} limit={path[0] === 'metadata' ? (key === 'title' ? 120 : 320) : undefined} onChange={value => change([...path, key], value)} />);
  const imageField = (label, path, slot, source, removable = true) => <ImageField panoramic={slot === "animalPanel" || slot === "humanPanel"} label={label} source={source} file={files[slot]} onFile={file => setFile(slot, file)} onCancel={() => setFile(slot, null)} onRemove={removable ? () => { change(path, ''); setFile(slot, null); } : undefined} />;

  return <div className="adm-home">
    <header className="adm-home-header"><div><h1>Home</h1><p>Manage the website's main page.</p></div><Link to="/" target="_blank" rel="noopener noreferrer">View website <ArrowUpRight size={18} /></Link></header>
    <nav className="adm-home-tabs" aria-label="Home settings">{tabs.map(item => <button type="button" key={item} aria-pressed={tab === item} onClick={() => setTab(item)}>{item}</button>)}</nav>
    <form onSubmit={save}>
      <fieldset disabled={saving} className="adm-home-fieldset">
        {tab === 'Hero' && <section className="adm-home-panel">
          <h2>Slider banners</h2>
          {content.banners.map((banner, index) => <div className="adm-home-panel" key={banner.id}>
            {imageField(`Banner ${index + 1}`, ['banners', index, 'file'], `banner:${banner.id}`, banner.file, false)}
            <Field name="tag" value={banner.tag} onChange={value => change(['banners', index, 'tag'], value)} />
            <OrderedControls index={index} length={content.banners.length} onMove={direction => { const next = [...content.banners]; [next[index], next[index + direction]] = [next[index + direction], next[index]]; change(['banners'], next); }} onRemove={content.banners.length > 1 ? () => { change(['banners'], content.banners.filter(item => item.id !== banner.id)); setFile(`banner:${banner.id}`, null); } : undefined} />
          </div>)}
          <button type="button" disabled={content.banners.length >= 8} onClick={() => change(['banners'], [...content.banners, { id: crypto.randomUUID(), file: '', tag: '' }])}><Plus size={18} /> Add banner</button>
        </section>}
        {tab === 'Compassion Strip' && <section className="adm-home-panel"><h2>Compassion strip</h2><div className="adm-home-grid">{fields(content.introduction, ['introduction'], ['description2','button','badge','image','imageAlt','inset','insetAlt'])}<Field name="callLabel" value={content.homepage.callLabel} onChange={value => change(['homepage','callLabel'], value)} /></div>
          {content.homepage.figures.map((figure,index) => <div className="adm-home-panel" key={index}><h3>Statistic {index+1}</h3>{fields(figure,['homepage','figures',index])}<label className="adm-home-check"><input type="checkbox" checked={figure.verified} onChange={e => change(['homepage','figures',index,'verified'],e.target.checked)} /> Verified figure — publish publicly only after confirmation</label></div>)}
        </section>}
        {tab === 'Welfare Panels' && <section className="adm-home-panel"><h2>Welfare panels</h2><Field name="heading" value={content.work.heading} onChange={value => change(['work','heading'],value)} />
          {['animal','human'].map((kind,index) => <div className="adm-home-panel" key={kind}><h3>{kind === 'animal' ? 'Animal welfare' : 'Human welfare'}</h3>{fields(content.homepage[kind],['homepage',kind])}{imageField('Panel photograph',['work',`${kind}PanelImage`],`${kind}Panel`,content.work[`${kind}PanelImage`])}
          {[index*2,index*2+1].map(i => <Field key={i} name="title" value={content.work.cards[i].title} onChange={value => change(['work','cards',i,'title'],value)} />)}
          {content.homepage[kind].labels.map((label,i) => <label className="adm-home-field" key={i}><span>{(kind === "animal" ? ["Report an Animal", "Volunteer", "Donate Supplies", "Rehome Your Pet", "Donate Funds"] : ["Report a Human in Need", "Request Help", "Volunteer", "Donate Supplies", "Donate Funds"])[i]} button label</span><input maxLength={200} value={label} onChange={e => change(['homepage',kind,'labels',i],e.target.value)} /></label>)} </div>)}
        </section>}
        {tab === 'Adoption' && <><section className="adm-home-panel"><h2>Adoption photograph</h2>{imageField('Large adoption photograph',['homepage','adoptionImage'],'adoptionImage',content.homepage.adoptionImage)}<Field name="imageAlt" value={content.homepage.adoptionAlt} onChange={value => change(['homepage','adoptionAlt'],value)} /></section>
          <section className="adm-home-panel"><h2>Adoption text</h2><div className="adm-home-grid">{['adoptionDescription','adoptionProfileButton','adoptionSummaryFallback','adoptionEmptyMessage','adoptionUnavailableMessage'].map(key=><Field key={key} name={key} value={content.homepage[key]} onChange={value=>change(['homepage',key],value)}/>)}</div></section>
          <FeaturedEditor key="animals" kind="animals" home={content} change={(path,value)=>change(['featured',...path],value)}/></>}
        {tab === 'Gallery' && <FeaturedEditor key="gallery" kind="gallery" home={content} change={(path,value) => change(['featured',...path],value)} />}
        {tab === 'SEO' && <section className="adm-home-panel"><h2>Search & sharing</h2>{fields(content.metadata, ['metadata'], ['ogImage'])}{imageField('Social sharing image', ['metadata', 'ogImage'], 'ogImage', content.metadata.ogImage)}</section>}
      </fieldset>
      <div className="adm-home-save">
        <div aria-live="polite">{error ? <p role="alert">{error}</p> : <p>{message || (dirty ? 'Unsaved changes' : 'All changes saved')}</p>}</div>
        <div className="adm-home-controls"><button type="button" disabled={!dirty || saving} onClick={discard}>Discard</button><button className="adm-home-primary" type="submit" disabled={!dirty || saving}><Save size={18} /> {saving ? 'Saving…' : 'Save changes'}</button></div>
      </div>
    </form>
  </div>;
}
