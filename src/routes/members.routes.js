import { Router } from 'express';
import { z } from 'zod';
import * as controller from '../controllers/membersController.js';
import { requireAuth } from '../middleware/auth.js';
import { requireAdmin } from '../middleware/role.js';
import { selfOrAdmin } from '../middleware/selfOrAdmin.js';
import { validateBody, validateParams, validateQuery } from '../middleware/validate.js';
import { idParams, catalogQuery } from './schemas.js';

const router = Router();
const id = validateParams(idParams);
const memberInput = {
  name: z.string().trim().min(2, 'Nama wajib diisi, minimal 2 karakter.').max(120, 'Nama maksimal 120 karakter.'),
  email: z.string().trim().email('Email tidak valid.').max(255, 'Email maksimal 255 karakter.'),
  password: z.string().min(8, 'Password minimal 8 karakter.').max(72, 'Password maksimal 72 karakter.'),
  phone: z.string().trim().min(8, 'Nomor telepon minimal 8 karakter.').max(30, 'Nomor telepon maksimal 30 karakter.').optional()
};
const createSchema = z.object({ ...memberInput, is_active: z.boolean().optional() }).strict('Field tidak diizinkan.');
const updateSchema = z.object({
  name: memberInput.name.optional(),
  phone: memberInput.phone,
  is_active: z.boolean('Status aktif harus bernilai true atau false.').optional()
}).strict('Field tidak diizinkan.').refine((data) => Object.keys(data).length > 0, 'Minimal satu data harus diisi.');
const listQuery = validateQuery(catalogQuery());

router.get('/', requireAuth, requireAdmin, listQuery, controller.list);
router.post('/', requireAuth, requireAdmin, validateBody(createSchema), controller.create);
router.post('/:id/qr/regenerate', requireAuth, requireAdmin, id, controller.regenerateQr);
router.delete('/:id/qr', requireAuth, requireAdmin, id, controller.revokeQr);
router.get('/:id', requireAuth, id, selfOrAdmin, controller.detail);
router.put('/:id', requireAuth, id, selfOrAdmin, validateBody(updateSchema), controller.update);
router.delete('/:id', requireAuth, requireAdmin, id, controller.remove);

export default router;
