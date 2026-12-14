import { fail } from '../utils/response.js';

export function selfOrAdmin(req, res, next) {
  if (req.user?.role === 'admin' || req.user?.id === req.params.id) {
    return next();
  }
  return fail(res, 403, 'Anda tidak berhak mengakses data member ini.');
}
