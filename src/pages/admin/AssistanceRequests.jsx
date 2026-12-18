import { useAdminNavigationGuard } from './AdminLayout';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Archive, Download, Mail, Phone, RotateCcw, Save, Trash2, X } from 'lucide-react';
import { deleteInvolvementRequest, exportInvolvementRequests, getInvolvementRequest, getInvolvementRequests, updateInvolvementRequest } from '../../services/getInvolvedService';
import './AssistanceRequests.css';

const type = 'request-help';
const selectedExportLimit = 500;
const formatDateTime = value => value ? new Date(value).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' }) : '—';
const formatDay = value => value ? new Date(value).toLocaleDateString('en-IN', { dateStyle: 'medium', timeZone: 'Asia/Kolkata' }) : '—';
const toneByStatus = { new: 'open', reviewing: 'active', contacted: 'active', in_progress: 'active', completed: 'done', declined: 'closed', unable_to_assist: 'closed' };

function DetailDrawer({ initial, statusLabels, onClose, onSaved, onDeleted }) {
  const [record, setRecord] = useState(initial);
  const [status, setStatus] = useState(initial.status);
  const [notes, setNotes] = useState(initial.notes || '');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const lock = useRef(false);
  const closeRef = useRef(null);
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
    const onKey = event => { if (event.key === 'Escape') { event.preventDefault(); requestClose(); } };
    window.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = previous; window.removeEventListener('keydown', onKey); };
  }, [dirty, busy, onClose]);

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

  const statusKeys = record.allowedStatuses?.length ? record.allowedStatuses : [record.status];
  const needsPermission = record.recipientId === 'someone-else';
  return <>
    <div className="adm-ahr-backdrop" onClick={requestClose} />
    <aside className="adm-ahr-drawer" role="dialog" aria-modal="true" aria-labelledby="adm-ahr-drawer-title">
      <header className="adm-ahr-drawer-head">
        <div>
          <span className="adm-ahr-kicker">Request {record.reference}</span>
          <h2 id="adm-ahr-drawer-title">{record.name}</h2>
          <p>Received {formatDateTime(record.createdAt)} · {statusLabels[record.status] || record.status}{record.archived ? ' · Archived' : ''}</p>
        </div>
        <button ref={closeRef} type="button" className="adm-ahr-icon-btn" onClick={requestClose} aria-label="Close request details"><X size={20} /></button>
      </header>
      <form className="adm-ahr-drawer-body" onSubmit={save}>
        {error && <p className="adm-ahr-alert adm-ahr-alert--error" role="alert">{error}</p>}
        {notice && <p className="adm-ahr-alert adm-ahr-alert--success" role="status">{notice}</p>}
        <section className="adm-ahr-panel">
          <h3>Contact information</h3>
          <dl className="adm-ahr-facts">
            <div><dt>Full name</dt><dd>{record.name}</dd></div>
            <div><dt>Mobile number</dt><dd><a href={`tel:+91${record.phone}`}>+91 {record.phone}</a></dd></div>
            <div><dt>Email address</dt><dd>{record.email ? <a href={`mailto:${record.email}`}>{record.email}</a> : 'Not provided'}</dd></div>
            <div><dt>City / locality</dt><dd>{record.locality}</dd></div>
            <div><dt>Current status</dt><dd>{statusLabels[record.status] || record.status}</dd></div>
            <div><dt>Received</dt><dd>{formatDateTime(record.createdAt)}</dd></div>
            <div><dt>Last updated</dt><dd>{formatDateTime(record.updatedAt)}</dd></div>
          </dl>
          <div className="adm-ahr-actions">
            <a className="adm-ahr-btn" href={`tel:+91${record.phone}`}><Phone size={17} /> Call requester</a>
            {record.email && <a className="adm-ahr-btn" href={`mailto:${record.email}`}><Mail size={17} /> Email requester</a>}
          </div>
        </section>
        <section className="adm-ahr-panel">
          <h3>Request details</h3>
          <dl className="adm-ahr-facts">
            <div><dt>Assistance requested</dt><dd>{(record.assistanceTypes || []).map(item => item.label).join(', ') || '—'}</dd></div>
            <div><dt>Who needs assistance</dt><dd>{record.recipientLabel || '—'}</dd></div>
            <div><dt>Approximate number of people</dt><dd>{record.beneficiaryLabel || '—'}</dd></div>
            <div><dt>Urgency</dt><dd>{record.urgencyLabel || '—'}</dd></div>
            <div><dt>Permission to share information</dt><dd>{needsPermission ? (record.permissionConfirmed ? 'Confirmed by requester' : 'Not confirmed') : 'Not required'}</dd></div>
          </dl>
          {needsPermission && <p className="adm-ahr-note">This request was submitted for another person. The requester confirmed that they have permission to share relevant information. Confirm this during follow-up where needed.</p>}
          <div><h4 className="adm-ahr-subhead">Submitted circumstances</h4><p className="adm-ahr-message">{record.description || '—'}</p></div>
          <p className="adm-ahr-hint">Collect only information necessary to review the request. Avoid requesting identity documents or private financial details unless clearly required and shared through an appropriate process.</p>
        </section>
        <section className="adm-ahr-panel">
          <h3>Status history</h3>
          <ol className="adm-ahr-history">
            {[...(record.statusHistory || [])].reverse().map((entry, index) => <li key={`${entry.status}-${entry.changedAt}-${index}`}>
              <strong>{statusLabels[entry.status] || entry.status}</strong>
              <span>{formatDateTime(entry.changedAt)}{entry.changedBy ? ` · ${entry.changedBy}` : ''}</span>
            </li>)}
          </ol>
        </section>
        <fieldset disabled={busy} className="adm-ahr-panel adm-ahr-fieldset">
          <h3>Administration</h3>
          <label className="adm-ahr-field">Status
            <select value={status} onChange={event => { setStatus(event.target.value); setNotice(''); }}>
              {statusKeys.map(key => <option key={key} value={key}>{statusLabels[key] || key}</option>)}
            </select>
          </label>
          <p className="adm-ahr-hint">Only allowed next statuses are shown. Status changes are recorded with the time and administrator identity.</p>
          <label className="adm-ahr-field">Internal notes
            <textarea rows={5} maxLength={5000} value={notes} onChange={event => { setNotes(event.target.value); setNotice(''); }} placeholder="Notes are visible only to administrators and are not included in CSV exports." />
          </label>
        </fieldset>
        <section className="adm-ahr-panel adm-ahr-danger">
          <h3>Archive or delete</h3>
          <p>Archiving hides the request from the main list. It does not change status or internal notes.</p>
          <div className="adm-ahr-actions">
            {!record.archived
              ? <button type="button" className="adm-ahr-btn" disabled={busy} onClick={() => changeArchive(true)}><Archive size={17} /> Archive request</button>
              : <button type="button" className="adm-ahr-btn" disabled={busy} onClick={() => changeArchive(false)}><RotateCcw size={17} /> Restore request</button>}
            {!confirmDelete
              ? <button type="button" className="adm-ahr-btn adm-ahr-btn--danger" disabled={busy} onClick={() => setConfirmDelete(true)}><Trash2 size={17} /> Delete request</button>
              : <div className="adm-ahr-confirm" role="group" aria-label="Confirm deletion">
                <p><strong>Delete this request permanently?</strong> This cannot be undone and discards any unsaved changes.</p>
                <div className="adm-ahr-actions">
                  <button type="button" className="adm-ahr-btn" disabled={busy} onClick={() => setConfirmDelete(false)}>Cancel</button>
                  <button type="button" className="adm-ahr-btn adm-ahr-btn--danger" disabled={busy} onClick={remove}>{busy ? 'Deleting…' : 'Confirm delete'}</button>
                </div>
              </div>}
          </div>
        </section>
        <div className="adm-ahr-savebar">
          <span>{dirty ? 'Unsaved changes' : 'All changes saved'}</span>
          <div className="adm-ahr-actions">
            <button type="button" className="adm-ahr-btn" disabled={!dirty || busy} onClick={discard}>Discard</button>
            <button type="submit" className="adm-ahr-btn adm-ahr-btn--primary" disabled={!dirty || busy}><Save size={18} /> {busy ? 'Saving…' : 'Save changes'}</button>
          </div>
        </div>
      </form>
    </aside>
  </>;
}

