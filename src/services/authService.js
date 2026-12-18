import { api } from './api';

export const login = (email, password) => api('/auth/login', { method: 'POST', body: { email, password } });
export const getAdminSession = (signal) => api('/auth/me', { signal, cache: 'no-store' });
export const logout = () => api('/auth/logout', { method: 'POST' });
export const getAdministrators = (signal) => api('/admin/administrators', { signal, cache: 'no-store' });
export const createAdministrator = (body) => api('/admin/administrators', { method: 'POST', body });
export const updateAdministrator = (id, body) => api(`/admin/administrators/${encodeURIComponent(id)}`, { method: 'PATCH', body });
export const deleteAdministrator = (id) => api(`/admin/administrators/${encodeURIComponent(id)}`, { method: 'DELETE' });
export const changeMyPassword = (body) => api('/admin/administrators/me/password', { method: 'POST', body });
