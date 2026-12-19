import { useAdminNavigationGuard } from './AdminLayout';
import { Link } from 'react-router-dom';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Archive, Download, Phone, RotateCcw, Save, Trash2, X } from 'lucide-react';
import { createRehomeAdoptionDraft, deleteInvolvementRequest, exportInvolvementRequests, getInvolvementRequest, getInvolvementRequests, involvementPhotoUrl, updateInvolvementRequest } from '../../services/getInvolvedService';
import './RehomingRequests.css';

const type = 'rehome-pet';
const selectedExportLimit = 500;
const formatDateTime = value => value ? new Date(value).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' }) : '—';
const formatDay = value => value ? new Date(value).toLocaleDateString('en-IN', { dateStyle: 'medium', timeZone: 'Asia/Kolkata' }) : '—';
const toneByStatus = { new: 'open', reviewing: 'active', contacted: 'active', assessment_scheduled: 'active', accepted: 'done', unable_to_accept: 'closed', withdrawn: 'closed' };

function DetailDrawer({ initial, statusLabels, onClose, onSaved, onDeleted }) {
  const [record, setRecord] = useState(initial);
  const [status, setStatus] = useState(initial.status);
  const [notes, setNotes] = useState(initial.notes || '');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [lightbox, setLightbox] = useState(null);
  const [draftId, setDraftId] = useState(initial.adoptionDraftId || '');
  const [draft, setDraft] = useState({ species: initial.animalTypeId === 'dog' ? 'Dog' : initial.animalTypeId === 'cat' ? 'Cat' : (['dog','cat'].includes((initial.animalTypeLabel || '').toLowerCase()) ? initial.animalTypeLabel.toLowerCase() === 'dog' ? 'Dog' : 'Cat' : ''), age: '', gender: '', photos: [], confirmed: false });

  const lock = useRef(false);
  const closeRef = useRef(null);
  const [failedPhotos, setFailedPhotos] = useState([]);
  const previewCloseRef = useRef(null);
  const photoTrigger = useRef(null);
  const photoNames = [...new Set([...(record.photoFilenames || []), record.photoFilename].filter(Boolean))];
  const availablePhotos = photoNames.filter(name => !failedPhotos.includes(name));
  const activePhoto = availablePhotos.includes(lightbox) ? lightbox : null;
  function closePreview() {
    setLightbox(null);
    photoTrigger.current?.focus();
  }
  function markPhotoFailed(name) {
    setFailedPhotos(previous => previous.includes(name) ? previous : [...previous, name]);
    if (lightbox === name) closePreview();
  }
  function stepPhoto(delta) {
    const index = availablePhotos.indexOf(activePhoto);
    if (index >= 0 && availablePhotos.length > 1) setLightbox(availablePhotos[(index + delta + availablePhotos.length) % availablePhotos.length]);
  }
  useEffect(() => { if (activePhoto) previewCloseRef.current?.focus(); }, [activePhoto]);
  const dirty = status !== record.status || notes !== (record.notes || '');
  useAdminNavigationGuard(dirty, busy);

  useEffect(() => { closeRef.current?.focus(); }, []);
  useEffect(() => {
    if (!dirty) return undefined;
    const beforeUnload = event => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', beforeUnload);
    return () => window.removeEventListener('beforeunload', beforeUnload);
  }, [dirty]);
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = event => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      if (activePhoto) closePreview(); else requestClose();
    };
    window.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = previous; window.removeEventListener('keydown', onKey); };
  }, [dirty, busy, onClose, activePhoto]);

  function requestClose() {
    if (busy) return;
    if (dirty && !window.confirm('Discard unsaved changes and close this record?')) return;
    onClose();
  }
  function discard() { setStatus(record.status); setNotes(record.notes || ''); setError(''); setNotice(''); setConfirmDelete(false); }

  async function save(event) {
    event.preventDefault();
    if (lock.current || !dirty) return;
    lock.current = true; setBusy(true); setError(''); setNotice('');
    try {
      const updated = await updateInvolvementRequest(type, record._id, { status, notes, revision: record.revision });
      setRecord(updated); setStatus(updated.status); setNotes(updated.notes || '');
      setNotice(`Request updated. Current status: ${statusLabels[updated.status] || updated.status}.`);
      onSaved();
    } catch (err) { setError(err.message); }
    finally { lock.current = false; setBusy(false); }
  }

  async function changeArchive(archived) {
    if (lock.current) return;
    if (dirty && !window.confirm(`Discard unsaved changes and ${archived ? 'archive' : 'restore'} this request?`)) return;
    if (archived && !window.confirm('Archive this request? It will be hidden from the main list and can be restored with the archived filter.')) return;
    lock.current = true; setBusy(true); setError(''); setNotice('');
    try {
      await updateInvolvementRequest(type, record._id, { archived, revision: record.revision });
      onSaved(); onClose();
    } catch (err) { setError(err.message); }
    finally { lock.current = false; setBusy(false); }
  }

  async function remove() {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError(''); setNotice('');
    try {
      await deleteInvolvementRequest(type, record._id, record.revision);
      onDeleted();
    } catch (err) { setError(err.message); setConfirmDelete(false); }
    finally { lock.current = false; setBusy(false); }
  }

  async function convert() {
    if (lock.current || dirty || !draft.confirmed) return;
    lock.current = true; setBusy(true); setError(''); setNotice('');
    try {
      const result = await createRehomeAdoptionDraft(record._id, { ...draft, revision: record.revision });
      setDraftId(result.animal.id);
      setNotice(result.existing ? 'The linked adoption record already exists.' : 'Unpublished adoption draft created. Review it in Animal Profiles before publishing.');
    } catch (err) { setError(err.message); }
    finally { lock.current = false; setBusy(false); }
  }

  const assessedSpecies = record.animalTypeId === 'dog' ? 'Dog' : record.animalTypeId === 'cat' ? 'Cat' : ['dog','cat'].includes((record.animalTypeLabel || '').toLowerCase()) ? record.animalTypeLabel.toLowerCase() === 'dog' ? 'Dog' : 'Cat' : '';
  const supportedSpecies = Boolean(assessedSpecies);
  const statusKeys = record.allowedStatuses?.length ? record.allowedStatuses : [record.status];

  return <>
    <div className="adm-rh-backdrop" onClick={requestClose} />
    <aside className="adm-rh-drawer" role="dialog" aria-modal="true" aria-labelledby="adm-rh-drawer-title">
      <header className="adm-rh-drawer-head">
        <div>
          <span className="adm-rh-kicker">Request {record.reference}</span>
          <h2 id="adm-rh-drawer-title">{record.petName}</h2>
          <p>Received {formatDateTime(record.createdAt)} · {statusLabels[record.status] || record.status}{record.archived ? ' · Archived' : ''}</p>
        </div>
        <button ref={closeRef} type="button" className="adm-rh-icon-btn" onClick={requestClose} aria-label="Close request details"><X size={20} /></button>
      </header>
      <form className="adm-rh-drawer-body" onSubmit={save}>
        {error && <p className="adm-rh-alert adm-rh-alert--error" role="alert">{error}</p>}
        {notice && <p className="adm-rh-alert adm-rh-alert--success" role="status">{notice}</p>}
        <section className="adm-rh-panel">
          <h3>Owner / guardian information</h3>
          <dl className="adm-rh-facts">
            <div><dt>Full name</dt><dd>{record.name}</dd></div>
            <div><dt>Mobile number</dt><dd><a href={`tel:+91${record.phone}`}>+91 {record.phone}</a></dd></div>
            <div><dt>Email</dt><dd>{record.email || "Not provided"}</dd></div>
            <div><dt>City / locality</dt><dd>{record.locality}</dd></div>
            <div><dt>Current status</dt><dd>{statusLabels[record.status] || record.status}</dd></div>
            <div><dt>Received</dt><dd>{formatDateTime(record.createdAt)}</dd></div>
            <div><dt>Last updated</dt><dd>{formatDateTime(record.updatedAt)}</dd></div>
          </dl>
          <div className="adm-rh-actions"><a className="adm-rh-btn" href={`tel:+91${record.phone}`}><Phone size={17} /> Call owner</a></div>
        </section>
        <section className="adm-rh-panel">
          <h3>Pet details</h3>
          <dl className="adm-rh-facts">
            {Object.entries({petName:'Pet name',animalTypeLabel:'Species',breed:'Breed',petAge:'Approximate age',petGenderLabel:'Gender',vaccinationLabel:'Vaccination'}).map(([key,label]) => <div key={key}><dt>{label}</dt><dd>{record[key] || 'Not provided'}</dd></div>)}
            <div><dt>Owner / guardian consent</dt><dd>{record.ownershipConsent ? 'Confirmed' : 'Not confirmed'}</dd></div>
          </dl>
          <h4 className="adm-rh-subhead">Reason for rehoming</h4><p className="adm-rh-message">{record.description || '—'}</p>
          <h4 className="adm-rh-subhead">Health, behaviour and care needs</h4><p className="adm-rh-message">{record.careRequirements || 'Not provided'}</p>
        </section>
        <section className="adm-rh-panel">
          <h3>Submitted photographs</h3>
          <p className="adm-rh-hint">Private photographs. Visible only to signed-in administrators. Handle confidentially.</p>
          {photoNames.length ? <div className="adm-rh-photo-grid">
            {photoNames.map((name, index) => failedPhotos.includes(name)
              ? <p className="adm-rh-photo-missing" key={name}>Photograph {index + 1} unavailable</p>
              : <button type="button" className="adm-rh-photo-button" key={name} onClick={event => { photoTrigger.current = event.currentTarget; setLightbox(name); }} aria-label={`View photograph ${index + 1}`}>
                  <img src={involvementPhotoUrl(name)} className="adm-rh-photo-thumb" alt={`Submitted photograph ${index + 1}`} onError={() => markPhotoFailed(name)} />
                  <span>View photograph {index + 1}</span>
                </button>)}
          </div> : <p className="adm-rh-hint">No photographs were submitted with this request.</p>}
        </section>
        <section className="adm-rh-panel">
          <h3>Status history</h3>
          <ol className="adm-rh-history">
            {[...(record.statusHistory || [])].reverse().map((entry, index) => <li key={`${entry.status}-${entry.changedAt}-${index}`}>
              <strong>{statusLabels[entry.status] || entry.status}</strong>
              <span>{formatDateTime(entry.changedAt)}{entry.changedBy ? ` · ${entry.changedBy}` : ''}</span>
            </li>)}
          </ol>
        </section>
        <fieldset disabled={busy} className="adm-rh-panel adm-rh-fieldset">
          <h3>Administration</h3>
          <label className="adm-rh-field">Status
            <select value={status} onChange={event => { setStatus(event.target.value); setNotice(''); }}>
              {statusKeys.map(key => <option key={key} value={key}>{statusLabels[key] || key}</option>)}
            </select>
          </label>
          <p className="adm-rh-hint">Only allowed next statuses are shown. Status changes are recorded with the time and administrator identity.</p>
          <label className="adm-rh-field">Internal notes
            <textarea rows={5} maxLength={5000} value={notes} onChange={event => { setNotes(event.target.value); setNotice(''); }} placeholder="Notes are visible only to administrators and are not included in CSV exports." />
          </label>
        </fieldset>
        <section className="adm-rh-panel">
          <h3>Adoption listing</h3>
          {draftId ? <Link className="adm-rh-btn" to="/admin/adoption" state={{ editRecordId: draftId }}>Open linked animal profile</Link> :
            record.status !== 'accepted' || record.archived ? <p>Save the request as Accepted before creating an adoption draft.</p> : !supportedSpecies ? <p>This pet can be assessed and supported through rehoming, but only dog and cat profiles can be added to the current adoption module.</p> :
            <fieldset disabled={busy || dirty} className="adm-rh-fieldset">
              <p>Confirm the pet has been assessed and the owner has authorised rehoming and use of any selected photos. Only the pet name, breed, verified classification and selected pictures are copied. No owner contact details or private notes are copied. Dogs and cats are supported by the existing adoption module.</p>
              <div className="adm-rh-actions">
                {Object.entries({species:[assessedSpecies],age:['Young','Adult','Senior'],gender:['Male','Female']}).map(([key,options]) => <label className="adm-rh-field" key={key}>{key === 'age' ? 'Age group' : key === 'species' ? 'Species' : 'Gender'}
                  <select value={draft[key]} onChange={event => setDraft(previous => ({ ...previous, [key]: event.target.value, confirmed: false }))}>
                    <option value="">Select</option>{options.map(value => <option key={value}>{value}</option>)}
                  </select></label>)}
              </div>
              {photoNames.length > 0 && <div className="adm-rh-photo-grid">{photoNames.map((name,index) => <label key={name} className="adm-rh-draft-photo">
                <img src={involvementPhotoUrl(name)} alt={`Pet photograph ${index + 1}`} onError={() => markPhotoFailed(name)} />
                <span><input type="checkbox" disabled={failedPhotos.includes(name)} checked={draft.photos.includes(name) && !failedPhotos.includes(name)} onChange={event => setDraft(previous => ({ ...previous, photos: event.target.checked ? [...previous.photos,name] : previous.photos.filter(photo => photo !== name), confirmed: false }))} /> Approve photo {index + 1}</span>
              </label>)}</div>}
              <label className="adm-rh-draft-confirm"><input type="checkbox" checked={draft.confirmed} onChange={event => setDraft(previous => ({ ...previous, confirmed:event.target.checked }))} /> I have verified the details, confirmed the owner’s permission and reviewed the selected photos for public sharing. Create an unpublished draft only.</label>
              <button type="button" className="adm-rh-btn adm-rh-btn--primary" disabled={!draft.confirmed || !draft.species || !draft.age || !draft.gender || draft.photos.some(name => failedPhotos.includes(name)) || dirty || busy} onClick={convert}>Create adoption draft</button>
            </fieldset>}
        </section>
        <section className="adm-rh-panel adm-rh-danger">
          <h3>Archive or delete</h3>
          <p>Archiving hides the request from the main list. Permanent deletion removes the request, its history and private photographs. Any separately created adoption profile must be managed in Animal Profiles.</p>
          <div className="adm-rh-actions">
            {!record.archived
              ? <button type="button" className="adm-rh-btn" disabled={busy} onClick={() => changeArchive(true)}><Archive size={17} /> Archive request</button>
              : <button type="button" className="adm-rh-btn" disabled={busy} onClick={() => changeArchive(false)}><RotateCcw size={17} /> Restore request</button>}
            {!confirmDelete
              ? <button type="button" className="adm-rh-btn adm-rh-btn--danger" disabled={busy} onClick={() => setConfirmDelete(true)}><Trash2 size={17} /> Delete request</button>
              : <div className="adm-rh-confirm" role="group" aria-label="Confirm deletion">
                <p><strong>Delete this request permanently?</strong> This removes the request, its history and private photographs permanently and cannot be undone.</p>
                <div className="adm-rh-actions">
                  <button type="button" className="adm-rh-btn" disabled={busy} onClick={() => setConfirmDelete(false)}>Cancel</button>
                  <button type="button" className="adm-rh-btn adm-rh-btn--danger" disabled={busy} onClick={remove}>{busy ? 'Deleting…' : 'Confirm delete'}</button>
                </div>
              </div>}
          </div>
        </section>
        <div className="adm-rh-savebar">
          <span>{dirty ? 'Unsaved changes' : 'All changes saved'}</span>
          <div className="adm-rh-actions">
            <button type="button" className="adm-rh-btn" disabled={!dirty || busy} onClick={discard}>Discard</button>
            <button type="submit" className="adm-rh-btn adm-rh-btn--primary" disabled={!dirty || busy}><Save size={18} /> {busy ? 'Saving…' : 'Save changes'}</button>
          </div>
        </div>
      </form>
    </aside>
    {activePhoto && <div className="adm-rh-lightbox" role="dialog" aria-modal="true" aria-label="Submitted photograph preview" onClick={event => { if (event.target === event.currentTarget) closePreview(); }} onKeyDown={event => {
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') { event.preventDefault(); stepPhoto(event.key === 'ArrowLeft' ? -1 : 1); }
      if (event.key === 'Tab') {
        const buttons = [...event.currentTarget.querySelectorAll('button:not([disabled])')];
        if (buttons.length && event.shiftKey && document.activeElement === buttons[0]) { event.preventDefault(); buttons.at(-1).focus(); }
        else if (buttons.length && !event.shiftKey && document.activeElement === buttons.at(-1)) { event.preventDefault(); buttons[0].focus(); }
      }
    }}>
      <button ref={previewCloseRef} type="button" className="adm-rh-lightbox-close" onClick={closePreview}>Close preview</button>
      <div className="adm-rh-lightbox-content">
        <img src={involvementPhotoUrl(activePhoto)} alt={`Submitted photograph ${photoNames.indexOf(activePhoto) + 1}`} onError={() => markPhotoFailed(activePhoto)} />
        <div className="adm-rh-lightbox-nav">
          <button type="button" disabled={availablePhotos.length < 2} onClick={() => stepPhoto(-1)}>Previous</button>
          <span>{availablePhotos.indexOf(activePhoto) + 1} / {availablePhotos.length}</span>
          <button type="button" disabled={availablePhotos.length < 2} onClick={() => stepPhoto(1)}>Next</button>
        </div>
      </div>
    </div>}
  </>;
}

