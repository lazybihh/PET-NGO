import { useSettings } from '../../services/settingsService';
import { imageUrl } from '../../services/api';
import { Fragment, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { LayoutDashboard, PawPrint, ChevronDown, X, LogOut, LockKeyhole } from 'lucide-react';
import './AdminSidebar.css';
import { useDashboardData } from './DashboardData';

export default function AdminSidebar({
  groups,
  activeItem,
  dashboardActive,
  collapsed = false,
  mobile = false,
  onExpand,
  onClose,
  onLogout,
  signingOut
}) {
  const [open, setOpen] = useState({});
  const { notifications, dashboardTotal } = useDashboardData();
  const { key: locationKey } = useLocation();
  const [closedActiveKey, setClosedActiveKey] = useState(null);
  const { settings } = useSettings();
  const logo = imageUrl(settings.branding.logo) || '/images/branding/logo.webp';
  const [failedLogo, setFailedLogo] = useState('');
  function toggleGroup(title) {
    if (collapsed) {
      onExpand?.();
      setClosedActiveKey(null);
      setOpen(previous => ({ ...previous, [title]: true }));
    }
    else if (activeItem?.group === title) setClosedActiveKey(previous => previous === locationKey ? null : locationKey);
    else setOpen(previous => ({ ...previous, [title]: !previous[title] }));
  }
  return (
    <aside
      id={mobile ? undefined : 'admin-desktop-navigation'}
      className={`adm-side${collapsed ? ' adm-side--collapsed' : ''}`}
      aria-label="Administration sidebar"
    >
      <div className="adm-side-brand">
        {failedLogo === logo
          ? <div className="adm-side-brand-fallback" aria-hidden="true">
            <PawPrint size={26} />
          </div>
          : <img src={logo} alt="" onError={() => setFailedLogo(logo)} />}
        {!collapsed && <div>
          <strong>{settings.branding.name}</strong>
          <span>ADMINISTRATION</span>
        </div>}
        {mobile && <button
          className="adm-side-close"
          type="button"
          onClick={onClose}
          aria-label="Close navigation"
        >
          <X size={20} />
        </button>}
      </div>
      <nav className="adm-side-nav" aria-label="Admin modules">
        <span className="adm-side-label">WORKSPACE</span>
        <Link
          className={`adm-side-item${dashboardActive ? ' adm-side-item--active' : ''}`}
          to="/admin"
          aria-current={dashboardActive ? 'page' : undefined}
          title={collapsed ? 'Dashboard' : undefined}
          onClick={onClose}
        >
          <LayoutDashboard size={20} aria-hidden="true" />
          <span>Dashboard</span>
          {dashboardTotal > 0 && <i className="adm-side-notification" title={`${dashboardTotal} items need attention`} aria-label={`${dashboardTotal} items need attention`} />}
        </Link>
        <span className="adm-side-label">MANAGEMENT</span>
        {groups.map(({ title, Icon, children }, index) => {
          const isActive = activeItem?.group === title;
          const expanded = !collapsed && (isActive ? closedActiveKey !== locationKey : Boolean(open[title]));
          const id = `adm-side-${mobile ? 'mobile' : 'desktop'}-${index}`;
          return (
            <div key={title} className="adm-side-group">
              {title === 'Settings' && <span className="adm-side-label adm-side-label--system">SYSTEM</span>}
              <button
                type="button"
                className={`adm-side-item${isActive ? ' adm-side-item--active' : ''}`}
                title={collapsed ? title : undefined}
                aria-label={collapsed ? title : undefined}
                aria-expanded={expanded}
                aria-controls={id}
                onClick={() => toggleGroup(title)}
              >
                <Icon size={20} aria-hidden="true" />
                <span>
                  {title}
                </span>
                {children.some(child => notifications[child.path] > 0) && <i className="adm-side-notification" title="New items need attention" aria-label="New items need attention" />}
                <ChevronDown
                  size={16}
                  className={expanded ? 'adm-side-chevron adm-side-chevron--open' : 'adm-side-chevron'}
                  aria-hidden="true"
                />
              </button>
              <div className="adm-side-children" id={id} hidden={!expanded}>
                {children.map((child, childIndex) => (
                  <Fragment key={child.path}>
                    {child.subsection && child.subsection !== children[childIndex - 1]?.subsection && (
                      <span className="adm-side-subsection">{child.subsection}</span>
                    )}
                    {child.Component ? (
                      <Link
                        to={child.path}
                        onClick={onClose}
                        className={`adm-side-child${activeItem?.path === child.path ? ' adm-side-child--active' : ''}`}
                        aria-current={activeItem?.path === child.path ? 'page' : undefined}
                      >
                        {child.title}
                        {notifications[child.path] > 0 && <i className="adm-side-notification" title={`${notifications[child.path]} items need attention`} aria-label={`${notifications[child.path]} items need attention`} />}
                      </Link>
                    ) : (
                      <button type="button" className="adm-side-child" disabled title="Module unavailable">
                        {child.title}
                        <LockKeyhole size={12} aria-hidden="true" />
                      </button>
                    )}
                  </Fragment>
                ))}
              </div>
            </div>
          );
        })}
      </nav>
      <div className="adm-side-bottom">
        <button
          className="adm-side-item"
          type="button"
          title={collapsed ? 'Sign out' : undefined}
          aria-label="Sign out"
          onClick={onLogout}
          disabled={signingOut}
        >
          <LogOut size={19} />
          <span>
            {signingOut ? 'Signing out…' : 'Sign out'}
          </span>
        </button>
      </div>
    </aside>
  );
}
