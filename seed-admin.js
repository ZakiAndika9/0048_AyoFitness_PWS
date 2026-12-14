import { pool } from './src/db/pool.js';
import { hashPassword } from './src/utils/password.js';

async function seed() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password || password.length < 12) throw new Error('Set ADMIN_EMAIL dan ADMIN_PASSWORD (minimal 12 karakter).');
  const passwordHash = await hashPassword(password);
  await pool.query(
    `INSERT INTO users (full_name, email, phone, password_hash, role, is_active)
     VALUES ($1, $2, $3, $4, 'admin', TRUE)
     ON CONFLICT (email) DO NOTHING`,
    [process.env.ADMIN_NAME || 'Admin AyoFitness', email, null, passwordHash]
  );
  console.log('Admin seed selesai.');
  await pool.end();
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
