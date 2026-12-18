import { useEffect, useState } from 'react';
import { api } from './api';

export const getHome = signal => api('/home', { signal, cache: 'no-cache' });
export const getAdminHome = signal => api('/admin/home', { signal, cache: 'no-store' });
export function saveHome(content, files) {
  const body = new FormData();
  body.append('content', JSON.stringify(content));
  Object.entries(files).forEach(([slot, file]) => body.append(slot, file));
  return api('/admin/home', { method: 'PUT', body });
}

export function selectHomeRecords(records, selection, limit, autoFilter = () => true) {
  if (selection.automatic) return records.filter(autoFilter).slice(0, limit);
  return selection.ids.map(id => records.find(record => record.id === id)).filter(Boolean).slice(0, limit);
}

export function useHome() {
  const [state, setState] = useState({ data: null, error: '' });
  useEffect(() => {
    const controller = new AbortController();
    getHome(controller.signal).then(data => {
      if (!controller.signal.aborted) setState({ data, error: '' });
    }).catch(error => {
      if (!controller.signal.aborted) setState({ data: null, error: error.message });
    });
    return () => controller.abort();
  }, []);
  return state;
}
