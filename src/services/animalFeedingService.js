import { api } from './api';

export const getAnimalFeeding = signal => api('/animal-feeding', { signal, cache: 'no-cache' });
export const getAdminAnimalFeeding = signal => api('/admin/animal-feeding', { signal, cache: 'no-store' });

export function updateAnimalFeeding(content, images = {}) {
  const form = new FormData();
  form.append('content', JSON.stringify(content));
  Object.entries(images).forEach(([slot, file]) => form.append(slot, file));
  return api('/admin/animal-feeding', { method: 'PUT', body: form });
}
