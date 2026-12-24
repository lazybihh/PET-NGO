import MobileParagraph from '../components/MobileParagraph';
import PageLoading from '../components/PageLoading';
import { useSettings, usePageMetadata } from '../services/settingsService';
import { useEffect, useState, useLayoutEffect, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Maximize2, X, ArrowUpRight, CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Heart, Image as ImageIcon, Search } from 'lucide-react';
import { formatMediaDate } from '../data/mediaData';
import { useMedia } from '../services/mediaService';
import './Stories.css';

function PhotoButton({ photo, onClick, onFailure }) {
  const [failed, setFailed] = useState(false);
  if (!photo.src || failed) {
    return <div className="sts-placeholder"><ImageIcon aria-hidden="true" /> Photograph unavailable</div>;
  }
  return (
    <button type="button" className="sts-photo-trigger" onClick={onClick}
      aria-label={`View photo: ${photo.alt || 'Story photograph'}`}>
      <img src={photo.src} alt={photo.alt} data-portrait={photo.portrait || undefined} onError={() => { setFailed(true); onFailure(photo.src); }} />
      <span className="sts-view-label"><Maximize2 size={16} aria-hidden="true" /></span>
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
  return { src: item.coverImage, alt: item.coverAlt, caption: item.title, portrait: item.portrait };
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

const PREVIEW = import.meta.env.DEV || import.meta.env.VITE_CLIENT_PREVIEW === 'true';
const pageSize = 6;
// Untouched seeded page copy is replaced by the shorter design copy; edited copy is shown as written.
const DEFAULT_HEADING = 'Success Stories';
const DEFAULT_INTRO = 'Explore stories of animal care, adoption and community support.';

function tone(category = '') {
  if (/human/i.test(category)) return 'blue';
  if (/adopt|home/i.test(category)) return 'orange';
  return 'green';
}

function StoryDate({ story }) {
  const date = !story.sample && formatMediaDate(story.publishedAt);
  return date ? <span className="sts-meta"><CalendarDays size={16} aria-hidden="true" />{date}</span> : null;
}

function StoryCard({ story, photo, label, linkText }) {
  const url = '/stories/' + story.slug;
  return (
    <article className="sts-card" data-tone={tone(story.category)}>
      {photo}
      <div className="sts-card-body">
        <span className="sts-eyebrow">{story.category}{label}</span>
        <h3><Link to={url}>{story.title}</Link></h3>
        <StoryDate story={story} />
        <p>{story.summary}</p>
        <Link className="sts-read" to={url} aria-label={linkText + ': ' + story.title}>{linkText} <ArrowUpRight size={19} aria-hidden="true" /></Link>
      </div>
    </article>
  );
}

export default function Stories() {
  const { data, status } = useMedia('stories');
  const { settings } = useSettings();
  usePageMetadata(data.metadata ? { ...data.metadata, ogImage: data.metadata.ogImage || settings.metadata.ogImage } : settings.metadata);
  if (status === 'loading') return <PageLoading />;
  if (status !== 'ready') return <section className="sts-page sts-container" role="status">Unable to load stories. Please refresh to try again.</section>;
  return <StoriesContent data={data} />;
}

function StoriesContent({ data }) {
  const stories = data.records;
  const copy = data.pageCopy || {};
  const cardLinkText = copy.cardLinkText || 'Read story';
  const storyCategories = data.categories.map(category => category.label);
  const categories = ['All', ...storyCategories];
  const canSort = new Set(stories.map(s => Date.parse(s.publishedAt)).filter(Number.isFinite)).size > 1;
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
  const category = storyCategories.includes(params.get('category')) ? params.get('category') : 'All';
  const sort = canSort && params.get('sort') === 'oldest' ? 'oldest' : 'newest';
  const active = Boolean(query.trim() || category !== 'All' || sort !== 'newest');
  const pinned = !active && stories.find(story => story.featured);
  const filtered = stories.filter(story => {
    if (story === pinned || (category !== 'All' && category !== story.category)) return false;
    const fields = [
      story.title, story.summary, story.category, story.outcome, story.outcomeTitle,
      ...(story.content || []).flatMap(block => [block.heading, ...(block.paragraphs || [])])
    ];
    return fields.join(' ').toLowerCase().includes(query.trim().toLowerCase());
  });
  if (canSort) {
    filtered.sort((a, b) => {
      const x = Date.parse(a.publishedAt);
      const y = Date.parse(b.publishedAt);
      if (!Number.isFinite(x) || !Number.isFinite(y)) return Number.isFinite(y) - Number.isFinite(x);
      return sort === 'oldest' ? x - y : y - x;
    });
  }
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const page = Math.min(totalPages, Math.max(1, parseInt(params.get('page'), 10) || 1));
  const featured = page === 1 && pinned;
  const start = (page - 1) * pageSize;
  const results = filtered.slice(start, start + pageSize);
  const photos = (featured ? [featured, ...results] : results).map(cover);
  const mixed = stories.some(story => !story.sample);
  const label = story => !PREVIEW && story.sample && mixed ? ' · Fiction' : '';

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
    <div className="sts-page">
      {viewer}
      <header className="sts-container sts-intro">
        <span className="sts-kicker"><Heart size={14} aria-hidden="true" />{copy.eyebrow || 'OUR SUCCESSFUL STORIES'}</span>
        <h1>{!data.heading || (!data.pageCopy && data.heading === DEFAULT_HEADING) ? 'Every life has a story.' : data.heading}</h1>
        {data.intro && (data.pageCopy || data.intro !== DEFAULT_INTRO) && <p>{data.intro}</p>}
        {!PREVIEW && stories.some(story => story.sample) && <p className="sts-disclosure">Fictional stories and representative photos do not document verified NGO cases.</p>}
      </header>
      <section className="sts-container sts-list" aria-labelledby="sts-list-heading">
        <div className="sts-list-top">
          <h2 className="sts-hidden" id="sts-list-heading" ref={heading} tabIndex={-1}>All stories</h2>
          <div className="sts-controls">
            <label className="sts-search">
              <Search size={20} aria-hidden="true" />
              <input type="search" aria-label="Search stories" placeholder="Search stories"
                value={query} onChange={e => update('q', e.target.value)} />
            </label>
            {canSort && (
              <label className="sts-sort">
                Sort by
                <span className="sts-select-wrap">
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
        <div className="sts-category-area" ref={filterRef}>
          <div className="sts-measure" aria-hidden="true">
            <div className="sts-filters" ref={measureRef}>
              {categories.map(cat => <span key={cat}>{cat}</span>)}
            </div>
          </div>
          {compactCategories ? (
            <label className="sts-category-select">
              <span>Category</span>
              <span className="sts-select-wrap">
                <select value={category} onChange={e => update('category', e.target.value)}>
                  {categories.map(cat => (
                    <option key={cat} value={cat}>{cat === 'All' ? 'All categories' : cat}</option>
                  ))}
                </select>
                <ChevronDown aria-hidden="true" />
              </span>
            </label>
          ) : (
            <div className="sts-filters" role="group" aria-label="Story categories">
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
        <section className="sts-feature-section">
          <div className="sts-feature">
            {photoButton(photos, 0)}
            <div>
              <span className="sts-eyebrow" data-tone={tone(featured.category)}>{copy.featuredLabel || 'Featured story'} · {featured.category}{label(featured)}</span>
              <h2><Link to={'/stories/' + featured.slug}>{featured.title}</Link></h2>
              <StoryDate story={featured} />
              <MobileParagraph>{featured.summary}</MobileParagraph>
              <Link className="sts-button" to={'/stories/' + featured.slug}>
                {cardLinkText} <ArrowUpRight size={19} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>
      )}
        <div className="sts-results-bar">
          <span role="status">
            {totalPages > 1 && `${start + 1}–${start + results.length} of `}
            {filtered.length} {pinned ? 'more ' : ''}{filtered.length === 1 ? 'story' : 'stories'}
          </span>
          {active && <button type="button" className="sts-clear" onClick={reset}>Reset filters</button>}
        </div>
        {results.length ? (
          <div className="sts-grid">
            {results.map((story, index) => (
              <StoryCard linkText={cardLinkText} key={story.id} story={story} label={label(story)} photo={photoButton(photos, featured ? index + 1 : index)} />
            ))}
          </div>
        ) : !stories.length ? (
          <div className="sts-empty">
            <h3>No stories yet</h3>
            <p>Please check back soon.</p>
          </div>
        ) : active && (
          <div className="sts-empty">
            <h3>No stories found</h3>
            <p>Try another search or category.</p>
            <button type="button" className="sts-button" onClick={reset}>Show all stories</button>
          </div>
        )}
        {totalPages > 1 && (
          <nav className="sts-pagination" aria-label="Story pages">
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
