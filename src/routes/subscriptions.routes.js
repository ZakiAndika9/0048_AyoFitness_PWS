import { Router } from 'express';
import { z } from 'zod';
import * as controller from '../controllers/subscriptionsController.js';
import { requireAuth } from '../middleware/auth.js';
import { requireAdmin } from '../middleware/role.js';
import { validateBody, validateParams, validateQuery } from '../middleware/validate.js';
import { uuid, idParams, search, date } from './schemas.js';

const router = Router();
const id = validateParams(idParams);
const listQuery = validateQuery(z.strictObject({
  ...search,
  status: z.enum(['active', 'expired', 'cancelled', 'inactive']).optional(),
  user_id: uuid.optional(),
  plan_id: uuid.optional()
}));

// The server calculates the end date from the selected plan.
const createSchema = z.strictObject({
  user_id: uuid,
  plan_id: uuid,
  start_date: date.optional(),
  status: z.literal('active').optional(),
  payment_method: z.enum(['cash', 'qris']),
  payment_confirmed: z.boolean().optional(),
  idempotency_key: uuid.optional(),
  expected_amount: z.number().finite().positive().optional()
}).refine(data => data.payment_method !== 'qris' || data.payment_confirmed === true, {
  message: 'Konfirmasi pembayaran QRIS wajib.', path: ['payment_confirmed']
});
const updateSchema = z.strictObject({
  start_date: date.optional(),
  end_date: date.optional(),
  status: z.enum(['active', 'expired', 'cancelled']).optional()
}).refine(data => Object.keys(data).length > 0, 'Minimal satu data harus diisi.')
  .refine(data => !data.start_date || !data.end_date || data.end_date >= data.start_date, {
    message: 'Tanggal berakhir tidak boleh sebelum tanggal mulai.', path: ['end_date']
  });

router.get('/me', requireAuth, controller.mine);
router.get('/', requireAuth, requireAdmin, listQuery, controller.list);
router.post('/', requireAuth, requireAdmin, validateBody(createSchema), controller.create);
router.get('/:id', requireAuth, id, controller.detail);
router.put('/:id', requireAuth, requireAdmin, id, validateBody(updateSchema), controller.update);
router.delete('/:id', requireAuth, requireAdmin, id, controller.remove);
export default router;
