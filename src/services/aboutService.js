import { api } from './api';

export const getAbout = signal => api('/about', { signal, cache: 'no-cache' });
export const getAdminAbout = signal => api('/admin/about', { signal, cache: 'no-store' });

export function updateAbout(content, images = {}) {
  const form = new FormData();
  form.append('content', JSON.stringify(content));
  Object.entries(images).forEach(([slot, file]) => form.append(slot, file));
  return api('/admin/about', { method: 'PUT', body: form });
}
