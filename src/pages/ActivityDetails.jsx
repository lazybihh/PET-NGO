import PageLoading from '../components/PageLoading';
import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  PawPrint, HeartHandshake, Utensils, Leaf, GraduationCap, Stethoscope, CalendarHeart, Maximize2, X, ChevronLeft, ArrowLeft, ChevronRight, CalendarDays, MapPin, Image as ImageIcon, Share2
} from 'lucide-react';
import { formatMediaDate } from '../data/mediaData';
import { useMedia } from '../services/mediaService';
import { useSettings, usePageMetadata } from '../services/settingsService';
import './ActivityDetails.css';

function PhotoButton({ photo, onClick, onFailure, imageFailed }) {
  const [failed, setFailed] = useState(false);
  if (!photo.src || failed || imageFailed) {
    return <div className="atd-placeholder"><ImageIcon size={30} aria-hidden="true" /></div>;
  }
  return (
    <button type="button" className="atd-photo-trigger" onClick={onClick}
      aria-label={`View photo: ${photo.alt || 'Activity photograph'}`}>
      <img src={photo.src} alt={photo.alt} onError={() => { setFailed(true); onFailure(photo.src); }} />
      <span className="atd-view-label"><Maximize2 size={19} aria-hidden="true" /></span>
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
          <span>Photo preview</span>
          <button type="button" aria-label="Close photo preview" onClick={onClose}><X /></button>
        </header>
        <div className="atd-stage" onTouchEnd={finishSwipe}
          onTouchStart={event => { touch.current = event.touches[0].clientX; }}
          onTouchCancel={() => { touch.current = null; }}>
          {multiple && <button type="button" aria-label="Previous photo" onClick={() => move(-1)}><ChevronLeft /></button>}
          {failed ? <span className="atd-missing" role="img" aria-label="Photograph unavailable">
            <ImageIcon size={40} aria-hidden="true" />
          </span> :
            <img key={photo.src} src={photo.src} alt={photo.alt} onError={() => { setFailed(true); onFailure(photo.src); }} />}
          {multiple && <button type="button" aria-label="Next photo" onClick={() => move(1)}><ChevronRight /></button>}
        </div>
        <footer aria-live="polite">
          <span>{failed ? '' : photo.caption || photo.alt}</span>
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
    <PhotoPreview {...preview} onFailure={onFailure} onClose={() => setPreview(null)} />
  );
  return { photoButton, viewer, hasPhoto: photo => photo.src && !failedPhotos.has(photo.src) };
}


const PREVIEW = import.meta.env.DEV || import.meta.env.VITE_CLIENT_PREVIEW === 'true';
const LIMIT = 9;

// Categories are administrator-editable, so match on keywords; unknown names get the default.
const CATEGORY_STYLES = [
  [/feed|food|meal|ration/i, Utensils, 'orange'],
  [/human|people|elder|child|women/i, HeartHandshake, 'blue'],
  [/health|medical|vaccin/i, Stethoscope, 'green'],
  [/animal|rescue|adopt|pet|dog|cat\b/i, PawPrint, 'green'],
  [/environment|plant|tree|clean/i, Leaf, 'green'],
  [/educat|school|aware/i, GraduationCap, 'blue'],
];
function categoryStyle(category = '') {
  const [, Icon, tone] = CATEGORY_STYLES.find(([pattern]) => pattern.test(category)) || [null, CalendarHeart, 'green'];
  return { Icon, tone };
}

