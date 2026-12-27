import 'dotenv/config';
import { storageConfig, checkStorage } from '../src/services/productStorage.js';
import { swaggerSpec } from '../src/config/swagger.js';

function check(ok, label) {
  console.log((ok ? 'OK    ' : 'GAGAL ') + label);
  if (!ok) process.exitCode = 1;
}

async function preflight() {
  const env = process.env;
  let supabase = false;
  try {
    const db = new URL(env.DATABASE_URL);
    supabase = ['postgres:', 'postgresql:'].includes(db.protocol) && /\.supabase\.(co|com)$/.test(db.hostname);
  } catch { /* Never print connection strings. */ }
  check(supabase, 'DATABASE_URL mengarah ke PostgreSQL Supabase');
  for (const name of ['JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET', 'RESET_CODE_SECRET']) {
    check(Boolean(env[name] && !env[name].startsWith('replace-')), name + ' sudah diisi');
  }
  check(new Set([env.JWT_ACCESS_SECRET, env.JWT_REFRESH_SECRET, env.RESET_CODE_SECRET]).size === 3,
    'Kunci JWT akses, refresh, dan reset berbeda');
  check(['SMTP_HOST', 'SMTP_PORT', 'SMTP_USER', 'SMTP_PASS', 'RESET_FROM_EMAIL'].every(key => env[key]),
    'Konfigurasi SMTP untuk reset password');
  try {
    const config = storageConfig({ ...env, VERCEL: '1' });
    check(Boolean(config), 'Konfigurasi Supabase Storage');
    if (process.argv.includes('--storage')) {
      await checkStorage(config);
      check(true, 'Bucket gambar publik dapat dibaca');
    }
  } catch {
    check(false, 'Periksa SUPABASE_URL, SUPABASE_SECRET_KEY, SUPABASE_STORAGE_BUCKET dan akses bucket');
  }
  console.log('Pemeriksaan konfigurasi ini tidak menguji koneksi database atau menulis data.');
}

async function verifyOnline(input) {
  const url = new URL(input);
  if (url.protocol !== 'https:' || url.username || url.password) {
    throw new Error('Gunakan URL HTTPS publik tanpa kredensial.');
  }
  async function get(path) {
    return fetch(new URL(path, url.origin), { signal: AbortSignal.timeout(15000), redirect: 'error' });
  }
  // Public requests only. Do not send local tokens or service credentials.
  const health = await get('/health');
  const payload = await health.json();
  check(health.ok && payload.success && payload.data?.orm === 'sequelize', 'Health check dan koneksi Sequelize');
  const spec = await (await get('/api-docs.json')).json();
  const ops = Object.entries(swaggerSpec.paths).flatMap(([path, methods]) =>
    Object.keys(methods).map(method => spec.paths?.[path]?.[method]?.operationId === methods[method].operationId)
  );
  check(ops.every(Boolean) && spec.components?.securitySchemes?.BearerAuth?.scheme === 'bearer',
    'OpenAPI memuat ' + ops.length + ' operasi lokal dan BearerAuth');
  const docs = await get('/api-docs/');
  check(docs.ok && (await docs.text()).includes('swagger-ui-bundle.js'), 'Swagger UI');
  for (const file of ['swagger-ui.css', 'swagger-ui-bundle.js', 'swagger-ui-init.js']) {
    const result = await get('/api-docs/' + file);
    check(result.ok && /css|javascript/.test(result.headers.get('content-type')), 'Swagger ' + file);
    await result.body?.cancel();
  }
  const protectedResponse = await get('/members');
  check(protectedResponse.status === 401 && (await protectedResponse.json()).success === false,
    'Akses member tanpa token ditolak');
}

try {
  const input = process.argv[2];
  if (!input || input === '--storage') await preflight();
  else await verifyOnline(input);
} catch (error) {
  check(false, 'Pemeriksaan tidak selesai. Periksa URL, koneksi, dan log deployment (' +
    (error.cause?.code || error.name) + ').');
}
