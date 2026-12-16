import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Camera, ChevronLeft, ChevronRight, Maximize2, X, ImageOff, Search } from 'lucide-react';
import './Gallery.css';

const categories = ['All photos', 'Animal rescue & care', 'Animal feeding', 'Human welfare', 'Community & volunteers', 'Adoption portraits'];
const records = [
  ['home/animal-rescue.jpg', 1, 'Veterinary care for a dog'],
  ['home/animal-feeding.jpg', 2, 'Food and water for street dogs'],
  ['home/gallery-3.jpg', 3, 'Warm clothing and community support'],
  ['home/gallery-1.jpg', 1, 'A cat resting outdoors'],
  ['volunteer-intro.jpg', 4, 'Volunteers caring for dogs'],
  ['adoption-1.jpg', 5, 'Tan and white dog portrait'],
  ['home/activity-1.jpg', 1, 'Caregivers bathing a dog'],
  ['home/gallery-2.jpg', 2, 'Volunteers providing water to cattle'],
  ['home/human-welfare.jpg', 3, 'A volunteer offering a meal'],
  ['home/gallery-4.jpg', 1, 'Cats resting in a shelter'],
  ['home/activity-2.jpg', 4, 'Animal welfare awareness session'],
  ['adoption-2.jpg', 5, 'Ginger and white cat portrait'],
  ['about/our-story.jpg', 2, 'Feeding dogs outdoors'],
  ['request-help-intro.jpg', 3, 'Distribution of essential supplies'],
  ['donate-supplies-intro.jpg', 4, 'Community supplies collection'],
  ['adoption-3.jpg', 5, 'Black and tan dog portrait'],
  ['about/about-intro.jpg', 1, 'A caregiver with a dog and cat'],
  ['home/gallery-5.jpg', 4, 'Volunteers sorting donated supplies'],
  ['adoption-4.jpg', 5, 'White and brown dog portrait'],
  ['adoption-5.jpg', 5, 'Black and white cat portrait'],
  ['adoption-6.jpg', 5, 'Golden brown dog portrait'],
].map(([file, category, title]) => ({ id: file, src: `/images/${file}`, category: categories[category], title }));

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
          {failed ? <p>Photograph unavailable.</p> : <img key={photo.id} src={photo.src} alt={photo.title} onError={() => setFailed(true)} />}
          <button type="button" disabled={photos.length < 2} onClick={() => move(1)} aria-label="Next photograph"><ChevronRight /></button>
        </div>
        <div className="gal-viewer-bottom">
          <div aria-live="polite"><strong>{photo.title}</strong><span>{photo.category} · Illustrative image</span></div>
        </div>
      </div>
    </dialog>
  );
}

export default function Gallery() {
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
    const photos = filtered.filter(p => !failed.includes(p.id));
    setPreview({ photos, initial: photos.findIndex(p => p.id === photo.id), trigger });
  }
  return (
    <section className="gal-page" aria-labelledby="gal-title">
      <div className="gal-container">
        <nav className="gal-crumb" aria-label="Breadcrumb"><Link to="/">Home</Link><ChevronRight size={16} aria-hidden="true"/><span aria-current="page">Gallery</span></nav>
        <header className="gal-intro">
          <div><span className="gal-eyebrow"><Camera size={18} aria-hidden="true"/> Through the lens</span><h1 id="gal-title">Compassion in pictures.</h1></div>
          <p>Explore the many ways care, companionship and community support can make a difference for animals and people.</p>
        </header>
        <section className="gal-collection" aria-labelledby="gal-collection-title">
          <div className="gal-heading"><h2 id="gal-collection-title">Photo collection</h2><div className="gal-search"><Search size={21} aria-hidden="true"/><input type="search" aria-label="Search photographs" placeholder="Search photographs…" value={query} onChange={e => search(e.target.value)}/>{query && <button type="button" aria-label="Clear search" onClick={() => search('')}><X size={18}/></button>}</div></div>
          <div className="gal-filters" aria-label="Photo categories">
            {categories.map(c => <button type="button" key={c} aria-pressed={category === c} onClick={() => choose(c)}>{c}</button>)}
          </div>
          <label className="gal-select">Category<select value={category} onChange={e => choose(e.target.value)}>{categories.map(c => <option key={c}>{c}</option>)}</select></label>
          <p className="gal-note">Illustrative photographs of animal and community welfare. These images are not verified records of Kind Pet Soul activities.</p>
          <div className="gal-results"><span aria-live="polite">{filtered.length} {filtered.length === 1 ? 'photograph' : 'photographs'} · {category}</span>{(query || category !== categories[0]) && <button type="button" onClick={reset}>Reset filters</button>}</div>
          {!filtered.length && <div className="gal-empty"><Search size={28}/><h3>No matching photographs</h3><p>Try another search or choose a different category.</p><button type="button" onClick={reset}>Show all photographs</button></div>}
          <div className="gal-grid">
            {shown.map(photo => <figure key={photo.id} className={`gal-photo${photo.category === categories[5] ? ' gal-portrait' : ''}`}>
              {failed.includes(photo.id) ? <div className="gal-missing"><ImageOff aria-hidden="true"/> Photograph unavailable</div> :
                <button type="button" className="gal-trigger" aria-label={`View photo: ${photo.title}`} onClick={e => open(photo, e.currentTarget)}>
                  <img src={photo.src} alt={photo.title} loading="lazy" decoding="async" onError={() => setFailed(old => [...old, photo.id])}/>
                  <span className="gal-expand"><Maximize2 size={14} aria-hidden="true"/> View photo</span>
                </button>}
              <figcaption><span>{photo.category}</span><h3>{photo.title}</h3></figcaption>
            </figure>)}
          </div>
          <div className="gal-more"><span>Showing {shown.length} of {filtered.length} photographs</span>{shown.length < filtered.length && <button type="button" onClick={() => setLimit(n => n + 12)}>Load more photos</button>}</div>
        </section>
      </div>
      {preview && <PhotoViewer {...preview} onClose={() => setPreview(null)}/>}
    </section>
  );
}
