import { Op, col, literal, where } from 'sequelize';
import { Subscription } from '../models/index.js';
import { findPage } from '../db/orm.js';
import { pool } from '../db/pool.js';
import { insertMembershipPayment } from './membershipPaymentService.js';
import { validatePayment } from '../utils/payment.js';

// CRUDS-3 Data Membership
// Satu definisi status efektif agar filter dan tampilan tidak pernah berbeda.
const effectiveStatusSql = alias => `CASE
  WHEN ${alias}.status = 'cancelled' THEN 'cancelled'
  WHEN ${alias}.status = 'expired' THEN 'expired'
  WHEN CURRENT_DATE > ${alias}.end_date THEN 'expired'
  WHEN CURRENT_DATE < ${alias}.start_date THEN 'inactive'
  ELSE 'active'
END`;

const SELECT_SUBSCRIPTION = `
  SELECT s.id, s.user_id, s.plan_id,
         to_char(s.start_date, 'YYYY-MM-DD') AS start_date,
         to_char(s.end_date, 'YYYY-MM-DD') AS end_date,
         s.status, s.price_snapshot, s.created_by, s.created_at, s.updated_at,
         u.member_code, u.full_name AS member_name, u.email AS member_email, p.name AS plan_name,
         p.duration_days AS plan_duration_days,
         creator.full_name AS created_by_name,
         ${effectiveStatusSql('s')} AS effective_status
  FROM subscriptions s
  JOIN users u ON u.id = s.user_id
  JOIN membership_plans p ON p.id = s.plan_id
  JOIN users creator ON creator.id = s.created_by`;

function notFound() { const error = new Error('Data membership tidak ditemukan.'); error.status = 404; return error; }

// Reuse the transaction's status formula with Sequelize's quoted table alias.
const effectiveStatus = literal(effectiveStatusSql('"Subscription"'));
const subscriptionOptions = {
  attributes: [
    'id', 'user_id', 'plan_id', 'start_date', 'end_date', 'status', 'price_snapshot', 'created_by', 'created_at', 'updated_at',
    [col('member.member_code'), 'member_code'], [col('member.full_name'), 'member_name'],
    [col('member.email'), 'member_email'], [col('plan.name'), 'plan_name'],
    [col('plan.duration_days'), 'plan_duration_days'], [col('creator.full_name'), 'created_by_name'],
    [effectiveStatus, 'effective_status']
  ],
  include: ['member', 'plan', 'creator'].map(association => ({ association, required: true, attributes: [] })),
  order: [['created_at', 'DESC'], ['id', 'ASC']]
};

export function listSubscriptions(filters) {
  const { q, status, user_id, plan_id } = filters;
  const criteria = {};
  if (user_id) criteria.user_id = user_id;
  if (plan_id) criteria.plan_id = plan_id;
  if (status) criteria[Op.and] = [where(effectiveStatus, status)];
  if (q) {
    const match = { [Op.iLike]: `%${q}%` };
    criteria[Op.or] = [
      { '$member.full_name$': match }, { '$plan.name$': match }, where(effectiveStatus, match)
    ];
  }
  return findPage(Subscription, filters, { ...subscriptionOptions, where: criteria });
}

export function listMySubscriptions(userId) {
  // Older periods can lack a snapshot. Only the matching confirmed payment
  // can supply a historical amount, never the current membership plan price.
  const legacyAmount = literal(`CASE WHEN "Subscription".price_snapshot IS NULL THEN (
    SELECT mp.amount FROM membership_payments mp
    WHERE mp.subscription_id = "Subscription".id AND mp.member_id = "Subscription".user_id
      AND mp.plan_id = "Subscription".plan_id AND mp.status = 'confirmed'
  ) END`);
  return Subscription.findAll({
    ...subscriptionOptions,
    attributes: [...subscriptionOptions.attributes, [legacyAmount, 'legacy_payment_amount']],
    where: { user_id: userId },
    raw: true
  });
}

