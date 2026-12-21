import { randomUUID } from 'node:crypto';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';

export const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');
const extensions = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };

function unavailable() {
  return Object.assign(new Error('Penyimpanan gambar produk tidak tersedia.'), {
    status: 503, code: 'STORAGE_UNAVAILABLE'
  });
}

export function storageConfig(env = process.env) {
  const url = env.SUPABASE_URL?.trim().replace(/\/+$/, '');
  const key = env.SUPABASE_SECRET_KEY?.trim() || env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const bucket = env.SUPABASE_STORAGE_BUCKET?.trim() || 'product-images';
  if (!url && !key && !env.VERCEL) return null;
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(url) || !key || !/^[a-z0-9_-]+$/i.test(bucket)) {
    throw unavailable();
  }
  return { url, key, bucket };
}

export function validateImage({ buffer, mimetype }) {
  const ext = extensions[mimetype];
  const valid = Buffer.isBuffer(buffer) && (
    (ext === '.jpg' && buffer.subarray(0, 3).equals(Buffer.from([255, 216, 255]))) ||
    (ext === '.png' && buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) ||
    (ext === '.webp' && buffer.toString('latin1', 0, 4) === 'RIFF' && buffer.toString('latin1', 8, 12) === 'WEBP')
  );
  if (!valid) {
    throw Object.assign(new Error('Isi berkas harus sesuai format JPG, PNG, atau WebP.'), { status: 400 });
  }
  return ext;
}

async function storageRequest(config, endpoint, method, body, contentType) {
  const headers = { apikey: config.key, 'Content-Type': contentType };
  if (!config.key.startsWith('sb_secret_')) headers.Authorization = 'Bearer ' + config.key;
  try {
    const response = await fetch(config.url + '/storage/v1/' + endpoint, {
      method, body, headers, redirect: 'error', signal: AbortSignal.timeout(10000)
    });
    if (!response.ok) throw unavailable();
    return await response.json();
  } catch {
    throw unavailable();
  }
}

export async function checkStorage(config = storageConfig()) {
  if (!config) throw unavailable();
  const bucket = await storageRequest(config, 'bucket/' + config.bucket, 'GET', undefined, 'application/json');
  if (bucket.public !== true) throw unavailable();
}

export async function saveImage(file) {
  const ext = validateImage(file);
  const filename = 'product-' + randomUUID() + ext;
  const config = storageConfig();
  if (!config) {
    await mkdir(UPLOADS_DIR, { recursive: true });
    await writeFile(path.join(UPLOADS_DIR, filename), file.buffer, { flag: 'wx' });
    return '/uploads/' + filename;
  }
  await checkStorage(config);
  const object = config.bucket + '/products/' + filename;
  await storageRequest(config, 'object/' + object, 'POST', file.buffer, file.mimetype);
  return config.url + '/storage/v1/object/public/' + object;
}

// Only remove generated product keys owned by this application.
export async function discardImage(location) {
  if (!location) return;
  const local = location.startsWith('/uploads/');
  const config = local ? null : storageConfig();
  if (!local && !config) return;
  const prefix = local ? '/uploads/' : config.url + '/storage/v1/object/public/' + config.bucket + '/products/';
  if (!location.startsWith(prefix)) return;
  const filename = location.slice(prefix.length);
  if (!/^product-[a-f0-9-]+\.(jpg|png|webp)$/i.test(filename)) return;
  if (local) {
    try { await unlink(path.join(UPLOADS_DIR, filename)); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
    return;
  }
  await storageRequest(config, 'object/' + config.bucket, 'DELETE',
    JSON.stringify({ prefixes: ['products/' + filename] }), 'application/json');
}

export async function cleanupImage(location) {
  try { await discardImage(location); }
  catch { console.warn('Pembersihan gambar produk tertunda:', location?.split('/').pop()); }
}
