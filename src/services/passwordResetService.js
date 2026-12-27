import crypto from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { pool } from '../db/pool.js';
import { hashPassword } from '../utils/password.js';
import { resetEmailConfigured, createResetEmailSender } from './emailService.js';

export const FORGOT_MESSAGE = 'Jika akun terdaftar, instruksi reset password akan dikirim ke email Anda.';
const INVALID_MESSAGE = 'Kode reset tidak valid atau sudah kedaluwarsa.';
const unavailable = () => Object.assign(new Error('Layanan reset password tidak tersedia. Coba lagi nanti.'), { status: 503, publicError: true });
const invalid = () => Object.assign(new Error(INVALID_MESSAGE), { status: 400 });

// HMAC protects low-entropy codes against offline brute force after a DB-only leak.
export function hashResetCode(userId, code) {
  return crypto.createHmac('sha256', process.env.RESET_CODE_SECRET).update(`${userId}:${code}`).digest('hex');
}

export function createPasswordResetService({
  database = pool,
  configured = resetEmailConfigured,
  // Injection keeps service tests independent of real SMTP delivery.
  sender = createResetEmailSender(),
  pause = delay,
  hash = hashPassword
} = {}) {
  async function forgotPassword({ email }) {
    // Configuration failure is uniform, including unknown email; do not touch DB.
    if (!configured()) throw unavailable();
    const started = Date.now();
    let client;
    try {
      client = await database.connect();
      await client.query('BEGIN');
      // Same lock order as login/refresh/reset: users first, then session/reset rows.
      const account = await client.query('SELECT id FROM users WHERE email = $1 AND is_active = TRUE FOR UPDATE', [email.trim().toLowerCase()]);
      const user = account.rows[0];
      // Intentional account-existence disclosure for recovery UX; IP rate limit remains active.
      if (!user) throw Object.assign(new Error('Email belum terdaftar atau akun tidak aktif. Silakan daftar atau hubungi admin.'), {
        status: 404, code: 'RESET_ACCOUNT_UNAVAILABLE'
      });
      if (user) {
        const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
        const issued = await client.query(
          `INSERT INTO password_resets (user_id, code_hash, expires_at, requested_at)
           VALUES ($1, $2, now() + interval '15 minutes', now())
           ON CONFLICT (user_id) DO UPDATE SET code_hash = EXCLUDED.code_hash,
             expires_at = EXCLUDED.expires_at, requested_at = now(), attempts = 0, consumed_at = NULL
           WHERE password_resets.requested_at <= now() - interval '60 seconds'
           RETURNING user_id`, [user.id, hashResetCode(user.id, code)]);
        if (issued.rows.length) {
          // Keep lock until delivery attempt completes: concurrent resend cannot replace this code.
          // Provider failures never change public response or expose account existence.
          // Roll back failed delivery so previous code stays valid and retry is not
          // blocked by a cooldown for an email that was never accepted.
          await sender(email.trim().toLowerCase(), code);
        }
      }
      await client.query('COMMIT');
    } catch (error) {
      if (client) await client.query('ROLLBACK').catch(() => {});
      if (error.code === 'RESET_ACCOUNT_UNAVAILABLE') throw error;
      // Keep operational failures generic; never expose SMTP/database details.
    } finally {
      client?.release();
      // Minimum delay reduces variance but cannot cover all SMTP latency.
      await pause(Math.max(0, 1700 - (Date.now() - started)));
    }
  }

  async function resetPassword({ email, code, password }) {
    if (!configured()) throw unavailable();
    // Equal bcrypt work for unknown users and invalid/valid codes, outside row locks.
    const passwordHash = await hash(password);
    const client = await database.connect();
    let committed = false;
    try {
      await client.query('BEGIN');
      const account = await client.query('SELECT id FROM users WHERE email = $1 AND is_active = TRUE FOR UPDATE', [email.trim().toLowerCase()]);
      const user = account.rows[0];
      if (!user) throw invalid();
      const result = await client.query(
        `SELECT code_hash, attempts, consumed_at, expires_at > now() AS valid_time
         FROM password_resets WHERE user_id = $1 FOR UPDATE`, [user.id]);
      const reset = result.rows[0];
      if (!reset || reset.consumed_at || !reset.valid_time || reset.attempts >= 5) throw invalid();
      const expected = Buffer.from(reset.code_hash, 'hex');
      const supplied = Buffer.from(hashResetCode(user.id, code), 'hex');
      if (expected.length !== supplied.length || !crypto.timingSafeEqual(expected, supplied)) {
        await client.query('UPDATE password_resets SET attempts = attempts + 1 WHERE user_id = $1', [user.id]);
        await client.query('COMMIT');
        committed = true;
        throw invalid();
      }
      await client.query('UPDATE users SET password_hash = $1, auth_version = auth_version + 1, updated_at = now() WHERE id = $2', [passwordHash, user.id]);
      await client.query('UPDATE password_resets SET consumed_at = now(), attempts = attempts + 1 WHERE user_id = $1', [user.id]);
      await client.query('UPDATE refresh_tokens SET revoked_at = COALESCE(revoked_at, now()) WHERE user_id = $1', [user.id]);
      await client.query('COMMIT');
      committed = true;
    } catch (error) {
      if (!committed) await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
  async function verifyResetCode({ email, code }) {
    if (!configured()) throw unavailable();
    const client = await database.connect();
    let committed = false;
    try {
      await client.query('BEGIN');
      const account = await client.query('SELECT id FROM users WHERE email = $1 AND is_active = TRUE FOR UPDATE', [email.trim().toLowerCase()]);
      const user = account.rows[0];
      if (!user) throw invalid();
      const result = await client.query(
        `SELECT code_hash, attempts, consumed_at, expires_at > now() AS valid_time
         FROM password_resets WHERE user_id = $1 FOR UPDATE`, [user.id]);
      const reset = result.rows[0];
      if (!reset || reset.consumed_at || !reset.valid_time || reset.attempts >= 5) throw invalid();
      const expected = Buffer.from(reset.code_hash, 'hex');
      const supplied = Buffer.from(hashResetCode(user.id, code), 'hex');
      if (expected.length !== supplied.length || !crypto.timingSafeEqual(expected, supplied)) {
        await client.query('UPDATE password_resets SET attempts = attempts + 1 WHERE user_id = $1', [user.id]);
        await client.query('COMMIT');
        committed = true;
        throw invalid();
      }
      await client.query('COMMIT');
      committed = true;
      return { verified: true };
    } catch (error) {
      if (!committed) await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  return { forgotPassword, verifyResetCode, resetPassword };
}

export const { forgotPassword, verifyResetCode, resetPassword } = createPasswordResetService();