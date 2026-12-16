import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowUpRight, Share2, Copy, ChevronLeft, ChevronRight, Image as ImageIcon, Maximize2, X
} from 'lucide-react';
import { visibleStories, formatMediaDate } from '../data/mediaData';
import './StoryDetails.css';

function PhotoButton({ photo, onClick }) {
  const [failed, setFailed] = useState(false);
  if (!photo.src || failed) {
    return <div className="std-placeholder"><ImageIcon aria-hidden="true" /> Photograph unavailable</div>;
  }
  return (
    <button type="button" className="std-photo-trigger" onClick={onClick}
      aria-label={`View photo: ${photo.alt}`} data-portrait={photo.portrait}>
      <img src={photo.src} alt={photo.alt} onError={() => setFailed(true)} />
      <span className="std-view-label"><Maximize2 size={14} aria-hidden="true" /> View photo</span>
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
    <dialog ref={dialog} className="std-lightbox" aria-label="Photo preview"
      onCancel={onClose} onKeyDown={handleKey}
      onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="std-viewer">
        <header>
          <span>{photo.sample ? 'Illustrative photograph' : 'Photo preview'}</span>
          <button type="button" aria-label="Close photo preview" onClick={onClose}><X /></button>
        </header>
        <div className="std-stage" onTouchEnd={finishSwipe}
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

function ShareLinks({ title }) {
  const [status, setStatus] = useState('');

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setStatus('Link copied.');
    } catch {
      setStatus('Copy the link from your browser address bar.');
    }
  }

  async function share() {
    if (!navigator.share) return copyLink();
    try {
      await navigator.share({ title, url: window.location.href });
      setStatus('');
    } catch (error) {
      if (error.name !== 'AbortError') setStatus('Sharing unavailable. Try Copy link.');
    }
  }

  return (
    <div className="std-share">
      <button type="button" onClick={share}><Share2 size={18} /> Share</button>
      <button type="button" onClick={copyLink}><Copy size={18} /> Copy link</button>
      <span role="status">{status}</span>
    </div>
  );
}

export default function StoryDetails() {
  const { slug } = useParams();
  const story = visibleStories.find(s => s.slug === slug);
  const [preview, setPreview] = useState(null);
  useEffect(() => setPreview(null), [slug]);

  if (!story) {
    return (
      <section className="std-page std-empty">
        <h1>Story not found</h1>
        <Link to="/stories">Return to success stories</Link>
      </section>
    );
  }

  const related = visibleStories.filter(s => s.id !== story.id)
    .sort((a, b) => Number(b.category === story.category) - Number(a.category === story.category))
    .slice(0, 2);
  const relatedPhotos = related.map(cover);
  const main = cover(story);
  const extra = (story.images || []).filter(p => p.src).map(p => ({ ...p, sample: story.sample }));
  const photos = [main, ...extra].filter(p => p.src);

  function photoButton(photo, group = photos) {
    const available = group.filter(p => p.src);
    return (
      <PhotoButton key={photo.src} photo={photo}
        onClick={() => setPreview({ photos: available, initialIndex: available.indexOf(photo) })} />
    );
  }

  const outcome = story.outcome && (
    <section className="std-outcome">
      <h2>{story.outcomeTitle || (story.sample ? 'Why it matters' : 'The outcome')}</h2>
      <p>{story.outcome}</p>
    </section>
  );

  return (
    <div className="std-page">
      {preview && <PhotoPreview {...preview} onClose={() => setPreview(null)} />}
      <div className="std-container">
        <nav className="std-crumb" aria-label="Breadcrumb">
          <Link to="/">Home</Link><ChevronRight size={16} />
          <Link to="/stories">Success Stories</Link><ChevronRight size={16} />
          <span aria-current="page">{story.title}</span>
        </nav>
        <article>
          <div className="std-hero">
            <header className="std-intro">
              <span className="std-category">{story.category}</span>
              <h1>{story.title}</h1>
              <p>{story.summary}</p>
              <div className="std-meta">
                {story.sample ? 'Illustrative story and photographs' : ['Kind Pet Soul', formatMediaDate(story.publishedAt)].filter(Boolean).join(' · ')}
              </div>
              <ShareLinks key={slug} title={story.title} />
            </header>
            {photoButton(main)}
          </div>
          <div className="std-reading">
            <div className="std-narrative">
              {story.content.map(block => (
                <section key={block.heading}>
                  <h2>{block.heading}</h2>
                  {block.paragraphs.map(text => <p key={text}>{text}</p>)}
                </section>
              ))}
              {extra.length > 1 && outcome}
            </div>
            {(extra.length > 0 || outcome) && (
              <aside aria-label="Story highlights">
                {extra.map(photo => (
                  <figure key={photo.src}>
                    {photoButton(photo)}
                    {photo.caption && <figcaption>{photo.caption}</figcaption>}
                  </figure>
                ))}
                {extra.length <= 1 && outcome}
              </aside>
            )}
          </div>
        </article>
        {related.length > 0 && (
          <section className="std-related">
            <h2>More stories</h2>
            <div className="std-related-grid">
              {related.map((item, index) => (
                <article key={item.id}>
                  {photoButton(relatedPhotos[index], relatedPhotos)}
                  <div>
                    <span className="std-category">{item.category}</span>
                    <h3><Link to={'/stories/' + item.slug}>{item.title} <ArrowUpRight size={18} /></Link></h3>
                    <p>{item.summary.split(/(?<=[.?]) /)[0]}</p>
                    {item.sample && <span className="std-meta">Illustrative story</span>}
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
