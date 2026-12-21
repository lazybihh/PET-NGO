import MobileParagraph from '../components/MobileParagraph';
import PageLoading from '../components/PageLoading';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowUpRight, Search, ChevronLeft, ChevronRight, Image as ImageIcon, Maximize2, X
} from 'lucide-react';
import { formatMediaDate } from '../data/mediaData';
import { useMedia } from '../services/mediaService';
import { useSettings, usePageMetadata } from '../services/settingsService';
import './Stories.css';

function PhotoButton({ photo, onClick }) {
  const [failed, setFailed] = useState(false);
  if (!photo.src || failed) {
    return <div className="sts-placeholder"><ImageIcon aria-hidden="true" /> Photograph unavailable</div>;
  }
  return (
    <button type="button" className="sts-photo-trigger" onClick={onClick}
      aria-label={`View photo: ${photo.alt}`} data-portrait={photo.portrait}>
      <img src={photo.src} alt={photo.alt} onError={() => setFailed(true)} />
      <span className="sts-view-label"><Maximize2 size={14} aria-hidden="true" /> View photo</span>
    </button>
  );
}

function PhotoPreview({ photos, initialIndex, onClose }) {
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
    const previous = document.activeElement;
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
  }, []);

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
    <dialog ref={dialog} className="sts-lightbox" aria-label="Photo preview"
      onCancel={onClose} onKeyDown={handleKey}
      onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="sts-viewer">
        <header>
          <span>Photo preview</span>
          <button type="button" aria-label="Close photo preview" onClick={onClose}><X /></button>
        </header>
        <div className="sts-stage" onTouchEnd={finishSwipe}
          onTouchStart={event => { touch.current = event.touches[0].clientX; }}
          onTouchCancel={() => { touch.current = null; }}>
          {multiple && <button type="button" aria-label="Previous photo" onClick={() => move(-1)}><ChevronLeft /></button>}
          {failed ? <span>Photograph unavailable</span> :
            <img key={photo.src} src={photo.src} alt={photo.alt} onError={() => setFailed(true)} />}
          {multiple && <button type="button" aria-label="Next photo" onClick={() => move(1)}><ChevronRight /></button>}
        </div>
        <footer aria-live="polite">
          <span>{photo.caption || photo.alt}</span>
          <span>{index + 1} / {photos.length}</span>
        </footer>
      </div>
    </dialog>
  );
}

function cover(story) {
  return {
    src: story.coverImage,
    alt: story.coverAlt,
    caption: story.title,
    sample: story.sample,
    portrait: story.portrait
  };
}

const pageSize = 4;


