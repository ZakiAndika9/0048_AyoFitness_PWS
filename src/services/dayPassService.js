import crypto from 'node:crypto';
import { pool, query } from '../db/pool.js';
import { validatePayment } from '../utils/payment.js';
import { PAID_ACTIVE_MEMBERSHIP } from '../db/paidMembership.js';

const AMOUNT = 25000;

function error(message, status) {
  const err = new Error(message);
  err.status = status;
  return err;
}

async function hasPaidActiveMembership(client, memberId) {
  const result = await client.query(
    `SELECT 1
     FROM subscriptions s
     JOIN membership_plans p ON p.id = s.plan_id
     WHERE s.user_id = $1 AND ${PAID_ACTIVE_MEMBERSHIP}
     LIMIT 1`,
    [memberId]
  );
  return Boolean(result.rows[0]);
}

export async function createDayPassPayment(data, recordedBy) {
  validatePayment(data);
  const { member_id: memberId, payment_method: paymentMethod } = data;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const user = await client.query(
      `SELECT id, role, is_active FROM users WHERE id = $1 AND role = 'member' FOR UPDATE`,
      [memberId]
    );
    if (!user.rows[0]) throw error('Member tidak ditemukan.', 404);
    if (!user.rows[0].is_active) throw error('Akun member tidak aktif.', 403);

    if (await hasPaidActiveMembership(client, memberId)) {
      throw error('Membership hari ini masih aktif. Day pass tidak tersedia.', 409);
    }

    const day = await client.query(`SELECT (now() AT TIME ZONE 'Asia/Jakarta')::date AS day`);
    const dayValue = day.rows[0].day;

    const existing = await client.query(
      `SELECT 1 FROM day_pass_payments WHERE member_id = $1 AND day = $2 AND status = 'confirmed' LIMIT 1`,
      [memberId, dayValue]
    );
    if (existing.rows[0]) {
      throw error('Day pass untuk hari ini sudah tercatat.', 409);
    }

    const code = `DPY/${new Date().toISOString().slice(0, 10).replaceAll('-', '')}/${crypto.randomInt(0, 1000000).toString().padStart(6, '0')}`;

    const inserted = await client.query(
      `INSERT INTO day_pass_payments
         (member_id, day, amount, payment_method, transaction_code, status, recorded_by)
       VALUES ($1, $2, $3, $4, $5, 'confirmed', $6)
       RETURNING id, member_id, day, amount, payment_method, transaction_code, status, recorded_by, created_at, updated_at`,
      [memberId, dayValue, AMOUNT, paymentMethod, code, recordedBy]
    );

    await client.query('COMMIT');
    return inserted.rows[0];
  } catch (caught) {
    await client.query('ROLLBACK');
    if (caught.code === '23505') throw error('Day pass untuk hari ini sudah tercatat.', 409);
    throw caught;
  } finally {
    client.release();
  }
}

export async function isDayPassConfirmedForToday(memberId) {
  const result = await query(
    `SELECT 1
     FROM day_pass_payments
     WHERE member_id = $1
       AND day = (now() AT TIME ZONE 'Asia/Jakarta')::date
       AND status = 'confirmed'
     LIMIT 1`,
    [memberId]
  );
  return Boolean(result.rows[0]);
}
