export function validatePayment(data) {
  if (!['cash', 'qris'].includes(data.payment_method)) {
    const error = new Error('Metode pembayaran harus cash atau qris.'); error.status = 400; throw error;
  }
  if (data.payment_method === 'qris' && data.payment_confirmed !== true) {
    const error = new Error('Admin wajib mengonfirmasi pembayaran QRIS telah diterima.'); error.status = 400; throw error;
  }
}

export function jakartaDateFilter(column, from, to, values) {
  const filters = [];
  if (from) { values.push(from); filters.push(`${column} >= ($${values.length}::date::timestamp AT TIME ZONE 'Asia/Jakarta')`); }
  if (to) { values.push(to); filters.push(`${column} < (($${values.length}::date + 1)::timestamp AT TIME ZONE 'Asia/Jakarta')`); }
  return filters;
}
