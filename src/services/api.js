// Local development uses port 5000; production should proxy /api and /uploads
// to the same backend over HTTPS. Set VITE_API_URL only when needed.
const base = (import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:5000/api' : '/api')).replace(/\/$/, '');
export const apiBase = base;

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export async function api(path, { body, headers, ...options } = {}) {
  const form = body instanceof FormData;
  let response;
  try {
    response = await fetch(`${base}${path}`, {
      ...options,
      credentials: 'include',
      headers: { ...(body && !form ? { 'Content-Type': 'application/json' } : {}), ...headers },
      body: body && !form ? JSON.stringify(body) : body,
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new ApiError('Unable to connect. Please try again.', 0);
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new ApiError(data?.message || `Request failed (${response.status}).`, response.status);
    error.fields = data?.errors || null;
    throw error;
  }
  if (!data) throw new ApiError('The server returned an unexpected response.', response.status);
  return data;
}

export function imageUrl(path, admin = false) {
  if (!path) return '';
  if (admin && path.startsWith('/uploads/about/')) {
    return `${base}/admin/about/images/${encodeURIComponent(path.split('/').pop())}`;
  }
  if (path.startsWith('/uploads/')) return `${new URL(base, window.location.origin).origin}${path}`;
  return path;
}
