import MobileParagraph from '../components/MobileParagraph';
import PageLoading from '../components/PageLoading';
import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Camera, ChevronLeft, ChevronRight, Maximize2, X, ImageOff, Search } from 'lucide-react';
import './Gallery.css';
import { useMedia } from '../services/mediaService';

function PhotoViewer({ photos, initial, onClose, trigger }) {
  const [index, setIndex] = useState(initial);
  const [failed, setFailed] = useState(false);
  const dialog = useRef(null);
  const start = useRef(null);
  const photo = photos[index];
  function move(delta) {
    setFailed(false);
    setIndex(i => (i + delta + photos.length) % photos.length);
  }
  useEffect(() => {
    const node = dialog.current;
    const overflow = document.body.style.overflow;
    const rootOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    node.showModal();
    document.body.style.overflow = 'hidden';
    return () => {
      node.close();
      document.body.style.overflow = overflow;
      document.documentElement.style.overflow = rootOverflow;
      trigger?.focus({ preventScroll: true });
    };
  }, [trigger]);
  return (
    <dialog ref={dialog} className="gal-viewer" aria-label="Full photograph preview"
      onCancel={e => { e.preventDefault(); onClose(); }}
      onKeyDown={e => {
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
          e.preventDefault(); move(e.key === 'ArrowRight' ? 1 : -1);
        }
      }} onClick={e => { if (e.target === dialog.current) onClose(); }}>
      <div className="gal-viewer-inner">
        <div className="gal-viewer-top">
          <span aria-live="polite">{index + 1} / {photos.length}</span>
          <button type="button" autoFocus onClick={onClose} aria-label="Close preview"><X /></button>
        </div>
        <div className="gal-viewer-stage" onTouchStart={e => { start.current = [e.touches[0].clientX, e.touches[0].clientY]; }}
          onTouchCancel={() => { start.current = null; }} onTouchEnd={e => {
            if (!start.current) return;
            const dx = e.changedTouches[0].clientX - start.current[0];
            const dy = e.changedTouches[0].clientY - start.current[1];
            if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) move(dx < 0 ? 1 : -1);
            start.current = null;
          }}>
          <button type="button" disabled={photos.length < 2} onClick={() => move(-1)} aria-label="Previous photograph"><ChevronLeft /></button>
          {failed ? <p>Photograph unavailable.</p> : <img key={photo.id} src={photo.src} alt={photo.alt || photo.title} onError={() => setFailed(true)} />}
          <button type="button" disabled={photos.length < 2} onClick={() => move(1)} aria-label="Next photograph"><ChevronRight /></button>
        </div>
        <div className="gal-viewer-bottom">
          <div aria-live="polite"><strong>{photo.title}</strong><span>{photo.category}</span></div>
        </div>
      </div>
    </dialog>
  );
}

export default function Gallery() {
  const { data, status } = useMedia('gallery');
  if (status === 'loading') return <PageLoading />;
  if (status !== 'ready') return <section className="gal-page gal-container" role="status">{status === 'loading' ? 'Loading photographs…' : 'Unable to load photographs. Please refresh to try again.'}</section>;
  return <GalleryContent data={data} />;
}