export async function createSubscription(data, createdBy) {
  validatePayment(data);
  if (data.status && data.status !== 'active') { const error = new Error('Membership baru harus aktif.'); error.status = 400; throw error; }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    if (data.idempotency_key) {
      await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [data.idempotency_key]);
      const existing = await client.query('SELECT id, user_id, plan_id, created_by, request_snapshot FROM subscriptions WHERE idempotency_key = $1', [data.idempotency_key]);
      if (existing.rows[0]) {
        const row = existing.rows[0];
        if (row.created_by !== createdBy || row.request_snapshot !== JSON.stringify({ user_id: data.user_id, plan_id: data.plan_id, start_date: data.start_date ?? null, payment_method: data.payment_method, expected_amount: data.expected_amount ?? null })) {
          const error = new Error('Idempotency key sudah digunakan untuk permintaan berbeda.'); error.status = 409; throw error;
        }
        const detail = await client.query(`${SELECT_SUBSCRIPTION} WHERE s.id = $1`, [row.id]);
        const payment = await client.query('SELECT * FROM membership_payments WHERE subscription_id = $1 ORDER BY created_at DESC LIMIT 1', [row.id]);
        await client.query('COMMIT');
        return { ...detail.rows[0], payment: payment.rows[0] };
      }
    }
  const user = await client.query("SELECT id FROM users WHERE id = $1 AND role = 'member' AND is_active = TRUE FOR UPDATE", [data.user_id]);
  if (!user.rows[0]) { const error = new Error('Member tidak ditemukan.'); error.status = 404; throw error; }
  const plan = await client.query('SELECT id, duration_days, price FROM membership_plans WHERE id = $1 AND is_active = TRUE FOR UPDATE', [data.plan_id]);
  if (!plan.rows[0]) { const error = new Error('Paket membership tidak ditemukan.'); error.status = 404; throw error; }
  if (data.expected_amount != null && Number(data.expected_amount) !== Number(plan.rows[0].price)) { const error = new Error('Harga paket berubah. Muat ulang dan konfirmasi harga baru.'); error.status = 409; throw error; }
  // Mulai saat data disimpan (tanggal hari ini menurut database) bila caller tidak mengirim start_date.
  // Tanggal akhir selalu mengikuti durasi paket, dihitung dengan kalender Postgres (termasuk leap year).
  const next = await client.query("SELECT to_char(GREATEST(CURRENT_DATE, COALESCE(MAX(end_date) + 1, CURRENT_DATE)), 'YYYY-MM-DD') AS start_date FROM subscriptions WHERE user_id = $1 AND status = 'active'", [data.user_id]);
  const dates = await client.query(
    `SELECT to_char(COALESCE($1::date, CURRENT_DATE), 'YYYY-MM-DD') AS start_date,
            to_char(COALESCE($1::date, CURRENT_DATE) + ($2::int - 1), 'YYYY-MM-DD') AS end_date`,
    [data.start_date ?? next.rows[0].start_date, plan.rows[0].duration_days]
  );
  if ((data.status ?? 'active') === 'active') {
    const overlap = await client.query("SELECT id FROM subscriptions WHERE user_id = $1 AND status = 'active' AND start_date <= $3::date AND end_date >= $2::date LIMIT 1", [data.user_id, dates.rows[0].start_date, dates.rows[0].end_date]);
    if (overlap.rows[0]) { const error = new Error('Periode membership bertumpuk. Pilih tanggal setelah periode sebelumnya.'); error.status = 409; throw error; }
  }
  const inserted = await client.query(
    `INSERT INTO subscriptions (user_id, plan_id, start_date, end_date, status, created_by, price_snapshot, idempotency_key, request_snapshot)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`,
    [data.user_id, data.plan_id, dates.rows[0].start_date, dates.rows[0].end_date, 'active', createdBy, plan.rows[0].price, data.idempotency_key ?? null,
      JSON.stringify({ user_id: data.user_id, plan_id: data.plan_id, start_date: data.start_date ?? null, payment_method: data.payment_method, expected_amount: data.expected_amount ?? null })]
  );
  const id = inserted.rows[0].id;
  const payment = await insertMembershipPayment(client, { id, plan_id: data.plan_id, user_id: data.user_id, price_snapshot: plan.rows[0].price }, data.payment_method, createdBy);
  const detail = await client.query(`${SELECT_SUBSCRIPTION} WHERE s.id = $1`, [id]);
  await client.query('COMMIT');
  return { ...detail.rows[0], payment };
  } catch (error) { await client.query('ROLLBACK'); throw error; } finally { client.release(); }
}

