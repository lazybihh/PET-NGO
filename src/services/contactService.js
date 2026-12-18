import { useCallback, useEffect, useState } from 'react';
import { api, apiBase, ApiError } from './api';

export const getContact = signal => api('/contact', { signal, cache: 'no-store' });
export const getAdminContact = signal => api('/admin/contact', { signal, cache: 'no-store' });
export const updateContact = content => api('/admin/contact', {
  method: 'PUT',
  body: {
    introduction: content.introduction,
    channels: content.channels,
    form: content.form,
    help: content.help,
    urgent: content.urgent,
    revision: content.revision,
  },
});
export const submitEnquiry = body => api('/contact/enquiries', { method: 'POST', body });

export const getEnquiries = (params, signal) => api(`/admin/contact/enquiries?${new URLSearchParams(params)}`, { signal, cache: 'no-store' });
export const getEnquiry = (id, signal) => api(`/admin/contact/enquiries/${encodeURIComponent(id)}`, { signal, cache: 'no-store' });
export const updateEnquiry = (id, body) => api(`/admin/contact/enquiries/${encodeURIComponent(id)}`, { method: 'PATCH', body });
export const deleteEnquiry = (id, revision) => api(`/admin/contact/enquiries/${encodeURIComponent(id)}`, { method: 'DELETE', body: { revision } });

export async function exportEnquiries(params) {
  let response;
  try {
    response = await fetch(`${apiBase}/admin/contact/enquiries/export?${new URLSearchParams(params)}`, {
      credentials: 'include',
      cache: 'no-store',
    });
  } catch {
    throw new ApiError('Unable to connect. Please try again.', 0);
  }
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new ApiError(data?.message || `Export failed (${response.status}).`, response.status);
  }
  const disposition = response.headers.get('content-disposition') || '';
  const filename = /filename="([^"]+)"/.exec(disposition)?.[1] || 'contact-enquiries.csv';
  return { blob: await response.blob(), filename };
}

export function useContact() {
  const [state, setState] = useState({ content: null, loading: true, error: '' });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setState({ content: null, loading: true, error: '' });
    getContact(controller.signal)
      .then(content => {
        if (!controller.signal.aborted) setState({ content, loading: false, error: '' });
      })
      .catch(error => {
        if (!controller.signal.aborted) setState({ content: null, loading: false, error: error.message });
      });
    return () => controller.abort();
  }, [attempt]);
  const retry = useCallback(() => setAttempt(value => value + 1), []);
  return { ...state, retry };
}
