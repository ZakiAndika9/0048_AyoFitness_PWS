import * as service from '../services/dayPassService.js';
import { ok } from '../utils/response.js';

export async function create(req, res, next) {
  try {
    const data = await service.createDayPassPayment(req.body, req.user.id);
    return ok(res, data, 'Day pass berhasil dicatat.', 201);
  } catch (error) {
    return next(error);
  }
}
