import { Router } from 'express';
import mongoose from 'mongoose';
import Admin, { hashPassword, verifyPassword } from '../models/Admin.js';
import { requireAdmin } from '../middleware/auth.js';

const router = Router();
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const serializeAdmin = doc => ({
  id: String(doc._id),
  email: doc.email,
  role: doc.role,
  active: doc.active,
  createdAt: doc.createdAt,
  updatedAt: doc.updatedAt,
});

function requireOwner(req, res, next) {
  if (req.admin?.role !== 'owner') {
    return res.status(403).json({ message: 'Only the account owner can manage administrators.' });
  }
  next();
}

router.use('/admin/administrators', requireAdmin, (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

router.get('/admin/administrators', async (req, res) => {
  const filter = req.admin.role === 'owner' ? {} : { _id: req.admin._id };
  const docs = await Admin.find(filter).sort({ role: -1, createdAt: -1 }).lean();
  res.json({
    currentAdminId: String(req.admin._id),
    role: req.admin.role,
    administrators: docs.map(serializeAdmin),
  });
});

router.post('/admin/administrators', requireOwner, async (req, res) => {
  const rawEmail = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!rawEmail || rawEmail.length > 254 || !emailPattern.test(rawEmail)) {
    return res.status(400).json({ message: 'Enter a valid email address.' });
  }
  if (password.length < 12 || password.length > 128) {
    return res.status(400).json({ message: 'Password must be between 12 and 128 characters.' });
  }

  try {
    const created = await Admin.create({
      email: rawEmail,
      passwordHash: await hashPassword(password),
      role: 'admin',
      active: true,
    });
    res.status(201).json({ administrator: serializeAdmin(created) });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: 'An administrator with this email already exists.' });
    }
    throw error;
  }
});

router.patch('/admin/administrators/:id', requireOwner, async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) {
    return res.status(400).json({ message: 'Invalid administrator ID.' });
  }

  const target = await Admin.findById(id);
  if (!target) {
    return res.status(404).json({ message: 'Administrator not found.' });
  }
  if (target.role === 'owner' || String(target._id) === String(req.admin._id)) {
    return res.status(400).json({ message: 'The owner account cannot be modified or disabled here.' });
  }

  const update = {};
  if (typeof req.body?.active === 'boolean') {
    update.active = req.body.active;
    if (!req.body.active) update.sessions = [];
  }

  if (typeof req.body?.password === 'string' && req.body.password.length > 0) {
    if (req.body.password.length < 12 || req.body.password.length > 128) {
      return res.status(400).json({ message: 'Password must be between 12 and 128 characters.' });
    }
    update.passwordHash = await hashPassword(req.body.password);
    update.sessions = [];
  }

  if (!Object.keys(update).length) {
    return res.status(400).json({ message: 'No valid updates provided.' });
  }

  const updated = await Admin.findByIdAndUpdate(id, { $set: update }, { new: true });
  res.json({ administrator: serializeAdmin(updated) });
});

router.delete('/admin/administrators/:id', requireOwner, async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) {
    return res.status(400).json({ message: 'Invalid administrator ID.' });
  }

  const target = await Admin.findById(id);
  if (!target) {
    return res.status(404).json({ message: 'Administrator not found.' });
  }
  if (target.role === 'owner' || String(target._id) === String(req.admin._id)) {
    return res.status(400).json({ message: 'The owner account cannot be deleted.' });
  }

  await Admin.deleteOne({ _id: target._id });
  res.json({ ok: true });
});

router.post('/admin/administrators/me/password', async (req, res) => {
  const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
  const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

  if (!currentPassword) {
    return res.status(400).json({ message: 'Enter your current password.' });
  }
  if (newPassword.length < 12 || newPassword.length > 128) {
    return res.status(400).json({ message: 'New password must be between 12 and 128 characters.' });
  }
  if (currentPassword === newPassword) {
    return res.status(400).json({ message: 'New password must be different from your current password.' });
  }

  const admin = await Admin.findById(req.admin._id).select('+passwordHash');
  if (!admin || !(await verifyPassword(currentPassword, admin.passwordHash))) {
    return res.status(401).json({ message: 'Current password is incorrect.' });
  }

  admin.passwordHash = await hashPassword(newPassword);
  await admin.save();
  res.json({ ok: true });
});

export default router;
