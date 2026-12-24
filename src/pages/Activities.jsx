import MobileParagraph from '../components/MobileParagraph';
import PageLoading from '../components/PageLoading';
import { useSettings, usePageMetadata } from '../services/settingsService';
import { useEffect, useState, useLayoutEffect, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Maximize2, X, ArrowUpRight, CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Image as ImageIcon, MapPin, Search } from 'lucide-react';
import { formatMediaDate } from '../data/mediaData';
import { useMedia } from '../services/mediaService';
import './Activities.css';

function PhotoButton({ photo, onClick, onFailure }) {
  const [failed, setFailed] = useState(false);
  if (!photo.src || failed) {
    return <div className="act-placeholder"><ImageIcon aria-hidden="true" /> Photograph unavailable</div>;
  }
  return (
    <button type="button" className="act-photo-trigger" onClick={onClick}
      aria-label={`View photo: ${photo.alt || 'Activity photograph'}`}>
      <img src={photo.src} alt={photo.alt} onError={() => { setFailed(true); onFailure(photo.src); }} />
      <span className="act-view-label"><Maximize2 size={16} aria-hidden="true" /></span>
    </button>
  );
}

function PhotoPreview({ photos, initialIndex, onClose, trigger, onFailure }) {
  const [index, setIndex] = useState(initialIndex);
  const [failed, setFailed] = useState(false);
  const dialog = useRef(null);
  const touch = useRef(null);
  const photo = photos[index];
  const multiple = photos.length > 1;

  function move(delta) {
    if (!multiple) return;
    setFailed(false);
    setIndex(i => (i + delta + photos.length) % photos.length);
  }

  useEffect(() => {
    const node = dialog.current;
    const previous = trigger;
    const overflow = document.body.style.overflow;
    const rootOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    node.showModal();
    document.body.style.overflow = 'hidden';
    return () => {
      node.close();
      document.body.style.overflow = overflow;
      document.documentElement.style.overflow = rootOverflow;
      previous?.focus({ preventScroll: true });
    };
  }, [trigger]);

  function handleKey(event) {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      move(event.key === 'ArrowLeft' ? -1 : 1);
    }
  }

  function finishSwipe(event) {
    if (touch.current === null) return;
    const dx = event.changedTouches[0].clientX - touch.current;
    if (Math.abs(dx) > 55) move(dx > 0 ? -1 : 1);
    touch.current = null;
  }

  return (
    <dialog ref={dialog} className="act-lightbox" aria-label="Photo preview"
      onCancel={onClose} onKeyDown={handleKey}
      onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="act-viewer">
        <header>
          <span>Photo preview</span>
          <button type="button" aria-label="Close photo preview" onClick={onClose}><X /></button>
        </header>
        <div className="act-stage" onTouchEnd={finishSwipe}
          onTouchStart={event => { touch.current = event.touches[0].clientX; }}
          onTouchCancel={() => { touch.current = null; }}>
          {multiple && <button type="button" aria-label="Previous photo" onClick={() => move(-1)}><ChevronLeft /></button>}
          {failed ? <span>Photograph unavailable</span> :
            <img key={photo.src} src={photo.src} alt={photo.alt} onError={() => { setFailed(true); onFailure(photo.src); }} />}
          {multiple && <button type="button" aria-label="Next photo" onClick={() => move(1)}><ChevronRight /></button>}
        </div>
        <footer aria-live="polite">
          <span>{failed ? 'Photograph unavailable' : photo.caption || photo.alt}</span>
          <span>{index + 1} / {photos.length}</span>
        </footer>
      </div>
    </dialog>
  );
}

function cover(item) {
  return { src: item.coverImage, alt: item.coverAlt, caption: item.title, sample: item.sample };
}

function useGallery() {
  const [preview, setPreview] = useState(null);
  const failures = useRef(new Set());
  const onFailure = src => failures.current.add(src);

  function photoButton(group, index) {
    const photo = group[index];
    function open(event) {
      const photos = group.filter(p => p.src && !failures.current.has(p.src));
      const initialIndex = photos.indexOf(photo);
      if (initialIndex >= 0) setPreview({ photos, initialIndex, trigger: event.currentTarget });
    }
    return <PhotoButton key={photo.src} photo={photo} onClick={open} onFailure={onFailure} />;
  }

  const viewer = preview && (
    <PhotoPreview {...preview} onFailure={onFailure} onClose={() => setPreview(null)} />
  );
  return { photoButton, viewer };
}

function Metadata({ item }) {
  const date = formatMediaDate(item.eventDate || item.publishedAt);
  if (!date && !item.location) return null;
  return (
    <div className="act-meta">
      {date && <span><CalendarDays size={18} />{date}</span>}
      {item.location && <span><MapPin size={18} />{item.location}</span>}
    </div>
  );
}

