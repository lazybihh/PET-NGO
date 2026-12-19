import { useAdminNavigationGuard } from './AdminLayout';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Archive, Download, Phone, RotateCcw, Save, Trash2, X } from 'lucide-react';
import { deleteInvolvementRequest, exportInvolvementRequests, getInvolvementRequest, getInvolvementRequests, involvementPhotoUrl, updateInvolvementRequest } from '../../services/getInvolvedService';
import './HumanRescueReports.css';

const type = 'report-human';
const selectedExportLimit = 500;
const formatDateTime = value => value ? new Date(value).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' }) : '—';
const formatDay = value => value ? new Date(value).toLocaleDateString('en-IN', { dateStyle: 'medium', timeZone: 'Asia/Kolkata' }) : '—';
const toneByStatus = { new: 'open', reviewing: 'active', assigned: 'active', in_progress: 'active', resolved: 'done', duplicate: 'closed', unable_to_assist: 'closed' };
const safeLink = value => /^https?:\/\//i.test(value || '') ? value : '';

function DetailDrawer({ initial, statusLabels, onClose, onSaved, onDeleted }) {
  const [record, setRecord] = useState(initial);
  const [status, setStatus] = useState(initial.status);
  const [notes, setNotes] = useState(initial.notes || '');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [lightbox, setLightbox] = useState(null);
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
      setNotice(`Report updated. Current status: ${statusLabels[updated.status] || updated.status}.`);
      onSaved();
    } catch (err) { setError(err.message); }
    finally { lock.current = false; setBusy(false); }
  }

  async function changeArchive(archived) {
    if (lock.current) return;
    if (dirty && !window.confirm(`Discard unsaved changes and ${archived ? 'archive' : 'restore'} this report?`)) return;
    if (archived && !window.confirm('Archive this report? It will be hidden from the main list and can be restored with the archived filter.')) return;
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

  const statusKeys = record.allowedStatuses?.length ? record.allowedStatuses : [record.status];
  const locationLink = safeLink(record.locationDetails);
  return <>
    <div className="adm-hr-backdrop" onClick={requestClose} />
    <aside className="adm-hr-drawer" role="dialog" aria-modal="true" aria-labelledby="adm-hr-drawer-title">
      <header className="adm-hr-drawer-head">
        <div>
          <span className="adm-hr-kicker">Report {record.reference}</span>
          <h2 id="adm-hr-drawer-title">{record.name}</h2>
          <p>Received {formatDateTime(record.createdAt)} · {statusLabels[record.status] || record.status}{record.archived ? ' · Archived' : ''}</p>
        </div>
        <button ref={closeRef} type="button" className="adm-hr-icon-btn" onClick={requestClose} aria-label="Close report details"><X size={20} /></button>
      </header>
      <form className="adm-hr-drawer-body" onSubmit={save}>
        {error && <p className="adm-hr-alert adm-hr-alert--error" role="alert">{error}</p>}
        {notice && <p className="adm-hr-alert adm-hr-alert--success" role="status">{notice}</p>}
        <section className="adm-hr-panel">
          <h3>Reporter information</h3>
          <dl className="adm-hr-facts">
            <div><dt>Full name</dt><dd>{record.name}</dd></div>
            <div><dt>Mobile number</dt><dd><a href={`tel:+91${record.phone}`}>+91 {record.phone}</a></dd></div>
            <div><dt>City / locality</dt><dd>{record.locality}</dd></div>
            <div><dt>Current status</dt><dd>{statusLabels[record.status] || record.status}</dd></div>
            <div><dt>Received</dt><dd>{formatDateTime(record.createdAt)}</dd></div>
            <div><dt>Last updated</dt><dd>{formatDateTime(record.updatedAt)}</dd></div>
          </dl>
          <div className="adm-hr-actions"><a className="adm-hr-btn" href={`tel:+91${record.phone}`}><Phone size={17} /> Call reporter</a></div>
        </section>
        <section className="adm-hr-panel">
          <h3>Human rescue situation</h3>
          <dl className="adm-hr-facts">
            <div><dt>Report category</dt><dd>{record.reportCategoryLabel || '—'}</dd></div>
            <div><dt>Nearest landmark</dt><dd>{record.landmark || 'Not provided'}</dd></div>
            <div><dt>Location or Maps link</dt><dd>{record.locationDetails ? (locationLink ? <a href={locationLink} target="_blank" rel="noopener noreferrer">{record.locationDetails}</a> : record.locationDetails) : 'Not provided'}</dd></div>
          </dl>
          <div><h4 className="adm-hr-subhead">Submitted situation description</h4><p className="adm-hr-message">{record.description || '—'}</p></div>
          <p className="adm-hr-note">A submitted report does not guarantee an immediate emergency response. Response depends on availability.</p>
        </section>
        <section className="adm-hr-panel">
          <h3>Submitted photographs</h3>
          <p className="adm-hr-hint">Private photographs. Visible only to signed-in administrators. Handle confidentially.</p>
          {photoNames.length ? <div className="adm-hr-photo-grid">
            {photoNames.map((name, index) => failedPhotos.includes(name)
              ? <p className="adm-hr-photo-missing" key={name}>Photograph {index + 1} unavailable</p>
              : <button type="button" className="adm-hr-photo-button" key={name} onClick={event => { photoTrigger.current = event.currentTarget; setLightbox(name); }} aria-label={`View photograph ${index + 1}`}>
                  <img src={involvementPhotoUrl(name)} className="adm-hr-photo-thumb" alt={`Submitted photograph ${index + 1}`} onError={() => markPhotoFailed(name)} />
                  <span>View photograph {index + 1}</span>
                </button>)}
          </div> : <p className="adm-hr-hint">No photographs were submitted with this report.</p>}
        </section>
        <section className="adm-hr-panel">
          <h3>Status history</h3>
          <ol className="adm-hr-history">
            {[...(record.statusHistory || [])].reverse().map((entry, index) => <li key={`${entry.status}-${entry.changedAt}-${index}`}>
              <strong>{statusLabels[entry.status] || entry.status}</strong>
              <span>{formatDateTime(entry.changedAt)}{entry.changedBy ? ` · ${entry.changedBy}` : ''}</span>
            </li>)}
          </ol>
        </section>
        <fieldset disabled={busy} className="adm-hr-panel adm-hr-fieldset">
          <h3>Administration</h3>
          <label className="adm-hr-field">Status
            <select value={status} onChange={event => { setStatus(event.target.value); setNotice(''); }}>
              {statusKeys.map(key => <option key={key} value={key}>{statusLabels[key] || key}</option>)}
            </select>
          </label>
          <p className="adm-hr-hint">Only allowed next statuses are shown. Status changes are recorded with the time and administrator identity.</p>
          <label className="adm-hr-field">Internal notes
            <textarea rows={5} maxLength={5000} value={notes} onChange={event => { setNotes(event.target.value); setNotice(''); }} placeholder="Notes are visible only to administrators and are not included in CSV exports." />
          </label>
        </fieldset>
        <section className="adm-hr-panel adm-hr-danger">
          <h3>Archive or delete</h3>
          <p>Archiving hides the report from the main list. Permanent deletion removes the report, its history and private photographs.</p>
          <div className="adm-hr-actions">
            {!record.archived
              ? <button type="button" className="adm-hr-btn" disabled={busy} onClick={() => changeArchive(true)}><Archive size={17} /> Archive report</button>
              : <button type="button" className="adm-hr-btn" disabled={busy} onClick={() => changeArchive(false)}><RotateCcw size={17} /> Restore report</button>}
            {!confirmDelete
              ? <button type="button" className="adm-hr-btn adm-hr-btn--danger" disabled={busy} onClick={() => setConfirmDelete(true)}><Trash2 size={17} /> Delete report</button>
              : <div className="adm-hr-confirm" role="group" aria-label="Confirm deletion">
                <p><strong>Delete this report permanently?</strong> This removes the report, its history and private photographs permanently and cannot be undone.</p>
                <div className="adm-hr-actions">
                  <button type="button" className="adm-hr-btn" disabled={busy} onClick={() => setConfirmDelete(false)}>Cancel</button>
                  <button type="button" className="adm-hr-btn adm-hr-btn--danger" disabled={busy} onClick={remove}>{busy ? 'Deleting…' : 'Confirm delete'}</button>
                </div>
              </div>}
          </div>
        </section>
        <div className="adm-hr-savebar">
          <span>{dirty ? 'Unsaved changes' : 'All changes saved'}</span>
          <div className="adm-hr-actions">
            <button type="button" className="adm-hr-btn" disabled={!dirty || busy} onClick={discard}>Discard</button>
            <button type="submit" className="adm-hr-btn adm-hr-btn--primary" disabled={!dirty || busy}><Save size={18} /> {busy ? 'Saving…' : 'Save changes'}</button>
          </div>
        </div>
      </form>
    </aside>
    {activePhoto && <div className="adm-hr-lightbox" role="dialog" aria-modal="true" aria-label="Submitted photograph preview" onClick={event => { if (event.target === event.currentTarget) closePreview(); }} onKeyDown={event => {
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') { event.preventDefault(); stepPhoto(event.key === 'ArrowLeft' ? -1 : 1); }
      if (event.key === 'Tab') {
        const buttons = [...event.currentTarget.querySelectorAll('button:not([disabled])')];
        if (buttons.length && event.shiftKey && document.activeElement === buttons[0]) { event.preventDefault(); buttons.at(-1).focus(); }
        else if (buttons.length && !event.shiftKey && document.activeElement === buttons.at(-1)) { event.preventDefault(); buttons[0].focus(); }
      }
    }}>
      <button ref={previewCloseRef} type="button" className="adm-hr-lightbox-close" onClick={closePreview}>Close preview</button>
      <div className="adm-hr-lightbox-content">
        <img src={involvementPhotoUrl(activePhoto)} alt={`Submitted photograph ${photoNames.indexOf(activePhoto) + 1}`} onError={() => markPhotoFailed(activePhoto)} />
        <div className="adm-hr-lightbox-nav">
          <button type="button" disabled={availablePhotos.length < 2} onClick={() => stepPhoto(-1)}>Previous</button>
          <span>{availablePhotos.indexOf(activePhoto) + 1} / {availablePhotos.length}</span>
          <button type="button" disabled={availablePhotos.length < 2} onClick={() => stepPhoto(1)}>Next</button>
        </div>
      </div>
    </div>}
  </>;
}

