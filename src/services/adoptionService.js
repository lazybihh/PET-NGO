import { useEffect, useState } from 'react';
import { api, imageUrl } from './api';

export const getAdoption = signal => api('/adoption', { signal, cache: 'no-store' });
export const getAnimals = (signal, featured = false) => api(`/animals${featured ? '?featured=true' : ''}`, { signal, cache: 'no-store' });
export const getAnimal = (slug, signal) => api(`/animals/${encodeURIComponent(slug)}`, { signal, cache: 'no-store' });
export const getAdminAdoption = signal => api('/admin/adoption', { signal, cache: 'no-store' });
export const getAdminAdoptionOptions = signal => api('/admin/adoption/options?templates=true', { signal, cache: 'no-store' });
export const saveAdminAdoptionOptions = body => api('/admin/adoption/options', { method: 'PUT', body });
export const getAdminAnimals = (params, signal) => api(`/admin/animals?${new URLSearchParams(params)}`, { signal, cache: 'no-store' });
export const getAdminAnimal = (id, signal) => api(`/admin/animals/${id}`, { signal, cache: 'no-store' });
export const archiveAnimal = (id, revision) => api(`/admin/animals/${id}`, { method: 'DELETE', body: { revision } });
export const submitApplication = body => api('/adoption/applications', { method: 'POST', body });
export const getApplications = (params, signal) => api(`/admin/adoption/applications?${new URLSearchParams(params)}`, { signal, cache: 'no-store' });
export const getApplication = (id, signal) => api(`/admin/adoption/applications/${id}`, { signal, cache: 'no-store' });
export const updateApplication = (id, body) => api(`/admin/adoption/applications/${id}`, { method: 'PATCH', body });

function multipart(content, files) {
  const form = new FormData();
  form.append('content', JSON.stringify(content));
  Object.entries(files).forEach(([key, file]) => { if (file) form.append(key, file); });
  return form;
}
export const updateAdoption = (content, files) => api('/admin/adoption', { method: 'PUT', body: multipart(content, files) });
export const saveAnimal = (id, content, files) => api(id ? `/admin/animals/${id}` : '/admin/animals', { method: id ? 'PUT' : 'POST', body: multipart(content, files) });
export function adoptionImage(url, admin = false) {
  if (admin && url?.startsWith('/uploads/adoption/')) {
    const base = (import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:5000/api' : '/api')).replace(/\/$/, '');
    return `${base}/admin/adoption/images/${encodeURIComponent(url.split('/').pop())}`;
  }
  return imageUrl(url);
}
export function useAnimals(featured = false) {
  const [state, setState] = useState({ items: [], loading: true, error: '' });
  useEffect(() => {
    const controller = new AbortController();
    getAnimals(controller.signal, featured).then(items => {
      if (!controller.signal.aborted) setState({ items, loading: false, error: '' });
    }).catch(error => {
      if (!controller.signal.aborted) setState({ items: [], loading: false, error: error.message });
    });
    return () => controller.abort();
  }, [featured]);
  return state;
}
