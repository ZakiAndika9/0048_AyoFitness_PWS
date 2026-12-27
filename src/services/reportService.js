import { query } from '../db/pool.js';
import { jakartaDateFilter } from '../utils/payment.js';
function dateFilters(column, methodColumn, from, to, paymentMethod) {
  const values = []; const filters = jakartaDateFilter(column, from, to, values);
  if (paymentMethod && paymentMethod !== 'semua') { values.push(paymentMethod); filters.push(`${methodColumn} = $${values.length}`); }
  return { values, where: filters.length ? ` AND ${filters.join(' AND ')}` : '' };
}
function dates(from, to, method) { return dateFilters('transaction_at', 'payment_method', from, to, method); }
function mpDates(from, to, method) { return dateFilters('mp.created_at', 'mp.payment_method', from, to, method); }
function dpDates(from, to, method) { return dateFilters('dp.created_at', 'dp.payment_method', from, to, method); }
const MEMBERSHIP_REVENUE_ELIGIBLE = `mp.status = 'confirmed' AND EXISTS (
  SELECT 1 FROM subscriptions subscription
  WHERE subscription.id = mp.subscription_id AND subscription.status <> 'cancelled'
)`;

export async function salesReport({ from, to, metode }) {
  const { values, where } = dates(from, to, metode);
  const summary = await query(`SELECT COUNT(*)::int AS total_transaksi, COALESCE(SUM(total_amount), 0) AS total_pendapatan FROM sales WHERE status = 'confirmed'${where}`, values);
  const byMethod = await query(`SELECT payment_method, COUNT(*)::int AS total_transaksi, COALESCE(SUM(total_amount), 0) AS total_pendapatan FROM sales WHERE status = 'confirmed'${where} GROUP BY payment_method`, values);
  const itemCount = await query(`SELECT COALESCE(SUM(si.quantity), 0)::int AS jumlah_item_terjual FROM sale_items si JOIN sales s ON s.id = si.sale_id WHERE s.status = 'confirmed'${where.replaceAll('transaction_at', 's.transaction_at')}`, values);
  const products = await query(`SELECT si.product_name_snapshot, SUM(si.quantity)::int AS quantity_sold, SUM(si.subtotal) AS revenue FROM sale_items si JOIN sales s ON s.id = si.sale_id WHERE s.status = 'confirmed'${where.replaceAll('transaction_at', 's.transaction_at')} GROUP BY si.product_name_snapshot ORDER BY quantity_sold DESC`, values);
  return { ...summary.rows[0], by_metode: byMethod.rows, jumlah_item_terjual: itemCount.rows[0].jumlah_item_terjual, per_produk: products.rows };
}

export async function membershipRevenueReport({ from, to, metode }) {
  const { values, where } = mpDates(from, to, metode);
  const summary = await query(`SELECT COUNT(*)::int AS total_transaksi, COALESCE(SUM(amount), 0) AS total_pendapatan FROM membership_payments mp WHERE ${MEMBERSHIP_REVENUE_ELIGIBLE}${where}`, values);
  const byMethod = await query(`SELECT payment_method, COUNT(*)::int AS total_transaksi, COALESCE(SUM(amount), 0) AS total_pendapatan FROM membership_payments mp WHERE ${MEMBERSHIP_REVENUE_ELIGIBLE}${where} GROUP BY payment_method`, values);
  const dayPass = dpDates(from, to, metode);
  const dayPassSummary = await query(`SELECT COUNT(*)::int AS total_transaksi, COALESCE(SUM(amount), 0) AS total_pendapatan FROM day_pass_payments dp WHERE dp.status = 'confirmed'${dayPass.where}`, dayPass.values);
  const dayPassByMethod = await query(`SELECT payment_method, COUNT(*)::int AS total_transaksi, COALESCE(SUM(amount), 0) AS total_pendapatan FROM day_pass_payments dp WHERE dp.status = 'confirmed'${dayPass.where} GROUP BY payment_method`, dayPass.values);
  const by = new Map();
  for (const row of [...byMethod.rows, ...dayPassByMethod.rows]) {
    const current = by.get(row.payment_method) ?? { payment_method: row.payment_method, total_transaksi: 0, total_pendapatan: 0 };
    current.total_transaksi += row.total_transaksi;
    current.total_pendapatan = Number(current.total_pendapatan) + Number(row.total_pendapatan);
    by.set(row.payment_method, current);
  }
  return {
    total_transaksi: summary.rows[0].total_transaksi + dayPassSummary.rows[0].total_transaksi,
    total_pendapatan: Number(summary.rows[0].total_pendapatan) + Number(dayPassSummary.rows[0].total_pendapatan),
    by_metode: [...by.values()]
  };
}

