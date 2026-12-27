import 'dotenv/config';
import { lookup } from 'node:dns/promises';

// Never print the connection string, server errors or account details.
const hints = {
  ENOTFOUND: 'Host tidak ditemukan. Periksa nama host. Untuk Supabase pada jaringan IPv4, gunakan Session pooler.',
  EAI_AGAIN: 'DNS sementara tidak tersedia.',
  EACCES: 'Akses jaringan ditolak. Periksa izin jaringan proses Node.js.',
  ETIMEDOUT: 'Koneksi ke server melewati batas waktu.',
  ECONNREFUSED: 'Koneksi ditolak. Periksa port dan status server.',
  '28P01': 'Autentikasi gagal. Periksa nama pengguna dan kata sandi database.'
};

async function check() {
  const url = new URL(process.env.DATABASE_URL);
  const records = await lookup(url.hostname, { all: true });
  const families = [...new Set(records.map(record => 'IPv' + record.family))];
  console.log('DNS berhasil melalui ' + families.join(', ') + '.');
  const { pool } = await import('../src/db/pool.js');
  const { sequelize } = await import('../src/config/database.js');
  try {
    await pool.query('SELECT 1');
    console.log('Koneksi pg berhasil.');
    await sequelize.authenticate();
    console.log('Koneksi Sequelize berhasil.');
  } finally {
    await Promise.all([pool.end(), sequelize.close()]);
  }
}

try {
  await check();
} catch (error) {
  const cause = error.original ?? error;
  const code = cause.code || cause.errors?.[0]?.code || 'CONFIG';
  console.error('Pemeriksaan gagal (' + code + '). ' + (hints[code] || 'Periksa DATABASE_URL dan status database.'));
  process.exitCode = 1;
}
