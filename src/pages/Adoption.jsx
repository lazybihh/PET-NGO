import { useSettings, contactDetails } from '../services/settingsService';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { PawPrint, ArrowUpRight, Search, ClipboardList, HeartHandshake, House, ChevronDown, ChevronRight, MapPin } from 'lucide-react';
import { visibleAnimals } from '../data/adoptionData';
import './Adoption.css';
const filters = [['species', 'Animal type', ['Dog', 'Cat']], ['age', 'Age group', ['Young', 'Adult', 'Senior']], ['gender', 'Gender', ['Male', 'Female']], ['care', 'Care needs', ['Special care', 'No special care', 'Not assessed']], ['compatibility', 'Compatibility', ['Dogs', 'Cats', 'Children', 'Not assessed']]];
const steps = [[Search, 'Find a companion', 'Read the profiles and consider the care each animal needs.'], [ClipboardList, 'Express interest', 'Contact the team to ask about available animals.'], [HeartHandshake, 'Meet and review', 'The team can discuss suitability and any further checks.'], [House, 'Welcome home', 'An approved adoption can proceed to an agreed handover.']];
const faqs = [['Can I apply for an animal online?', 'Online applications are unavailable. Contact the team to discuss adoption and the review process.'], ['What should I prepare?', 'Consider daily care, veterinary expenses, household agreement and a safe living environment.'], ['Can I meet an animal first?', 'Contact the team to discuss whether a meeting can be arranged.'], ['Does applying reserve an animal?', 'No. An application is not a reservation or approval.']];
function Photo({ animal }) {
    const [failed, setFailed] = useState(false);
    return <div className="adp-photo">{failed || !animal.images?.[0] ? <div className="adp-placeholder"><PawPrint size={40}/><span>Photograph unavailable</span></div> : <img src={animal.images[0]} alt={`${animal.name}, ${animal.species.toLowerCase()}`} width="900" height="900" loading="lazy" onError={() => setFailed(true)}/>}</div>;
}
export default function Adoption() {
  const { settings } = useSettings();
  const contact = contactDetails(settings.contact);
    const [params, setParams] = useSearchParams();
    const [advanced, setAdvanced] = useState(false);
    const query = params.get('q') || '';
    function change(key, value) { setParams(old => { const next = new URLSearchParams(old); value ? next.set(key, value) : next.delete(key); next.delete('page'); return next; }, { replace: true }); }
    const results = visibleAnimals.filter(a => a.name.toLowerCase().includes(query.trim().toLowerCase()) && filters.slice(0, 3).every(([key]) => !params.get(key) || a[key] === params.get(key)) && (!params.get('care') || (params.get('care') === 'Not assessed' ? a.specialCare == null : params.get('care') === 'Special care' ? a.specialCare === true : a.specialCare === false)) && (!params.get('compatibility') || (params.get('compatibility') === 'Not assessed' ? ['dogs', 'cats', 'children'].some(k => !['Yes', 'No'].includes(a.compatibility?.[k])) : a.compatibility?.[params.get('compatibility').toLowerCase()] === 'Yes')));
    const PER_PAGE = 8;
    const pages = Math.max(1, Math.ceil(results.length / PER_PAGE));
    const page = Math.min(pages, Math.max(1, Number.parseInt(params.get('page'), 10) || 1));
    function goPage(n) { setParams(old => { const next = new URLSearchParams(old); next.set('page', String(n)); return next; }); document.getElementById('adp-results')?.scrollIntoView({ block: 'start' }); }
    return <div className="adp-page">
    <header className="adp-hero">
      <img src="/images/banner-share.jpg" width="1920" height="427" alt="Kind Pet Soul — Every life deserves love"/>
      <div className="adp-container adp-hero-content">
        <h1 className="adp-hero-label"><PawPrint size={19} aria-hidden="true"/>Adopt</h1>
        <span className="adp-location"><MapPin size={15} aria-hidden="true"/>{contact.location}</span>
        <nav aria-label="Breadcrumb" className="adp-crumb"><Link to="/">Home</Link><ChevronRight size={14} aria-hidden="true"/><span aria-current="page">Adopt</span></nav>
      </div>
    </header>
    <section className="adp-section adp-intro"><div className="adp-container"><span className="adp-eyebrow">A home for every soul</span><h1>Give a little love. <em>Change a life.</em></h1><p>Adoption is the beginning of a lifelong commitment. A safe home, patient care and companionship can make a meaningful difference to an animal’s life. Take your time to find a companion whose needs fit your household.</p></div></section>
    <section className="adp-section adp-listing"><div className="adp-container"><span className="adp-eyebrow">Find your companion</span><h2>Meet our little souls.</h2>{visibleAnimals.length > 0 && visibleAnimals.every(a => a.sample) && <p className="adp-demo">These profiles are fictional. Contact Kind Pet Soul to ask which animals are available.</p>}
      <div className="adp-filters"><div className="adp-filter-grid"><label>Search by name<div className="adp-search"><Search size={20}/><input type="search" value={query} onChange={e => change('q', e.target.value)} placeholder="Search animals"/></div></label>{filters.slice(0, 3).map(([key, label, options]) => <label key={key}>{label}<select value={params.get(key) || ''} onChange={e => change(key, e.target.value)}><option value="">Any {label.toLowerCase()}</option>{options.map(x => <option key={x}>{x}</option>)}</select></label>)}</div>
      <div className="adp-filter-actions"><button type="button" aria-expanded={advanced} onClick={() => setAdvanced(v => !v)}>More filters {filters.slice(3).filter(([key]) => params.get(key)).length || ""} <ChevronDown size={18}/></button><button type="button" className="adp-reset" onClick={() => setParams({}, { replace: true })}>Reset filters</button></div>{advanced && <div className="adp-filter-grid adp-advanced">{filters.slice(3).map(([key, label, options]) => <label key={key}>{label}<select value={params.get(key) || ''} onChange={e => change(key, e.target.value)}><option value="">Any</option>{options.map(x => <option key={x}>{x}</option>)}</select></label>)}</div>}</div>
      <div className="adp-active">{filters.filter(([key]) => params.get(key)).map(([key, label]) => <button key={key} type="button" onClick={() => change(key, '')}>{label}: {params.get(key)} ×</button>)}</div><p id="adp-results" className="adp-count" aria-live="polite">{results.length} {results.length === 1 ? 'profile' : 'profiles'} found</p><div className="adp-grid">{results.slice((page - 1) * PER_PAGE, page * PER_PAGE).map(a => <article className="adp-card" key={a.id}><Photo animal={a}/><div className="adp-card-body"><div className="adp-card-top"><h3>{a.name}{a.sample && visibleAnimals.some(other => !other.sample) && ' (fictional profile)'}</h3>{!a.sample && <span className={`adp-status${a.status === 'pending' ? ' adp-status--pending' : ''}`}>{a.status === 'pending' ? 'Adoption pending' : 'Available'}</span>}</div><p className="adp-meta">{a.species} <span>·</span> {a.age} <span>·</span> {a.gender}</p>{a.summary && <p className="adp-summary">{a.summary}</p>}<Link className="adp-card-link" to={`/adoption/${a.slug}`} state={{ returnSearch: params.toString() }}>Meet {a.name}<ArrowUpRight size={20}/></Link></div></article>)}</div>
      {!results.length && <div className="adp-empty"><PawPrint size={40}/><h3>No matching animals</h3><p>Try changing your filters.</p><button className="adp-button" onClick={() => setParams({})}>Clear filters</button></div>}{pages > 1 && <nav className="adp-pagination" aria-label="Pages"><button disabled={page === 1} onClick={() => goPage(page - 1)}>Previous</button>{Array.from({ length: pages }, (_, i) => <button key={i} aria-label={`Page ${i + 1}`} aria-current={page === i + 1 ? 'page' : undefined} onClick={() => goPage(i + 1)}>{i + 1}</button>)}<button disabled={page === pages} onClick={() => goPage(page + 1)}>Next</button></nav>}
    </div></section>
    <section className="adp-section"><div className="adp-container"><span className="adp-eyebrow">The adoption journey</span><h2>From rescue to forever.</h2><div className="adp-steps">{steps.map(([Icon, title, desc], i) => <article key={title}><div className="adp-step-top"><Icon size={28}/><span>0{i + 1}</span></div><h3>{title}</h3><p>{desc}</p></article>)}</div><p className="adp-note">Contact the team to confirm screening and handover requirements.</p></div></section>
    <section className="adp-section adp-faq"><div className="adp-container"><span className="adp-eyebrow">Helpful information</span><h2>Frequently asked questions.</h2>{faqs.map(([q, a]) => <details key={q}><summary>{q}<ChevronDown size={21} aria-hidden="true"/></summary><p>{a}</p></details>)}</div></section>
  </div>;
}