// Human-focused categories take the blue accent.
const tone = category => /human/i.test(category || '') ? 'blue' : undefined;

function ActivityCard({ item, photo, mixed, linkText }) {
  const url = '/activities/' + item.slug;
  return (
    <article className="act-card">
      {photo}
      <div className="act-card-body">
        <span className="act-eyebrow" data-tone={tone(item.category)}>{item.category}{!PREVIEW && item.sample && mixed && ' · Example'}</span>
        <h3><Link to={url}>{item.title}</Link></h3>
        <Metadata item={item} />
        <p>{item.summary}</p>
        <Link className="act-read" to={url}>{linkText} <ArrowUpRight size={19} /></Link>
      </div>
    </article>
  );
}

const PREVIEW = import.meta.env.DEV || import.meta.env.VITE_CLIENT_PREVIEW === 'true';
const pageSize = 6;
const activityDate = item => Date.parse(item.eventDate || item.publishedAt);


export default function Activities() {
  const { data, status } = useMedia('activities');
  const { settings } = useSettings();
  usePageMetadata(data.metadata ? { ...data.metadata, ogImage: data.metadata.ogImage || settings.metadata.ogImage } : settings.metadata);
  if (status === 'loading') return <PageLoading />;
  if (status !== 'ready') return <section className="act-page act-container" role="status">{status === 'loading' ? 'Loading activities…' : 'Unable to load activities. Please refresh to try again.'}</section>;
  return <ActivitiesContent data={data} />;
}

