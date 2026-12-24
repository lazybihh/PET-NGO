import { useEffect, useState } from 'react';
import { api, imageUrl } from './api';

export const getMedia = (kind, signal) => api(`/media/${kind}`, { signal, cache: 'no-cache' });
export const getAdminMedia = (kind, signal) => api(`/admin/media/${kind}`, { signal, cache: 'no-store' });
export function updateMedia(kind, content, files = {}) {
  const form = new FormData();
  form.append('content', JSON.stringify(content));
  Object.entries(files).forEach(([slot, file]) => form.append(slot, file));
  return api(`/admin/media/${kind}`, { method: 'PUT', body: form });
}

export function mediaImage(kind, source, admin = false) {
  const prefix = `/uploads/media-${kind}/`;
  if (admin && source?.startsWith(prefix)) {
    const base = (import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:5000/api' : '/api')).replace(/\/$/, '');
    return `${base}/admin/media/${kind}/images/${encodeURIComponent(source.slice(prefix.length))}`;
  }
  return imageUrl(source);
}

// Replace only legacy story covers, retaining administrator-uploaded images.
function storyCover(kind, record) {
  if (kind !== 'stories') return record.coverImage;
  const replacements = {
    'a-place-to-call-home': ['/images/adoption-2.jpg', '/images/media/a-place-to-call-home.jpg'],
    'learning-to-trust': ['/images/adoption-3.jpg', '/images/media/learning-to-trust.jpg'],
    'new-beginnings': ['/images/adoption-4.jpg', '/images/media/new-beginnings.jpg'],
  };
  const pair = replacements[record.slug];
  return pair && record.coverImage === pair[0] ? pair[1] : record.coverImage;
}

const empty = { heading: '', intro: '', categories: [], records: [], metadata: null };
export function useMedia(kind) {
  const [state, setState] = useState({ data: empty, status: 'loading' });
  useEffect(() => {
    let controller;
    function load() {
      controller?.abort();
      controller = new AbortController();
      const signal = controller.signal;
      getMedia(kind, signal).then(data => {
        if (!signal.aborted) setState({ status: 'ready', data: {
          ...data,
          records: data.records.map(record => ({
            ...record,
            src: mediaImage(kind, record.src),
            coverImage: mediaImage(kind, storyCover(kind, record)),
            images: (record.images || []).map(photo => ({ ...photo, src: mediaImage(kind, photo.src) })),
          })),
        } });
      }).catch(() => { if (!signal.aborted) setState({ status: 'error', data: empty }); });
    }
    load();
    window.addEventListener('focus', load);
    return () => { controller?.abort(); window.removeEventListener('focus', load); };
  }, [kind]);
  return state;
}
