import { useCallback, useEffect, useState } from 'react';
import { api, apiBase, ApiError } from './api';

export const getInvolvedTypes = {
  'rehome-pet': { key: 'rehome-pet', label: 'Rehome Your Pet', pagePath: '/rehome-pet', editorTitle: 'Rehome Your Pet', listTitle: 'Rehoming Requests', dashboardPath: '/admin/rehoming-requests', requestName: 'rehoming request', requestPlural: 'rehoming requests' },
  volunteer: {
    key: 'volunteer', label: 'Volunteer', pagePath: '/volunteer',
    editorTitle: 'Volunteer', listTitle: 'Volunteer Applications',
    dashboardPath: '/admin/volunteer-applications', requestName: 'volunteer application', requestPlural: 'volunteer applications',
  },
  'report-animal': {
    key: 'report-animal', label: 'Report an Animal', pagePath: '/report-animal',
    editorTitle: 'Report an Animal', listTitle: 'Animal Reports',
    dashboardPath: '/admin/animal-reports', requestName: 'animal report', requestPlural: 'animal reports',
  },
  'report-human': { key: 'report-human', label: 'Report Human Rescue', pagePath: '/report-human', editorTitle: 'Report Human Rescue', listTitle: 'Human Rescue Reports', dashboardPath: '/admin/human-rescue-reports', requestName: 'human rescue report', requestPlural: 'human rescue reports' },
  'request-help': {
    key: 'request-help', label: 'Request Help', pagePath: '/request-help',
    editorTitle: 'Request Help', listTitle: 'Assistance Requests',
    dashboardPath: '/admin/assistance-requests', requestName: 'assistance request', requestPlural: 'assistance requests',
  },
  'donate-supplies': {
    key: 'donate-supplies', label: 'Donate Supplies', pagePath: '/donate-supplies',
    editorTitle: 'Donate Supplies', listTitle: 'Supply Contributions',
    dashboardPath: '/admin/supply-contributions', requestName: 'supply contribution', requestPlural: 'supply contributions',
  },
};

export const getGetInvolved = (type, signal) => api(`/get-involved/${type}`, { signal, cache: 'no-cache' });
export const getAdminGetInvolved = (type, signal) => api(`/admin/get-involved/${type}`, { signal, cache: 'no-store' });

export function updateGetInvolved(type, content, files = {}) {
  const form = new FormData();
  const payload = {
    banner: content.banner,
    introduction: content.introduction,
    form: content.form,
    additional: content.additional,
    revision: content.revision,
  };
  form.append('content', JSON.stringify(payload));
  if (files.banner) form.append('banner', files.banner);
  if (files.intro) form.append('intro', files.intro);
  return api(`/admin/get-involved/${type}`, { method: 'PUT', body: form });
}

export function submitInvolvement(type, body, photo = null) {
  const photos = Array.isArray(photo) ? photo : photo ? [photo] : [];
  if (photos.length) {
    const form = new FormData();
    Object.entries(body).forEach(([key, value]) => {
      if (value === undefined || value === null) return;
      if (typeof value === 'boolean') form.append(key, value ? 'true' : 'false');
      else if (typeof value === 'object') form.append(key, JSON.stringify(value));
      else form.append(key, String(value));
    });
    photos.forEach(file => form.append('photo', file));
    return api(`/get-involved/${type}/requests`, { method: 'POST', body: form });
  }
  return api(`/get-involved/${type}/requests`, { method: 'POST', body });
}

export const getInvolvementRequests = (type, params, signal) => api(`/admin/get-involved/${type}/requests?${new URLSearchParams(params)}`, { signal, cache: 'no-store' });
export const getInvolvementRequest = (type, id, signal) => api(`/admin/get-involved/${type}/requests/${encodeURIComponent(id)}`, { signal, cache: 'no-store' });
export const updateInvolvementRequest = (type, id, body) => api(`/admin/get-involved/${type}/requests/${encodeURIComponent(id)}`, { method: 'PATCH', body });
export const deleteInvolvementRequest = (type, id, revision) => api(`/admin/get-involved/${type}/requests/${encodeURIComponent(id)}`, { method: 'DELETE', body: { revision } });
export const involvementPhotoUrl = filename => `${apiBase}/admin/get-involved/photos/${encodeURIComponent(filename)}`;

export async function exportInvolvementRequests(type, params) {
  let response;
  try {
    response = await fetch(`${apiBase}/admin/get-involved/${type}/requests/export?${new URLSearchParams(params)}`, {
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
  const filename = /filename="([^"]+)"/.exec(disposition)?.[1] || `${type}.csv`;
  return { blob: await response.blob(), filename };
}

export function useGetInvolved(type) {
  const [state, setState] = useState({ content: null, loading: true, error: '' });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setState({ content: null, loading: true, error: '' });
    getGetInvolved(type, controller.signal)
      .then(content => {
        if (!controller.signal.aborted) setState({ content, loading: false, error: '' });
      })
      .catch(error => {
        if (!controller.signal.aborted) setState({ content: null, loading: false, error: error.message });
      });
    return () => controller.abort();
  }, [type, attempt]);
  const retry = useCallback(() => setAttempt(value => value + 1), []);
  return { ...state, retry };
}

export const createRehomeAdoptionDraft = (id, body) => api(`/admin/get-involved/rehome-pet/requests/${encodeURIComponent(id)}/adoption-draft`, { method: "POST", body });
