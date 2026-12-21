import MobileParagraph from '../components/MobileParagraph';
import PageLoading from '../components/PageLoading';
import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowUpRight, PawPrint, Share2, Copy, ChevronLeft, ChevronRight, Image as ImageIcon, Maximize2, X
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
      aria-label={`View photo: ${photo.alt || 'Story photograph'}`} data-portrait={photo.portrait}>
      <img src={photo.src} alt={photo.alt} onError={() => { setFailed(true); onFailure(); }} />
      <span className="std-view-label"><Maximize2 size={19} aria-hidden="true" /></span>
    </button>
  );
}

function PhotoPreview({ photos, initialIndex, onClose, onFailure, failedPhotos }) {
  const [index, setIndex] = useState(initialIndex);
  const [failed, setFailed] = useState(false);
  const dialog = useRef(null);
  const touch = useRef(null);
  const photo = photos[index];
  const availablePhotos = photos.filter(item => !failedPhotos.has(item.src));
  const multiple = availablePhotos.length > 1;

  function move(delta) {
    if (!multiple) return;
    let next = index;
    for (let count = 0; count < photos.length; count += 1) {
      next = (next + delta + photos.length) % photos.length;
      if (!failedPhotos.has(photos[next].src)) {
        setFailed(false);
        setIndex(next);
        return;
      }
    }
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
          <span>Photo preview</span>
          <button type="button" aria-label="Close photo preview" onClick={onClose}><X /></button>
        </header>
        <div className="std-stage" onTouchEnd={finishSwipe}
          onTouchStart={event => { touch.current = event.touches[0].clientX; }}
          onTouchCancel={() => { touch.current = null; }}>
          {multiple && <button type="button" aria-label="Previous photo" onClick={() => move(-1)}><ChevronLeft /></button>}
          {failed ? <span className="std-missing" role="img" aria-label="Photograph unavailable">
            <ImageIcon size={40} aria-hidden="true" />
          </span> :
            <img key={photo.src} src={photo.src} alt={photo.alt}
              onError={() => { setFailed(true); onFailure(photo.src); }} />}
          {multiple && <button type="button" aria-label="Next photo" onClick={() => move(1)}><ChevronRight /></button>}
        </div>
        <footer aria-live="polite">
          <span>{failed ? '' : photo.caption || photo.alt}</span>
          <span>{failed ? '' : availablePhotos.findIndex(item => item.src === photo.src) + 1} / {availablePhotos.length}</span>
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
  const { data, status } = useMedia('stories');
  const visibleStories = data.records;
  const { settings } = useSettings();
  const story = visibleStories.find(s => s.slug === slug);
  usePageMetadata(story ? { title: `${story.title} | ${settings.branding.name}`, description: story.summary, ogImage: story.coverImage || settings.metadata.ogImage } : settings.metadata);
  if (status === 'loading') return <PageLoading />;
  if (status !== 'ready') return <section className="std-page std-empty" role="status">{status === 'loading' ? 'Loading…' : 'Unable to load content. Please refresh to try again.'}</section>;

  if (!story) {
    return (
      <section className="std-page std-empty">
        <h1>Story not found</h1>
        <Link to="/stories">Return to success stories</Link>
      </section>
    );
  }

  return <StoryArticle key={slug} story={story} visibleStories={visibleStories} />;
}

function StoryArticle({ story, visibleStories }) {
  const [preview, setPreview] = useState(null);
  const [failedPhotos, setFailedPhotos] = useState(new Set());
  const related = visibleStories.filter(s => s.id !== story.id)
    .sort((a, b) => Number(b.category === story.category) - Number(a.category === story.category))
    .slice(0, 3);
  const relatedPhotos = related.map(cover);
  const main = cover(story);
  const extra = Array.from(story.images || [], p => ({ ...p, sample: story.sample }));
  const photos = [main, ...extra].filter(p => p.src);
  const imageSlots = new Set(story.imageSlots || []);

  function photoButton(photo, group = photos) {
    const available = group.filter(p => p.src && !failedPhotos.has(p.src));
    return (
      <PhotoButton key={photo.src} photo={photo}
        onClick={() => setPreview({ photos: available, initialIndex: available.indexOf(photo) })}
        onFailure={() => setFailedPhotos(previous => new Set(previous).add(photo.src))}
        imageFailed={failedPhotos.has(photo.src)} />
    );
  }

  function storyFigure(photo, key) {
    return (
      <figure key={key}>
        {photoButton(photo)}
        {photo.src && !failedPhotos.has(photo.src) && photo.caption &&
          <figcaption>{photo.caption}</figcaption>}
      </figure>
    );
  }

  const remainingPhotos = extra.slice(story.content.length);
  const outcome = story.outcome && (
    <section className="std-outcome">
      <PawPrint size={26} aria-hidden="true" />
      <h2>{story.outcomeTitle || (story.sample ? 'Why it matters' : 'The outcome')}</h2>
      <MobileParagraph>{story.outcome}</MobileParagraph>
    </section>
  );

  return (
    <div className="std-page">
      {preview && <PhotoPreview {...preview} failedPhotos={failedPhotos}
        onFailure={src => setFailedPhotos(previous => new Set(previous).add(src))}
        onClose={() => setPreview(null)} />}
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
              <MobileParagraph>{story.summary}</MobileParagraph>
              <div className="std-meta">
                {story.sample ? 'This story is fictional. The photos do not document a Kind Pet Soul case.' : ['Kind Pet Soul', formatMediaDate(story.publishedAt)].filter(Boolean).join(' · ')}
              </div>
              <ShareLinks title={story.title} />
            </header>
            {photoButton(main)}
          </div>
          <div className="std-reading">
            {story.content.map((block, index) => {
              const hasImageSlot = imageSlots.has(index);
              const photo = extra[index] || { src: '' };
              return (
                <section key={index} className={hasImageSlot ? 'std-pair' : 'std-text'}>
                  <div>
                    <h2>{block.heading}</h2>
                    {block.paragraphs.map((text, paragraphIndex) => <MobileParagraph key={paragraphIndex}>{text}</MobileParagraph>)}
                  </div>
                  {hasImageSlot && storyFigure(photo, index)}
                </section>
              );
            })}
            {remainingPhotos.length > 0 && (
              <div className="std-gallery">{remainingPhotos.map((photo, index) =>
                storyFigure(photo, story.content.length + index))}</div>
            )}
            {outcome}
          </div>
        </article>
        {related.length > 0 && (
          <section className="std-related">
            <div className="std-related-heading">
              <h2>{related.every(item => item.sample) ? 'More fictional stories' : 'More stories'}</h2>
              <Link to="/stories">View all stories <ChevronRight size={18} /></Link>
            </div>
            <div className="std-related-grid">
              {related.map((item, index) => (
                <article key={item.id}>
                  {photoButton(relatedPhotos[index], relatedPhotos)}
                  <div>
                    <span className="std-category">{item.category}{item.sample && related.some(other => !other.sample) && ' · Fiction'}</span>
                    <h3>{item.title}</h3>
                    <p>{item.summary.split(/(?<=[.?]) /)[0]}</p>
                    <Link to={'/stories/' + item.slug} aria-label={'Read story: ' + item.title}>
                      Read story <ArrowUpRight size={18} />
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
