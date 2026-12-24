import PageLoading from '../components/PageLoading';
import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  PawPrint, HeartHandshake, House, Users, Sparkles, Maximize2, X, ChevronLeft, ArrowLeft, ChevronRight, CalendarDays, Image as ImageIcon, Share2
} from 'lucide-react';
import { formatMediaDate } from '../data/mediaData';
import { useMedia } from '../services/mediaService';
import { useSettings, usePageMetadata } from '../services/settingsService';
import './StoryDetails.css';

function PhotoButton({ photo, onClick, onFailure, imageFailed }) {
  const [failed, setFailed] = useState(false);
  if (!photo.src || failed || imageFailed) {
    return <div className="std-placeholder"><ImageIcon size={30} aria-hidden="true" /></div>;
  }
  return (
    <button type="button" className="std-photo-trigger" onClick={onClick}
      aria-label={`View photo: ${photo.alt || 'Story photograph'}`}>
      <img src={photo.src} alt={photo.alt} onError={() => { setFailed(true); onFailure(photo.src); }} />
      <span className="std-view-label"><Maximize2 size={19} aria-hidden="true" /></span>
    </button>
  );
}

function PhotoPreview({ photos, initialIndex, onClose, trigger, onFailure, failedPhotos }) {
  const [src, setSrc] = useState(photos[initialIndex].src);
  const dialog = useRef(null);
  const touch = useRef(null);
  const direction = useRef(1);
  const position = photos.findIndex(item => item.src === src);
  const photo = photos[position];
  const available = photos.filter(item => !failedPhotos.has(item.src));
  const multiple = available.length > 1;

  function move(delta) {
    direction.current = delta;
    for (let step = 1; step < photos.length; step += 1) {
      const next = photos[(position + delta * step + photos.length * step) % photos.length];
      if (!failedPhotos.has(next.src)) return setSrc(next.src);
    }
  }

  // A photograph that fails inside the viewer is skipped.
  useEffect(() => {
    if (!failedPhotos.has(src)) return;
    if (available.length) move(direction.current);
    else onClose();
  }, [src, failedPhotos]);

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
    <dialog ref={dialog} className="std-lightbox" aria-label="Photo preview"
      onCancel={onClose} onKeyDown={handleKey}
      onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="std-viewer">
        <header>
          <span>Photo preview</span>
          <button type="button" aria-label="Close photo preview" onClick={onClose}><X /></button>
        </header>
        <div className="std-stage" onTouchEnd={finishSwipe}
          onTouchStart={event => { touch.current = event.touches[0].clientX; }}
          onTouchCancel={() => { touch.current = null; }}>
          {multiple && <button type="button" aria-label="Previous photo" onClick={() => move(-1)}><ChevronLeft /></button>}
          <img key={photo.src} src={photo.src} alt={photo.alt} onError={() => onFailure(photo.src)} />
          {multiple && <button type="button" aria-label="Next photo" onClick={() => move(1)}><ChevronRight /></button>}
        </div>
        <footer aria-live="polite">
          <span>{photo.caption || photo.alt}</span>
          <span>{Math.max(0, available.indexOf(photo)) + 1} / {available.length}</span>
        </footer>
      </div>
    </dialog>
  );
}

function cover(item) {
  return { src: item.coverImage, alt: item.coverAlt, caption: item.title };
}

function useGallery() {
  const [preview, setPreview] = useState(null);
  const failures = useRef(new Set());
  const [failedPhotos, setFailedPhotos] = useState(new Set());
  const onFailure = src => {
    failures.current.add(src);
    setFailedPhotos(previous => new Set(previous).add(src));
  };

  function photoButton(group, index, onPhotoFailure) {
    const photo = group[index];
    function open(event) {
      const photos = group.filter(p => p.src && !failures.current.has(p.src));
      const initialIndex = photos.indexOf(photo);
      if (initialIndex >= 0) setPreview({ photos, initialIndex, trigger: event.currentTarget });
    }
    return <PhotoButton key={photo.src} photo={photo} onClick={open}
      onFailure={src => { onFailure(src); onPhotoFailure?.(); }}
      imageFailed={failedPhotos.has(photo.src)} />;
  }

  const viewer = preview && (
    <PhotoPreview {...preview} failedPhotos={failedPhotos} onFailure={onFailure} onClose={() => setPreview(null)} />
  );
  return { photoButton, viewer, hasPhoto: photo => photo.src && !failedPhotos.has(photo.src) };
}


const PREVIEW = import.meta.env.DEV || import.meta.env.VITE_CLIENT_PREVIEW === 'true';
const LIMIT = 9;

// Categories are administrator-editable, so match on keywords; unknown names get the default.
const CATEGORY_STYLES = [
  [/human/i, HeartHandshake, 'blue'],
  [/adopt|home/i, House, 'orange'],
  [/communit|volunteer/i, Users, 'green'],
];
function categoryStyle(category = '') {
  const [, Icon, tone] = CATEGORY_STYLES.find(([pattern]) => pattern.test(category)) || [null, PawPrint, 'green'];
  return { Icon, tone };
}