export async function getSubscription(id) {
  const row = await Subscription.findByPk(id, { ...subscriptionOptions, raw: true });
  if (!row) throw notFound();
  return row;
}

async function cancelSubscriptionPayments(client, id) {
  await client.query(`UPDATE membership_payments SET status = 'cancelled',
    cancellation_reason = 'Membership dibatalkan.', cancelled_at = now(), updated_at = now()
    WHERE subscription_id = $1 AND status = 'confirmed'`, [id]);
}

export async function updateSubscription(id, data) {
  const client = await pool.connect();
  try {
  await client.query('BEGIN');
  const locked = await client.query('SELECT id FROM subscriptions WHERE id = $1 FOR UPDATE', [id]);
  if (!locked.rows[0]) throw notFound();
  const detail = await client.query(`${SELECT_SUBSCRIPTION} WHERE s.id = $1`, [id]);
  const current = detail.rows[0];
  const startDate = data.start_date ?? current.start_date;
  let endDate = data.end_date ?? current.end_date;
  // Jika tanggal mulai diubah tanpa tanggal akhir, akhir disesuaikan dengan durasi paket.
  if (data.start_date && !data.end_date) {
    const duration = await client.query(
      'SELECT p.duration_days FROM subscriptions s JOIN membership_plans p ON p.id = s.plan_id WHERE s.id = $1',
      [id]
    );
    const days = duration.rows[0]?.duration_days;
    if (days) {
      const generated = await client.query(
        "SELECT to_char($1::date + ($2::int - 1), 'YYYY-MM-DD') AS end_date",
        [startDate, days]
      );
      endDate = generated.rows[0].end_date;
    }
  }
  if (new Date(`${endDate}T00:00:00Z`) < new Date(`${startDate}T00:00:00Z`)) {
    const error = new Error('Tanggal berakhir tidak boleh sebelum tanggal mulai.'); error.status = 400; throw error;
  }
  if ((data.status ?? current.status) === 'active') {
    const overlap = await client.query("SELECT id FROM subscriptions WHERE user_id = $1 AND id <> $2 AND status = 'active' AND start_date <= $4::date AND end_date >= $3::date LIMIT 1", [current.user_id, id, startDate, endDate]);
    if (overlap.rows[0]) { const error = new Error('Periode membership bertumpuk.'); error.status = 409; throw error; }
  }
  const result = await client.query(
    `UPDATE subscriptions SET start_date = $1, end_date = $2, status = $3, updated_at = now() WHERE id = $4 RETURNING id`,
    [startDate, endDate, data.status ?? current.status, id]
  );
  if (!result.rows[0]) throw notFound();
  if ((data.status ?? current.status) === 'cancelled') await cancelSubscriptionPayments(client, id);
  const updated = await client.query(`${SELECT_SUBSCRIPTION} WHERE s.id = $1`, [id]);
  await client.query('COMMIT');
  return updated.rows[0];
  } catch (error) { await client.query('ROLLBACK'); throw error; } finally { client.release(); }
}

export async function deleteSubscription(id) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const subscription = await client.query(
      `SELECT id, user_id, to_char(start_date, 'YYYY-MM-DD') AS start_date, to_char(end_date, 'YYYY-MM-DD') AS end_date
       FROM subscriptions WHERE id = $1 FOR UPDATE`,
      [id]
    );
    if (!subscription.rows[0]) throw notFound();
    // Keep every membership period as a historical record; Delete is cancellation.
    const softDelete = true;
    await client.query("UPDATE subscriptions SET status = 'cancelled', updated_at = now() WHERE id = $1", [id]);
    await cancelSubscriptionPayments(client, id);
    await client.query('COMMIT');
    return { id, deletion: softDelete ? 'soft' : 'hard' };
  } catch (error) { await client.query('ROLLBACK'); throw error; } finally { client.release(); }
}