export default function AssistanceRequests() {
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
    const onOutside = event => { if (!event.target.closest?.('.adm-ahr-export')) setExportOpen(false); };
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

  return <div className="adm-ahr">
    <header className="adm-ahr-heading">
      <div>
        <span className="adm-ahr-eyebrow">Enquiries / Get Involved</span>
        <h1>Assistance Requests</h1>
        <p>Review assistance requests, record status and internal notes, and export records.</p>
      </div>
      <div className="adm-ahr-export">
        <button type="button" className="adm-ahr-btn adm-ahr-btn--primary" aria-expanded={exportOpen} aria-controls="adm-ahr-export-menu" onClick={() => setExportOpen(value => !value)} disabled={Boolean(exporting)}>
          <Download size={17} /> {exporting ? 'Preparing CSV…' : 'Export CSV'}
        </button>
        {exportOpen && <div className="adm-ahr-menu" id="adm-ahr-export-menu" role="group" aria-label="Export CSV options">
          <button type="button" onClick={() => runExport('selected')} disabled={!selected.size || selected.size > selectedExportLimit}>Export selected ({selected.size}/{selectedExportLimit})</button>
          <button type="button" onClick={() => runExport('filtered')} disabled={!data}>Export filtered results ({data?.total ?? 0})</button>
          <button type="button" onClick={() => runExport('all')}>Export all requests</button>
          <button type="button" onClick={() => runExport('range')} disabled={!from || !to}>Export date range</button>
          {selected.size > selectedExportLimit && <p className="adm-ahr-menu-warning" role="status">Selected export supports up to {selectedExportLimit} requests. Clear some selections or use another export option.</p>}
          {(!from || !to) && <p className="adm-ahr-menu-warning" role="status">Set both From date and To date to enable date-range export.</p>}
          <p>Selected export is limited to {selectedExportLimit} records. Internal notes are not included. Archive status is included. Formula-like text is prefixed for safety; some spreadsheet apps may show the prefix. Mobile numbers are saved as text. Always check exported files before sharing.</p>
        </div>}
      </div>
    </header>
    {exportError && <p className="adm-ahr-alert adm-ahr-alert--error" role="alert">{exportError}</p>}
    <div className="adm-ahr-stats">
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
    {error && <p className="adm-ahr-alert adm-ahr-alert--error" role="alert">{error} <button type="button" className="adm-ahr-btn" onClick={() => setRefresh(value => value + 1)}>Retry</button></p>}
    <section className="adm-ahr-panel">
      <div className="adm-ahr-filters">
        <label className="adm-ahr-field adm-ahr-field--search">Search
          <input type="search" value={searchInput} onChange={event => setSearchInput(event.target.value)} placeholder="Name, phone or locality" maxLength={100} />
        </label>
        <label className="adm-ahr-field">Assistance type
          <select value={category} onChange={event => setCategory(event.target.value)}>
            <option value="">All types</option>
            {(data?.categories || []).map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
          </select>
        </label>
        <label className="adm-ahr-field">Status
          <select value={status} onChange={event => setStatus(event.target.value)}>
            <option value="">All statuses</option>
            {(data?.statuses || []).map(key => <option key={key} value={key}>{statusLabels[key] || key}</option>)}
          </select>
        </label>
        <label className="adm-ahr-field">Sort
          <select value={sort} onChange={event => setSort(event.target.value)}><option value="newest">Newest first</option><option value="oldest">Oldest first</option></select>
        </label>
        </div>
      <div className="adm-ahr-tools">
        <details>
          <summary>Advanced filters{(from || to || archived) && ' (active)'}</summary>
          <div className="adm-ahr-advanced">
            <label className="adm-ahr-field">From date<input type="date" value={from} max={to || undefined} onChange={event => setFrom(event.target.value)} /></label>
            <label className="adm-ahr-field">To date<input type="date" value={to} min={from || undefined} onChange={event => setTo(event.target.value)} /></label>
            <label className="adm-ahr-check"><input type="checkbox" checked={archived} onChange={event => setArchived(event.target.checked)} /> Archived only</label>
          </div>
        </details>
        <button type="button" className="adm-ahr-btn adm-ahr-reset" onClick={resetFilters} disabled={!hasActiveFilters && sort === 'newest' && page === 1}>Reset filters</button>
      </div>
      {!data && loading && <p className="adm-ahr-state" role="status">Loading requests…</p>}
      {!data && !loading && error && <p className="adm-ahr-state">Unable to load requests. Use Retry above.</p>}
      {data && data.items.length === 0 && <div className="adm-ahr-empty">
        <p>{hasActiveFilters ? 'No requests match these filters.' : 'No assistance requests yet.'}</p>
        {hasActiveFilters && <button type="button" className="adm-ahr-btn" onClick={resetFilters}>Clear filters</button>}
      </div>}
      {data && data.items.length > 0 && <>
        {loading && <p className="adm-ahr-hint" role="status">Updating results…</p>}
        <div className="adm-ahr-table-wrap">
          <table>
            <thead><tr>
              <th className="adm-ahr-check-cell"><input ref={selectAllRef} type="checkbox" checked={allSelected} onChange={toggleAll} aria-label="Select all requests on this page" /></th>
              <th>Requester</th><th>Assistance requested</th><th>Status</th><th>Received</th><th>Actions</th>
            </tr></thead>
            <tbody>
              {data.items.map(item => <tr key={item._id} className={selected.has(item._id) ? 'adm-ahr-row--selected' : undefined}>
                <td className="adm-ahr-check-cell"><input type="checkbox" checked={selected.has(item._id)} onChange={() => toggleOne(item._id)} aria-label={`Select request ${item.reference}`} /></td>
                <td>
                  <strong>{item.name}</strong>
                  <span className="adm-ahr-ref">{item.reference}</span>
                  <span className="adm-ahr-contact">{item.locality} · +91 {item.phone}</span>
                </td>
                <td>
                  {(item.assistanceTypes || []).map(entry => entry.label).join(', ') || '—'}
                  <span className="adm-ahr-sub">{item.recipientLabel || '—'} · {item.urgencyLabel || '—'}</span>
                </td>
                <td><span className={`adm-ahr-badge adm-ahr-badge--${toneByStatus[item.status] || 'closed'}`}>{statusLabels[item.status] || item.status}</span>{item.archived && <span className="adm-ahr-badge adm-ahr-badge--archived">Archived</span>}</td>
                <td>{formatDay(item.createdAt)}</td>
                <td><button type="button" className="adm-ahr-btn" disabled={openingId === item._id} onClick={() => openDetail(item._id)}>{openingId === item._id ? 'Opening…' : 'View'}</button></td>
              </tr>)}
            </tbody>
          </table>
        </div>
        {totalPages > 1 && (
          <div className="adm-ahr-pagination">
            <button type="button" className="adm-ahr-btn" disabled={page <= 1 || loading} onClick={() => setPage(value => value - 1)}>Previous</button>
            <span>Showing {startRow}–{endRow} of {data.total} · Page {data.page} of {totalPages}</span>
            <button type="button" className="adm-ahr-btn" disabled={page >= totalPages || loading} onClick={() => setPage(value => value + 1)}>Next</button>
          </div>
        )}
      </>}
    </section>
    {detail && <DetailDrawer key={detail._id} initial={detail} statusLabels={statusLabels} onClose={() => setDetail(null)} onSaved={() => setRefresh(value => value + 1)} onDeleted={() => { setDetail(null); setRefresh(value => value + 1); }} />}
  </div>;
}