function ActivitiesContent({ data }) {
  const visibleActivities = data.records;
  const copy = data.pageCopy || {};
  const cardLinkText = copy.cardLinkText || 'View activity';
  const activityCategories = data.categories.map(category => category.label);
  const categories = ['All', ...activityCategories];
  const canSort = new Set(visibleActivities.map(activityDate).filter(Number.isFinite)).size > 1;

  const { photoButton, viewer } = useGallery();
  const heading = useRef(null);
  const reposition = useRef(false);
  const filterRef = useRef(null);
  const measureRef = useRef(null);
  const [compactCategories, setCompactCategories] = useState(true);
  useLayoutEffect(() => {
    const updateLayout = () => {
      if (filterRef.current && measureRef.current) {
        setCompactCategories(measureRef.current.getBoundingClientRect().width > filterRef.current.clientWidth);
      }
    };
    updateLayout();
    const observer = new ResizeObserver(updateLayout);
    observer.observe(filterRef.current);
    observer.observe(measureRef.current);
    return () => observer.disconnect();
  }, []);
  const [params, setParams] = useSearchParams();
  const query = params.get('q') || '';
  const category = activityCategories.includes(params.get('category')) ? params.get('category') : 'All';
  const sort = canSort && params.get('sort') === 'oldest' ? 'oldest' : 'newest';
  const active = Boolean(query.trim() || category !== 'All' || sort !== 'newest');
  const pinned = !active && visibleActivities.find(item => item.featured);
  const filtered = visibleActivities.filter(item =>
    item !== pinned && (category === 'All' || item.category === category) &&
    [item.title, item.summary, item.location, item.category]
      .join(' ').toLowerCase().includes(query.trim().toLowerCase())
  );
  if (canSort) {
    filtered.sort((a, b) => {
      const first = activityDate(a);
      const second = activityDate(b);
      if (!Number.isFinite(first) || !Number.isFinite(second)) {
        return Number.isFinite(second) - Number.isFinite(first);
      }
      return sort === 'oldest' ? first - second : second - first;
    });
  }
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const page = Math.min(totalPages, Math.max(1, parseInt(params.get('page'), 10) || 1));
  const featured = page === 1 && pinned;
  const start = (page - 1) * pageSize;
  const results = filtered.slice(start, start + pageSize);
  const photos = (featured ? [featured, ...results] : results).map(cover);

  useLayoutEffect(() => {
    if (!reposition.current) return;
    const top = document.querySelector('.nav-header')?.offsetHeight || 0;
    const target = heading.current;
    window.scrollBy({ top: target.getBoundingClientRect().top - top - 18, behavior: 'instant' });
    if (reposition.current === 'page') target.focus({ preventScroll: true });
    reposition.current = false;
  }, [params]);

  function update(key, value) {
    const next = new URLSearchParams(params);
    if (!value || value === 'All' || value === 'newest') next.delete(key);
    else next.set(key, value);
    if (key !== 'page') next.delete('page');
    const showFeature = !next.get('q')?.trim() && !next.has('category') && !next.has('sort');
    reposition.current = key === 'page' ? 'page' : Boolean(featured) !== showFeature;
    setParams(next, { replace: key === 'q' });
  }

  function reset() {
    reposition.current = 'page';
    setParams({});
  }

  return (
    <div className="act-page">
      {viewer}
      <header className="act-container act-intro">
        <span className="act-kicker">{copy.eyebrow || 'OUR ACTIVITIES'}</span>
        <h1>{data.heading}</h1>
        {data.intro && (data.pageCopy || data.intro !== 'Explore how neighbours and volunteers can support animals and families in Rohtak.') && <p>{data.intro}</p>}
        {!PREVIEW && visibleActivities.some(item => item.sample) && <p>Examples and representative photos do not document verified NGO events.</p>}
      </header>
      <section className="act-container act-list" aria-labelledby="act-list-heading">
        <div className="act-list-top">
          <h2 className="act-hidden" id="act-list-heading" ref={heading} tabIndex={-1}>All activities</h2>
          <div className="act-controls">
            <label className="act-search">
              <Search size={20} aria-hidden="true" />
              <input type="search" aria-label="Search activities" placeholder="Search activities"
                value={query} onChange={e => update('q', e.target.value)} />
            </label>
            {canSort && (
              <label className="act-sort">
                Sort by
                <span className="act-select-wrap">
                  <select value={sort} onChange={e => update('sort', e.target.value)}>
                    <option value="newest">Newest first</option>
                    <option value="oldest">Oldest first</option>
                  </select>
                  <ChevronDown aria-hidden="true" />
                </span>
              </label>
            )}
          </div>
        </div>
        <div className="act-category-area" ref={filterRef}>
          <div className="act-measure" aria-hidden="true">
            <div className="act-filters" ref={measureRef}>
              {categories.map(cat => <span key={cat}>{cat}</span>)}
            </div>
          </div>
          {compactCategories ? (
            <label className="act-category-select">
              <span>Category</span>
              <span className="act-select-wrap">
                <select value={category} onChange={e => update('category', e.target.value)}>
                  {categories.map(cat => (
                    <option key={cat} value={cat}>{cat === 'All' ? 'All categories' : cat}</option>
                  ))}
                </select>
                <ChevronDown aria-hidden="true" />
              </span>
            </label>
          ) : (
            <div className="act-filters" role="group" aria-label="Activity categories">
              {categories.map(cat => (
                <button key={cat} type="button" aria-pressed={category === cat}
                  onClick={() => update('category', cat)}>
                  {cat}
                </button>
              ))}
            </div>
          )}
        </div>
      {featured && (
        <section className="act-feature-section">
          <div className="act-feature">
            {photoButton(photos, 0)}
            <div>
              <span className="act-eyebrow" data-tone={tone(featured.category)}>{copy.featuredLabel || 'Featured'} · {featured.category}{!PREVIEW && featured.sample && visibleActivities.some(other => !other.sample) && ' · Example'}</span>
              <h2><Link to={'/activities/' + featured.slug}>{featured.title}</Link></h2>
              <MobileParagraph>{featured.summary}</MobileParagraph>
              <Metadata item={featured} />
              <Link className="act-button" to={'/activities/' + featured.slug}>
                {cardLinkText} <ArrowUpRight size={19} />
              </Link>
            </div>
          </div>
        </section>
      )}
        <div className="act-results-bar">
          <span role="status">
            {totalPages > 1 && `${start + 1}–${start + results.length} of `}
            {filtered.length} {filtered.length === 1 ? 'activity' : 'activities'}
          </span>
          {active && <button type="button" className="act-clear" onClick={reset}>Reset filters</button>}
        </div>
        {results.length ? (
          <div className="act-grid">
            {results.map((item, index) => (
              <ActivityCard linkText={cardLinkText} key={item.id} mixed={visibleActivities.some(other => !other.sample)} item={item} photo={photoButton(photos, featured ? index + 1 : index)} />
            ))}
          </div>
        ) : (
          <div className="act-empty">
            <h3>No matching activities</h3>
            <p>Try a different search or category.</p>
            <button type="button" className="act-button" onClick={reset}>Clear filters</button>
          </div>
        )}
        {totalPages > 1 && (
          <nav className="act-pagination" aria-label="Activity pages">
            <button aria-label="Previous page" disabled={page === 1} onClick={() => update('page', page - 1)}>
              <ChevronLeft />
            </button>
            {Array.from({ length: totalPages }, (_, i) => (
              <button key={i} aria-current={page === i + 1 ? 'page' : undefined}
                onClick={() => update('page', i + 1)}>{i + 1}</button>
            ))}
            <button aria-label="Next page" disabled={page === totalPages} onClick={() => update('page', page + 1)}>
              <ChevronRight />
            </button>
          </nav>
        )}
      </section>
    </div>
  );
}
