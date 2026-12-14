import { fail } from '../utils/response.js';

export function requireMember(req, res, next) {
  if (req.user?.role !== 'member') return fail(res, 403, 'Fitur ini hanya untuk member.');
  return next();
}

export function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return fail(res, 403, 'Akses ditolak. Fitur ini hanya untuk admin.');
  }
  return next();
}