export default function RehomingRequests() {
  const [searchInput, setSearchInput] = useState('');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [category, setCategory] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [sort, setSort] = useState('newest');
  const [archived, setArchived] = useState(false);
  const [page, setPage] = useState(1);
  const [refresh, setRefresh] = useState(0);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(() => new Set());
  const [exportOpen, setExportOpen] = useState(false);
  const [exporting, setExporting] = useState('');
  const [exportError, setExportError] = useState('');
  const [detail, setDetail] = useState(null);
  const [openingId, setOpeningId] = useState('');
  const selectAllRef = useRef(null);

  useEffect(() => { const timer = setTimeout(() => setQuery(searchInput), 350); return () => clearTimeout(timer); }, [searchInput]);
  const filters = useMemo(() => ({ q: query.trim(), status, category, from, to, sort, archived: archived ? 'true' : 'false' }), [query, status, category, from, to, sort, archived]);
  useEffect(() => { setPage(1); setSelected(new Set()); setExportError(''); }, [filters]);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError('');
    getInvolvementRequests(type, { ...filters, page }, controller.signal)
      .then(value => { if (!controller.signal.aborted) { setData(value); setLoading(false); } })
      .catch(err => { if (!controller.signal.aborted) { setError(err.message); setLoading(false); } });
    return () => controller.abort();
  }, [filters, page, refresh]);

  useEffect(() => {
    if (!exportOpen) return undefined;
    const onOutside = event => { if (!event.target.closest?.('.adm-rh-export')) setExportOpen(false); };
    const onKey = event => { if (event.key === 'Escape') setExportOpen(false); };
    document.addEventListener('click', onOutside); document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('click', onOutside); document.removeEventListener('keydown', onKey); };
  }, [exportOpen]);

  const items = data?.items || [];
  const allSelected = items.length > 0 && items.every(item => selected.has(item._id));
  const someSelected = items.some(item => selected.has(item._id));
  useEffect(() => { if (selectAllRef.current) selectAllRef.current.indeterminate = someSelected && !allSelected; }, [someSelected, allSelected]);

  function toggleAll() {
    setSelected(previous => {
      const next = new Set(previous);
      if (allSelected) items.forEach(item => next.delete(item._id)); else items.forEach(item => next.add(item._id));
      return next;
    });
  }
  function toggleOne(id) {
    setSelected(previous => { const next = new Set(previous); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  }
  function resetFilters() {
    setSearchInput(''); setQuery(''); setStatus(''); setCategory(''); setFrom(''); setTo('');
    setSort('newest'); setArchived(false); setPage(1); setSelected(new Set()); setExportError('');
  }
  async function openDetail(id) {
    if (openingId) return;
    setOpeningId(id); setError('');
    try { setDetail(await getInvolvementRequest(type, id)); }
    catch (err) { setError(err.message); }
    finally { setOpeningId(''); }
  }
  async function runExport(scope) {
    if (exporting) return;
    setExportError(''); setExportOpen(false);
    if (scope === 'selected' && !selected.size) { setExportError('Select at least one request to export.'); return; }
    if (scope === 'selected' && selected.size > selectedExportLimit) {
      setExportError(`Selected export supports up to ${selectedExportLimit} requests. Use Export filtered results or Export all records for larger sets.`); return;
    }
    if (scope === 'range' && (!from || !to)) { setExportError('Set both From date and To date to export a date range.'); return; }
    setExporting(scope);
    try {
      const params = { scope };
      if (scope === 'selected') params.ids = [...selected].join(',');
      if (scope === 'filtered') Object.assign(params, filters);
      if (scope === 'range') { params.from = from; params.to = to; }
      const { blob, filename } = await exportInvolvementRequests(type, params);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a'); anchor.href = url; anchor.download = filename;
      document.body.appendChild(anchor); anchor.click(); anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) { setExportError(err.message); }
    finally { setExporting(''); }
  }

  const hasActiveFilters = Boolean(query.trim() || status || category || from || to || archived);
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1;
  const startRow = data && data.total ? (data.page - 1) * data.limit + 1 : 0;
  const endRow = data ? Math.min(data.page * data.limit, data.total) : 0;
  const statusLabels = data?.statusLabels || {};
  const statusCards = [['total', 'Total requests'], ...(data?.statuses || []).map(key => [key, statusLabels[key] || key])];

  return <div className="adm-rh">
    <header className="adm-rh-heading">
      <div>
        <span className="adm-rh-eyebrow">Enquiries / Get Involved</span>
        <h1>Rehoming Requests</h1>
        <p>Review rehoming requests, update their status and manage follow-up notes.</p>
      </div>
      <div className="adm-rh-export">
        <button type="button" className="adm-rh-btn adm-rh-btn--primary" aria-expanded={exportOpen} aria-controls="adm-rh-export-menu" onClick={() => setExportOpen(value => !value)} disabled={Boolean(exporting)}>
          <Download size={17} /> {exporting ? 'Preparing CSV…' : 'Export CSV'}
        </button>
        {exportOpen && <div className="adm-rh-menu" id="adm-rh-export-menu" role="group" aria-label="Export CSV options">
          <button type="button" onClick={() => runExport('selected')} disabled={!selected.size || selected.size > selectedExportLimit}>Export selected ({selected.size}/{selectedExportLimit})</button>
          <button type="button" onClick={() => runExport('filtered')} disabled={!data}>Export filtered results ({data?.total ?? 0})</button>
          <button type="button" onClick={() => runExport('all')}>Export all requests</button>
          <button type="button" onClick={() => runExport('range')} disabled={!from || !to}>Export date range</button>
          {selected.size > selectedExportLimit && <p className="adm-rh-menu-warning" role="status">Selected export supports up to {selectedExportLimit} requests. Clear some selections or use another export option.</p>}
          {(!from || !to) && <p className="adm-rh-menu-warning" role="status">Set both From date and To date to enable date-range export.</p>}
          <p>CSV exports include only the request reference, pet name, species, status, archive status and received date. Personal details, descriptions, photographs and internal notes are excluded. Selected exports are limited to {selectedExportLimit} requests.</p>
        </div>}
      </div>
    </header>
    {exportError && <p className="adm-rh-alert adm-rh-alert--error" role="alert">{exportError}</p>}
    <p className="adm-rh-note">Owner contact information and situation details are shown only when you open a request. Handle these details confidentially.</p>
    <div className="adm-rh-stats">
      {statusCards.map(([key, label]) => (
        <button
          type="button"
          key={key}
          aria-pressed={status === (key === 'total' ? '' : key)}
          onClick={() => setStatus(key === 'total' ? '' : key)}
        >
          <span>{label}</span>
          <strong>{data?.counts?.[key] ?? '—'}</strong>
        </button>
      ))}
    </div>
    {error && <p className="adm-rh-alert adm-rh-alert--error" role="alert">{error} <button type="button" className="adm-rh-btn" onClick={() => setRefresh(value => value + 1)}>Retry</button></p>}
    <section className="adm-rh-panel">
      <div className="adm-rh-filters">
        <label className="adm-rh-field adm-rh-field--search">Search
          <input type="search" value={searchInput} onChange={event => setSearchInput(event.target.value)} placeholder="Reference, species, pet name or phone" maxLength={100} />
        </label>
        <label className="adm-rh-field">Species
          <select value={category} onChange={event => setCategory(event.target.value)}>
            <option value="">All categories</option>
            {(data?.categories || []).map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
          </select>
        </label>
        <label className="adm-rh-field">Status
          <select value={status} onChange={event => setStatus(event.target.value)}>
            <option value="">All statuses</option>
            {(data?.statuses || []).map(key => <option key={key} value={key}>{statusLabels[key] || key}</option>)}
          </select>
        </label>
        <label className="adm-rh-field">Sort
          <select value={sort} onChange={event => setSort(event.target.value)}><option value="newest">Newest first</option><option value="oldest">Oldest first</option></select>
        </label>
        </div>
      <div className="adm-rh-tools">
        <details>
          <summary>Advanced filters{(from || to || archived) && ' (active)'}</summary>
          <div className="adm-rh-advanced">
            <label className="adm-rh-field">From date<input type="date" value={from} max={to || undefined} onChange={event => setFrom(event.target.value)} /></label>
            <label className="adm-rh-field">To date<input type="date" value={to} min={from || undefined} onChange={event => setTo(event.target.value)} /></label>
            <label className="adm-rh-check"><input type="checkbox" checked={archived} onChange={event => setArchived(event.target.checked)} /> Archived only</label>
          </div>
        </details>
        <button type="button" className="adm-rh-btn adm-rh-reset" onClick={resetFilters} disabled={!hasActiveFilters && sort === 'newest' && page === 1}>Reset filters</button>
      </div>
      {!data && loading && <p className="adm-rh-state" role="status">Loading requests…</p>}
      {!data && !loading && error && <p className="adm-rh-state">Unable to load requests. Use Retry above.</p>}
      {data && data.items.length === 0 && <div className="adm-rh-empty">
        <p>{hasActiveFilters ? 'No requests match these filters.' : 'No requests yet.'}</p>
        {hasActiveFilters && <button type="button" className="adm-rh-btn" onClick={resetFilters}>Clear filters</button>}
      </div>}
      {data && data.items.length > 0 && <>
        {loading && <p className="adm-rh-hint" role="status">Updating results…</p>}
        <div className="adm-rh-table-wrap">
          <table>
            <thead><tr>
              <th className="adm-rh-check-cell"><input ref={selectAllRef} type="checkbox" checked={allSelected} onChange={toggleAll} aria-label="Select all requests on this page" /></th>
              <th>Request reference</th><th>Pet / species</th><th>Status</th><th>Received</th><th>Actions</th>
            </tr></thead>
            <tbody>
              {data.items.map(item => <tr key={item._id} className={selected.has(item._id) ? 'adm-rh-row--selected' : undefined}>
                <td className="adm-rh-check-cell"><input type="checkbox" checked={selected.has(item._id)} onChange={() => toggleOne(item._id)} aria-label={`Select request ${item.reference}`} /></td>
                <td>
                  <strong className="adm-rh-ref">{item.reference}</strong>
                </td>
                <td>
                  {item.petName || '—'} · {item.animalTypeLabel || '—'}
                </td>
                <td><span className={`adm-rh-badge adm-rh-badge--${toneByStatus[item.status] || 'closed'}`}>{statusLabels[item.status] || item.status}</span>{item.archived && <span className="adm-rh-badge adm-rh-badge--archived">Archived</span>}</td>
                <td>{formatDay(item.createdAt)}</td>
                <td><button type="button" className="adm-rh-btn" disabled={openingId === item._id} onClick={() => openDetail(item._id)}>{openingId === item._id ? 'Opening…' : 'View'}</button></td>
              </tr>)}
            </tbody>
          </table>
        </div>
        {totalPages > 1 && (
          <div className="adm-rh-pagination">
            <button type="button" className="adm-rh-btn" disabled={page <= 1 || loading} onClick={() => setPage(value => value - 1)}>Previous</button>
            <span>Showing {startRow}–{endRow} of {data.total} · Page {data.page} of {totalPages}</span>
            <button type="button" className="adm-rh-btn" disabled={page >= totalPages || loading} onClick={() => setPage(value => value + 1)}>Next</button>
          </div>
        )}
      </>}
    </section>
    {detail && <DetailDrawer key={detail._id} initial={detail} statusLabels={statusLabels} onClose={() => setDetail(null)} onSaved={() => setRefresh(value => value + 1)} onDeleted={() => { setDetail(null); setRefresh(value => value + 1); }} />}
  </div>;
}
