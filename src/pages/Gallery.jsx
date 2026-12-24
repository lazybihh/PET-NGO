import { useSettings, usePageMetadata } from '../services/settingsService';
import PageLoading from '../components/PageLoading';
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Camera, ChevronLeft, ChevronRight, Maximize2, X, Search, PawPrint } from 'lucide-react';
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
          <div aria-live="polite"><strong>{photo.title}</strong><span>{photo.category}{photo.sample && ' · Representative image'}</span></div>
        </div>
      </div>
    </dialog>
  );
}

export default function Gallery() {
  const { data, status } = useMedia('gallery');
  const { settings } = useSettings();
  usePageMetadata(data.metadata ? { ...data.metadata, ogImage: data.metadata.ogImage || settings.metadata.ogImage } : settings.metadata);
  if (status === 'loading') return <PageLoading />;
  if (status !== 'ready') return <section className="gal-page gal-container" role="status">{status === 'loading' ? 'Loading photographs…' : 'Unable to load photographs. Please refresh to try again.'}</section>;
  return <GalleryContent data={data} />;
}

function GalleryContent({ data }) {
  const records = data.records;
  const categories = ['All', ...data.categories.map(category => category.label)];
  const [params, setParams] = useSearchParams();
  const category = categories.includes(params.get('category')) ? params.get('category') : categories[0];
  const query = params.get('q') || '';
  const [limit, setLimit] = useState(12);
  const [ratios, setRatios] = useState({});
  const [preview, setPreview] = useState(null);
  const [width, setWidth] = useState(0);
  const grid = useRef(null);
  const requested = useRef(new Set());
  const filtered = records.filter(p => (category === categories[0] || p.category === category) && `${p.title} ${p.category}`.toLowerCase().includes(query.trim().toLowerCase()));
  const batch = filtered.slice(0, limit);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(grid.current);
    return () => observer.disconnect();
  }, []);

  /* Read each photograph's natural proportions before it is placed, so nothing jumps. 0 marks a failed file. */
  useEffect(() => {
    batch.forEach(({ src }) => {
      if (requested.current.has(src)) return;
      requested.current.add(src);
      const image = new Image();
      const save = ratio => setRatios(old => ({ ...old, [src]: ratio }));
      image.onload = () => save(image.naturalHeight / image.naturalWidth || 0);
      image.onerror = () => save(0);
      image.src = src;
    });
  });

  /* Place photographs in order, each into the shortest column, stopping at the first still loading. */
  const pending = batch.findIndex(p => ratios[p.src] === undefined);
  const ready = (pending < 0 ? batch : batch.slice(0, pending)).filter(p => ratios[p.src] > 0);
  const gap = width < 600 ? 9 : 14;
  const count = width >= 1100 ? 4 : width >= 700 ? 3 : width >= 270 ? 2 : 1;
  const size = (width - gap * (count - 1)) / count;
  const heights = Array(count).fill(0);
  const placed = ready.map(photo => {
    const column = heights.indexOf(Math.min(...heights));
    const top = heights[column];
    const height = size * ratios[photo.src];
    heights[column] += height + gap;
    return { photo, style: { left: column * (size + gap), top, width: size, height } };
  });
  /* A handful of photographs sits centred instead of leaving empty columns. */
  const used = heights.filter(Boolean).length;
  const offset = used && used < count ? (count - used) * (size + gap) / 2 : 0;

  function update(key, value) {
    setLimit(12);
    setParams(old => {
      const next = new URLSearchParams(old);
      if (value) next.set(key, value); else next.delete(key);
      return next;
    }, { replace: true });
  }
  function open(photo, trigger) {
    const photos = filtered.filter(p => ratios[p.src] !== 0);
    setPreview({ photos, initial: photos.findIndex(p => p.id === photo.id), trigger });
  }
  return (
    <section className="gal-page" aria-labelledby="gal-title">
      <div className="gal-container">
        <header className="gal-head">
          <Camera className="gal-camera" aria-hidden="true" />
          <h1 id="gal-title">{data.heading}</h1>
          {data.intro && (data.pageCopy || data.intro !== 'Explore the many ways care, companionship and community support can make a difference for animals and people.') && <p className="gal-intro-text">{data.intro}</p>}
          <PawPrint className="gal-paw" aria-hidden="true" />
        </header>
        <div className="gal-tools">
          <div className="gal-search"><Search size={19} aria-hidden="true" /><input type="search" aria-label="Search photographs" placeholder={data.pageCopy?.searchPlaceholder || 'Search in gallery…'} value={query} onChange={e => update('q', e.target.value)} /></div>
          <div className="gal-filters" role="group" aria-label="Photo categories">
            {categories.map(c => <button type="button" key={c} aria-pressed={category === c} onClick={() => update('category', c === categories[0] ? '' : c)}>{c}</button>)}
          </div>
        </div>
        <div ref={grid} className="gal-grid" style={{ height: Math.max(0, ...heights) - (ready.length ? gap : 0) }}>
          {placed.map(({ photo, style }) => <button type="button" key={photo.id} className="gal-tile" style={{ ...style, left: style.left + offset }} aria-label={`View photo: ${photo.title}`} onClick={e => open(photo, e.currentTarget)}>
            <img src={photo.src} alt={photo.alt || photo.title} loading="lazy" decoding="async" />
            <span aria-hidden="true"><Maximize2 size={16} /></span>
          </button>)}
        </div>
        {pending >= 0 && <p className="gal-status" role="status">Loading photographs…</p>}
        {!filtered.length && <div className="gal-status"><p>No matching photographs.</p><button type="button" className="gal-button" onClick={() => { setLimit(12); setParams({}, { replace: true }); }}>Show all photographs</button></div>}
        {limit < filtered.length && <div className="gal-status"><button type="button" className="gal-button" disabled={pending >= 0} onClick={() => setLimit(n => n + 12)}>Load more photos</button></div>}
      </div>
      {preview && <PhotoViewer {...preview} onClose={() => setPreview(null)} />}
    </section>
  );
}
