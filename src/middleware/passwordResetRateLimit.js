import { createRateLimit } from './rateLimit.js';

// Per-process IP protection; DB resend cooldown remains authoritative across workers.
// Do not enable Express trust proxy unless only a trusted proxy can reach this server.
export function createPasswordResetRateLimit({ limit = 10, windowMs = 15 * 60 * 1000, now = Date.now } = {}) {
  return createRateLimit({ limit, windowMs, now, keyFor: req => req.ip || req.socket?.remoteAddress || 'unknown' });
}
