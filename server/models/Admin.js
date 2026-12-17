import mongoose from 'mongoose';
import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(scryptCallback);
const sessionSchema = new mongoose.Schema({
  hash: { type: String, required: true },
  expiresAt: { type: Date, required: true },
}, { _id: false });

const adminSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ['owner', 'admin'], default: 'admin' },
  active: { type: Boolean, default: true },
  sessions: { type: [sessionSchema], default: [], select: false },
}, { timestamps: true });

adminSchema.index({ 'sessions.hash': 1 });
const Admin = mongoose.model('Admin', adminSchema);

export async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const key = await scrypt(password, salt, 64);
  return `${salt}:${key.toString('hex')}`;
}

export async function verifyPassword(password, hash) {
  const [salt, stored] = String(hash).split(':');
  if (!salt || !/^[a-f0-9]{128}$/.test(stored || '')) return false;
  const key = await scrypt(password, salt, 64);
  return timingSafeEqual(key, Buffer.from(stored, 'hex'));
}

export async function initializeOwner() {
  await Admin.init();
  if (await Admin.exists({ role: 'owner' })) return;
  const email = process.env.OWNER_EMAIL?.trim().toLowerCase();
  const password = process.env.OWNER_PASSWORD;
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      !password || password.length < 12 || password.length > 128) {
    throw new Error('Set OWNER_EMAIL and a unique OWNER_PASSWORD (12–128 characters) to initialize the owner.');
  }
  await Admin.updateOne({ email }, {
    $setOnInsert: { email, passwordHash: await hashPassword(password), role: 'owner', active: true },
  }, { upsert: true, runValidators: true });
  if (!await Admin.exists({ role: 'owner' })) {
    throw new Error('Owner initialization failed: the configured email is already in use.');
  }
}

export default Admin;
