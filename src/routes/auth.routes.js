import { registrationSchema } from '../utils/registration.js';
import { Router } from 'express';
import { z } from 'zod';
import * as authController from '../controllers/authController.js';
import { requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { createPasswordResetRateLimit } from '../middleware/passwordResetRateLimit.js';

const router = Router();
const resetRateLimit = createPasswordResetRateLimit();

const loginSchema = z.object({
  email: z.string().trim().email('Format email tidak valid.').max(255, 'Email maksimal 255 karakter.'),
  password: z.string().min(1, 'Password wajib diisi.').max(72, 'Password maksimal 72 karakter.')
}).strict('Field tidak diizinkan pada login.');

const refreshTokenSchema = z.object({
  refreshToken: z.string().min(1, 'Refresh token wajib diisi.')
}).strict('Field tidak diizinkan.');

router.post('/register', validateBody(registrationSchema), authController.register);
router.post('/login', validateBody(loginSchema), authController.login);
router.post('/refresh', validateBody(refreshTokenSchema), authController.refresh);
router.post('/logout', validateBody(refreshTokenSchema), authController.logout);
router.get('/me', requireAuth, authController.me);
// Self-only profile update. Never accepts role, email, password or active state.
const profileSchema = z.object({
  name: z.string().trim().min(2).max(120),
  phone: z.union([z.literal(''), z.string().trim().min(8).max(30)])
}).strict('Field tidak diizinkan pada profil.');
router.put('/me', requireAuth, validateBody(profileSchema), authController.updateMe);

// Password reset endpoints
const forgotSchema = z.object({
  email: z.string().trim().email('Format email tidak valid.').max(255, 'Email maksimal 255 karakter.')
}).strict('Field tidak diizinkan pada permintaan reset password.');
const verifyCodeSchema = z.object({
  email: z.string().trim().email('Format email tidak valid.').max(255, 'Email maksimal 255 karakter.'),
  code: z.string().regex(/^\d{6}$/, 'Kode harus 6 digit.')
}).strict('Field tidak diizinkan pada verifikasi kode.');
const resetSchema = z.object({
  email: z.string().trim().email('Format email tidak valid.').max(255, 'Email maksimal 255 karakter.'),
  code: z.string().regex(/^\d{6}$/, 'Kode harus 6 digit.'),
  password: z.string().min(8, 'Password minimal 8 karakter.').max(72, 'Password maksimal 72 karakter.')
}).strict('Field tidak diizinkan pada reset password.');
router.post('/forgot-password', resetRateLimit, validateBody(forgotSchema), authController.forgotPassword);
router.post('/verify-reset-code', resetRateLimit, validateBody(verifyCodeSchema), authController.verifyResetCode);
router.post('/reset-password', resetRateLimit, validateBody(resetSchema), authController.resetPassword);

export default router;
