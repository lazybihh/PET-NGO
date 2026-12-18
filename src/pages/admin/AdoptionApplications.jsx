import { useAdminNavigationGuard } from './AdminLayout';
import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, Save } from 'lucide-react';
import { getApplication, getApplications, updateApplication } from '../../services/adoptionService';
import './AdoptionApplications.css';

const statuses = {
  new: 'New',
  under_review: 'Under review',
  contacted: 'Contacted',
  approved: 'Approved',
  rejected: 'Rejected',
  withdrawn: 'Withdrawn',
  completed: 'Completed',
  closed: 'Closed — another adoption completed'
};
const transitions = {
  new: ['under_review', 'contacted', 'rejected', 'withdrawn'],
  under_review: ['contacted', 'approved', 'rejected', 'withdrawn'],
  contacted: ['under_review', 'approved', 'rejected', 'withdrawn'],
  approved: ['completed', 'rejected', 'withdrawn'],
  rejected: [],
  withdrawn: [],
  completed: [],
  closed: []
};
const date = value => value ? new Date(value).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '—';

function ApplicationDetail({ initial, onClose, onSaved }) {
  const [record, setRecord] = useState(initial);
  const [status, setStatus] = useState(initial.status);
  const [notes, setNotes] = useState(initial.notes || '');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const dirty = status !== record.status || notes !== (record.notes || '');
  useAdminNavigationGuard(dirty, busy);
  useEffect(() => {
    if (!dirty) return;
    function warn(e) {
      e.preventDefault();
      e.returnValue = '';
    }
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  function discard() {
    setStatus(record.status);
    setNotes(record.notes || '');
    setError('');
    setNotice('');
  }
  async function save(e) {
    e.preventDefault();
    if (lock.current || !dirty) return;
    if (status !== record.status && status === 'approved' && !window.confirm('Approve this application and reserve the animal? New applications will pause.')) return;
    if (status !== record.status && status === 'completed' && !window.confirm('Confirm that handover has taken place? The animal will be marked adopted and other active applications will be closed.')) return;
    lock.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const updated = await updateApplication(record._id, { status, notes, revision: record.revision });
      setRecord(updated);
      setStatus(updated.status);
      setNotes(updated.notes || '');
      setNotice('Application updated.');
      onSaved();
    } catch (err) {
      setError(err.message);
    }
    finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const details = [
    ['Full name', record.fullName],
    ['Mobile number', record.phone],
    ['Email', record.email || 'Not provided'],
    ['City / locality', record.locality],
    ['Living arrangement', record.housing],
    ['Pet experience', record.experience],
    ['Landlord permission', record.permission || 'Not applicable'],
    ['Existing pets', record.existingPets || 'Not applicable'],
    ['Household agreement', record.householdAgreement],
    ['Adult eligibility', record.adult ? 'Confirmed' : 'Not confirmed'],
    ['Contact consent', record.consent ? 'Confirmed' : 'Not confirmed'],
    ['Received', date(record.createdAt)],
  ];
  return (
    <form onSubmit={save} className="adm-applications-detail">
      <div className="adm-applications-heading">
        <div>
          <h2>
            {record.fullName}
          </h2>
          <p>Application for {record.animalName} · {statuses[record.status]}</p>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            if (!dirty || window.confirm('Discard unsaved changes?')) onClose();
          }}
        ><ArrowLeft size={18} /> Back to applications</button>
      </div>
      {error && <p className="adm-applications-error" role="alert">
        {error}
      </p>}
      {notice && <p className="adm-applications-success" role="status">
        {notice}
      </p>}
      <section className="adm-applications-panel">
        <h3>Applicant information</h3>
        <dl className="adm-applications-facts">
          {details.map(([label, value]) => <div key={label}>
            <dt>
              {label}
            </dt>
            <dd>
              {value}
            </dd>
          </div>)}
        </dl>
        <div className="adm-applications-actions">
          <a href={`tel:+91${record.phone}`}>Call applicant <ArrowUpRight size={17} /></a>
          {record.email && <a href={`mailto:${record.email}`}>Email applicant <ArrowUpRight size={17} /></a>}
          <Link to={`/admin/adoption`}>Animal profiles</Link>
        </div>
        <h3>Reason for adopting</h3>
        <p className="adm-applications-text">
          {record.reason}
        </p>
      </section>
      <fieldset disabled={busy} className="adm-applications-panel">
        <h3>Application decision</h3>
        <label className="adm-applications-field">Status<select value={status} onChange={e => setStatus(e.target.value)}>
          {[record.status, ...transitions[record.status]].map(key => <option key={key} value={key}>
            {statuses[key]}
          </option>)}
        </select></label>
        {status === 'approved' && <p>Approval reserves the animal; only confirm completion after handover.</p>}
        {status === 'completed' && <p>Completion marks the animal as adopted and closes other active applications.</p>}
        <label className="adm-applications-field">Internal staff notes<textarea
          rows={5}
          maxLength={5000}
          value={notes}
          onChange={e => setNotes(e.target.value)}
        /></label>
      </fieldset>
      <section className="adm-applications-panel">
        <h3>Application history</h3>
        <ol className="adm-applications-history">
          {(record.history || []).map((item, i) => <li key={i}>
            <strong>
              {statuses[item.status]}
            </strong>
            <span>
              {date(item.at)}
              {item.by ? ` · ${item.by}` : ''}
            </span>
          </li>)}
        </ol>
      </section>
      <div className="adm-applications-savebar">
        <span>
          {dirty ? 'Unsaved changes' : 'All changes saved'}
        </span>
        <div className="adm-applications-actions">
          <button type="button" disabled={!dirty || busy} onClick={discard}>Discard</button>
          <button type="submit" className="adm-applications-primary" disabled={!dirty || busy}>
            <Save size={18} />
            {busy ? 'Saving…' : 'Save changes'}
          </button>
        </div>
      </div>
    </form>
  );
}

