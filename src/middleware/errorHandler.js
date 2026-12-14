import { ZodError } from 'zod';
import { fail } from '../utils/response.js';

export function errorHandler(error, _req, res, _next) {
  if (!error.status || error.status >= 500) {
    console.error('Kesalahan server:', error.message);
  }

  // Multer file upload validation errors
  if (error.name === 'MulterError') {
    const msg = error.code === 'LIMIT_FILE_SIZE'
      ? 'Ukuran file maksimal 2 MB.'
      : `Gagal mengunggah file: ${error.message}`;
    return fail(res, 400, msg);
  }

  if (error.code === 'STORAGE_UNAVAILABLE') {
    return fail(res, 503, 'Penyimpanan gambar produk tidak tersedia.');
  }
  // Only explicitly public reset-service errors may expose a safe 503 message.
  if (error.status === 503 && error.publicError === true) {
    return fail(res, 503, 'Layanan reset password tidak tersedia. Coba lagi nanti.');
  }

  if (error instanceof ZodError) {
    return fail(res, 400, 'Data permintaan tidak valid.', error.issues.map((issue) => ({
      field: issue.path.join('.') || 'body',
      message: issue.message
    })));
  }
  // Sequelize keeps PostgreSQL error metadata on the original driver error.
  const dbError = error.original ?? error;
  if (dbError.code === '23503') return fail(res, 409, 'Data masih digunakan atau referensi tidak ditemukan.');
  if (dbError.code === '23P01' && dbError.constraint === 'subscriptions_no_overlap') return fail(res, 409, 'Periode membership bertumpuk.');
  if (dbError.code === '23505' && dbError.constraint === 'attendance_one_check_in_per_day') {
    return fail(res, 409, 'Member ini sudah check-in hari ini.');
  }
  if (dbError.code === '23505') {
    const isEmailConflict = dbError.constraint === 'users_email_key';
    return fail(res, 409, isEmailConflict ? 'Alamat email sudah terdaftar.' : 'Data unik sudah digunakan.', [{
      field: isEmailConflict ? 'email' : 'data',
      message: isEmailConflict ? 'Alamat email sudah terdaftar.' : 'Nilai data harus unik.'
    }]);
  }
  if (error.status && Number.isInteger(error.status) && error.status >= 400 && error.status < 500) {
    return fail(res, error.status, error.message);
  }
  const detailMessage = process.env.NODE_ENV === 'production'
    ? 'Terjadi kesalahan pada server.'
    : `Terjadi kesalahan pada server: ${error.message}`;
  return fail(res, 500, detailMessage);
}
