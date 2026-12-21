import crypto from 'node:crypto';
import { col, literal, where as matches, Op } from 'sequelize';
import { MembershipPayment, sequelize } from '../models/index.js';
import { findPage, transactionFilters, requiredRow } from '../db/orm.js';
import { pool } from '../db/pool.js';
import { validatePayment } from '../utils/payment.js';
import { membershipRevenueReport } from './reportService.js';

// Historical periods may have been cancelled before payment synchronization existed.
const effectiveStatus = literal(`CASE WHEN "subscription"."status" = 'cancelled'
  THEN 'cancelled' ELSE "MembershipPayment"."status"::text END`);
const paymentOptions = {
  attributes: {
    exclude: ['status'],
    include: [
      [effectiveStatus, 'status'],
      [col('member.full_name'), 'member_name'], [col('member.email'), 'member_email'],
      [col('plan.name'), 'plan_name'], [col('plan.duration_days'), 'plan_duration_days'],
      [col('recorder.full_name'), 'recorded_by_name']
    ]
  },
  include: ['member', 'plan', 'recorder', 'subscription'].map(association => ({
    association, required: true, attributes: []
  }))
};
const missing = 'Pembayaran membership tidak ditemukan.';

function error(message, status) { return Object.assign(new Error(message), { status }); }

export async function insertMembershipPayment(client, sub, method, recordedBy) {
  if (sub.price_snapshot == null || !Number.isFinite(Number(sub.price_snapshot)) || Number(sub.price_snapshot) <= 0) throw error('Paket membership tidak memiliki snapshot harga yang valid.', 400);
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = `MPY/${new Date().toISOString().slice(0, 10).replaceAll('-', '')}/${crypto.randomInt(0, 1000000).toString().padStart(6, '0')}`;
    const inserted = await client.query(`INSERT INTO membership_payments (subscription_id, plan_id, member_id, amount, payment_method, transaction_code, status, recorded_by)
      VALUES ($1, $2, $3, $4, $5, $6, 'confirmed', $7) ON CONFLICT (transaction_code) DO NOTHING RETURNING *`,
    [sub.id, sub.plan_id, sub.user_id, sub.price_snapshot, method, code, recordedBy]);
    if (inserted.rows[0]) return inserted.rows[0];
  }
  throw error('Gagal membuat kode transaksi unik. Coba lagi.', 409);
}

export async function createMembershipPayment(data, recordedBy) {
  validatePayment(data);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await client.query('SELECT id, user_id, plan_id, status, price_snapshot FROM subscriptions WHERE id = $1 FOR UPDATE', [data.subscription_id]);
    const sub = result.rows[0];
    if (!sub) throw error('Membership tidak ditemukan.', 404);
    if (sub.status !== 'active') throw error('Membership tidak aktif.', 409);
    if (sub.price_snapshot == null) throw error('Membership lama tidak memiliki snapshot harga. Pembayaran historis tidak dapat dibuat.', 409);
    const existing = await client.query("SELECT id FROM membership_payments WHERE subscription_id = $1", [sub.id]);
    if (existing.rows[0]) throw error('Pembayaran untuk membership ini sudah tercatat.', 409);
    const payment = await insertMembershipPayment(client, sub, data.payment_method, recordedBy);
    await client.query('COMMIT');
    return payment;
  } catch (err) { await client.query('ROLLBACK'); if (err.code === '23505') throw error('Pembayaran untuk membership ini sudah tercatat.', 409); throw err; } finally { client.release(); }
}

export function listMembershipPayments({ status, page = 1, limit = 20, ...filters }) {
  const where = transactionFilters(filters, 'created_at', [
    'transaction_code', '$member.full_name$', '$plan.name$'
  ]);
  if (status) where[Op.and] = [matches(effectiveStatus, status)];
  return findPage(MembershipPayment, { page, limit }, {
    ...paymentOptions, where, order: [['created_at', 'DESC'], ['id', 'DESC']]
  });
}

export async function getMembershipPayment(id) {
  return requiredRow(await MembershipPayment.findByPk(id, { ...paymentOptions, raw: true }), missing);
}

export function cancelMembershipPayment(id, reason) {
  return sequelize.transaction(async transaction => {
    const row = requiredRow(await MembershipPayment.findByPk(id, {
      transaction, lock: transaction.LOCK.UPDATE
    }), missing);
    if (row.status === 'cancelled') throw error('Pembayaran ini sudah dibatalkan.', 409);
    await row.update({
      status: 'cancelled', cancellation_reason: reason.trim(), cancelled_at: new Date()
    }, { transaction });
    return row.get({ plain: true });
  });
}

export async function getMembershipRevenue({ from, to, payment_method }) {
  return membershipRevenueReport({ from, to, metode: payment_method });
}
