import { api, apiBase } from './api';

export const getPolicy = (key, signal) => api(`/policies/${encodeURIComponent(key)}`, { signal, cache: 'no-store' });
export const getAdminPolicy = (key, signal) => api(`/admin/policies/${encodeURIComponent(key)}`, { signal, cache: 'no-store' });

export function savePolicy(key, content, revision, files = {}) {
  const entries = Object.entries(files).filter(([, file]) => file);
  if (entries.length) {
    const form = new FormData();
    form.append('content', JSON.stringify({ content, revision }));
    entries.forEach(([slot, file]) => form.append(slot, file));
    return api(`/admin/policies/${encodeURIComponent(key)}`, { method: 'PUT', body: form });
  }
  return api(`/admin/policies/${encodeURIComponent(key)}`, { method: 'PUT', body: { content, revision } });
}

export const publishPolicy = (key, revision) => api(`/admin/policies/${encodeURIComponent(key)}/publish`, { method: 'POST', body: { revision } });

export function policyDocumentUrl(url, admin = false) {
  if (!url) return '';
  if (admin && url.startsWith('/uploads/policies/')) {
    return `${apiBase}/admin/policies/transparency/documents/${encodeURIComponent(url.split('/').pop())}`;
  }
  if (url.startsWith('/uploads/')) return `${new URL(apiBase, window.location.origin).origin}${url}`;
  return url;
}

export const documentCategoryLabels = {
  registration: 'Registration document',
  'annual-report': 'Annual report',
  'financial-statement': 'Financial statement',
  other: 'Other',
};
