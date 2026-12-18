import { api, apiBase, ApiError } from './api';

export const getDonationPage = signal => api('/donation', { signal, cache: 'no-store' });
export const getDonationConfig = signal => api('/donation/config', { signal, cache: 'no-store' });
export const createDonationOrder = body => api('/donation/order', { method: 'POST', body });
export const completeDemoPayment = body => api('/donation/demo/complete', { method: 'POST', body });
export const verifyDonationPayment = body => api('/donation/verify', { method: 'POST', body });
export const getDonationStatus = (reference, accessToken, signal) => api(`/donation/status/${encodeURIComponent(reference)}`, { signal, headers: { 'X-Donation-Access': accessToken }, cache: 'no-store' });
export const getAdminDonationPage = signal => api('/admin/donation', { signal, cache: 'no-store' });
export const saveAdminDonationPage = body => api('/admin/donation', { method: 'PUT', body });
export const getAdminDonations = (params, signal) => api(`/admin/donations?${new URLSearchParams(params)}`, { signal, cache: 'no-store' });
export const getAdminDonation = (id, signal) => api(`/admin/donations/${encodeURIComponent(id)}`, { signal, cache: 'no-store' });
export const refundAdminDonation = (id, body) => api(`/admin/donations/${encodeURIComponent(id)}/refund`, { method: 'POST', body });
export const reconcileAdminDonation = id => api(`/admin/donations/${encodeURIComponent(id)}/reconcile`, { method: 'POST', body: {} });

export async function downloadDonationReceipt(reference, accessToken) {
  let response;
  try { response = await fetch(`${apiBase}/donation/receipt/${encodeURIComponent(reference)}`, { credentials: 'include', headers: { 'X-Donation-Access': accessToken }, cache: 'no-store' }); }
  catch { throw new ApiError('Unable to connect. Please try again.', 0); }
  if (!response.ok) { const data = await response.json().catch(() => null); throw new ApiError(data?.message || 'Receipt download failed.', response.status); }
  return response.blob();
}
export async function exportAdminDonations(params) {
  let response;
  try { response = await fetch(`${apiBase}/admin/donations/export?${new URLSearchParams(params)}`, { credentials: 'include', cache: 'no-store' }); }
  catch { throw new ApiError('Unable to connect. Please try again.', 0); }
  if (!response.ok) { const data = await response.json().catch(() => null); throw new ApiError(data?.message || 'Export failed.', response.status); }
  return response.blob();
}
export async function downloadAdminDonationReceipt(id) {
  let response;
  try { response = await fetch(`${apiBase}/admin/donations/${encodeURIComponent(id)}/receipt`, { credentials: 'include', cache: 'no-store' }); }
  catch { throw new ApiError('Unable to connect. Please try again.', 0); }
  if (!response.ok) { const data = await response.json().catch(() => null); throw new ApiError(data?.message || 'Receipt download failed.', response.status); }
  return response.blob();
}
