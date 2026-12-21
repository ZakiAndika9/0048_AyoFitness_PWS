import { Router } from 'express';
import { z } from 'zod';
import * as controller from '../controllers/attendanceController.js';
import { requireAuth } from '../middleware/auth.js';
import { requireAdmin } from '../middleware/role.js';
import { validateBody, validateParams, validateQuery } from '../middleware/validate.js';
import { uuid, idParams, date, search, periodQuery } from './schemas.js';

const router = Router();
const id = validateParams(idParams);
const checkInSchema = z.strictObject({
  token_value: z.string().length(32, 'Token QR tidak valid.')
});
const correctionSchema = z.strictObject({
  check_in_at: z.string().datetime('check_in_at harus format ISO datetime.').optional(),
  status: z.enum(['present', 'corrected']).optional()
}).refine(data => Object.keys(data).length > 0, 'Minimal satu data koreksi harus diisi.');
const listQuery = validateQuery(periodQuery({ ...search, user_id: uuid.optional(), date: date.optional() }));
const memberQuery = validateQuery(z.strictObject(search));

router.post('/check-in', requireAuth, requireAdmin, validateBody(checkInSchema), controller.checkIn);
router.post('/check-in/manual', requireAuth, requireAdmin, validateBody(z.object({ member_id: uuid }).strict('Field tidak diizinkan.')), controller.manualCheckIn);
router.get('/check-in/members', requireAuth, requireAdmin, memberQuery, controller.checkInMembers);
router.get('/', requireAuth, listQuery, controller.list);
router.get('/:id', requireAuth, id, controller.detail);
router.put('/:id', requireAuth, requireAdmin, id, validateBody(correctionSchema), controller.correct);
router.delete('/:id', requireAuth, requireAdmin, id, controller.remove);
export default router;
