import { useEffect, useState } from 'react';
import { ArrowUpRight, Bell, CheckCircle2, Plus, Images, BookOpen, RefreshCw, HandCoins, Inbox } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { dashboardSources, useDashboardData } from './DashboardData';
import './Dashboard.css';

const money = value => Number(value || 0).toLocaleString('en-IN', {
  style: 'currency', currency: 'INR', maximumFractionDigits: 0,
});
const formatDate = value => value ? new Date(value).toLocaleDateString('en-IN', {
  day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata',
}) : '—';
const formatStatus = value => (value || 'new').replaceAll('_', ' ');

const actions = [
  { title: 'Add an animal profile', Icon: Plus, to: '/admin/adoption' },
  { title: 'Create an activity', Icon: Images, to: '/admin/activities' },
  { title: 'Publish a successful story', Icon: BookOpen, to: '/admin/stories' },
  { title: 'Upload gallery photos', Icon: Images, to: '/admin/gallery' },
];

function getRecentRecords(data) {
  return dashboardSources.flatMap(source => (data[source.path]?.items || []).map(item => ({
    id: `${source.path}-${item._id || item.reference}`,
    category: source.shortTitle,
    reference: item.reference || item.fullName || item.petName || item.animalName || item.topicLabel || 'Application',
    detail: item.reportCategoryLabel || item.animalName || item.petName || item.topicLabel || item.purposeLabel || item.fullName || '',
    status: item.adminStatus || item.status,
    createdAt: item.createdAt,
    to: source.path,
  }))).sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)).slice(0, 8);
}

function DonationTrend({ trend, months }) {
  const current = new Date();
  const monthFormatter = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', timeZone: 'Asia/Kolkata' });
  const parts = monthFormatter.formatToParts(current);
  const year = Number(parts.find(part => part.type === 'year').value);
  const month = Number(parts.find(part => part.type === 'month').value);
  const series = Array.from({ length: months }, (_, index) => {
    const date = new Date(Date.UTC(year, month - months + index, 1));
    const key = date.toISOString().slice(0, 7);
    return { key, label: date.toLocaleDateString('en-IN', { month: 'short', timeZone: 'UTC' }), amount: (trend.find(row => row.month === key)?.amount || 0) / 100 };
  });
  const peak = Math.max(1, ...series.map(row => row.amount));
  return <div className="adm-dash-chart" aria-label="Monthly captured donations">
    {series.map(row => <div className="adm-dash-chart-column" key={row.key} title={`${row.label}: ${money(row.amount)}`}>
      <span className="adm-dash-chart-value">{row.amount ? money(row.amount) : '—'}</span>
      <div className="adm-dash-chart-track"><div className="adm-dash-chart-bar" style={{ height: `${row.amount / peak * 100}%` }} /></div>
      <span>{row.label}</span>
    </div>)}
  </div>;
}

