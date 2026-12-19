import { api } from './api';

export const getHumanRescue = signal => api('/human-rescue', { signal, cache: 'no-cache' });
export const getAdminHumanRescue = signal => api('/admin/human-rescue', { signal, cache: 'no-store' });

export function updateHumanRescue(content, images = {}) {
  const form = new FormData();
  form.append('content', JSON.stringify(content));
  Object.entries(images).forEach(([slot, file]) => form.append(slot, file));
  return api('/admin/human-rescue', { method: 'PUT', body: form });
}
