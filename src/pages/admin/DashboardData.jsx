import { createContext, useContext, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { PawPrint, HeartPulse, House, Users, HandHeart, Package, Inbox, Dog, HandCoins } from 'lucide-react';
import { getInvolvementRequests } from '../../services/getInvolvedService';
import { getApplications } from '../../services/adoptionService';
import { getEnquiries } from '../../services/contactService';
import { getAdminDonations } from '../../services/donationService';

export const dashboardSources = [
  { title: 'Animal reports', shortTitle: 'Animal reports', Icon: PawPrint, path: '/admin/animal-reports', load: (params, signal) => getInvolvementRequests('report-animal', params, signal) },
  { title: 'Human rescue reports', shortTitle: 'Human rescue', Icon: HeartPulse, path: '/admin/human-rescue-reports', load: (params, signal) => getInvolvementRequests('report-human', params, signal) },
  { title: 'Adoption applications', shortTitle: 'Adoption', Icon: House, path: '/admin/adoption/applications', load: getApplications },
  { title: 'Rehoming requests', shortTitle: 'Rehoming', Icon: Dog, path: '/admin/rehoming-requests', load: (params, signal) => getInvolvementRequests('rehome-pet', params, signal) },
  { title: 'Assistance requests', shortTitle: 'Assistance', Icon: HandHeart, path: '/admin/assistance-requests', load: (params, signal) => getInvolvementRequests('request-help', params, signal) },
  { title: 'Volunteer applications', shortTitle: 'Volunteers', Icon: Users, path: '/admin/volunteer-applications', load: (params, signal) => getInvolvementRequests('volunteer', params, signal) },
  { title: 'Supply contributions', shortTitle: 'Supplies', Icon: Package, path: '/admin/supply-contributions', load: (params, signal) => getInvolvementRequests('donate-supplies', params, signal) },
  { title: 'Contact enquiries', shortTitle: 'Contact', Icon: Inbox, path: '/admin/contact', load: getEnquiries },
  { title: 'Donations', shortTitle: 'Donations', Icon: HandCoins, path: '/admin/donations', load: (params, signal) => getAdminDonations({ ...params, mode: 'active' }, signal) },
];

const DashboardContext = createContext(null);

export function useDashboardData() {
  return useContext(DashboardContext);
}

// Keep only record identifiers and statuses from the latest page of results.
function snapshot(result) {
  return Object.fromEntries(result.items.map(row => [row._id || row.reference, row.adminStatus || row.status]));
}

function unreadCount(path, result, seen) {
  if (!result) return 0;
  const payments = path === '/admin/donations';
  if (!seen && !payments) return result.counts?.new ?? 0;
  return result.items.filter(row => {
    if (row.adminStatus === 'order_unconfirmed') return false;
    if (!payments && row.status !== 'new') return false;
    return seen?.[row._id || row.reference] !== row.status;
  }).length;
}

export function DashboardDataProvider({ children, adminId }) {
  const { pathname } = useLocation();
  const seenKey = `kps-page-visits-${adminId}`;
  const [visits, setVisits] = useState(() => {
    try { return JSON.parse(window.localStorage.getItem(seenKey) || '{}') || {}; }
    catch { return {}; }
  });
  const [data, setData] = useState({});
  const [loading, setLoading] = useState(true);
  const [failures, setFailures] = useState([]);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [refreshTick, setRefreshTick] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let timer;
    async function load() {
      if (controller.signal.aborted) return;
      setLoading(true);
      try {
        const results = await Promise.allSettled(dashboardSources.map(source => source.load({ page: 1, limit: 8 }, controller.signal)));
        if (controller.signal.aborted) return;
        const updates = {};
        const failed = [];
        results.forEach((result, index) => {
          const path = dashboardSources[index].path;
          if (result.status === 'fulfilled') updates[path] = result.value;
          else failed.push(path);
        });
        setData(previous => ({ ...previous, ...updates }));
        setFailures(failed);
        if (Object.keys(updates).length) setLastUpdated(new Date());
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
          timer = window.setTimeout(load, 30000);
        }
      }
    }
    load();
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [refreshTick]);

  const current = pathname.replace(/\/$/, '');
  useEffect(() => {
    const dashboard = current === '/admin';
    const paths = dashboard ? Object.keys(data) : [current];
    const entries = paths.filter(path => data[path]).map(path => [
      dashboard ? 'dashboard:' + path : path, snapshot(data[path]),
    ]);
    if (!entries.length) return;
    setVisits(previous => ({ ...previous, ...Object.fromEntries(entries) }));
  }, [current, data]);

  useEffect(() => {
    try { window.localStorage.setItem(seenKey, JSON.stringify(visits)); }
    catch { /* Visits still work in memory when storage is blocked. */ }
  }, [seenKey, visits]);

  const notifications = {};
  let dashboardTotal = 0;
  const attention = {};
  for (const { path } of dashboardSources) {
    const result = data[path];
    const unread = current === path ? 0 : unreadCount(path, result, visits[path]);
    notifications[path] = unread;
    if (current !== '/admin' && unread) {
      dashboardTotal += Math.min(unread, unreadCount(path, result, visits['dashboard:' + path]));
    }
    if (path === '/admin/donations') {
      const updates = current === path ? 0 : (result?.items || []).filter(row =>
        !['pending', 'processing', 'order_unconfirmed'].includes(row.adminStatus || row.status) &&
        visits[path]?.[row._id || row.reference] !== row.status
      ).length;
      attention[path] = (result?.stats?.pending ?? 0) + updates;
    } else {
      attention[path] = result?.counts?.new ?? 0;
    }
  }
  const attentionTotal = Object.values(attention).reduce((sum, count) => sum + count, 0);
  return <DashboardContext.Provider value={{ data, loading, failures, lastUpdated, notifications, dashboardTotal, attention, attentionTotal, refresh: () => setRefreshTick(tick => tick + 1) }}>{children}</DashboardContext.Provider>;
}
