import { Router } from 'express';
import { z } from 'zod';
import * as controller from '../controllers/dayPassController.js';
import { requireAuth } from '../middleware/auth.js';
import { requireAdmin } from '../middleware/role.js';
import { validateBody } from '../middleware/validate.js';
import { uuid } from './schemas.js';

const router = Router();

const createSchema = z.strictObject({
  member_id: uuid,
  payment_method: z.enum(['cash', 'qris']),
  payment_confirmed: z.boolean().optional()
}).refine(data => data.payment_method !== 'qris' || data.payment_confirmed === true, {
  message: 'Konfirmasi pembayaran QRIS wajib.', path: ['payment_confirmed']
});

router.post('/', requireAuth, requireAdmin, validateBody(createSchema), controller.create);

export default router;
