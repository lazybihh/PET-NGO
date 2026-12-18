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

export function badRequest(message) {
  return Object.assign(new Error(message), { status: 400 });
}

export async function storeImage(file, module) {
  if (!['about', 'settings', 'animal-rescue', 'animal-feeding', 'human-welfare', 'adoption', 'media-activities', 'media-stories', 'media-gallery'].includes(module)) throw new Error('Invalid image module');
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
  if (!['about', 'settings', 'animal-rescue', 'animal-feeding', 'human-welfare', 'adoption', 'media-activities', 'media-stories', 'media-gallery'].includes(module)) throw new Error('Invalid image module');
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
