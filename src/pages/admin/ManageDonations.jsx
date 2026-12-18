import { useEffect, useMemo, useState } from 'react';
import { Download, Search, RefreshCw, X, Eye, RotateCcw, CheckSquare, Square, BarChart3 } from 'lucide-react';
import {
  getAdminDonations,
  getAdminDonation,
  exportAdminDonations,
  refundAdminDonation,
  reconcileAdminDonation,
  downloadAdminDonationReceipt,
} from '../../services/donationService';
import './ManageDonations.css';

const money = value => Number(value || 0).toLocaleString('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
const date = value => value ? new Date(value).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' }) : '—';
const refundedAmount = donation => (donation.refunds || []).filter(refund => refund.status === 'processed').reduce((sum, refund) => sum + Number(refund.amount || 0), 0);

function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function ManageDonations() {
  const [data, setData] = useState({ items: [], stats: {}, trend: [], purposeBreakdown: [], purposes: [], total: 0, pages: 1 });
  const [filters, setFilters] = useState({ search: '', status: '', mode: 'active', provider: '', purposeId: '', dateFrom: '', dateTo: '', sort: 'date_desc', page: 1, limit: 20 });
  const [selected, setSelected] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [detail, setDetail] = useState(null);
  const [refund, setRefund] = useState(null);
  const [refundAmount, setRefundAmount] = useState('');
  const [refundReason, setRefundReason] = useState('');
  const [busy, setBusy] = useState(false);

  async function load() {
    setLoading(true);
    setError('');
    try {
      const result = await getAdminDonations(Object.fromEntries(Object.entries(filters).filter(([, value]) => value !== '')));
      setData(result);
      setSelected(current => current.filter(id => result.items.some(item => item._id === id)));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(load, filters.search ? 250 : 0);
    return () => window.clearTimeout(timer);
  }, [filters]);

  async function openDetail(item) {
    const id = typeof item === 'string' ? item : item._id;
    setBusy(true);
    setError('');
    try { setDetail(await getAdminDonation(id)); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  async function downloadReceipt() {
    if (!detail) return;
    try { saveBlob(await downloadAdminDonationReceipt(detail._id), `${detail.reference}-receipt.pdf`); }
    catch (err) { setError(err.message); }
  }

  async function exportCsv(selectedOnly = false) {
    try {
      const params = {
        mode: filters.mode === 'active' ? '' : filters.mode,
        status: filters.status,
        provider: filters.provider,
        purposeId: filters.purposeId,
        dateFrom: filters.dateFrom,
        dateTo: filters.dateTo,
        search: filters.search,
      };
      if (selectedOnly) params.selectedIds = selected.join(',');
      saveBlob(await exportAdminDonations(params), `donations-${selectedOnly ? 'selected' : filters.mode || 'active'}.csv`);
    } catch (err) { setError(err.message); }
  }

  async function reconcileDonation() {
    if (!detail || busy) return;
    setBusy(true);
    setError('');
    setNotice('Checking the verified Razorpay order status…');
    try {
      const result = await reconcileAdminDonation(detail._id);
      setNotice(`Gateway reconciliation result: ${result.reconciliation.replaceAll('-', ' ')}.`);
      await load();
      await openDetail(detail._id);
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  async function submitRefund(event) {
    event.preventDefault();
    if (!refund || busy) return;
    setBusy(true);
    setError('');
    try {
      await refundAdminDonation(refund._id, { amount: Math.round(Number(refundAmount) * 100), reason: refundReason });
      setRefund(null);
      setRefundReason('');
      setRefundAmount('');
      setNotice('The simulated demo refund was recorded as processed.');
      await load();
      if (detail) await openDetail(detail._id);
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  const stats = data.stats || {};
  const allPageSelected = data.items.length > 0 && data.items.every(item => selected.includes(item._id));
  const maxTrend = Math.max(1, ...(data.trend || []).map(item => item.amount || 0));
  const maxPurpose = Math.max(1, ...(data.purposeBreakdown || []).map(item => item.amount || 0));
  const remainingRefund = refund ? Math.max(0, refund.amount - refundedAmount(refund)) : 0;

  return (
    <div className="adm-don-manage">
      <header className="adm-dm-header">
        <div><span>FINANCIAL WORKSPACE</span><h1>Manage Donations</h1><p>Review verified donations, payment activity and refunds.</p></div>
        <div className="adm-dm-header-actions">
          <button type="button" onClick={() => exportCsv()}><Download size={17} /> Export filtered</button>
          <button type="button" disabled={!selected.length} onClick={() => exportCsv(true)}><CheckSquare size={17} /> Export selected ({selected.length})</button>
        </div>
      </header>

      {error && <p className="adm-dm-error" role="alert">{error}</p>}
      {notice && <p className="adm-dm-notice" role="status">{notice}</p>}

      <div className="adm-dm-stats">
        <article><span>Total received</span><strong>{money((stats.received || 0) / 100)}</strong></article>
        <article><span>Net received</span><strong>{money((stats.netReceived || 0) / 100)}</strong></article>
        <article><span>Successful donations</span><strong>{stats.successful || 0}</strong></article>
        <article><span>Donations this month</span><strong>{stats.thisMonthCount || 0}</strong><small>{money((stats.thisMonthAmount || 0) / 100)}</small></article>
        <article><span>Pending payments</span><strong>{stats.pending || 0}</strong></article>
        <article><span>Failed / cancelled</span><strong>{stats.failed || 0}</strong></article>
        <article><span>Total refunded</span><strong>{money((stats.refunded || 0) / 100)}</strong></article>
        <article><span>Average successful gift</span><strong>{money((stats.averageSuccessful || 0) / 100)}</strong></article>
      </div>

      <section className="adm-dm-analytics" aria-label="Donation analytics">
        <article className="adm-dm-chart-card">
          <div className="adm-dm-section-title"><div><span>PAYMENT ACTIVITY</span><h2>Donation trend</h2></div><BarChart3 size={20} /></div>
          {data.trend?.length ? <div className="adm-dm-trend" role="img" aria-label="Monthly confirmed donation amounts">
            {data.trend.map(item => <div className="adm-dm-trend-column" key={item.month} title={`${item.month}: ${money(item.amount / 100)} · ${item.count} donations`}>
              <div className="adm-dm-trend-bar"><span style={{ height: `${Math.max(3, item.amount / maxTrend * 100)}%` }} /></div>
              <small>{item.month.slice(5)}</small>
            </div>)}
          </div> : <p className="adm-dm-empty-chart">No confirmed donation activity for this period.</p>}
        </article>
        <article className="adm-dm-chart-card">
          <div className="adm-dm-section-title"><div><span>CONFIRMED CONTRIBUTIONS</span><h2>Purpose breakdown</h2></div></div>
          {data.purposeBreakdown?.length ? <div className="adm-dm-purpose-bars">
            {data.purposeBreakdown.map(item => <div key={item.id} className="adm-dm-purpose-row"><div><span>{item.label}</span><strong>{money(item.amount / 100)}</strong></div><div className="adm-dm-purpose-track"><span style={{ width: `${Math.max(2, item.amount / maxPurpose * 100)}%` }} /></div><small>{item.count} donations</small></div>)}
          </div> : <p className="adm-dm-empty-chart">No confirmed donations to break down yet.</p>}
        </article>
      </section>

      <section className="adm-dm-table-wrap">
        <div className="adm-dm-toolbar">
          <label className="adm-dm-search"><Search size={17} /><input placeholder="Search reference, donor or contact" value={filters.search} onChange={event => setFilters(current => ({ ...current, search: event.target.value, page: 1 }))} /></label>
          <select aria-label="Payment mode" value={filters.mode} onChange={event => setFilters(current => ({ ...current, mode: event.target.value, page: 1 }))}><option value="active">Active mode</option><option value="all">All modes</option><option value="demo">Demo</option><option value="test">Razorpay test</option><option value="live">Live</option></select>
          <select aria-label="Provider" value={filters.provider} onChange={event => setFilters(current => ({ ...current, provider: event.target.value, page: 1 }))}><option value="">All providers</option><option value="demo">Demo</option><option value="razorpay">Razorpay</option></select>
          <select aria-label="Donation purpose" value={filters.purposeId} onChange={event => setFilters(current => ({ ...current, purposeId: event.target.value, page: 1 }))}><option value="">All purposes</option>{(data.purposes || []).map(purpose => <option key={purpose.id} value={purpose.id}>{purpose.label}</option>)}</select>
          <select aria-label="Payment status" value={filters.status} onChange={event => setFilters(current => ({ ...current, status: event.target.value, page: 1 }))}><option value="">All statuses</option>{['pending', 'processing', 'successful', 'failed', 'cancelled', 'partially_refunded', 'refunded'].map(status => <option key={status} value={status}>{status.replaceAll('_', ' ')}</option>)}</select>
          <input aria-label="Start date" type="date" value={filters.dateFrom} onChange={event => setFilters(current => ({ ...current, dateFrom: event.target.value, page: 1 }))} />
          <input aria-label="End date" type="date" value={filters.dateTo} onChange={event => setFilters(current => ({ ...current, dateTo: event.target.value, page: 1 }))} />
          <select aria-label="Sort donations" value={filters.sort} onChange={event => setFilters(current => ({ ...current, sort: event.target.value, page: 1 }))}><option value="date_desc">Newest first</option><option value="date_asc">Oldest first</option><option value="amount_desc">Highest amount</option></select>
          <button type="button" onClick={load} aria-label="Refresh donations"><RefreshCw size={16} /></button>
          <button type="button" onClick={() => setFilters({ search: '', status: '', mode: 'active', provider: '', purposeId: '', dateFrom: '', dateTo: '', sort: 'date_desc', page: 1, limit: 20 })}>Clear filters</button>
        </div>
        <div className="adm-dm-mode">{filters.mode === 'active' ? 'ACTIVE PAYMENT MODE' : `${filters.mode.toUpperCase()} TRANSACTIONS`} · Demo and test transactions are excluded from live financial totals.</div>
        <div className="adm-dm-scroll"><table>
          <thead><tr><th><button type="button" className="adm-dm-select-all" onClick={() => setSelected(current => allPageSelected ? current.filter(id => !data.items.some(item => item._id === id)) : [...new Set([...current, ...data.items.map(item => item._id)])])} aria-label="Select all records on this page">{allPageSelected ? <CheckSquare size={17} /> : <Square size={17} />}</button></th><th>Reference</th><th>Donor</th><th>Amount</th><th>Purpose</th><th>Provider / mode</th><th>Status</th><th>Date (IST)</th><th /></tr></thead>
          <tbody>
            {loading ? <tr><td colSpan="9">Loading donations…</td></tr> : data.items.length ? data.items.map(donation => <tr key={donation._id}>
              <td><input type="checkbox" aria-label={`Select ${donation.reference}`} checked={selected.includes(donation._id)} onChange={event => setSelected(current => event.target.checked ? [...new Set([...current, donation._id])] : current.filter(id => id !== donation._id))} /></td>
              <td>{donation.reference}</td><td><strong>{donation.donor?.name}</strong><small>{donation.donor?.email || donation.donor?.phone}</small></td><td>{money(donation.amount)}</td><td>{donation.purposeLabel}</td><td><span className="adm-dm-pill">{donation.provider} · {donation.mode}</span></td><td><span className={`adm-dm-status status-${donation.status}`}>{donation.status.replaceAll('_', ' ')}</span></td><td>{date(donation.createdAt)}</td><td><button className="adm-dm-icon" type="button" onClick={() => openDetail(donation)} aria-label="View donation"><Eye size={17} /></button></td>
            </tr>) : <tr><td colSpan="9">No donation records match these filters.</td></tr>}
          </tbody>
        </table></div>
        <footer className="adm-dm-pagination"><span>{data.total || 0} records</span><div><button type="button" disabled={filters.page <= 1} onClick={() => setFilters(current => ({ ...current, page: current.page - 1 }))}>Previous</button><span>Page {filters.page} of {Math.max(1, data.pages || 1)}</span><button type="button" disabled={filters.page >= (data.pages || 1)} onClick={() => setFilters(current => ({ ...current, page: current.page + 1 }))}>Next</button></div></footer>
      </section>

      {detail && <div className="adm-dm-overlay" onMouseDown={event => { if (event.target === event.currentTarget) setDetail(null); }}><aside className="adm-dm-drawer" role="dialog" aria-modal="true" aria-labelledby="adm-dm-detail-title">
        <button className="adm-dm-close" type="button" onClick={() => setDetail(null)} aria-label="Close details"><X size={20} /></button><span>DONATION DETAILS</span><h2 id="adm-dm-detail-title">{detail.reference}</h2><h3>{money(detail.amount)}</h3><p className={`adm-dm-status status-${detail.status}`}>{detail.status?.replaceAll('_', ' ')}</p>
        <h4>Donor</h4><p>{detail.donor?.name}<br />{detail.donor?.email}<br />{detail.donor?.phone}</p>
        <h4>Transaction</h4><dl><div><dt>Purpose</dt><dd>{detail.purposeLabel}</dd></div><div><dt>Provider / mode</dt><dd>{detail.provider} / {detail.mode}</dd></div><div><dt>Order ID</dt><dd>{detail.gatewayOrderId || '—'}</dd></div><div><dt>Payment ID</dt><dd>{detail.gatewayPaymentId || '—'}</dd></div><div><dt>Created</dt><dd>{date(detail.createdAt)}</dd></div><div><dt>Paid</dt><dd>{date(detail.paidAt)}</dd></div><div><dt>Refunded</dt><dd>{money(refundedAmount(detail))}</dd></div></dl>
        {['successful', 'partially_refunded', 'refunded'].includes(detail.status) && <button className="adm-dm-refund" type="button" onClick={downloadReceipt}><Download size={16} /> Download receipt</button>}
        {detail.provider === 'razorpay' && <button className="adm-dm-refund" type="button" onClick={reconcileDonation} disabled={busy}><RefreshCw size={16} /> Reconcile with Razorpay</button>}
        <h4>Payment attempts</h4>{detail.attempts?.length ? detail.attempts.map((attempt, index) => <p className="adm-dm-history" key={`${attempt.paymentId}-${index}`}><strong>{attempt.status}</strong> · {attempt.provider}<small>{attempt.paymentId || attempt.orderId || 'No gateway reference'} · {date(attempt.createdAt)}</small></p>) : <p>No payment attempts recorded.</p>}
        <h4>Status history</h4>{detail.history?.map((entry, index) => <p className="adm-dm-history" key={index}><strong>{entry.status}</strong> · {entry.note}<small>{date(entry.at)}</small></p>)}
        {(detail.status === 'successful' || detail.status === 'partially_refunded') && detail.provider === 'demo' && <button className="adm-dm-refund" type="button" onClick={() => { setRefund(detail); setRefundAmount(''); setRefundReason(''); }}><RotateCcw size={16} /> Initiate eligible demo refund</button>}
      </aside></div>}

      {refund && <div className="adm-dm-overlay"><form className="adm-dm-refund-modal" role="dialog" aria-modal="true" aria-labelledby="adm-dm-refund-title" onSubmit={submitRefund}>
        <button type="button" className="adm-dm-close" onClick={() => setRefund(null)} aria-label="Close refund dialog"><X size={20} /></button><h2 id="adm-dm-refund-title">Confirm demo refund</h2>
        <p>This action records a simulated refund only. It does not transfer money. Live refunds remain disabled.</p>
        <p><strong>{refund.reference}</strong><br />Donor: {refund.donor?.name}<br />Original amount: {money(refund.amount)}<br />Previously refunded: {money(refundedAmount(refund))}<br />Remaining refundable: {money(remainingRefund)}</p>
        <label>Refund amount (₹)<input type="number" min="0.01" step="0.01" max={remainingRefund} required value={refundAmount} onChange={event => setRefundAmount(event.target.value)} /></label>
        <label>Refund reason<textarea required maxLength={500} value={refundReason} onChange={event => setRefundReason(event.target.value)} /></label>
        <div><button type="button" onClick={() => setRefund(null)}>Cancel</button><button type="submit" disabled={busy || !refundAmount || Number(refundAmount) <= 0 || Number(refundAmount) > remainingRefund}>Confirm demo refund</button></div>
      </form></div>}
      {busy && <span className="adm-dm-sr-only" role="status">Processing request…</span>}
    </div>
  );
}
