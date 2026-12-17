import { createHash } from 'node:crypto';
import Admin from '../models/Admin.js';

export const SESSION_COOKIE = 'kps_admin_session';
export const SESSION_MS = 8 * 60 * 60 * 1000;
export const cookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  path: '/api',
});
export const sessionHash = token => createHash('sha256').update(token).digest('hex');

export function readSession(req) {
  const token = (req.headers.cookie || '').split(';')
    .map(part => part.trim())
    .find(part => part.startsWith(`${SESSION_COOKIE}=`))
    ?.slice(SESSION_COOKIE.length + 1);
  return /^[a-f0-9]{64}$/.test(token || '') ? sessionHash(token) : null;
}

export async function requireAdmin(req, res, next) {
  const hash = readSession(req);
  if (!hash) return res.status(401).json({ message: 'Please sign in.' });
  const admin = await Admin.findOne({
    active: true,
    sessions: { $elemMatch: { hash, expiresAt: { $gt: new Date() } } },
  }).select('email role');
  if (!admin) return res.status(401).json({ message: 'Your session has expired. Please sign in.' });
  req.admin = admin;
  next();
}

export function requireTrustedOrigin(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  if (req.get('origin') !== process.env.CLIENT_ORIGIN) {
    return res.status(403).json({ message: 'Request origin is not allowed.' });
  }
  next();
}
