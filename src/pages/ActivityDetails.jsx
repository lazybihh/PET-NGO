import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, CalendarDays, ChevronRight, Image as ImageIcon, MapPin, Share2 } from 'lucide-react';
import { visibleActivities, formatMediaDate } from '../data/mediaData';
import './ActivityDetails.css';

function DetailImage({ src, alt }) {
  const [failed,setFailed] = useState(false);
  return failed || !src ? <div className="atd-placeholder"><ImageIcon aria-hidden="true"/> Photograph unavailable</div> : <img src={src} alt={alt} onError={()=>setFailed(true)} />;
}
function ActivityArticle({ item }) {
  const [message,setMessage] = useState('');
  const [manual,setManual] = useState(false);
  const related = visibleActivities.filter(other=>other.id!==item.id).sort((a,b)=>Number(b.category===item.category)-Number(a.category===item.category)).slice(0,3);
  async function share() {
    try {
      if (navigator.share) { await navigator.share({title:item.title,url:window.location.href}); setMessage(''); return; }
      if (!navigator.clipboard) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(window.location.href); setMessage('Link copied.');
    } catch(error) { if(error.name!=='AbortError') {setManual(true);setMessage('Copy the link below to share.');} }
  }
  return <div className="atd-page"><div className="atd-container">
    <nav className="atd-crumb" aria-label="Breadcrumb"><Link to="/">Home</Link><ChevronRight/><Link to="/activities">Activities</Link><ChevronRight/><span>{item.title}</span></nav>
    <Link className="atd-back" to="/activities"><ArrowLeft/> Back to activities</Link>
    <header className="atd-heading"><span className="atd-eyebrow">{item.category}</span><h1>{item.title}</h1><p>{item.summary}</p><div className="atd-meta">{formatMediaDate(item.eventDate)&&<span><CalendarDays/>{formatMediaDate(item.eventDate)}</span>}{item.location&&<span><MapPin/>{item.location}</span>}{item.sample&&<span>Illustrative content · Not a verified activity report</span>}</div></header>
    <div className="atd-layout"><article className="atd-article"><figure className="atd-cover"><DetailImage src={item.coverImage} alt={item.coverAlt}/>{item.sample&&<figcaption>Illustrative photograph</figcaption>}</figure>
    {item.content.map((block,i)=><section key={i} className="atd-block"><h2>{block.heading}</h2>{block.paragraphs.map((paragraph,j)=><p key={j}>{paragraph}</p>)}</section>)}
    {!!item.images.length&&<section className="atd-block"><h2>Activity photographs</h2><div className="atd-photos">{item.images.map(image=><figure key={image.src}><DetailImage src={image.src} alt={image.alt}/>{image.caption&&<figcaption>{image.caption}</figcaption>}</figure>)}</div></section>}</article>
    <aside className="atd-sidebar"><div className="atd-panel"><span className="atd-eyebrow">At a glance</span><h2>Activity overview</h2><dl><dt>Category</dt><dd>{item.category}</dd>{formatMediaDate(item.eventDate)&&<><dt>Activity date</dt><dd>{formatMediaDate(item.eventDate)}</dd></>}{item.location&&<><dt>Location</dt><dd>{item.location}</dd></>}{formatMediaDate(item.publishedAt)&&<><dt>Published</dt><dd>{formatMediaDate(item.publishedAt)}</dd></>}{item.sample&&<><dt>Content status</dt><dd>Illustrative example</dd></>}</dl><h3>Get involved</h3><p>Support welfare initiatives through your time or a contribution.</p><Link className="atd-button" to="/volunteer">Volunteer with us <ArrowUpRight/></Link><Link className="atd-outline" to="/donate">Support our work <ArrowUpRight/></Link><button className="atd-share" onClick={share}><Share2/> Share activity</button><p role="status" className="atd-message">{message}</p>{manual&&<input aria-label="Activity link" readOnly value={window.location.href} onFocus={e=>e.target.select()}/>}</div></aside></div>
    {!!related.length&&<section className="atd-related"><span className="atd-eyebrow">Explore more</span><h2>Related activities</h2><div className="atd-grid">{related.map(other=><article key={other.id} className="atd-card"><Link to={`/activities/${other.slug}`} aria-label={`Read ${other.title}`}><DetailImage src={other.coverImage} alt={other.coverAlt}/></Link><div><span className="atd-eyebrow">{other.category}</span><h3><Link to={`/activities/${other.slug}`}>{other.title}</Link></h3>{other.sample&&<small>Illustrative content</small>}<Link className="atd-back" to={`/activities/${other.slug}`}>Read activity <ArrowUpRight/></Link></div></article>)}</div></section>}
  </div></div>;
}
export default function ActivityDetails(){const {slug}=useParams();const item=visibleActivities.find(record=>record.slug===slug);return item?<ActivityArticle key={item.id} item={item}/>:<div className="atd-page"><section className="atd-container atd-not-found"><h1>Activity not found</h1><p>This activity may have been removed or is not available.</p><Link className="atd-button" to="/activities"><ArrowLeft/> Back to activities</Link></section></div>;}
