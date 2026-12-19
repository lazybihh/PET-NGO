import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile, unlink } from 'node:fs/promises';
import multer from 'multer';
import sharp from 'sharp';

export const uploadRoot = path.resolve(process.env.UPLOAD_DIR || fileURLToPath(new URL('../uploads/', import.meta.url)));
export const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 16, fields: 1, fieldSize: 128 * 1024, parts: 18 },
});

export const pdfUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 12, fields: 1, fieldSize: 512 * 1024, parts: 14 },
});

export function badRequest(message) {
  return Object.assign(new Error(message), { status: 400 });
}

export async function storeImage(file, module) {
  if (!['about', 'settings', 'animal-rescue', 'human-rescue', 'animal-feeding', 'human-welfare', 'adoption', 'media-activities', 'media-stories', 'media-gallery', 'home', 'get-involved', 'donation'].includes(module)) throw new Error('Invalid image module');
  let output;
  try {
    const pipeline = sharp(file.buffer, { limitInputPixels: 30_000_000, failOn: 'error' });
    const info = await pipeline.metadata();
    if (!['jpeg', 'png', 'webp'].includes(info.format) || (info.pages || 1) > 1) {
      throw new Error('Unsupported image');
    }
    // Decode and re-encode to strip embedded metadata, preserve the full image and reject malformed files.
    output = await pipeline.rotate().webp({ quality: 92 }).toBuffer();
  } catch {
    throw badRequest('Choose a valid, non-animated JPEG, PNG or WebP image (maximum 5 MB and 30 megapixels).');
  }
  const name = `${randomUUID()}.webp`;
  const folder = path.join(uploadRoot, module);
  await mkdir(folder, { recursive: true });
  await writeFile(path.join(folder, name), output, { flag: 'wx' });
  return `/uploads/${module}/${name}`;
}

export async function deleteImage(url, module) {
  if (!['about', 'settings', 'animal-rescue', 'human-rescue', 'animal-feeding', 'human-welfare', 'adoption', 'media-activities', 'media-stories', 'media-gallery', 'home', 'get-involved', 'donation'].includes(module)) throw new Error('Invalid image module');
  const prefix = `/uploads/${module}/`;
  const name = url?.startsWith(prefix) ? url.slice(prefix.length) : '';
  if (!/^[a-f0-9-]{36}\.webp$/.test(name)) return; // Never delete original static assets or any other module's files.
  try {
    await unlink(path.join(uploadRoot, module, name));
  } catch (error) {
    if (error.code !== 'ENOENT') console.warn('Image cleanup failed:', name, error.code);
  }
}

export const storeAboutImage = file => storeImage(file, 'about');
export const deleteAboutImage = url => deleteImage(url, 'about');

// Private submission photographs are stored outside public image folders and served only to administrators.
export const submissionPhotoUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 3, fields: 24, fieldSize: 32 * 1024, parts: 28 },
});

export const validSubmissionPhotoName = name => /^[a-f0-9-]{36}\.webp$/.test(name || '');

export async function storeSubmissionPhoto(file) {
  if (!file || !Buffer.isBuffer(file.buffer) || file.buffer.length === 0 || file.buffer.length > 5 * 1024 * 1024) {
    throw badRequest('Choose a JPG or PNG photograph up to 5 MB.');
  }
  let output;
  try {
    const pipeline = sharp(file.buffer, { limitInputPixels: 30_000_000, failOn: 'error' });
    const info = await pipeline.metadata();
    if (!['jpeg', 'png'].includes(info.format) || (info.pages || 1) > 1) throw new Error('Unsupported image');
    // Decode and re-encode to strip metadata and reject malformed or executable content.
    output = await pipeline.rotate().webp({ quality: 90 }).toBuffer();
  } catch {
    throw badRequest('Choose a valid, non-animated JPG or PNG photograph (maximum 5 MB and 30 megapixels).');
  }
  const name = `${randomUUID()}.webp`;
  const folder = path.join(uploadRoot, 'private-involvement');
  await mkdir(folder, { recursive: true, mode: 0o700 });
  await writeFile(path.join(folder, name), output, { flag: 'wx', mode: 0o600 });
  return name;
}

export async function deleteSubmissionPhoto(name) {
  if (!validSubmissionPhotoName(name)) return;
  try {
    await unlink(path.join(uploadRoot, 'private-involvement', name));
  } catch (error) {
    if (error.code !== 'ENOENT') console.warn('Private photograph cleanup failed:', error.code);
  }
}

export async function storePolicyPdf(file) {
  if (!file || !Buffer.isBuffer(file.buffer) || file.buffer.length === 0 || file.buffer.length > 10 * 1024 * 1024) {
    throw badRequest('Choose a PDF document up to 10 MB.');
  }
  if (file.buffer.subarray(0, 5).toString('latin1') !== '%PDF-') {
    throw badRequest('Only PDF documents are accepted.');
  }
  const name = `${randomUUID()}.pdf`;
  const folder = path.join(uploadRoot, 'policies');
  await mkdir(folder, { recursive: true });
  await writeFile(path.join(folder, name), file.buffer, { flag: 'wx' });
  return `/uploads/policies/${name}`;
}

export async function deletePolicyPdf(url) {
  const name = url?.startsWith('/uploads/policies/') ? url.slice('/uploads/policies/'.length) : '';
  if (!/^[a-f0-9-]{36}\.pdf$/.test(name)) return; // Never delete files outside the managed policies folder.
  try {
    await unlink(path.join(uploadRoot, 'policies', name));
  } catch (error) {
    if (error.code !== 'ENOENT') console.warn('Document cleanup failed:', name, error.code);
  }
}
