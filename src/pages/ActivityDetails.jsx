import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Maximize2, X, ChevronLeft, ArrowLeft, ArrowUpRight, ChevronRight, Image as ImageIcon, Share2
} from 'lucide-react';
import { visibleActivities, formatMediaDate } from '../data/mediaData';
import './ActivityDetails.css';

function PhotoButton({ photo, onClick, onFailure }) {
  const [failed, setFailed] = useState(false);
  if (!photo.src || failed) {
    return <div className="atd-placeholder"><ImageIcon aria-hidden="true" /> Photograph unavailable</div>;
  }
  return (
    <button type="button" className="atd-photo-trigger" onClick={onClick}
      aria-label={`View photo: ${photo.alt || 'Activity photograph'}`}>
      <img src={photo.src} alt={photo.alt} onError={() => { setFailed(true); onFailure(photo.src); }} />
      <span className="atd-view-label"><Maximize2 size={14} aria-hidden="true" /> View photo</span>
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
    <dialog ref={dialog} className="atd-lightbox" aria-label="Photo preview"
      onCancel={onClose} onKeyDown={handleKey}
      onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="atd-viewer">
        <header>
          <span>{photo.sample ? 'Illustrative photograph' : 'Photo preview'}</span>
          <button type="button" aria-label="Close photo preview" onClick={onClose}><X /></button>
        </header>
        <div className="atd-stage" onTouchEnd={finishSwipe}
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


function Overview({ item }) {
  const panel = useRef(null);
  const [message, setMessage] = useState('');
  const [manual, setManual] = useState(false);

  useLayoutEffect(() => {
    const sidebar = panel.current;
    const header = document.querySelector('.nav-header');
    function measure() {
      const top = (header?.offsetHeight || 0) + 18;
      sidebar.style.setProperty('--atd-top', top + 'px');
      sidebar.toggleAttribute('data-fits', top + sidebar.offsetHeight + 16 <= window.innerHeight);
    }
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(sidebar);
    if (header) observer.observe(header);
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);

  async function share() {
    setManual(false);
    setMessage('');
    try {
      if (navigator.share) {
        await navigator.share({ title: item.title, url: window.location.href });
      } else {
        await navigator.clipboard.writeText(window.location.href);
        setMessage('Link copied.');
      }
    } catch (error) {
      if (error.name !== 'AbortError') {
        setManual(true);
        setMessage('Copy the link below to share.');
      }
    }
  }

  return (
    <aside ref={panel} className="atd-sidebar">
      <h2>Activity overview</h2>
      <dl>
        <dt>Category</dt><dd>{item.category}</dd>
        {formatMediaDate(item.eventDate) && <><dt>Activity date</dt><dd>{formatMediaDate(item.eventDate)}</dd></>}
        {item.location && <><dt>Location</dt><dd>{item.location}</dd></>}
        {formatMediaDate(item.publishedAt) && <><dt>Published</dt><dd>{formatMediaDate(item.publishedAt)}</dd></>}
        {item.sample && <><dt>Status</dt><dd>Illustrative example</dd></>}
      </dl>
      <h3>Get involved</h3>
      {item.involvement && <p>{item.involvement}</p>}
      <Link className="atd-button" to="/volunteer">Volunteer with us <ArrowUpRight size={19} /></Link>
      <Link className="atd-outline" to="/donate">Support our work <ArrowUpRight size={19} /></Link>
      <button type="button" className="atd-share" onClick={share}><Share2 size={18} /> Share activity</button>
      <div role="status">{message}</div>
      {manual && <input aria-label="Activity link" readOnly value={window.location.href} onFocus={e => e.target.select()} />}
    </aside>
  );
}

function ActivityArticle({ item }) {
  const { photoButton, viewer } = useGallery();
  const related = visibleActivities.filter(other => other.id !== item.id)
    .sort((a, b) => Number(b.category === item.category) - Number(a.category === item.category))
    .slice(0, 3);
  const photos = [cover(item), ...(item.images || []).map(p => ({ ...p, sample: item.sample }))];
  const relatedPhotos = related.map(cover);

  return (
    <div className="atd-page">
      {viewer}
      <div className="atd-container">
        <nav className="atd-crumb" aria-label="Breadcrumb">
          <Link to="/">Home</Link><ChevronRight size={16} />
          <Link to="/activities">Activities</Link><ChevronRight size={16} />
          <span aria-current="page">{item.title}</span>
        </nav>
        <header className="atd-heading">
          <div className="atd-meta">
            <span className="atd-eyebrow">{item.category}</span>
            {item.sample && <span>Illustrative activity</span>}
          </div>
          <h1>{item.title}</h1>
          <p>{item.summary}</p>
        </header>
        <div className="atd-layout">
          <article className="atd-article">
            <figure className="atd-cover">
              {photoButton(photos, 0)}
              {item.sample && <figcaption>Illustrative photograph</figcaption>}
            </figure>
            {item.content.map(block => (
              <section key={block.heading} className="atd-block">
                <h2>{block.heading}</h2>
                {block.paragraphs.map(text => <p key={text}>{text}</p>)}
              </section>
            ))}
            {photos.length > 1 && (
              <div className="atd-photos">
                {photos.slice(1).map((image, index) => (
                  <figure key={index}>
                    {photoButton(photos, index + 1)}
                    {image.caption && <figcaption>{image.caption}</figcaption>}
                  </figure>
                ))}
              </div>
            )}
          </article>
          <Overview item={item} />
        </div>
        {related.length > 0 && (
          <section className="atd-related">
            <h2>Related activities</h2>
            <div className="atd-grid">
              {related.map((other, index) => (
                <article key={other.id} className="atd-card">
                  {photoButton(relatedPhotos, index)}
                  <div className="atd-card-body">
                    <span className="atd-eyebrow">{other.category}</span>
                    <h3><Link to={'/activities/' + other.slug}>{other.title}</Link></h3>
                    {other.sample && <span className="atd-meta">Illustrative content</span>}
                    <Link className="atd-read" to={'/activities/' + other.slug}>
                      Read activity <ArrowUpRight size={19} />
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

export default function ActivityDetails() {
  const { slug } = useParams();
  const item = visibleActivities.find(record => record.slug === slug);
  if (item) return <ActivityArticle key={item.id} item={item} />;
  return (
    <section className="atd-page atd-empty">
      <h1>Activity not found</h1>
      <p>This activity may have been removed or is unavailable.</p>
      <Link className="atd-button" to="/activities"><ArrowLeft size={18} /> Back to activities</Link>
    </section>
  );
}
