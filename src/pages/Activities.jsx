import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowUpRight, CalendarDays, ChevronLeft, ChevronRight, Image as ImageIcon, MapPin, Search } from 'lucide-react';
import { activityCategories, visibleActivities, formatMediaDate } from '../data/mediaData';
import './Activities.css';

function ActivityImage({ src, alt }) {
  const [failed, setFailed] = useState(false);
  return failed || !src ? <div className="act-placeholder"><ImageIcon aria-hidden="true" /> Photograph unavailable</div> : <img src={src} alt={alt} onError={() => setFailed(true)} loading="lazy" />;
}
function Metadata({ item }) {
  return <div className="act-meta">{item.sample && <span>Illustrative content</span>}{formatMediaDate(item.eventDate) && <span><CalendarDays />{formatMediaDate(item.eventDate)}</span>}{item.location && <span><MapPin />{item.location}</span>}</div>;
}
export default function Activities() {
  const [params, setParams] = useSearchParams();
  const query = params.get('q') || '';
  const category = activityCategories.includes(params.get('category')) ? params.get('category') : 'All';
  const sort = params.get('sort') === 'oldest' ? 'oldest' : 'newest';
  const featured = !query.trim() && category === 'All' && sort === 'newest' ? visibleActivities.find(item => item.featured) : null;
  const filtered = visibleActivities.filter(item => item !== featured && (category === 'All' || item.category === category) && [item.title, item.summary, item.location, item.category].join(' ').toLowerCase().includes(query.trim().toLowerCase())).sort((a,b) => {
    const first = Date.parse(a.eventDate || a.publishedAt) || 0;
    const second = Date.parse(b.eventDate || b.publishedAt) || 0;
    if (!first || !second) return Number(Boolean(second)) - Number(Boolean(first));
    return sort === 'oldest' ? first - second : second - first;
  });
  const totalPages = Math.max(1, Math.ceil(filtered.length / 6));
  const page = Math.min(totalPages, Math.max(1, parseInt(params.get('page'), 10) || 1));
  function update(key, value) {
    const next = new URLSearchParams(params);
    if (!value || value === 'All' || value === 'newest') next.delete(key); else next.set(key, value);
    if (key !== 'page') next.delete('page');
    setParams(next, { replace: key === 'q' });
  }
  return <div className="act-page">
    <div className="act-banner"><img src="/images/banner-share.jpg" alt="Kind Pet Soul" /><nav className="act-crumb" aria-label="Breadcrumb"><Link to="/">Home</Link><ChevronRight /> <span>Activities</span></nav></div>
    <section className="act-container act-intro"><span className="act-eyebrow">Our activities</span><h1>Compassion in action.</h1><p>Explore the initiatives that bring animal welfare, human welfare and community participation together.</p></section>
    {featured && <section className="act-feature-section"><div className="act-container act-feature"><div className="act-feature-photo"><ActivityImage key={featured.coverImage} src={featured.coverImage} alt={featured.coverAlt} /></div><div><span className="act-eyebrow">Featured initiative · {featured.category}</span><h2>{featured.title}</h2><Metadata item={featured}/><p>{featured.summary}</p><Link className="act-button" to={`/activities/${featured.slug}`}>Read full activity <ArrowUpRight /></Link></div></div></section>}
    <section className="act-container act-list" aria-labelledby="act-list-heading"><span className="act-eyebrow">Explore our work</span><h2 id="act-list-heading">All activities</h2>
      <div className="act-controls"><label className="act-search"><Search aria-hidden="true"/><input type="search" aria-label="Search activities" placeholder="Search activities..." value={query} onChange={e => update('q', e.target.value)} /></label><label className="act-sort">Sort by <select value={sort} onChange={e => update('sort',e.target.value)}><option value="newest">Newest first</option><option value="oldest">Oldest first</option></select></label></div>
      <div className="act-filters" aria-label="Activity categories">{['All', ...activityCategories].map(cat => <button key={cat} type="button" aria-pressed={category === cat} onClick={() => update('category',cat)}>{cat}</button>)}</div>
      <p className="act-count" role="status">{filtered.length} {filtered.length === 1 ? 'activity' : 'activities'}{featured ? ' · excluding featured' : ''}</p>
      {filtered.length ? <div className="act-grid">{filtered.slice((page-1)*6,page*6).map(item => <article className="act-card" key={item.id}><Link className="act-card-photo" to={`/activities/${item.slug}`} aria-label={`Read ${item.title}`}><ActivityImage key={item.coverImage} src={item.coverImage} alt={item.coverAlt}/></Link><div className="act-card-body"><span className="act-eyebrow">{item.category}</span><h3><Link to={`/activities/${item.slug}`}>{item.title}</Link></h3><Metadata item={item}/><p>{item.summary}</p><Link className="act-read" to={`/activities/${item.slug}`}>Read activity <ArrowUpRight /></Link></div></article>)}</div> : <div className="act-empty"><h3>No matching activities</h3><p>Try a different search or category.</p><button className="act-button" onClick={() => setParams({})}>Clear filters</button></div>}
      {totalPages > 1 && <nav className="act-pagination" aria-label="Activity pages"><button aria-label="Previous page" disabled={page===1} onClick={() => update('page',String(page-1))}><ChevronLeft/></button>{Array.from({length:totalPages},(_,i)=><button key={i} aria-current={page===i+1?'page':undefined} onClick={()=>update('page',String(i+1))}>{i+1}</button>)}<button aria-label="Next page" disabled={page===totalPages} onClick={()=>update('page',String(page+1))}><ChevronRight/></button></nav>}
    </section>
  </div>;
}
