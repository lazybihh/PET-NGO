import { api } from './api';

export const getAnimalRescue = signal => api('/animal-rescue', { signal, cache: 'no-cache' });
export const getAdminAnimalRescue = signal => api('/admin/animal-rescue', { signal, cache: 'no-store' });

export function updateAnimalRescue(content, images = {}) {
  const form = new FormData();
  form.append('content', JSON.stringify(content));
  Object.entries(images).forEach(([slot, file]) => form.append(slot, file));
  return api('/admin/animal-rescue', { method: 'PUT', body: form });
}