function StoryArticle({ story, copy = {} }) {
  const { photoButton, viewer, hasPhoto } = useGallery();
  const [message, setMessage] = useState('');
  const [all, setAll] = useState(false);
  const [ratios, setRatios] = useState({});
  // Every additional photograph, whether or not it was assigned to a content section.
  const seen = new Set([story.coverImage]);
  const extra = (story.images || []).filter(image => image?.src && !seen.has(image.src) && seen.add(image.src));
  const photos = [cover(story), ...extra];
  const visible = extra.filter(hasPhoto);
  const date = !story.sample && formatMediaDate(story.publishedAt);
  const { Icon: CategoryIcon, tone } = categoryStyle(story.category);
  const blocks = (story.content || []).map(block => ({
    heading: block.heading?.trim(),
    paragraphs: (block.paragraphs || []).filter(text => text?.trim()),
  })).filter(block => block.heading || block.paragraphs.length);
  async function share() {
    setMessage('');
    try {
      if (navigator.share) await navigator.share({ title: story.title, url: window.location.href });
      else { await navigator.clipboard.writeText(window.location.href); setMessage('Link copied.'); }
    } catch (error) {
      if (error.name !== 'AbortError') setMessage(`Copy this link to share: ${window.location.href}`);
    }
  }

  return (
    <div className="std-page">
      {viewer}
      <div className="std-container">
        <Link className="std-back" to="/stories"><ArrowLeft size={17} aria-hidden="true" /> Back to stories</Link>
        <article className="std-story">
          <header>
            <button type="button" className="std-share" onClick={share}><Share2 size={16} aria-hidden="true" /> Share</button>
            <span className="std-eyebrow" data-tone={tone}><CategoryIcon size={18} aria-hidden="true" />{story.category}</span>
            <h1>{story.title}</h1>
            {date && <div className="std-meta"><CalendarDays size={16} aria-hidden="true" />Published {date}</div>}
            <p role="status" className="std-message">{message}</p>
          </header>
          <figure className="std-cover">{photoButton(photos, 0)}</figure>
          <div className="std-text">
            {story.summary && <p className="std-lead">{story.summary}</p>}
            {blocks.map((block, index) => <section key={index}>
              {block.heading && <h2>{block.heading}</h2>}
              {block.paragraphs.map((text, i) => <p key={i}>{text}</p>)}
            </section>)}
            {!PREVIEW && story.sample && <p className="std-disclosure">This story is fictional. The photos do not document a Kind Pet Soul case.</p>}
          </div>
          {story.outcome?.trim() && <aside className="std-outcome">
            <Sparkles size={22} aria-hidden="true" />
            <div>
              <h2>{story.outcomeTitle || (story.sample ? 'Why it matters' : 'The outcome')}</h2>
              <p>{story.outcome}</p>
            </div>
          </aside>}
          {visible.length > 0 && <section className="std-more">
            <h2>{copy.galleryHeading || 'Moments from the journey'}</h2>
            <div className="std-gallery" data-count={Math.min(visible.length, 3)}>
              {(all ? visible : visible.slice(0, LIMIT)).map(image => {
                const ratio = ratios[image.src] || 1.33;
                return <figure key={image.src} style={{ '--ratio': ratio }}
                  onLoadCapture={e => { const r = e.target.naturalWidth / e.target.naturalHeight; setRatios(old => ({ ...old, [image.src]: r })); }}>
                  {photoButton(photos, photos.indexOf(image))}
                  {image.caption && <figcaption>{image.caption}</figcaption>}
                </figure>;
              })}
            </div>
            {!all && visible.length > LIMIT && <button type="button" className="std-button" onClick={() => setAll(true)}>Show all {visible.length} photos</button>}
          </section>}
        </article>
        <div className="std-return"><Link className="std-button" to="/stories"><ArrowLeft size={18} aria-hidden="true" /> Return to all stories</Link></div>
      </div>
    </div>
  );
}

export default function StoryDetails() {
  const { slug } = useParams();
  const { data, status } = useMedia('stories');
  const { settings } = useSettings();
  const story = data.records.find(record => record.slug === slug);
  usePageMetadata(story ? { title: `${story.title} | ${settings.branding.name}`, description: story.summary, ogImage: story.coverImage || settings.metadata.ogImage } : settings.metadata);
  if (status === 'loading') return <PageLoading />;
  if (status !== 'ready') return <section className="std-page std-empty" role="status">Unable to load content. Please refresh to try again.</section>;
  if (story) return <StoryArticle copy={data.pageCopy} key={story.id} story={story} />;
  return (
    <section className="std-page std-empty">
      <h1>Story not found</h1>
      <p>This story may have been removed or is unavailable.</p>
      <Link className="std-button" to="/stories"><ArrowLeft size={18} aria-hidden="true" /> Return to success stories</Link>
    </section>
  );
}
