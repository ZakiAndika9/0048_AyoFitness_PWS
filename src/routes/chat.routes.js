import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { requireMember } from '../middleware/role.js';
import { createRateLimit } from '../middleware/rateLimit.js';
import { validateBody } from '../middleware/validate.js';
import { access, send } from '../controllers/chatController.js';

const message = z.string().trim().min(1).max(800);
const request = z.strictObject({
  message,
  history: z.array(z.strictObject({ question: message, answer: z.string().trim().min(1).max(2000) })).max(3).default([])
});
const limit = createRateLimit({ limit: 12, windowMs: 60000, keyFor: req => req.user.id });
const router = Router();
router.get('/access', requireAuth, requireMember, access);
router.post('/', requireAuth, requireMember, limit, validateBody(request), send);
export default router;