export default function HumanRescueReports() {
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
    const onOutside = event => { if (!event.target.closest?.('.adm-hr-export')) setExportOpen(false); };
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
    if (scope === 'selected' && !selected.size) { setExportError('Select at least one report to export.'); return; }
    if (scope === 'selected' && selected.size > selectedExportLimit) {
      setExportError(`Selected export supports up to ${selectedExportLimit} reports. Use Export filtered results or Export all records for larger sets.`); return;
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
  const statusCards = [['total', 'Total reports'], ...(data?.statuses || []).map(key => [key, statusLabels[key] || key])];

  return <div className="adm-hr">
    <header className="adm-hr-heading">
      <div>
        <span className="adm-hr-eyebrow">Enquiries / Get Involved</span>
        <h1>Human Rescue Reports</h1>
        <p>Review human rescue reports, update their status and manage follow-up notes.</p>
      </div>
      <div className="adm-hr-export">
        <button type="button" className="adm-hr-btn adm-hr-btn--primary" aria-expanded={exportOpen} aria-controls="adm-hr-export-menu" onClick={() => setExportOpen(value => !value)} disabled={Boolean(exporting)}>
          <Download size={17} /> {exporting ? 'Preparing CSV…' : 'Export CSV'}
        </button>
        {exportOpen && <div className="adm-hr-menu" id="adm-hr-export-menu" role="group" aria-label="Export CSV options">
          <button type="button" onClick={() => runExport('selected')} disabled={!selected.size || selected.size > selectedExportLimit}>Export selected ({selected.size}/{selectedExportLimit})</button>
          <button type="button" onClick={() => runExport('filtered')} disabled={!data}>Export filtered results ({data?.total ?? 0})</button>
          <button type="button" onClick={() => runExport('all')}>Export all reports</button>
          <button type="button" onClick={() => runExport('range')} disabled={!from || !to}>Export date range</button>
          {selected.size > selectedExportLimit && <p className="adm-hr-menu-warning" role="status">Selected export supports up to {selectedExportLimit} reports. Clear some selections or use another export option.</p>}
          {(!from || !to) && <p className="adm-hr-menu-warning" role="status">Set both From date and To date to enable date-range export.</p>}
          <p>CSV exports include only the report reference, category, status, archive status and received date. Personal details, descriptions, photographs and internal notes are excluded. Selected exports are limited to {selectedExportLimit} reports.</p>
        </div>}
      </div>
    </header>
    {exportError && <p className="adm-hr-alert adm-hr-alert--error" role="alert">{exportError}</p>}
    <p className="adm-hr-note">Reporter contact information and situation details are shown only when you open a report. Handle these details confidentially.</p>
    <div className="adm-hr-stats">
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
    {error && <p className="adm-hr-alert adm-hr-alert--error" role="alert">{error} <button type="button" className="adm-hr-btn" onClick={() => setRefresh(value => value + 1)}>Retry</button></p>}
    <section className="adm-hr-panel">
      <div className="adm-hr-filters">
        <label className="adm-hr-field adm-hr-field--search">Search
          <input type="search" value={searchInput} onChange={event => setSearchInput(event.target.value)} placeholder="Reference, category, name or phone" maxLength={100} />
        </label>
        <label className="adm-hr-field">Report category
          <select value={category} onChange={event => setCategory(event.target.value)}>
            <option value="">All categories</option>
            {(data?.categories || []).map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
          </select>
        </label>
        <label className="adm-hr-field">Status
          <select value={status} onChange={event => setStatus(event.target.value)}>
            <option value="">All statuses</option>
            {(data?.statuses || []).map(key => <option key={key} value={key}>{statusLabels[key] || key}</option>)}
          </select>
        </label>
        <label className="adm-hr-field">Sort
          <select value={sort} onChange={event => setSort(event.target.value)}><option value="newest">Newest first</option><option value="oldest">Oldest first</option></select>
        </label>
        </div>
      <div className="adm-hr-tools">
        <details>
          <summary>Advanced filters{(from || to || archived) && ' (active)'}</summary>
          <div className="adm-hr-advanced">
            <label className="adm-hr-field">From date<input type="date" value={from} max={to || undefined} onChange={event => setFrom(event.target.value)} /></label>
            <label className="adm-hr-field">To date<input type="date" value={to} min={from || undefined} onChange={event => setTo(event.target.value)} /></label>
            <label className="adm-hr-check"><input type="checkbox" checked={archived} onChange={event => setArchived(event.target.checked)} /> Archived only</label>
          </div>
        </details>
        <button type="button" className="adm-hr-btn adm-hr-reset" onClick={resetFilters} disabled={!hasActiveFilters && sort === 'newest' && page === 1}>Reset filters</button>
      </div>
      {!data && loading && <p className="adm-hr-state" role="status">Loading reports…</p>}
      {!data && !loading && error && <p className="adm-hr-state">Unable to load reports. Use Retry above.</p>}
      {data && data.items.length === 0 && <div className="adm-hr-empty">
        <p>{hasActiveFilters ? 'No reports match these filters.' : 'No reports yet.'}</p>
        {hasActiveFilters && <button type="button" className="adm-hr-btn" onClick={resetFilters}>Clear filters</button>}
      </div>}
      {data && data.items.length > 0 && <>
        {loading && <p className="adm-hr-hint" role="status">Updating results…</p>}
        <div className="adm-hr-table-wrap">
          <table>
            <thead><tr>
              <th className="adm-hr-check-cell"><input ref={selectAllRef} type="checkbox" checked={allSelected} onChange={toggleAll} aria-label="Select all reports on this page" /></th>
              <th>Report reference</th><th>Rescue category</th><th>Status</th><th>Received</th><th>Actions</th>
            </tr></thead>
            <tbody>
              {data.items.map(item => <tr key={item._id} className={selected.has(item._id) ? 'adm-hr-row--selected' : undefined}>
                <td className="adm-hr-check-cell"><input type="checkbox" checked={selected.has(item._id)} onChange={() => toggleOne(item._id)} aria-label={`Select report ${item.reference}`} /></td>
                <td>
                  <strong className="adm-hr-ref">{item.reference}</strong>
                </td>
                <td>
                  {item.reportCategoryLabel || '—'}
                </td>
                <td><span className={`adm-hr-badge adm-hr-badge--${toneByStatus[item.status] || 'closed'}`}>{statusLabels[item.status] || item.status}</span>{item.archived && <span className="adm-hr-badge adm-hr-badge--archived">Archived</span>}</td>
                <td>{formatDay(item.createdAt)}</td>
                <td><button type="button" className="adm-hr-btn" disabled={openingId === item._id} onClick={() => openDetail(item._id)}>{openingId === item._id ? 'Opening…' : 'View'}</button></td>
              </tr>)}
            </tbody>
          </table>
        </div>
        {totalPages > 1 && (
          <div className="adm-hr-pagination">
            <button type="button" className="adm-hr-btn" disabled={page <= 1 || loading} onClick={() => setPage(value => value - 1)}>Previous</button>
            <span>Showing {startRow}–{endRow} of {data.total} · Page {data.page} of {totalPages}</span>
            <button type="button" className="adm-hr-btn" disabled={page >= totalPages || loading} onClick={() => setPage(value => value + 1)}>Next</button>
          </div>
        )}
      </>}
    </section>
    {detail && <DetailDrawer key={detail._id} initial={detail} statusLabels={statusLabels} onClose={() => setDetail(null)} onSaved={() => setRefresh(value => value + 1)} onDeleted={() => { setDetail(null); setRefresh(value => value + 1); }} />}
  </div>;
}
