import { useEffect, useState } from 'react';
import { ArrowUpRight, PawPrint, HeartPulse, House, Users, HandCoins, Inbox, Plus, Images, BookOpen, ClipboardList, Globe, PanelTop, HeartHandshake, Settings, RefreshCw } from 'lucide-react';
import { Link } from 'react-router-dom';
import { getInvolvementRequests } from '../../services/getInvolvedService';
import { getApplications } from '../../services/adoptionService';
import { getEnquiries } from '../../services/contactService';
import { getAdminDonations } from '../../services/donationService';
import './Dashboard.css';

const money = value => Number(value || 0).toLocaleString('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
const formatDate = value => value ? new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' }) : '';
const formatStatus = value => (value || 'new').replaceAll('_', ' ');

const actions = [
  { title: 'Add an animal profile', Icon: Plus, to: '/admin/adoption' },
  { title: 'Create an activity', Icon: Images, to: '/admin/activities' },
  { title: 'Publish a success story', Icon: BookOpen, to: '/admin/stories' },
  { title: 'Review animal reports', Icon: ClipboardList, to: '/admin/animal-reports' },
  { title: 'Review human rescue reports', Icon: HeartPulse, to: '/admin/human-rescue-reports' },
];

const modules = [
  { title: 'Website pages', detail: 'Home, About Us and Contact', Icon: PanelTop, to: '/admin/home', cta: 'Manage pages' },
  { title: 'Our work', detail: 'Animal rescue, feeding, human welfare and human rescue', Icon: HeartHandshake, to: '/admin/animal-rescue', cta: 'Manage our work' },
  { title: 'Media & adoption', detail: 'Activities, stories, gallery and animals', Icon: Images, to: '/admin/adoption', cta: 'Manage adoption & media' },
  { title: 'Site settings', detail: 'Organisation and publishing settings', Icon: Settings, to: '/admin/settings', cta: 'Manage settings' },
];

export default function Dashboard() {
  const [loading, setLoading] = useState(true);
  const [refreshTick, setRefreshTick] = useState(0);
  const [stats, setStats] = useState({
    reports: null,
    humanReports: null,
    adoptions: null,
    adoptionPending: 0,
    volunteers: null,
    donationsTotal: null,
    donationsCount: 0,
  });
  const [recent, setRecent] = useState([]);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setLoading(true);

    Promise.allSettled([
      getInvolvementRequests('report-animal', { page: 1, limit: 4 }, controller.signal),
      getInvolvementRequests('report-human', { page: 1, limit: 4 }, controller.signal),
      getApplications({ page: 1 }, controller.signal),
      getInvolvementRequests('volunteer', { page: 1, limit: 4 }, controller.signal),
      getAdminDonations({ mode: 'active', page: 1, limit: 5 }, controller.signal),
      getInvolvementRequests('request-help', { page: 1, limit: 4 }, controller.signal),
      getEnquiries({ page: 1, limit: 4 }, controller.signal),
    ]).then(([reportsRes, humanReportsRes, adoptionsRes, volunteersRes, donationsRes, helpRes, contactRes]) => {
      if (!active || controller.signal.aborted) return;

      const reports = reportsRes.status === 'fulfilled' ? reportsRes.value : null;
      const humanReports = humanReportsRes.status === 'fulfilled' ? humanReportsRes.value : null;
      const adoptions = adoptionsRes.status === 'fulfilled' ? adoptionsRes.value : null;
      const volunteers = volunteersRes.status === 'fulfilled' ? volunteersRes.value : null;
      const donations = donationsRes.status === 'fulfilled' ? donationsRes.value : null;
      const help = helpRes.status === 'fulfilled' ? helpRes.value : null;
      const contact = contactRes.status === 'fulfilled' ? contactRes.value : null;

      setStats({
        reports: reports?.total ?? null,
        humanReports: humanReports?.total ?? null,
        adoptions: adoptions?.total ?? null,
        adoptionPending: (adoptions?.counts?.new || 0) + (adoptions?.counts?.under_review || 0),
        volunteers: volunteers?.total ?? null,
        donationsTotal: donations?.stats ? (donations.stats.received || 0) / 100 : null,
        donationsCount: donations?.stats?.successful ?? 0,
      });

      const merged = [
        ...(humanReports?.items || []).map(item => ({
          id: `human-report-${item._id}`,
          type: 'Human Rescue Report',
          tone: 'help',
          title: item.reference || 'Human rescue report',
          meta: item.reportCategoryLabel || 'Rescue report',
          status: item.status,
          createdAt: item.createdAt,
          to: '/admin/human-rescue-reports',
        })),
        ...(reports?.items || []).map(item => ({
          id: `report-${item._id}`,
          type: 'Animal Report',
          tone: 'report',
          title: item.name || 'Anonymous reporter',
          meta: item.reference || item.location || 'Welfare report',
          status: item.status,
          createdAt: item.createdAt,
          to: '/admin/animal-reports',
        })),
        ...(adoptions?.items || []).map(item => ({
          id: `adoption-${item._id}`,
          type: 'Adoption',
          tone: 'adoption',
          title: item.applicantName || item.name || 'Applicant',
          meta: item.animalName || item.animal?.name || 'Adoption application',
          status: item.status,
          createdAt: item.createdAt,
          to: '/admin/adoption/applications',
        })),
        ...(volunteers?.items || []).map(item => ({
          id: `volunteer-${item._id}`,
          type: 'Volunteer',
          tone: 'volunteer',
          title: item.name || 'Volunteer applicant',
          meta: item.reference || item.area || 'Volunteer interest',
          status: item.status,
          createdAt: item.createdAt,
          to: '/admin/volunteer-applications',
        })),
        ...(help?.items || []).map(item => ({
          id: `help-${item._id}`,
          type: 'Assistance',
          tone: 'help',
          title: item.name || 'Assistance request',
          meta: item.reference || 'Support request',
          status: item.status,
          createdAt: item.createdAt,
          to: '/admin/assistance-requests',
        })),
        ...(contact?.items || []).map(item => ({
          id: `contact-${item._id}`,
          type: 'Contact',
          tone: 'contact',
          title: item.name || 'Enquiry',
          meta: item.subject || item.email || 'General enquiry',
          status: item.status,
          createdAt: item.createdAt,
          to: '/admin/contact',
        })),
      ]
        .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
        .slice(0, 5);

      setRecent(merged);
      setLoading(false);
    });

    return () => {
      active = false;
      controller.abort();
    };
  }, [refreshTick]);

  const overview = [
    {
      title: 'Animal reports',
      Icon: PawPrint,
      value: stats.reports !== null ? stats.reports : '—',
      description: 'Incoming welfare reports',
      to: '/admin/animal-reports',
    },
    {
      title: 'Human rescue reports',
      Icon: HeartPulse,
      value: stats.humanReports !== null ? stats.humanReports : '—',
      description: 'Incoming human rescue reports',
      to: '/admin/human-rescue-reports',
    },
    {
      title: 'Adoption applications',
      Icon: House,
      value: stats.adoptions !== null ? stats.adoptions : '—',
      description: stats.adoptionPending > 0 ? `${stats.adoptionPending} awaiting review` : 'Applications awaiting review',
      to: '/admin/adoption/applications',
    },
    {
      title: 'Volunteer applications',
      Icon: Users,
      value: stats.volunteers !== null ? stats.volunteers : '—',
      description: 'Expressions of interest',
      to: '/admin/volunteer-applications',
    },
    {
      title: 'Donations',
      Icon: HandCoins,
      value: stats.donationsTotal !== null ? money(stats.donationsTotal) : '—',
      description: stats.donationsTotal !== null ? `${stats.donationsCount} confirmed contributions` : 'Verified contributions',
      to: '/admin/donations',
    },
  ];

  return (
    <div className="adm-dash">
      <header className="adm-dash-heading">
        <div>
          <span className="adm-dash-kicker">ADMINISTRATION <span /> OVERVIEW</span>
          <h1>Dashboard</h1>
          <p>Manage your website and welfare operations from one place.</p>
        </div>
        <button
          type="button"
          className="adm-dash-refresh"
          onClick={() => setRefreshTick(t => t + 1)}
          disabled={loading}
        >
          <RefreshCw size={16} className={loading ? 'adm-dash-spin' : ''} />
          {loading ? 'Refreshing…' : 'Refresh'}
        </button>
      </header>

      <section className="adm-dash-overview" aria-label="Overview">
        {overview.map(({ title, Icon, value, description, to }) => (
          <Link className="adm-dash-stat adm-dash-stat-link" key={title} to={to}>
            <div className="adm-dash-stat-top">
              <span className="adm-dash-icon">
                <Icon size={22} strokeWidth={1.8} />
              </span>
              <ArrowUpRight size={18} className="adm-dash-stat-arrow" />
            </div>
            <h2>{title}</h2>
            <div className="adm-dash-value">{loading && value === '—' ? '…' : value}</div>
            <p>{description}</p>
          </Link>
        ))}
      </section>

      <div className="adm-dash-split">
        <section className="adm-dash-panel">
          <div className="adm-dash-panel-head">
            <div>
              <h2>Recent enquiries</h2>
              <p>Latest incoming applications, reports and requests.</p>
            </div>
            <Inbox size={22} />
          </div>
          {loading && !recent.length ? (
            <div className="adm-dash-empty">
              <span className="adm-dash-empty-icon">
                <Inbox size={29} strokeWidth={1.5} />
              </span>
              <h3>Loading enquiries…</h3>
            </div>
          ) : recent.length ? (
            <ul className="adm-dash-recent">
              {recent.map(item => (
                <li key={item.id}>
                  <Link to={item.to} className="adm-dash-recent-item">
                    <div className="adm-dash-recent-main">
                      <div className="adm-dash-recent-top">
                        <span className={`adm-dash-type adm-dash-type-${item.tone}`}>{item.type}</span>
                        <span className="adm-dash-status">{formatStatus(item.status)}</span>
                      </div>
                      <strong>{item.title}</strong>
                      <small>{item.meta}</small>
                    </div>
                    <div className="adm-dash-recent-side">
                      <span>{formatDate(item.createdAt)}</span>
                      <ArrowUpRight size={16} />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <div className="adm-dash-empty">
              <span className="adm-dash-empty-icon">
                <Inbox size={29} strokeWidth={1.5} />
              </span>
              <h3>No recent enquiries</h3>
              <p>New reports, adoption applications and contact messages will appear here.</p>
            </div>
          )}
        </section>

        <section className="adm-dash-panel">
          <div className="adm-dash-panel-head">
            <div>
              <h2>Quick actions</h2>
              <p>Common administration tasks.</p>
            </div>
          </div>
          <div className="adm-dash-actions">
            {actions.map(({ title, Icon, to }) => (
              <Link key={title} to={to} className="adm-dash-action-link">
                <span className="adm-dash-action-icon">
                  <Icon size={19} />
                </span>
                <span>{title}</span>
                <ArrowUpRight size={17} className="adm-dash-action-arrow" />
              </Link>
            ))}
          </div>
        </section>
      </div>

      <section className="adm-dash-content">
        <div className="adm-dash-section-head">
          <div>
            <h2>Content management</h2>
            <p>Manage public information and media.</p>
          </div>
          <Globe size={23} />
        </div>
        <div className="adm-dash-module-grid">
          {modules.map(({ title, detail, Icon, to, cta }) => (
            <article className="adm-dash-module" key={title}>
              <span className="adm-dash-icon">
                <Icon size={22} strokeWidth={1.8} />
              </span>
              <h3>{title}</h3>
              <p>{detail}</p>
              <Link className="adm-dash-about-link" to={to}>
                {cta} <ArrowUpRight size={17} />
              </Link>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