export default function AdoptionApplications() {
  const [params, setParams] = useSearchParams();
  const animal = params.get('animal') || '';
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [refresh, setRefresh] = useState(0);
  const [data, setData] = useState(null);
  const [detail, setDetail] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    setData(null);
    setError('');
    getApplications({
      q: query,
      status,
      page,
      animal
    }, controller.signal).then(value => {
      if (!controller.signal.aborted) setData(value);
    }).catch(err => {
      if (!controller.signal.aborted) setError(err.message);
    });
    return () => controller.abort();
  }, [query, status, page, animal, refresh]);
  async function open(id) {
    setBusy(true);
    setError('');
    try {
      setDetail(await getApplication(id));
    }
    catch (err) {
      setError(err.message);
    }
    finally {
      setBusy(false);
    }
  }
  return (
    <div className="adm-applications-page">
      <header className="adm-applications-heading">
        <div>
          <span className="adm-applications-eyebrow">Adoption / Requests</span>
          <h1>Adoption Applications</h1>
          <p>Review enquiries, screening decisions and completed adoptions.</p>
        </div>
        <Link to="/admin/adoption">Animal profiles <ArrowUpRight size={18} /></Link>
      </header>
      {detail
        ? <ApplicationDetail
          key={detail._id}
          initial={detail}
          onClose={() => {
            setDetail(null);
            setRefresh(n => n + 1);
          }}
          onSaved={() => setRefresh(n => n + 1)}
        />
        : <>
          {error && <p role="alert" className="adm-applications-error">
            {error}
            <button onClick={() => setRefresh(n => n + 1)}>Retry</button>
          </p>}
          <div className="adm-applications-stats">
            {['new', 'under_review', 'approved', 'completed'].map(key => <div key={key}>
              <span>
                {statuses[key]}
              </span>
              <strong>
                {data ? data.counts[key] || 0 : '—'}
              </strong>
            </div>)}
          </div>
          <section className="adm-applications-panel">
            <div className="adm-applications-grid">
              <label className="adm-applications-field">Search applicants or animals<input
                type="search"
                value={query}
                onChange={e => {
                  setQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Name or mobile number"
              /></label>
              <label className="adm-applications-field">Application status<select value={status} onChange={e => {
                setStatus(e.target.value);
                setPage(1);
              }}>
                <option value="">All statuses</option>
                {Object.entries(statuses).map(([key, label]) => <option key={key} value={key}>
                  {label}
                </option>)}
              </select></label>
            </div>
            {animal && <div className="adm-applications-actions">
              <span>Filtered to selected animal</span>
              <button onClick={() => {
                setParams({});
                setPage(1);
              }}>Show all animals</button>
            </div>}
            {!data
              ? <p role="status">
                {error ? 'Unable to load applications.' : 'Loading applications…'}
              </p>
              : !data.items.length
                ? <p>No applications match these filters.</p>
                : <div className="adm-applications-table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Applicant</th>
                        <th>Animal</th>
                        <th>Status</th>
                        <th>Received</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.items.map(item => <tr key={item._id}>
                        <td>
                          <strong>
                            {item.fullName}
                          </strong>
                        </td>
                        <td>
                          {item.animalName}
                        </td>
                        <td>
                          {statuses[item.status]}
                        </td>
                        <td>
                          {date(item.createdAt)}
                        </td>
                        <td>
                          <button disabled={busy} onClick={() => open(item._id)}>Review</button>
                        </td>
                      </tr>)}
                    </tbody>
                  </table>
                </div>}
            {data && <div className="adm-applications-pagination">
              <button disabled={page <= 1} onClick={() => setPage(n => n - 1)}>Previous</button>
              <span>Page {page} · {data.total} applications</span>
              <button disabled={page * data.limit >= data.total} onClick={() => setPage(n => n + 1)}>Next</button>
            </div>}
          </section>
        </>}
    </div>
  );
}