export async function combinedRevenueReport({ from, to, jenis, metode, page = 1, limit = 20 }) {
  let pos = { total_transaksi: 0, total_pendapatan: 0, by_metode: [] };
  let mp = { total_transaksi: 0, total_pendapatan: 0, by_metode: [] };
  if (!jenis || jenis === 'semua' || jenis === 'pos') {
    pos = await salesReport({ from, to, metode });
  }
  if (!jenis || jenis === 'semua' || jenis === 'membership') {
    mp = await membershipRevenueReport({ from, to, metode });
  }
  const totalTransaksi = pos.total_transaksi + mp.total_transaksi;
  const totalPendapatan = Number(pos.total_pendapatan) + Number(mp.total_pendapatan);
  const bySource = [];
  if (!jenis || jenis === 'semua' || jenis === 'pos') {
    bySource.push({ sumber: 'pos', total_transaksi: pos.total_transaksi, total_pendapatan: pos.total_pendapatan, by_metode: pos.by_metode });
  }
  if (!jenis || jenis === 'semua' || jenis === 'membership') {
    bySource.push({ sumber: 'membership', total_transaksi: mp.total_transaksi, total_pendapatan: mp.total_pendapatan, by_metode: mp.by_metode });
  }
  const values = [];
  const filters = jakartaDateFilter('transaction_at', from, to, values);
  if (jenis && jenis !== 'semua') { values.push(jenis); filters.push(`jenis = $${values.length}`); }
  if (metode && metode !== 'semua') { values.push(metode); filters.push(`payment_method = $${values.length}`); }
  const union = `WITH revenue AS (
    SELECT s.id, 'pos'::text AS jenis, s.transaction_code, s.transaction_at, s.total_amount AS amount,
      s.payment_method, u.full_name AS member_name, 'Penjualan POS'::text AS description, s.status
      FROM sales s LEFT JOIN users u ON u.id = s.member_id WHERE s.status = 'confirmed'
    UNION ALL
    SELECT mp.id, 'membership'::text, mp.transaction_code, mp.created_at, mp.amount,
      mp.payment_method, u.full_name, p.name, mp.status FROM membership_payments mp
      JOIN users u ON u.id = mp.member_id JOIN membership_plans p ON p.id = mp.plan_id WHERE ${MEMBERSHIP_REVENUE_ELIGIBLE}
    UNION ALL
    SELECT dp.id, 'membership'::text, dp.transaction_code, dp.created_at, dp.amount,
      dp.payment_method, u.full_name, 'Day Pass'::text, dp.status FROM day_pass_payments dp
      JOIN users u ON u.id = dp.member_id WHERE dp.status = 'confirmed'
  ), filtered AS (SELECT * FROM revenue${filters.length ? ` WHERE ${filters.join(' AND ')}` : ''})`;
  const daily = await query(`${union} SELECT to_char(transaction_at AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD') AS date,
    COUNT(*)::int AS total_transaksi, SUM(amount) AS total_pendapatan,
    COALESCE(SUM(amount) FILTER (WHERE jenis = 'pos'), 0) AS pos,
    COALESCE(SUM(amount) FILTER (WHERE jenis = 'membership'), 0) AS membership
    FROM filtered GROUP BY date ORDER BY date`, values);
  const history = await query(`${union} SELECT * FROM filtered ORDER BY transaction_at DESC, jenis, id DESC
    LIMIT $${values.length + 1} OFFSET $${values.length + 2}`, [...values, limit, (page - 1) * limit]);
  return { total_transaksi: totalTransaksi, total_pendapatan: totalPendapatan, by_sumber: bySource, pos, membership: mp,
    daily: daily.rows, history: { items: history.rows, pagination: { page, limit, total: totalTransaksi } } };
}
export async function membershipReport({ from, to }) {
  const values = []; const filters = []; if (from) { values.push(from); filters.push(`s.created_at >= $${values.length}::date`); } if (to) { values.push(to); filters.push(`s.created_at < ($${values.length}::date + INTERVAL '1 day')`); } const where = filters.length ? `WHERE ${filters.join(' AND ')}` : '';
  const members = await query("SELECT COUNT(*)::int AS jumlah_member FROM users WHERE role = 'member'", []);
  const summary = await query(`SELECT CASE
    WHEN NOT u.is_active THEN 'inactive'
    WHEN EXISTS (SELECT 1 FROM subscriptions s WHERE s.user_id = u.id AND s.status = 'active' AND CURRENT_DATE BETWEEN s.start_date AND s.end_date) THEN 'active'
    WHEN EXISTS (SELECT 1 FROM subscriptions s WHERE s.user_id = u.id AND s.status <> 'cancelled' AND s.end_date < CURRENT_DATE) THEN 'expired'
    ELSE 'inactive' END AS effective_status, COUNT(*)::int AS total
    FROM users u WHERE u.role = 'member' GROUP BY effective_status`);

  const list = await query(`SELECT s.id, u.full_name AS member_name, p.name AS plan_name,
    to_char(s.start_date, 'YYYY-MM-DD') AS start_date, to_char(s.end_date, 'YYYY-MM-DD') AS end_date, s.status, CASE WHEN s.status = 'cancelled' THEN 'cancelled' WHEN s.status = 'expired' OR CURRENT_DATE > s.end_date THEN 'expired' WHEN CURRENT_DATE < s.start_date THEN 'inactive' ELSE 'active' END AS effective_status FROM subscriptions s JOIN users u ON u.id = s.user_id JOIN membership_plans p ON p.id = s.plan_id ${where} ORDER BY s.created_at DESC`, values);
  const statuses = { active: 0, expired: 0, inactive: 0 }; for (const row of summary.rows) statuses[row.effective_status] = row.total;
  return { jumlah_member: members.rows[0].jumlah_member, subscriptions: statuses, daftar: list.rows, catatan: 'Ini adalah riwayat keanggotaan, bukan pendapatan. Pendapatan hanya berasal dari pembayaran terkonfirmasi; membership lama tidak dibukukan otomatis.' };
}
