import { useEffect, useState } from 'react';
import { api, imageUrl } from './api';
export { selectHomeRecords, selectHomeAnimals, selectHomeGallery } from './homeSelection';

export const getHome = signal => api('/home', { signal, cache: 'no-store' });
export const getAdminHome = signal => api('/admin/home', { signal, cache: 'no-store' });
export function saveHome(content, files) {
  const body = new FormData();
  body.append('content', JSON.stringify(content));
  Object.entries(files).forEach(([slot, file]) => body.append(slot, file));
  return api('/admin/home', { method: 'PUT', body });
}

export function resolveHomeImage(file) {
  if (!file) return '';
  if (file.startsWith('/uploads/')) return imageUrl(file);
  if (file.startsWith('/images/') || /^https?:\/\//i.test(file)) return file;
  return `/images/home/${file}`;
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
