import 'dotenv/config';
import pg from 'pg';

const { Pool } = pg;
const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error('DATABASE_URL belum dikonfigurasi. Isi nilainya di backend/.env.');
}

export const pool = new Pool({
  connectionString: databaseUrl,
  options: "-c timezone=Asia/Jakarta",
  max: 1,
  idleTimeoutMillis: 10000,
  connectionTimeoutMillis: 30000,
  ssl: (databaseUrl.includes('localhost') || databaseUrl.includes('127.0.0.1') || databaseUrl.includes('sslmode=disable'))
    ? false
    : { rejectUnauthorized: false }
});

pool.on('error', (error) => {
  console.error('Koneksi PostgreSQL tidak terduga terputus:', error.message);
});

export async function query(text, params = []) {
  try {
    return await pool.query(text, params);
  } catch (error) {
    console.error('Query database gagal:', error.message);
    throw error;
  }
}
