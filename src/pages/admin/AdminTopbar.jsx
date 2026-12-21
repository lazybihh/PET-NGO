import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { PanelLeft, ArrowUpRight, UserRound, ChevronDown, Bell } from 'lucide-react';
import { useDashboardData } from './DashboardData';
import './AdminTopbar.css';

export default function AdminTopbar({
  toggleRef,
  mobile,
  expanded,
  onToggle,
  pageTitle,
  groupTitle,
  admin,
  onLogout,
  signingOut
}) {
  const [open, setOpen] = useState(false);
  const { dashboardTotal } = useDashboardData();
  const menuRef = useRef(null);
  const profileRef = useRef(null);
  useEffect(() => {
    if (!open) return;
    function outside(event) {
      if (!menuRef.current?.contains(event.target)) setOpen(false);
    }
    function escape(event) {
      if (event.key === 'Escape') {
        setOpen(false);
        profileRef.current?.focus();
      }
    }
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  return (
    <header className="adm-top">
      <div className="adm-top-left">
        <button
          ref={toggleRef}
          type="button"
          className="adm-top-toggle"
          onClick={onToggle}
          aria-expanded={expanded}
          aria-controls={mobile ? 'admin-mobile-navigation' : 'admin-desktop-navigation'}
          aria-label={mobile
            ? (expanded ? 'Close navigation' : 'Open navigation')
            : (expanded ? 'Collapse navigation' : 'Expand navigation')}
        >
          <PanelLeft size={21} />
        </button>
        <nav className="adm-top-crumb" aria-label="Breadcrumb">
          <Link to="/admin" className="adm-top-crumb-parent">Administration</Link>
          <span aria-hidden="true" className="adm-top-crumb-parent">/</span>
          {groupTitle && <>
            <span className="adm-top-crumb-parent">
              {groupTitle}
            </span>
            <span aria-hidden="true" className="adm-top-crumb-parent">/</span>
          </>}
          <strong title={pageTitle} aria-current="page">
            {pageTitle}
          </strong>
        </nav>
      </div>
      <div className="adm-top-right">
        <Link to="/admin#needs-attention" className="adm-top-notifications" aria-label={dashboardTotal ? `${dashboardTotal} items need attention` : 'Notifications'} title="Notifications"><Bell size={21} />{dashboardTotal > 0 && <i aria-hidden="true" />}</Link>
        <Link to="/" className="adm-top-website" title="View website">
          <span>View website</span>
          <ArrowUpRight size={17} aria-hidden="true" />
        </Link>
        <div
          className="adm-top-profile"
          ref={menuRef}
          onBlur={event => {
            if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
          }}
        >
          <button
            ref={profileRef}
            type="button"
            aria-label="Administrator account"
            aria-expanded={open}
            aria-controls="adm-top-profile-panel"
            className="adm-top-profile-btn"
            onClick={() => setOpen(value => !value)}
          >
            <span className="adm-top-avatar">
              <UserRound size={18} />
            </span>
            <span className="adm-top-profile-label">
              {admin.role === 'owner' ? 'Owner' : 'Administrator'}
            </span>
            <ChevronDown className="adm-top-profile-chevron" size={15} />
          </button>
          <div id="adm-top-profile-panel" className="adm-top-popover" hidden={!open}>
            <strong>
              {admin.role === 'owner' ? 'Owner' : 'Administrator'}
            </strong>
            <p>
              {admin.email}
            </p>
            <button
              type="button"
              className="adm-top-signout"
              onClick={onLogout}
              disabled={signingOut}
            >
              {signingOut ? 'Signing out…' : 'Sign out'}
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
