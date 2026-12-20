import { Router } from 'express';
import { z } from 'zod';
import * as controller from '../controllers/plansController.js';
import { requireAuth } from '../middleware/auth.js';
import { requireAdmin } from '../middleware/role.js';
import { validateBody, validateParams, validateQuery } from '../middleware/validate.js';
import { idParams, catalogQuery, updateSchemaOf, price, positiveInteger } from './schemas.js';

const router = Router();
const id = validateParams(idParams);
const createSchema = z.strictObject({
  name: z.string().trim().min(1, 'Nama wajib diisi.').max(100),
  description: z.string().trim().max(1000).nullable().optional(),
  duration_days: positiveInteger,
  price: price.nullable().optional(),
  is_active: z.boolean().optional()
});
const updateSchema = updateSchemaOf(createSchema);
const listQuery = validateQuery(catalogQuery());

router.get('/', requireAuth, listQuery, controller.list);
router.get('/:id', requireAuth, id, controller.detail);
router.post('/', requireAuth, requireAdmin, validateBody(createSchema), controller.create);
router.put('/:id', requireAuth, requireAdmin, id, validateBody(updateSchema), controller.update);
router.delete('/:id', requireAuth, requireAdmin, id, controller.remove);

export default router;