function Categories({ categories, value, onChange }) {
  const [compact, setCompact] = useState(true);
  const area = useRef(null);
  const measure = useRef(null);

  useLayoutEffect(() => {
    const check = () => setCompact(measure.current.scrollWidth > area.current.clientWidth);
    check();
    const observer = new ResizeObserver(check);
    observer.observe(area.current);
    observer.observe(measure.current);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="sts-category-area" ref={area}>
      <div className="sts-measure" aria-hidden="true">
        <div className="sts-tabs" ref={measure}>
          {categories.map(c => <span key={c}>{c}</span>)}
        </div>
      </div>
      {compact ? (
        <select aria-label="Story category" value={value} onChange={e => onChange(e.target.value)}>
          {categories.map(c => <option key={c} value={c}>{c === 'All' ? 'All categories' : c}</option>)}
        </select>
      ) : (
        <div className="sts-tabs" role="group" aria-label="Story categories">
          {categories.map(c => (
            <button type="button" key={c} aria-pressed={value === c} onClick={() => onChange(c)}>
              {c}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function StoryRow({ story, featured, onOpen, mixed }) {
  const Heading = featured ? 'h2' : 'h3';
  const url = '/stories/' + story.slug;
  return (
    <article className={featured ? 'sts-feature' : 'sts-card'}>
      <PhotoButton key={story.coverImage} photo={cover(story)} onClick={onOpen} />
      <div className="sts-copy">
        <div className="sts-category">
          {featured && <strong>Featured story</strong>}
          {story.category}{story.sample && mixed && ' · Fiction'}
        </div>
        <Heading><Link to={url}>{story.title}</Link></Heading>
        <MobileParagraph>{story.summary}</MobileParagraph>
        <div className="sts-actions">
          <Link className="sts-link" to={url}>Read story <ArrowUpRight size={19} /></Link>
          {!story.sample && story.publishedAt && <span>{formatMediaDate(story.publishedAt)}</span>}
        </div>
      </div>
    </article>
  );
}

export default function Stories() {
  const { data, status } = useMedia('stories');
  const { settings } = useSettings();
  usePageMetadata(data.metadata ? { ...data.metadata, ogImage: data.metadata.ogImage || settings.metadata.ogImage } : settings.metadata);
  if (status === 'loading') return <PageLoading />;
  if (status !== 'ready') return <section className="sts-page sts-container" role="status">{status === 'loading' ? 'Loading stories…' : 'Unable to load stories. Please refresh to try again.'}</section>;
  return <StoriesContent data={data} />;
}

function StoriesContent({ data }) {
  const visibleStories = data.records;
  const storyCategories = data.categories.map(category => category.label);
  const categories = ['All', ...storyCategories];
  const canSort = new Set(visibleStories.map(s => Date.parse(s.publishedAt)).filter(Number.isFinite)).size > 1;

  const [params, setParams] = useSearchParams();
  const [preview, setPreview] = useState(null);
  const list = useRef(null);
  const reposition = useRef(false);
  const query = params.get('q') || '';
  const category = storyCategories.includes(params.get('category')) ? params.get('category') : 'All';
  const oldest = canSort && params.get('sort') === 'oldest';
  const active = query.trim() || category !== 'All' || oldest;
  const pinned = !active && visibleStories.find(s => s.featured);
  const filtered = visibleStories.filter(story => {
    if (story === pinned || (category !== 'All' && category !== story.category)) return false;
    const fields = [
      story.title, story.summary, story.category, story.outcome, story.outcomeTitle,
      ...story.content.flatMap(block => [block.heading, ...block.paragraphs])
    ];
    return fields.join(' ').toLowerCase().includes(query.trim().toLowerCase());
  });
  if (canSort) {
    filtered.sort((a, b) => {
      const x = Date.parse(a.publishedAt);
      const y = Date.parse(b.publishedAt);
      if (!Number.isFinite(x) || !Number.isFinite(y)) return Number.isFinite(y) - Number.isFinite(x);
      return oldest ? x - y : y - x;
    });
  }

  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const page = Math.min(pages, Math.max(1, parseInt(params.get('page'), 10) || 1));
  const start = (page - 1) * pageSize;
  const results = filtered.slice(start, start + pageSize);
  const featured = page === 1 && pinned;
  const photos = [featured, ...results].filter(s => s?.coverImage).map(cover);

  useLayoutEffect(() => {
    if (reposition.current) {
      list.current.scrollIntoView({ block: 'start', behavior: 'instant' });
      reposition.current = false;
    }
  }, [params]);

  function update(key, value) {
    const next = new URLSearchParams(params);
    if (!value || value === 'All' || value === 'newest') next.delete(key);
    else next.set(key, value);
    if (key !== 'page') next.delete('page');
    reposition.current = key === 'page' || Boolean(featured) || (!next.has('q') && !next.has('category'));
    setParams(next, { replace: key === 'q' });
  }

  function reset() {
    reposition.current = true;
    setParams({});
  }

  function row(story) {
    return (
      <StoryRow mixed={visibleStories.some(other => !other.sample)} key={story.id} story={story} featured={story === featured}
        onOpen={() => setPreview({ photos, initialIndex: photos.findIndex(p => p.src === story.coverImage) })} />
    );
  }

  return (
    <div className="sts-page">
      {preview && <PhotoPreview {...preview} onClose={() => setPreview(null)} />}
      <div className="sts-container">
        <nav className="sts-crumb" aria-label="Breadcrumb">
          <Link to="/">Home</Link><ChevronRight size={16} /> Success Stories
        </nav>
        <header className="sts-intro">
          <h1>{data.heading}</h1>
          <p>{data.intro}{visibleStories.some(story => story.sample) && ' Fictional stories and representative photos do not document verified NGO cases.'}</p>
        </header>
        {featured && row(featured)}
        <section className="sts-list" ref={list} aria-labelledby="sts-heading">
          <div className="sts-list-heading">
            <h2 id="sts-heading">{pinned ? 'More stories' : 'Explore stories'}</h2>
            <div className="sts-count">
              <span aria-live="polite">
                {pages > 1 && `${start + 1}–${start + results.length} of `}
                {filtered.length} {filtered.length === 1 ? 'story' : 'stories'}
              </span>
              {active && <button type="button" onClick={reset}>Reset filters</button>}
            </div>
          </div>
          <div className="sts-toolbar">
            <label className="sts-search">
              <Search size={20} />
              <input type="search" aria-label="Search stories" placeholder="Search stories"
                value={query} onChange={e => update('q', e.target.value)} />
            </label>
            <Categories categories={categories} value={category} onChange={value => update('category', value)} />
            {canSort && (
              <select aria-label="Sort by date" value={oldest ? 'oldest' : 'newest'}
                onChange={e => update('sort', e.target.value)}>
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
              </select>
            )}
          </div>
          {results.map(row)}
          {!results.length && (
            <div className="sts-empty">
              <h3>No stories found</h3>
              <p>Try another search or category.</p>
              <button type="button" onClick={reset}>Show all stories</button>
            </div>
          )}
          {pages > 1 && (
            <nav className="sts-pagination" aria-label="Story pages">
              <button type="button" disabled={page === 1} onClick={() => update('page', page - 1)}>Previous</button>
              <span>Page {page} of {pages}</span>
              <button type="button" disabled={page === pages} onClick={() => update('page', page + 1)}>Next</button>
            </nav>
          )}
        </section>
      </div>
    </div>
  );
}
