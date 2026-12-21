import { Router } from 'express';
import { z } from 'zod';
import * as controller from '../controllers/membershipPaymentController.js';
import { requireAuth } from '../middleware/auth.js';
import { requireAdmin } from '../middleware/role.js';
import { validateBody, validateParams, validateQuery } from '../middleware/validate.js';
import { idParams, periodQuery, transactionQuery } from './schemas.js';

const router = Router();
const id = validateParams(idParams);
const createSchema = z.object({
  subscription_id: z.string().uuid('ID membership tidak valid.'),
  payment_method: z.enum(['cash', 'qris']),
  payment_confirmed: z.boolean().optional()
}).strict().refine((data) => data.payment_method !== 'qris' || data.payment_confirmed === true, { message: 'Konfirmasi pembayaran QRIS wajib.', path: ['payment_confirmed'] });

const cancelSchema = z.object({
  reason: z.string().trim().min(1, 'Alasan pembatalan wajib diisi.')
}).strict();

const querySchema = transactionQuery(100);
const revenueQuery = periodQuery({ payment_method: z.enum(['cash', 'qris']).optional() });

router.post('/', requireAuth, requireAdmin, validateBody(createSchema), controller.create);
router.get('/', requireAuth, requireAdmin, validateQuery(querySchema), controller.list);
router.get('/revenue', requireAuth, requireAdmin, validateQuery(revenueQuery), controller.revenue);
router.get('/:id', requireAuth, requireAdmin, id, controller.detail);
router.delete('/:id', requireAuth, requireAdmin, id, validateBody(cancelSchema), controller.cancel);

export default router;
