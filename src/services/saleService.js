import crypto from 'node:crypto';
import { validatePayment } from '../utils/payment.js';
import { col } from 'sequelize';
import { Sale, SaleItem, sequelize } from '../models/index.js';
import { findPage, requiredRow, transactionFilters } from '../db/orm.js';
import { pool } from '../db/pool.js';

const SELECT_SALE = `
 SELECT s.id, s.transaction_code, s.member_id, s.cashier_admin_id, s.transaction_at, s.total_amount, s.payment_method, s.status,
        s.cancelled_at, s.cancellation_reason, s.created_at, s.updated_at,
        m.full_name AS member_name, m.email AS member_email,
        cashier.full_name AS cashier_name
 FROM sales s
 LEFT JOIN users m ON m.id = s.member_id
 JOIN users cashier ON cashier.id = s.cashier_admin_id`;
function serviceError(message, status) { const error = new Error(message); error.status = status; return error; }
function transactionCode() { return `INV/${new Date().toISOString().slice(0, 10).replaceAll('-', '')}/${crypto.randomInt(0, 1000000).toString().padStart(6, '0')}`; }

async function getSaleDetail(executor, id) {
  const sale = await executor.query(`${SELECT_SALE} WHERE s.id = $1`, [id]);
  if (!sale.rows[0]) throw serviceError('Transaksi penjualan tidak ditemukan.', 404);
  const items = await executor.query('SELECT id, product_id, product_name_snapshot, unit_price, quantity, subtotal, created_at FROM sale_items WHERE sale_id = $1 ORDER BY created_at, id', [id]);
  return { ...sale.rows[0], items: items.rows };
}

export async function createSale({ member_id: memberId, items, payment_method: paymentMethod = 'cash', payment_confirmed, idempotency_key, expected_amount }, cashierId) {
  validatePayment({ payment_method: paymentMethod, payment_confirmed });
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const requestSnapshot = JSON.stringify({ member_id: memberId ?? null, items, payment_method: paymentMethod });
    if (idempotency_key) {
      await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [idempotency_key]);
      const existing = await client.query('SELECT id, cashier_admin_id, request_snapshot FROM sales WHERE idempotency_key = $1', [idempotency_key]);
      if (existing.rows[0]) {
        const row = existing.rows[0];
        if (row.cashier_admin_id !== cashierId || row.request_snapshot !== requestSnapshot) throw serviceError('Idempotency key sudah digunakan untuk permintaan berbeda.', 409);
        const detail = await getSaleDetail(client, row.id);
        await client.query('COMMIT');
        return detail;
      }
    }
    if (memberId) {
      const member = await client.query("SELECT id FROM users WHERE id = $1 AND role = 'member' AND is_active = TRUE", [memberId]);
      if (!member.rows[0]) throw serviceError('Member tidak ditemukan.', 404);
    }
    const combined = new Map();
    for (const item of items) combined.set(item.product_id, (combined.get(item.product_id) || 0) + item.quantity);
    const saleItems = [];
    let totalAmount = 0;
    for (const [productId, quantity] of combined) {
      const product = await client.query('SELECT p.id, p.name, p.price FROM products p JOIN categories c ON c.id = p.category_id WHERE p.id = $1 AND p.is_active = TRUE AND c.is_active = TRUE FOR UPDATE OF p, c', [productId]);
      if (!product.rows[0]) throw serviceError('Produk tidak ditemukan atau tidak aktif.', 404);
      const row = product.rows[0];
      const unitPrice = Number(row.price);
      const subtotal = unitPrice * quantity;
      totalAmount += subtotal;
      saleItems.push({ productId, productName: row.name, unitPrice, quantity, subtotal });
    }
    // Check only new sales, after locking current product/category prices. Replays
    // above return original ledger result even if prices changed since checkout.
    if (expected_amount != null && Number(expected_amount) !== totalAmount) {
      throw serviceError('Harga produk berubah. Muat ulang keranjang dan konfirmasi total baru.', 409);
    }
    let saleId;
    for (let attempt = 0; attempt < 5; attempt += 1) {
      try {
        const inserted = await client.query(
          `INSERT INTO sales (transaction_code, member_id, cashier_admin_id, transaction_at, total_amount, payment_method, status, idempotency_key, request_snapshot)
           VALUES ($1, $2, $3, now(), $4, $5, 'confirmed', $6, $7) ON CONFLICT (transaction_code) DO NOTHING RETURNING id`,
          [transactionCode(), memberId ?? null, cashierId, totalAmount, paymentMethod, idempotency_key ?? null, requestSnapshot]
        );
        saleId = inserted.rows[0]?.id;
        if (saleId) break;
      } catch (error) {
        // ON CONFLICT handles code collisions without aborting transaction; other
        // constraint failures must roll back, never retry an aborted transaction.
        throw error;
      }
    }
    if (!saleId) throw serviceError('Gagal membuat kode transaksi unik. Coba lagi.', 409);
    for (const item of saleItems) {
      await client.query(
        `INSERT INTO sale_items (sale_id, product_id, product_name_snapshot, unit_price, quantity, subtotal)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [saleId, item.productId, item.productName, item.unitPrice, item.quantity, item.subtotal]
      );
    }
    await client.query('COMMIT');
    return getSale(saleId);
  } catch (error) { await client.query('ROLLBACK'); throw error; } finally { client.release(); }
}

const saleOptions = {
  attributes: {
    exclude: ['idempotency_key', 'request_snapshot'],
    include: [
      [col('member.full_name'), 'member_name'], [col('member.email'), 'member_email'],
      [col('cashier.full_name'), 'cashier_name']
    ]
  },
  include: [
    { association: 'member', attributes: [], required: false },
    { association: 'cashier', attributes: [], required: true }
  ]
};
const missing = 'Transaksi penjualan tidak ditemukan.';

export function listSales(filters) {
  return findPage(Sale, filters, {
    ...saleOptions,
    where: transactionFilters(filters, 'transaction_at', ['transaction_code', '$member.full_name$']),
    order: [['transaction_at', 'DESC'], ['id', 'DESC']]
  });
}

export async function getSale(id, transaction) {
  const sale = requiredRow(await Sale.findByPk(id, { ...saleOptions, transaction, raw: true }), missing);
  const items = await SaleItem.findAll({
    attributes: ['id', 'product_id', 'product_name_snapshot', 'unit_price', 'quantity', 'subtotal', 'created_at'],
    where: { sale_id: id }, order: [['created_at', 'ASC'], ['id', 'ASC']], transaction, raw: true
  });
  return { ...sale, items };
}

export function cancelSale(id, reason) {
  return sequelize.transaction(async transaction => {
    const sale = requiredRow(await Sale.findByPk(id, {
      transaction, lock: transaction.LOCK.UPDATE
    }), missing);
    if (sale.status === 'cancelled') throw serviceError('Transaksi ini sudah dibatalkan.', 409);
    await sale.update({
      status: 'cancelled', cancellation_reason: reason.trim(), cancelled_at: new Date()
    }, { transaction });
    return getSale(id, transaction);
  });
}
