import { ok, fail } from '../utils/response.js';
import { currentPaidMembership } from '../db/paidMembership.js';
import { aiAvailable, answerQuestion } from '../services/chatService.js';

export async function access(req, res) {
  res.set('Cache-Control', 'private, no-store');
  const membership = await currentPaidMembership(req.user.id);
  return ok(res, { active: Boolean(membership), ai_available: Boolean(membership) && aiAvailable() });
}

export async function send(req, res) {
  res.set('Cache-Control', 'private, no-store');
  const membership = await currentPaidMembership(req.user.id);
  if (!membership) return fail(res, 403, 'Chat memerlukan membership aktif dengan pembayaran terkonfirmasi.');
  return ok(res, await answerQuestion(req.body, membership));
}
