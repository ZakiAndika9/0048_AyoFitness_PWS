import { Router } from 'express';
import { z } from 'zod';
import * as controller from '../controllers/salesController.js';
import { requireAuth } from '../middleware/auth.js';
import { requireAdmin } from '../middleware/role.js';
import { validateBody, validateParams, validateQuery } from '../middleware/validate.js';
import { uuid, idParams, transactionQuery, positiveInteger } from './schemas.js';

const router = Router();
const id = validateParams(idParams);
const listQuery = validateQuery(transactionQuery());
const createSchema = z.strictObject({
  member_id: uuid.nullable().optional(),
  items: z.array(z.strictObject({
    product_id: uuid,
    quantity: positiveInteger
  })).min(1, 'Minimal satu item wajib diisi.'),
  payment_method: z.enum(['cash', 'qris']).default('cash'),
  payment_confirmed: z.boolean().optional(),
  idempotency_key: uuid.optional(),
  expected_amount: z.number().finite().nonnegative().optional()
}).refine(data => data.payment_method !== 'qris' || data.payment_confirmed === true, {
  message: 'Konfirmasi pembayaran QRIS wajib.', path: ['payment_confirmed']
});
const cancelSchema = z.strictObject({
  reason: z.string().trim().min(1, 'Alasan pembatalan wajib diisi.').max(500)
});

router.get('/', requireAuth, requireAdmin, listQuery, controller.list);
router.post('/', requireAuth, requireAdmin, validateBody(createSchema), controller.create);
router.get('/:id', requireAuth, requireAdmin, id, controller.detail);
router.post('/:id/cancel', requireAuth, requireAdmin, id, validateBody(cancelSchema), controller.cancel);
export default router;