function GalleryContent({ data }) {
  const records = data.records;
  const categories = ['All photos', ...data.categories.map(category => category.label)];
  const [params, setParams] = useSearchParams();
  const category = categories.includes(params.get('category')) ? params.get('category') : categories[0];
  const query = params.get('q') || '';
  const [limit, setLimit] = useState(12);
  const [failed, setFailed] = useState([]);
  const [preview, setPreview] = useState(null);
  const filtered = records.filter(p => (category === categories[0] || p.category === category) && `${p.title} ${p.category}`.toLowerCase().includes(query.trim().toLowerCase()));
  const shown = filtered.slice(0, limit);
  function choose(value) {
    setLimit(12);
    setParams(old => {
      const next = new URLSearchParams(old);
      if (value === categories[0]) next.delete('category'); else next.set('category', value);
      return next;
    }, { replace: true });
  }
  function search(value) {
    setLimit(12);
    setParams(old => {
      const next = new URLSearchParams(old);
      if (value) next.set('q', value); else next.delete('q');
      return next;
    }, { replace: true });
  }
  function reset() {
    setLimit(12);
    setParams({}, { replace: true });
  }
  function open(photo, trigger) {
    const photos = filtered.filter(p => !failed.includes(`${p.id}|${p.src}`));
    setPreview({ photos, initial: photos.findIndex(p => p.id === photo.id), trigger });
  }
  return (
    <section className="gal-page" aria-labelledby="gal-title">
      <div className="gal-container">
        <nav className="gal-crumb" aria-label="Breadcrumb"><Link to="/">Home</Link><ChevronRight size={16} aria-hidden="true"/><span aria-current="page">Gallery</span></nav>
        <header className="gal-intro">
          <div><span className="gal-eyebrow"><Camera size={18} aria-hidden="true"/> Through the lens</span><h1 id="gal-title">{data.heading}</h1></div>
          <MobileParagraph>{data.intro}</MobileParagraph>
        </header>
        <section className="gal-collection" aria-labelledby="gal-collection-title">
          <div className="gal-heading"><h2 id="gal-collection-title">Photo collection</h2><div className="gal-search"><Search size={21} aria-hidden="true"/><input type="search" aria-label="Search photographs" placeholder="Search photographs…" value={query} onChange={e => search(e.target.value)}/>{query && <button type="button" aria-label="Clear search" onClick={() => search('')}><X size={18}/></button>}</div></div>
          <div className="gal-filters" aria-label="Photo categories">
            {categories.map(c => <button type="button" key={c} aria-pressed={category === c} onClick={() => choose(c)}>{c}</button>)}
          </div>
          <label className="gal-select">Category<select value={category} onChange={e => choose(e.target.value)}>{categories.map(c => <option key={c}>{c}</option>)}</select></label>
          {records.some(photo => photo.sample) && <p className="gal-note">Representative images do not document verified Kind Pet Soul activities.{records.some(photo => !photo.sample) && " Example photographs are identified below."}</p>}
          <div className="gal-results"><span aria-live="polite">{filtered.length} {filtered.length === 1 ? 'photograph' : 'photographs'} · {category}</span>{(query || category !== categories[0]) && <button type="button" onClick={reset}>Reset filters</button>}</div>
          {!filtered.length && <div className="gal-empty"><Search size={28}/><h3>No matching photographs</h3><p>Try another search or choose a different category.</p><button type="button" onClick={reset}>Show all photographs</button></div>}
          <div className="gal-grid">
            {shown.map(photo => <figure key={photo.id} className={`gal-photo${photo.portrait ? ' gal-portrait' : ''}`}>
              {failed.includes(`${photo.id}|${photo.src}`) ? <div className="gal-missing"><ImageOff aria-hidden="true"/> Photograph unavailable</div> :
                <button type="button" className="gal-trigger" aria-label={`View photo: ${photo.title}`} onClick={e => open(photo, e.currentTarget)}>
                  <img src={photo.src} alt={photo.alt || photo.title} loading="lazy" decoding="async" onError={() => setFailed(old => [...old, `${photo.id}|${photo.src}`])}/>
                  <span className="gal-expand"><Maximize2 size={14} aria-hidden="true"/> View photo</span>
                </button>}
              <figcaption><span>{photo.category}{photo.sample && records.some(record => !record.sample) && ' · Example'}</span><h3>{photo.title}</h3></figcaption>
            </figure>)}
          </div>
          <div className="gal-more"><span>Showing {shown.length} of {filtered.length} photographs</span>{shown.length < filtered.length && <button type="button" onClick={() => setLimit(n => n + 12)}>Load more photos</button>}</div>
        </section>
      </div>
      {preview && <PhotoViewer {...preview} onClose={() => setPreview(null)}/>}
    </section>
  );
}
