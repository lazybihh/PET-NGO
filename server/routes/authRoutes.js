import { Router } from 'express';
import { randomBytes } from 'node:crypto';
import { rateLimit } from 'express-rate-limit';
import Admin, { hashPassword, verifyPassword } from '../models/Admin.js';
import { requireAdmin, readSession, sessionHash, SESSION_COOKIE, SESSION_MS, cookieOptions } from '../middleware/auth.js';

const router = Router();
const dummyHash = await hashPassword(randomBytes(32).toString('hex'));
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many sign-in attempts. Try again later.' },
});
const publicAdmin = admin => ({ id: String(admin._id), email: admin.email, role: admin.role });
router.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

router.post('/login', loginLimiter, async (req, res) => {
  const { email, password } = req.body || {};
  if (typeof email !== 'string' || email.length > 254 ||
      typeof password !== 'string' || password.length > 128 || !password) {
    return res.status(400).json({ message: 'Enter a valid email and password.' });
  }
  const admin = await Admin.findOne({ email: email.trim().toLowerCase(), active: true }).select('+passwordHash');
  const valid = await verifyPassword(password, admin?.passwordHash || dummyHash);
  if (!admin || !valid) return res.status(401).json({ message: 'Incorrect email or password.' });
  const token = randomBytes(32).toString('hex');
  const oldHash = readSession(req);
  const expiresAt = new Date(Date.now() + SESSION_MS);
  await Admin.updateOne({ _id: admin._id }, {
    $pull: { sessions: { $or: [{ expiresAt: { $lte: new Date() } }, { hash: oldHash }] } },
  });
  await Admin.updateOne({ _id: admin._id, active: true }, {
    $push: { sessions: { $each: [{ hash: sessionHash(token), expiresAt }], $slice: -5 } },
  });
  res.cookie(SESSION_COOKIE, token, { ...cookieOptions(), maxAge: SESSION_MS });
  res.json({ admin: publicAdmin(admin) });
});

router.get('/me', requireAdmin, (req, res) => res.json({ admin: publicAdmin(req.admin) }));
router.post('/logout', async (req, res) => {
  const hash = readSession(req);
  if (hash) await Admin.updateOne({ 'sessions.hash': hash }, { $pull: { sessions: { hash } } });
  res.clearCookie(SESSION_COOKIE, cookieOptions());
  res.json({ message: 'Signed out.' });
});

export default router;
