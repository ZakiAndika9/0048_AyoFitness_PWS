import 'dotenv/config';
import pg from 'pg';
import { resetEmailConfigured, verifyResetEmailConnection } from '../src/services/emailService.js';

// Read-only readiness check. Never sends email or prints credentials/account data.
let failed = false;
function report(label, ready) {
  console.log(`${ready ? 'OK' : 'MISSING'}: ${label}`);
  if (!ready) failed = true;
}

for (const name of ['SMTP_HOST', 'SMTP_PORT', 'SMTP_SECURE', 'SMTP_USER', 'SMTP_PASS']) {
  report(name, Boolean(process.env[name]?.trim()));
}
report('RESET_FROM_EMAIL', Boolean(process.env.RESET_FROM_EMAIL?.trim()));
report('RESET_CODE_SECRET (minimal 32 karakter)', process.env.RESET_CODE_SECRET?.length >= 32);
report('Konfigurasi email reset', resetEmailConfigured());
const url = process.env.DATABASE_URL;
report('DATABASE_URL', Boolean(url));
if (url) {
  const pool = new pg.Pool({
    connectionString: url,
    connectionTimeoutMillis: 5000,
    query_timeout: 5000,
    ssl: (url.includes('localhost') || url.includes('127.0.0.1') || url.includes('sslmode=disable'))
      ? false : { rejectUnauthorized: false }
  });
  try {
    const { rows } = await pool.query(`
      SELECT table_name, column_name FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name IN ('users', 'password_resets', 'refresh_tokens')`);
    for (const [table, columns] of Object.entries({
      users: ['id', 'email', 'is_active', 'password_hash', 'auth_version', 'updated_at'],
      password_resets: ['user_id', 'code_hash', 'expires_at', 'requested_at', 'attempts', 'consumed_at'],
      refresh_tokens: ['user_id', 'revoked_at']
    })) {
      report(`Database ${table}`, columns.every(column => rows.some(row =>
        row.table_name === table && row.column_name === column)));
    }
  } catch (_) {
    report('Koneksi dan pembacaan skema database (periksa koneksi/izin)', false);
  } finally {
    await pool.end();
  }
}
if (process.argv.includes('--verify-smtp')) {
  try {
    await verifyResetEmailConnection();
    report('Koneksi TLS dan autentikasi Gmail SMTP (tanpa mengirim email)', true);
  } catch (error) {
    report(error.message, false);
  }
}
console.log('Penerimaan email belum diuji. Gunakan --verify-smtp untuk menguji koneksi dan autentikasi tanpa mengirim email.');
process.exitCode = failed ? 1 : 0;
