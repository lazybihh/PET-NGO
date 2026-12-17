import { ArrowUpRight, PawPrint, House, Users, HandCoins, Inbox, Plus, Images, BookOpen, ClipboardList, Globe, PanelTop, HeartHandshake, Settings } from 'lucide-react';
import { Link } from 'react-router-dom';
import './Dashboard.css';

const overview = [
  { title: 'Animal reports', Icon: PawPrint, description: 'Incoming welfare reports' },
  { title: 'Adoption applications', Icon: House, description: 'Applications awaiting review' },
  { title: 'Volunteer applications', Icon: Users, description: 'Expressions of interest' },
  { title: 'Donations', Icon: HandCoins, description: 'Verified contributions' },
];
const actions = [
  { title: 'Add an animal profile', Icon: Plus },
  { title: 'Create an activity', Icon: Images },
  { title: 'Publish a success story', Icon: BookOpen },
  { title: 'Review incoming requests', Icon: ClipboardList },
];
const modules = [
  { title: 'Website pages', detail: 'Home and About Us', Icon: PanelTop },
  { title: 'Our work', detail: 'Rescue, feeding and welfare', Icon: HeartHandshake },
  { title: 'Media & adoption', detail: 'Activities, stories, gallery and animals', Icon: Images },
  { title: 'Site settings', detail: 'Organisation and publishing settings', Icon: Settings },
];

export default function Dashboard() {
  return (
    <div className="adm-dash">
      <header className="adm-dash-heading">
        <div>
          <span className="adm-dash-kicker">ADMINISTRATION <span /> OVERVIEW</span>
          <h1>Dashboard</h1>
          <p>Manage your website and welfare operations from one place.</p>
        </div>
      </header>
      <section className="adm-dash-overview" aria-label="Overview">
        {overview.map(({ title, Icon, description }) => <article className="adm-dash-stat" key={title}>
          <div className="adm-dash-stat-top">
            <span className="adm-dash-icon">
              <Icon size={22} strokeWidth={1.8} />
            </span>
          </div>
          <h2>
            {title}
          </h2>
          <div className="adm-dash-value" aria-label="Data unavailable">—</div>
          <p>
            {description}
          </p>
        </article>)}
      </section>
      <div className="adm-dash-split">
        <section className="adm-dash-panel">
          <div className="adm-dash-panel-head">
            <div>
              <h2>Recent enquiries</h2>
              <p>Review incoming applications and requests.</p>
            </div>
            <Inbox size={22} />
          </div>
          <div className="adm-dash-empty">
            <span className="adm-dash-empty-icon">
              <Inbox size={29} strokeWidth={1.5} />
            </span>
            <h3>Enquiries unavailable</h3>
          </div>
        </section>
        <section className="adm-dash-panel">
          <div className="adm-dash-panel-head">
            <div>
              <h2>Quick actions</h2>
              <p>Common administration tasks.</p>
            </div>
          </div>
          <div className="adm-dash-actions">
            {actions.map(({ title, Icon }) => <button key={title} type="button" disabled>
              <span className="adm-dash-action-icon">
                <Icon size={19} />
              </span>
              <span>
                {title}
              </span>
              <ArrowUpRight size={17} className="adm-dash-action-arrow" />
            </button>)}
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
          {modules.map(({ title, detail, Icon }) => <article className="adm-dash-module" key={title}>
            <span className="adm-dash-icon">
              <Icon size={22} strokeWidth={1.8} />
            </span>
            <h3>
              {title}
            </h3>
            <p>
              {detail}
            </p>
            {title === 'Website pages' && <Link className="adm-dash-about-link" to="/admin/about">Manage About Us <ArrowUpRight size={17} /></Link>}
            {title === 'Site settings' && <Link className="adm-dash-about-link" to="/admin/settings">Manage settings <ArrowUpRight size={17} /></Link>}
          </article>)}
        </div>
      </section>
    </div>
  );
}
