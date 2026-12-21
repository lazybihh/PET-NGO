import { useSettings } from '../../services/settingsService';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { matchPath, Navigate, Outlet, useLocation, useOutletContext } from 'react-router-dom';
import AdminSidebar from './AdminSidebar';
import AdminTopbar from './AdminTopbar';
import { DashboardDataProvider } from './DashboardData';
import { getAdminSession, logout } from '../../services/authService';
import './AdminLayout.css';

// Each editor registers its current unsaved/saving state with the shared shell.
export function useAdminNavigationGuard(dirty, saving = false) {
  const register = useOutletContext();
  useLayoutEffect(() => {
    if (!register || (!dirty && !saving)) return;
    return register({ dirty, saving });
  }, [register, dirty, saving]);
}

export default function AdminLayout({ groups }) {
  const [admin, setAdmin] = useState(null);
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const location = useLocation();
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    getAdminSession(controller.signal)
      .then(({ admin }) => {
        setAdmin(admin);
        setStatus('authenticated');
      })
      .catch(error => {
        if (controller.signal.aborted) return;
        if (error.status === 401) setStatus('unauthenticated');
        else {
          setError(error.message);
          setStatus('error');
        }
      });
    return () => controller.abort();
  }, [retry, location.pathname]);

  async function signOut() {
    if (signingOut) return;
    setSigningOut(true);
    setError('');
    try {
      await logout();
      setAdmin(null);
      setStatus('unauthenticated');
    } catch (error) {
      setError(error.message);
    } finally {
      setSigningOut(false);
    }
  }

  if (status === 'unauthenticated') {
    return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />;
  }

  if (status !== 'authenticated') {
    return (
      <main className="adm-layout-auth-state">
        <h1>Administration</h1>
        {status === 'loading'
          ? <p role="status">Checking your session…</p>
          : (
            <>
              <p role="alert">
                {error}
              </p>
              <button
                type="button"
                onClick={() => {
                  setStatus('loading');
                  setRetry(value => value + 1);
                }}
              >Try again</button>
            </>
          )}
      </main>
    );
  }

  return <DashboardDataProvider key={admin.id} adminId={admin.id}><AdminWorkspace
    groups={groups}
    admin={admin}
    onLogout={signOut}
    signingOut={signingOut}
    authError={error}
  /></DashboardDataProvider>;
}

function AdminWorkspace({ groups, admin, onLogout, signingOut, authError }) {
  const { settings } = useSettings();
  const { pathname } = useLocation();
  const guards = useRef(new Set());
  const registerGuard = useCallback(state => {
    guards.current.add(state);
    return () => { guards.current.delete(state); };
  }, []);

  function canLeave() {
    const states = [...guards.current];
    if (states.some(state => state.saving)) {
      window.alert('Please finish saving before leaving this page.');
      return false;
    }
    return !states.some(state => state.dirty) || window.confirm('Leave this page and discard unsaved changes?');
  }

  function guardNavigation(event) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest?.('a[href]');
    if (!link || (link.target && link.target !== '_self') || link.hasAttribute('download')) return;
    const destination = new URL(link.href, window.location.href);
    if (destination.origin === window.location.origin && destination.pathname === window.location.pathname && destination.search === window.location.search) return;
    if (!canLeave()) {
      event.preventDefault();
      event.stopPropagation();
    }
  }

  function guardedLogout() {
    if (canLeave()) onLogout();
  }
  const activeItem = groups.flatMap(group => group.children.map(item => ({ ...item, group: group.title })))
    .filter(item => item.Component && matchPath({ path: item.path, end: false }, pathname))
    .sort((a, b) => b.path.length - a.path.length)[0];
  const dashboardActive = Boolean(matchPath({ path: '/admin', end: true }, pathname));
  const pageTitle = activeItem?.title || (dashboardActive ? 'Dashboard' : 'Administration');
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return window.localStorage.getItem('kps-admin-sidebar-collapsed') === 'true';
    }
    catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem('kps-admin-sidebar-collapsed', String(collapsed));
    }
    catch { /* The navigation remains usable when storage is disabled. */ }
  }, [collapsed]);
  const [mobile, setMobile] = useState(() => window.matchMedia('(max-width: 900px)').matches);
  const [drawer, setDrawer] = useState(false);
  const dialogRef = useRef(null);
  const toggleRef = useRef(null);

  useEffect(() => {
    const query = window.matchMedia('(max-width: 900px)');
    const update = () => {
      setMobile(query.matches);
      setDrawer(false);
    };
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (mobile && drawer && !dialog.open) dialog.showModal();
    else if ((!mobile || !drawer) && dialog.open) dialog.close();
  }, [mobile, drawer]);

  useEffect(() => {
    if (!mobile || !drawer) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [mobile, drawer]);

  function closeDrawer() {
    setDrawer(false);
    if (dialogRef.current?.open) dialogRef.current.close();
    if (mobile) toggleRef.current?.focus();
  }

  return (
    <div className={`adm-layout${collapsed && !mobile ? ' adm-layout--collapsed' : ''}`} onClickCapture={guardNavigation}>
      <a className="adm-layout-skip" href="#admin-main">Skip to main content</a>
      {!mobile && <AdminSidebar
        groups={groups}
        activeItem={activeItem}
        dashboardActive={dashboardActive}
        collapsed={collapsed}
        onExpand={() => setCollapsed(false)}
        onLogout={guardedLogout}
        signingOut={signingOut}
      />}
      <dialog
        ref={dialogRef}
        id="admin-mobile-navigation"
        className="adm-layout-drawer"
        aria-label="Admin navigation"
        onCancel={(event) => {
          event.preventDefault();
          closeDrawer();
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) closeDrawer();
        }}
      >
        {mobile && <AdminSidebar
          groups={groups}
          activeItem={activeItem}
          dashboardActive={dashboardActive}
          mobile
          onClose={closeDrawer}
          onLogout={guardedLogout}
          signingOut={signingOut}
        />}
      </dialog>
      <div className="adm-layout-workspace">
        <AdminTopbar
          pageTitle={pageTitle}
          admin={admin}
          onLogout={guardedLogout}
          signingOut={signingOut}
          groupTitle={activeItem?.group}
          toggleRef={toggleRef}
          mobile={mobile}
          expanded={mobile ? drawer : !collapsed}
          onToggle={() => mobile ? setDrawer(value => !value) : setCollapsed(value => !value)}
        />
        <main className="adm-layout-main" id="admin-main" tabIndex={-1}>
          {authError && <p className="adm-layout-auth-error" role="alert">
            {authError}
          </p>}
          <Outlet context={registerGuard} />
        </main>
        <footer className="adm-layout-footer">
          <span>{settings.branding.name} · Administration</span>
        </footer>
      </div>
    </div>
  );
}