function ActivityArticle({ item, copy = {} }) {
  const { photoButton, viewer, hasPhoto } = useGallery();
  const [message, setMessage] = useState('');
  const [all, setAll] = useState(false);
  const [ratios, setRatios] = useState({});
  const seen = new Set([item.coverImage]);
  const extra = (item.images || []).filter(image => image?.src && !seen.has(image.src) && seen.add(image.src))
    .map(image => ({ ...image, sample: item.sample }));
  const photos = [cover(item), ...extra];
  const visible = extra.filter(hasPhoto);
  const date = formatMediaDate(item.eventDate);
  const { Icon: CategoryIcon, tone } = categoryStyle(item.category);

  async function share() {
    setMessage('');
    try {
      if (navigator.share) await navigator.share({ title: item.title, url: window.location.href });
      else { await navigator.clipboard.writeText(window.location.href); setMessage('Link copied.'); }
    } catch (error) {
      if (error.name !== 'AbortError') setMessage(`Copy this link to share: ${window.location.href}`);
    }
  }

  return (
    <div className="atd-page">
      {viewer}
      <div className="atd-container">
        <Link className="atd-back" to="/activities"><ArrowLeft size={17} /> Back to activities</Link>
        <article className="atd-story">
          <header>
            <button type="button" className="atd-share" onClick={share}><Share2 size={16} aria-hidden="true" /> Share</button>
            <span className="atd-eyebrow" data-tone={tone}><CategoryIcon size={18} aria-hidden="true" />{item.category}</span>
            <h1>{item.title}</h1>
            <div className="atd-meta">
              {date ? <span><CalendarDays size={17} />{date}</span> : formatMediaDate(item.publishedAt) && <span><CalendarDays size={17} />Published {formatMediaDate(item.publishedAt)}</span>}
              {item.location && <span><MapPin size={17} />{item.location}</span>}
            </div>
            <p role="status" className="atd-message">{message}</p>
          </header>
          <figure className="atd-cover">{photoButton(photos, 0)}</figure>
          <div className="atd-text">
            <h2>{copy.detailHeading || 'About this activity'}</h2>
            {item.content?.length ? item.content.map((block, index) => <section key={index}>
              {block.heading && <h3>{block.heading}</h3>}
              {block.paragraphs.map((text, i) => <p key={i}>{text}</p>)}
            </section>) : <p>{item.summary}</p>}
            {item.involvement?.trim() && <section><h3>{copy.involvementHeading || 'How visitors can help'}</h3><p>{item.involvement}</p></section>}
            {!PREVIEW && item.sample && <p><em>This example and its photos do not document an actual Kind Pet Soul event.</em></p>}
          </div>
          {visible.length > 0 && <section className="atd-more">
            <h2>{copy.galleryHeading || 'More from the day'}</h2>
            <div className="atd-gallery">
              {(all ? visible : visible.slice(0, LIMIT)).map(image => {
                const ratio = ratios[image.src] || 1.33;
                return <figure key={image.src} style={{ '--ratio': ratio }}
                  onLoadCapture={e => { const r = e.target.naturalWidth / e.target.naturalHeight; setRatios(old => ({ ...old, [image.src]: r })); }}>
                  {photoButton(photos, photos.indexOf(image))}
                </figure>;
              })}
            </div>
            {!all && visible.length > LIMIT && <button type="button" className="atd-button" onClick={() => setAll(true)}>Show all {visible.length} photos</button>}
          </section>}
        </article>
        <div className="atd-return"><Link className="atd-button" to="/activities"><ArrowLeft size={18} /> Return to all activities</Link></div>
      </div>
    </div>
  );
}

export default function ActivityDetails() {
  const { slug } = useParams();
  const { data, status } = useMedia('activities');
  const visibleActivities = data.records;
  const { settings } = useSettings();
  const item = visibleActivities.find(record => record.slug === slug);
  usePageMetadata(item ? { title: `${item.title} | ${settings.branding.name}`, description: item.summary, ogImage: item.coverImage || settings.metadata.ogImage } : settings.metadata);
  if (status === 'loading') return <PageLoading />;
  if (status !== 'ready') return <section className="atd-page atd-empty" role="status">{status === 'loading' ? 'Loading…' : 'Unable to load content. Please refresh to try again.'}</section>;
  if (item) return <ActivityArticle copy={data.pageCopy} key={item.id} item={item} />;
  return (
    <section className="atd-page atd-empty">
      <h1>Activity not found</h1>
      <p>This activity may have been removed or is unavailable.</p>
      <Link className="atd-button" to="/activities"><ArrowLeft size={18} /> Back to activities</Link>
    </section>
  );
}
