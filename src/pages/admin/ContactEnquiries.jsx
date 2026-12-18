import { useAdminNavigationGuard } from './AdminLayout';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Archive, Download, Mail, Phone, Save, Trash2, X } from 'lucide-react';
import { deleteEnquiry, exportEnquiries, getEnquiries, getEnquiry, updateEnquiry } from '../../services/contactService';
import './ContactEnquiries.css';

const statusLabels = { new: 'New', in_progress: 'In Progress', resolved: 'Resolved' };
const statusKeys = Object.keys(statusLabels);
const selectedExportLimit = 500;
const formatDateTime = value => value ? new Date(value).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' }) : '—';
const formatDay = value => value ? new Date(value).toLocaleDateString('en-IN', { dateStyle: 'medium', timeZone: 'Asia/Kolkata' }) : '—';

function EnquiryDrawer({ initial, onClose, onSaved, onDeleted }) {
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
  // Register unsaved status and note edits with the shared admin navigation guard.
  useAdminNavigationGuard(dirty, busy);

  useEffect(() => {
    closeRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!dirty) return;
    function beforeUnload(event) {
      event.preventDefault();
      event.returnValue = '';
    }
    window.addEventListener('beforeunload', beforeUnload);
    return () => window.removeEventListener('beforeunload', beforeUnload);
  }, [dirty]);

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    function onKey(event) {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      requestClose();
    }
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener('keydown', onKey);
    };
  }, [dirty, busy, onClose]);

  function requestClose() {
    if (busy) return;
    if (dirty && !window.confirm('Discard unsaved changes and close this enquiry?')) return;
    onClose();
  }

  function discard() {
    setStatus(record.status);
    setNotes(record.notes || '');
    setError('');
    setNotice('');
    setConfirmDelete(false);
  }

  async function save(event) {
    event.preventDefault();
    if (lock.current || !dirty) return;
    lock.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const updated = await updateEnquiry(record._id, { status, notes, revision: record.revision });
      setRecord(updated);
      setStatus(updated.status);
      setNotes(updated.notes || '');
      setNotice('Enquiry updated.');
      onSaved();
    } catch (err) {
      setError(err.message);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  async function archive() {
    if (lock.current) return;
    if (dirty && !window.confirm('Archive this enquiry and discard unsaved changes?')) return;
    if (!window.confirm('Archive this enquiry? It will be hidden from the main list and can be viewed with the archived filter.')) return;
    lock.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await updateEnquiry(record._id, { archived: true, revision: record.revision });
      onSaved();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  async function remove() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await deleteEnquiry(record._id, record.revision);
      onDeleted();
    } catch (err) {
      setError(err.message);
      setConfirmDelete(false);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return (
    <>
      <div className="adm-ce-backdrop" onClick={requestClose} />
      <aside className="adm-ce-drawer" role="dialog" aria-modal="true" aria-labelledby="adm-ce-drawer-title">
        <header className="adm-ce-drawer-head">
          <div>
            <span className="adm-ce-kicker">Enquiry {record.reference}</span>
            <h2 id="adm-ce-drawer-title">{record.name}</h2>
            <p>Received {formatDateTime(record.createdAt)} · {statusLabels[record.status]}{record.archived ? ' · Archived' : ''}</p>
          </div>
          <button ref={closeRef} type="button" className="adm-ce-icon-btn" onClick={requestClose} aria-label="Close enquiry details"><X size={20} /></button>
        </header>
        <form className="adm-ce-drawer-body" onSubmit={save}>
          {error && <p className="adm-ce-alert adm-ce-alert--error" role="alert">{error}</p>}
          {notice && <p className="adm-ce-alert adm-ce-alert--success" role="status">{notice}</p>}
          <section className="adm-ce-panel">
            <h3>Contact information</h3>
            <dl className="adm-ce-facts">
              <div><dt>Email address</dt><dd><a href={`mailto:${record.email}`}>{record.email}</a></dd></div>
              <div><dt>Mobile number</dt><dd><a href={`tel:+91${record.phone}`}>+91 {record.phone}</a></dd></div>
              <div><dt>Enquiry topic</dt><dd>{record.topicLabel}</dd></div>
              <div><dt>Current status</dt><dd>{statusLabels[record.status]}</dd></div>
              <div><dt>Last updated</dt><dd>{formatDateTime(record.updatedAt)}</dd></div>
              <div><dt>Resolved</dt><dd>{record.resolvedAt ? formatDateTime(record.resolvedAt) : 'Not resolved'}</dd></div>
            </dl>
            <div className="adm-ce-actions">
              <a className="adm-ce-btn" href={`mailto:${record.email}`}><Mail size={17} /> Email sender</a>
              <a className="adm-ce-btn" href={`tel:+91${record.phone}`}><Phone size={17} /> Call sender</a>
            </div>
          </section>
          <section className="adm-ce-panel">
            <h3>Visitor message</h3>
            <p className="adm-ce-message">{record.message}</p>
            <p className="adm-ce-hint">The visitor message is stored as submitted and cannot be edited. Internal notes are kept separately below.</p>
          </section>
          <fieldset disabled={busy} className="adm-ce-panel adm-ce-fieldset">
            <h3>Administration</h3>
            <label className="adm-ce-field">Status
              <select value={status} onChange={event => { setStatus(event.target.value); setNotice(''); }}>
                {statusKeys.map(key => <option key={key} value={key}>{statusLabels[key]}</option>)}
              </select>
            </label>
            <label className="adm-ce-field">Internal notes
              <textarea rows={5} maxLength={5000} value={notes} onChange={event => { setNotes(event.target.value); setNotice(''); }} placeholder="Notes are visible only to administrators and are not included in CSV exports." />
            </label>
          </fieldset>
          <section className="adm-ce-panel adm-ce-danger">
            <h3>Archive or delete</h3>
            <p>Archiving hides the enquiry from the main list. It does not change the status or the internal notes.</p>
            <div className="adm-ce-actions">
              {!record.archived && <button type="button" className="adm-ce-btn" disabled={busy} onClick={archive}><Archive size={17} /> Archive enquiry</button>}
              {!confirmDelete
                ? <button type="button" className="adm-ce-btn adm-ce-btn--danger" disabled={busy} onClick={() => setConfirmDelete(true)}><Trash2 size={17} /> Delete enquiry</button>
                : <div className="adm-ce-confirm" role="group" aria-label="Confirm deletion">
                  <p><strong>Delete this enquiry permanently?</strong> This cannot be undone.</p>
                  <div className="adm-ce-actions">
                    <button type="button" className="adm-ce-btn" disabled={busy} onClick={() => setConfirmDelete(false)}>Cancel</button>
                    <button type="button" className="adm-ce-btn adm-ce-btn--danger" disabled={busy} onClick={remove}>{busy ? 'Deleting…' : 'Confirm delete'}</button>
                  </div>
                </div>}
            </div>
          </section>
          <div className="adm-ce-savebar">
            <span>{dirty ? 'Unsaved changes' : 'All changes saved'}</span>
            <div className="adm-ce-actions">
              <button type="button" className="adm-ce-btn" disabled={!dirty || busy} onClick={discard}>Discard</button>
              <button type="submit" className="adm-ce-btn adm-ce-btn--primary" disabled={!dirty || busy}><Save size={18} /> {busy ? 'Saving…' : 'Save changes'}</button>
            </div>
          </div>
        </form>
      </aside>
    </>
  );
}

export default function ContactEnquiries() {
  const [searchInput, setSearchInput] = useState('');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [topicId, setTopicId] = useState('');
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

  useEffect(() => {
    const timer = setTimeout(() => setQuery(searchInput), 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const filters = useMemo(() => ({
    q: query.trim(),
    status,
    topicId,
    from,
    to,
    sort,
    archived: archived ? 'true' : 'false',
  }), [query, status, topicId, from, to, sort, archived]);

  useEffect(() => {
    setPage(1);
    setSelected(new Set());
    setExportError('');
  }, [filters]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    getEnquiries({ ...filters, page }, controller.signal)
      .then(value => {
        if (controller.signal.aborted) return;
        setData(value);
        setLoading(false);
      })
      .catch(err => {
        if (controller.signal.aborted) return;
        setError(err.message);
        setLoading(false);
      });
    return () => controller.abort();
  }, [filters, page, refresh]);

  useEffect(() => {
    if (!exportOpen) return;
    function onOutside(event) {
      if (!event.target.closest?.('.adm-ce-export')) setExportOpen(false);
    }
    function onKey(event) {
      if (event.key === 'Escape') setExportOpen(false);
    }
    document.addEventListener('click', onOutside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('click', onOutside);
      document.removeEventListener('keydown', onKey);
    };
  }, [exportOpen]);

  const items = data?.items || [];
  const allSelected = items.length > 0 && items.every(item => selected.has(item._id));
  const someSelected = items.some(item => selected.has(item._id));

  useEffect(() => {
    if (selectAllRef.current) selectAllRef.current.indeterminate = someSelected && !allSelected;
  }, [someSelected, allSelected]);

  function toggleAll() {
    setSelected(previous => {
      const next = new Set(previous);
      if (allSelected) items.forEach(item => next.delete(item._id));
      else items.forEach(item => next.add(item._id));
      return next;
    });
  }

  function toggleOne(id) {
    setSelected(previous => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function resetFilters() {
    setSearchInput('');
    setQuery('');
    setStatus('');
    setTopicId('');
    setFrom('');
    setTo('');
    setSort('newest');
    setArchived(false);
    setPage(1);
    setSelected(new Set());
    setExportError('');
  }

  async function openDetail(id) {
    if (openingId) return;
    setOpeningId(id);
    setError('');
    try {
      setDetail(await getEnquiry(id));
    } catch (err) {
      setError(err.message);
    } finally {
      setOpeningId('');
    }
  }

  async function runExport(scope) {
    if (exporting) return;
    setExportError('');
    setExportOpen(false);
    if (scope === 'selected' && !selected.size) {
      setExportError('Select at least one enquiry to export.');
      return;
    }
    if (scope === 'selected' && selected.size > selectedExportLimit) {
      setExportError(`Selected export supports up to ${selectedExportLimit} enquiries. Use Export filtered results or Export all enquiries for larger sets.`);
      return;
    }
    setExporting(scope);
    try {
      const params = { scope };
      if (scope === 'selected') params.ids = [...selected].join(',');
      if (scope === 'filtered') Object.assign(params, filters);
      const { blob, filename } = await exportEnquiries(params);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      setExportError(err.message);
    } finally {
      setExporting('');
    }
  }

  const hasActiveFilters = Boolean(query.trim() || status || topicId || from || to || archived);
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1;
  const startRow = data && data.total ? (data.page - 1) * data.limit + 1 : 0;
  const endRow = data ? Math.min(data.page * data.limit, data.total) : 0;

  return (
    <div className="adm-ce">
      <header className="adm-ce-heading">
        <div>
          <span className="adm-ce-eyebrow">Enquiries / Contact</span>
          <h1>Contact Enquiries</h1>
          <p>Review contact form messages, manage status and notes, and export enquiry records.</p>
        </div>
        <div className="adm-ce-export">
          <button type="button" className="adm-ce-btn adm-ce-btn--primary" aria-expanded={exportOpen} aria-controls="adm-ce-export-menu" onClick={() => setExportOpen(value => !value)} disabled={Boolean(exporting)}>
            <Download size={17} /> {exporting ? 'Preparing CSV…' : 'Export CSV'}
          </button>
          {exportOpen && <div className="adm-ce-menu" id="adm-ce-export-menu" role="group" aria-label="Export CSV options">
            <button type="button" onClick={() => runExport('selected')} disabled={!selected.size || selected.size > selectedExportLimit}>Export selected ({selected.size}/{selectedExportLimit})</button>
            <button type="button" onClick={() => runExport('filtered')} disabled={!data}>Export filtered results ({data?.total ?? 0})</button>
            <button type="button" onClick={() => runExport('all')}>Export all enquiries</button>
            {selected.size > selectedExportLimit && <p className="adm-ce-menu-warning" role="status">Selected export supports up to {selectedExportLimit} enquiries. Clear some selections or use Export filtered results or Export all enquiries.</p>}
            <p>Selected export is limited to {selectedExportLimit} enquiries. Internal notes are not included. Archive status is included. Formula-like text is prefixed for safety; some spreadsheet apps may show the prefix. Mobile numbers are saved as text. Always check exported files before sharing.</p>
          </div>}
        </div>
      </header>

      {exportError && <p className="adm-ce-alert adm-ce-alert--error" role="alert">{exportError}</p>}

      <div className="adm-ce-stats">
        {[['total', 'Total enquiries'], ['new', 'New'], ['in_progress', 'In Progress'], ['resolved', 'Resolved']].map(([key, label]) => (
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

      {error && <p className="adm-ce-alert adm-ce-alert--error" role="alert">
        {error} <button type="button" className="adm-ce-btn" onClick={() => setRefresh(value => value + 1)}>Retry</button>
      </p>}

      <section className="adm-ce-panel">
        <div className="adm-ce-filters">
          <label className="adm-ce-field adm-ce-field--search">Search
            <input type="search" value={searchInput} onChange={event => setSearchInput(event.target.value)} placeholder="Name, email, phone or reference" maxLength={100} />
          </label>
          <label className="adm-ce-field">Topic
            <select value={topicId} onChange={event => setTopicId(event.target.value)}>
              <option value="">All topics</option>
              {(data?.topics || []).map(topic => <option key={topic.id} value={topic.id}>{topic.label}</option>)}
            </select>
          </label>
          <label className="adm-ce-field">Status
            <select value={status} onChange={event => setStatus(event.target.value)}>
              <option value="">All statuses</option>
              {statusKeys.map(key => <option key={key} value={key}>{statusLabels[key]}</option>)}
            </select>
          </label>
          <label className="adm-ce-field">Sort
            <select value={sort} onChange={event => setSort(event.target.value)}>
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
            </select>
          </label>
          </div>
        <div className="adm-ce-tools">
          <details>
            <summary>Advanced filters{(from || to || archived) && ' (active)'}</summary>
            <div className="adm-ce-advanced">
              <label className="adm-ce-field">From date
                <input type="date" value={from} max={to || undefined} onChange={event => setFrom(event.target.value)} />
              </label>
              <label className="adm-ce-field">To date
                <input type="date" value={to} min={from || undefined} onChange={event => setTo(event.target.value)} />
              </label>
              <label className="adm-ce-check">
                <input type="checkbox" checked={archived} onChange={event => setArchived(event.target.checked)} />
                Archived only
              </label>
            </div>
          </details>
          <button type="button" className="adm-ce-btn adm-ce-reset" onClick={resetFilters} disabled={!hasActiveFilters && sort === 'newest' && page === 1}>Reset filters</button>
        </div>

        {!data && loading && <p className="adm-ce-state" role="status">Loading enquiries…</p>}
        {!data && !loading && error && <p className="adm-ce-state">Unable to load enquiries. Use Retry above.</p>}
        {data && data.items.length === 0 && <div className="adm-ce-empty">
          <p>{hasActiveFilters ? 'No enquiries match these filters.' : 'No contact enquiries yet.'}</p>
          {hasActiveFilters && <button type="button" className="adm-ce-btn" onClick={resetFilters}>Clear filters</button>}
        </div>}
        {data && data.items.length > 0 && <>
          {loading && <p className="adm-ce-hint" role="status">Updating results…</p>}
          <div className="adm-ce-table-wrap">
            <table>
              <thead>
                <tr>
                  <th className="adm-ce-check-cell">
                    <input ref={selectAllRef} type="checkbox" checked={allSelected} onChange={toggleAll} aria-label="Select all enquiries on this page" />
                  </th>
                  <th>Sender</th><th>Topic</th><th>Status</th><th>Received</th><th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map(item => <tr key={item._id} className={selected.has(item._id) ? 'adm-ce-row--selected' : undefined}>
                  <td className="adm-ce-check-cell">
                    <input type="checkbox" checked={selected.has(item._id)} onChange={() => toggleOne(item._id)} aria-label={`Select enquiry ${item.reference}`} />
                  </td>
                  <td>
                    <strong>{item.name}</strong>
                    <span className="adm-ce-ref">{item.reference}</span>
                    <span className="adm-ce-contact">{item.email}</span>
                  </td>
                  <td>
                    {item.topicLabel}
                  </td>
                  <td>
                    <span className={`adm-ce-badge adm-ce-badge--${item.status}`}>{statusLabels[item.status]}</span>
                    {item.archived && <span className="adm-ce-badge adm-ce-badge--archived">Archived</span>}
                  </td>
                  <td>{formatDay(item.createdAt)}</td>
                  <td>
                    <button type="button" className="adm-ce-btn" disabled={openingId === item._id} onClick={() => openDetail(item._id)}>
                      {openingId === item._id ? 'Opening…' : 'View'}
                    </button>
                  </td>
                </tr>)}
              </tbody>
            </table>
          </div>
          {totalPages > 1 && (
            <div className="adm-ce-pagination">
              <button type="button" className="adm-ce-btn" disabled={page <= 1 || loading} onClick={() => setPage(value => value - 1)}>Previous</button>
              <span>Showing {startRow}–{endRow} of {data.total} · Page {data.page} of {totalPages}</span>
              <button type="button" className="adm-ce-btn" disabled={page >= totalPages || loading} onClick={() => setPage(value => value + 1)}>Next</button>
            </div>
          )}
        </>}
      </section>

      {detail && <EnquiryDrawer
        key={detail._id}
        initial={detail}
        onClose={() => setDetail(null)}
        onSaved={() => setRefresh(value => value + 1)}
        onDeleted={() => {
          setDetail(null);
          setRefresh(value => value + 1);
        }}
      />}
    </div>
  );
}