export default function Dashboard() {
  const { data, loading, failures, lastUpdated, notifications, attention, attentionTotal, refresh } = useDashboardData();
  const { hash } = useLocation();
  useEffect(() => {
    if (hash === '#needs-attention') document.getElementById('needs-attention')?.scrollIntoView({ block: 'start' });
  }, [hash]);
  const [months, setMonths] = useState(6);
  const donation = data['/admin/donations'];
  const requestSources = dashboardSources.filter(source => source.path !== '/admin/donations');
  const recent = getRecentRecords(data);
  const needsAttention = dashboardSources.filter(source => attention[source.path] > 0);
  const requestPeak = Math.max(1, ...requestSources.map(source => data[source.path]?.total || 0));
  const donationMode = donation?.mode === 'live' ? 'Live' : donation?.mode === 'test' ? 'Test mode' : donation?.mode === 'demo' ? 'Demo mode' : donation?.mode || 'Payment mode';

  return <div className="adm-dash">
    <header className="adm-dash-heading">
      <div><span className="adm-dash-kicker">KIND PET SOUL · ADMINISTRATION</span><h1>Dashboard</h1><p>Manage welfare requests, contributions and website content.</p></div>
      <div className="adm-dash-refresh-wrap"><button type="button" className="adm-dash-refresh" onClick={refresh} disabled={loading}><RefreshCw size={16} className={loading ? 'adm-dash-spin' : ''} />{loading ? 'Updating…' : 'Refresh'}</button><small>{lastUpdated ? `Updated ${lastUpdated.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}` : 'Loading data…'}</small></div>
    </header>

    {failures.length > 0 && <p className="adm-dash-warning" role="status">Some modules could not refresh. Showing the last available information.</p>}

    <section className="adm-dash-highlight" id="needs-attention" aria-label="Needs attention">
      <div className="adm-dash-attention">
        <div className="adm-dash-panel-head"><div><span className="adm-dash-kicker">OPERATIONS</span><h2>Needs attention</h2></div><Bell size={24} /></div>
        <div className="adm-dash-attention-number" aria-live="polite">{attentionTotal}<span>awaiting review</span></div>
        {needsAttention.length ? <div className="adm-dash-attention-links">{needsAttention.map(source => <Link key={source.path} to={source.path}><span>{notifications[source.path] > 0 && <i className="adm-dash-dot" />}{source.shortTitle}</span><strong>{attention[source.path]}</strong><ArrowUpRight size={15}/></Link>)}</div> : <p className="adm-dash-clear"><CheckCircle2 size={18}/>{loading ? 'Checking incoming requests…' : failures.length ? 'Some updates are unavailable.' : 'No new requests or pending payments.'}</p>}
      </div>
      <Link className="adm-dash-finance" to="/admin/donations"><div className="adm-dash-finance-top"><HandCoins size={25}/><span>{donationMode}</span><ArrowUpRight size={20}/></div><span>Net donations received</span><strong>{donation?.stats ? money(donation.stats.netReceived / 100) : '—'}</strong><div className="adm-dash-finance-footer"><span>{donation?.stats?.successful ?? '—'} confirmed contributions</span><span>{donation?.stats ? money(donation.stats.thisMonthAmount / 100) : '—'} this month (gross)</span></div></Link>
    </section>

    <section aria-label="Request overview"><div className="adm-dash-section-label"><h2>Requests overview</h2><span>Active records</span></div><div className="adm-dash-overview">
      {requestSources.map(({ title, Icon, path }) => <Link className="adm-dash-stat" key={path} to={path}><div className="adm-dash-stat-top"><span className="adm-dash-icon"><Icon size={20}/></span>{notifications[path] > 0 ? <span className="adm-dash-new"><i className="adm-dash-dot"/>{notifications[path]} new</span> : <ArrowUpRight size={17}/>}</div><h3>{title}</h3><strong>{data[path]?.total ?? '—'}</strong><small>{path === '/admin/adoption/applications' ? 'Applications' : 'Requests received'}</small></Link>)}
    </div></section>

    <section className="adm-dash-analytics" aria-label="Analytics">
      <div className="adm-dash-panel"><div className="adm-dash-panel-head"><div><h2>Donation trend</h2><p>Captured contributions · {donationMode}</p></div><select aria-label="Donation trend period" value={months} onChange={event => setMonths(Number(event.target.value))}><option value={3}>3 months</option><option value={6}>6 months</option><option value={12}>12 months</option></select></div>{donation ? <DonationTrend trend={donation.trend || []} months={months}/> : <p className="adm-dash-empty">Donation data is unavailable.</p>}</div>
      <div className="adm-dash-panel"><div className="adm-dash-panel-head"><div><h2>Requests by category</h2><p>Total active records</p></div><Inbox size={22}/></div><div className="adm-dash-request-chart">{requestSources.map(source => <Link key={source.path} to={source.path}><div><span>{source.shortTitle}</span><strong>{data[source.path]?.total ?? '—'}</strong></div><div className="adm-dash-request-track"><span style={{ width: `${(data[source.path]?.total || 0) / requestPeak * 100}%` }}/></div></Link>)}</div></div>
    </section>

    <div className="adm-dash-split"><section className="adm-dash-panel"><div className="adm-dash-panel-head"><div><h2>Recent activity</h2><p>Latest submissions and donations</p></div><Inbox size={22}/></div>{recent.length ? <div className="adm-dash-table-wrap"><table className="adm-dash-table"><thead><tr><th>Record</th><th>Status</th><th>Date</th><th><span className="adm-dash-sr">Open</span></th></tr></thead><tbody>{recent.map(item => <tr key={item.id}><td><span className="adm-dash-table-category">{item.category}</span><strong>{item.reference}</strong>{item.detail && item.detail !== item.reference && <small>{item.detail}</small>}</td><td><span className={`adm-dash-status${item.status === 'new' ? ' adm-dash-status-new' : ''}`}>{formatStatus(item.status)}</span></td><td>{formatDate(item.createdAt)}</td><td><Link to={item.to} aria-label={`Open ${item.category}`}><ArrowUpRight size={18}/></Link></td></tr>)}</tbody></table></div> : <p className="adm-dash-empty">{loading ? 'Loading recent activity…' : failures.length ? 'Activity could not be fully loaded.' : 'No recent activity yet.'}</p>}</section>
    <section className="adm-dash-panel"><div className="adm-dash-panel-head"><div><h2>Quick actions</h2><p>Common administration tasks</p></div></div><div className="adm-dash-actions">{actions.map(({ title, Icon, to }) => <Link key={to} to={to}><span className="adm-dash-icon"><Icon size={19}/></span><span>{title}</span><ArrowUpRight size={17}/></Link>)}</div></section></div>
  </div>;
}
