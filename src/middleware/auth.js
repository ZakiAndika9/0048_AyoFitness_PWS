import { query } from '../db/pool.js';
import { verifyToken } from '../utils/jwt.js';
import { fail } from '../utils/response.js';

async function getAccount(userId) {
  const result = await query('SELECT id, role, is_active, auth_version FROM users WHERE id = $1 LIMIT 1', [userId]);
  return result.rows[0];
}

export function createRequireAuth(loadAccount = getAccount) {
  return async function requireAuth(req, res, next) {
    const authorization = req.headers.authorization;
    if (!authorization?.startsWith('Bearer ')) {
      return fail(res, 401, 'Token akses tidak ditemukan atau formatnya tidak valid.');
    }

    const token = authorization.slice(7).trim();
    if (!token) return fail(res, 401, 'Token akses tidak ditemukan atau formatnya tidak valid.');

    let payload;
    try {
      payload = verifyToken(token);
      if (!payload.sub || !payload.role || !Number.isSafeInteger(payload.auth_version) || payload.auth_version < 0) {
        return fail(res, 401, 'Token akses tidak valid.');
      }
    } catch (_error) {
      return fail(res, 401, 'Token akses tidak valid atau sudah kedaluwarsa.');
    }

    try {
      const account = await loadAccount(payload.sub);
      if (!account || !account.is_active || account.auth_version !== payload.auth_version) {
        return fail(res, 401, 'Pengguna tidak ditemukan atau tidak aktif.');
      }
      req.user = { id: account.id, role: account.role };
    } catch (error) {
      return next(error);
    }
    return next();
  };
}

export const requireAuth = createRequireAuth();
