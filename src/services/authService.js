import { api } from './api';

export const login = (email, password) => api('/auth/login', { method: 'POST', body: { email, password } });
export const getAdminSession = (signal) => api('/auth/me', { signal, cache: 'no-store' });
export const logout = () => api('/auth/logout', { method: 'POST' });
