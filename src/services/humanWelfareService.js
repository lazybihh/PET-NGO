import { api } from './api';

export const getHumanWelfare = signal => api('/human-welfare', { signal, cache: 'no-cache' });
export const getAdminHumanWelfare = signal => api('/admin/human-welfare', { signal, cache: 'no-store' });

export function updateHumanWelfare(content, images = {}) {
  const form = new FormData();
  form.append('content', JSON.stringify(content));
  Object.entries(images).forEach(([slot, file]) => form.append(slot, file));
  return api('/admin/human-welfare', { method: 'PUT', body: form });
}
