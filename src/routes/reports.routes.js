import { Router } from 'express';
import { z } from 'zod';
import * as controller from '../controllers/reportsController.js';
import { requireAuth } from '../middleware/auth.js';
import { requireAdmin } from '../middleware/role.js';
import { validateQuery } from '../middleware/validate.js';
import { pagination, periodQuery } from './schemas.js';

const router = Router();
const metode = z.enum(['semua', 'cash', 'qris']).default('semua');
const revenueQuery = validateQuery(periodQuery({ metode }));
const membershipQuery = validateQuery(periodQuery({}));
const combinedQuery = validateQuery(periodQuery({
  ...pagination,
  jenis: z.enum(['semua', 'membership', 'pos']).default('semua'),
  metode
}));

router.get('/sales', requireAuth, requireAdmin, revenueQuery, controller.sales);
router.get('/membership', requireAuth, requireAdmin, membershipQuery, controller.membership);
router.get('/revenue/sales', requireAuth, requireAdmin, revenueQuery, controller.salesRevenue);
router.get('/revenue/membership', requireAuth, requireAdmin, revenueQuery, controller.membershipRevenue);
router.get('/revenue/combined', requireAuth, requireAdmin, combinedQuery, controller.combinedRevenue);
export default router;
