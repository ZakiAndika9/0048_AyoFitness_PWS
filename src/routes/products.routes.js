import { Router } from 'express';
import { z } from 'zod';
import * as controller from '../controllers/productsController.js';
import { requireAuth } from '../middleware/auth.js';
import { requireAdmin } from '../middleware/role.js';
import { uploadProductImage } from '../middleware/upload.js';
import { validateBody, validateParams, validateQuery } from '../middleware/validate.js';
import { idParams, catalogQuery, updateSchemaOf, price, uuid } from './schemas.js';

const router = Router();
const id = validateParams(idParams);
const createSchema = z.strictObject({
  category_id: uuid,
  name: z.string().trim().min(1, 'Nama wajib diisi.').max(150),
  description: z.string().trim().max(2000).nullable().optional(),
  price,
  is_active: z.boolean().optional()
});
const updateSchema = updateSchemaOf(createSchema);
const listQuery = validateQuery(catalogQuery({ category_id: uuid.optional() }));

router.get('/', requireAuth, requireAdmin, listQuery, controller.list);
router.get('/:id', requireAuth, requireAdmin, id, controller.detail);
router.post('/', requireAuth, requireAdmin, validateBody(createSchema), controller.create);
router.put('/:id', requireAuth, requireAdmin, id, validateBody(updateSchema), controller.update);
router.delete('/:id', requireAuth, requireAdmin, id, controller.remove);
router.post('/:id/image', requireAuth, requireAdmin, id, uploadProductImage.single('image'), controller.uploadImage);
router.delete('/:id/image', requireAuth, requireAdmin, id, controller.removeImage);
export default router;
