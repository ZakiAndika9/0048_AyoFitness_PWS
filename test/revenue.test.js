import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
process.env.DATABASE_URL = 'postgresql://test:test@127.0.0.1:1/unused';
process.env.JWT_ACCESS_SECRET = 'revenue-test-only';
const { pool } = await import('../src/db/pool.js');
const { sequelize } = await import('../src/models/index.js');
const subscriptions = await import('../src/services/subscriptionService.js');
const payments = await import('../src/services/membershipPaymentService.js');
const reports = await import('../src/services/reportService.js');
const sales = await import('../src/services/saleService.js');
const uuid = '11111111-1111-4111-8111-111111111111';
const data = { user_id: uuid, plan_id: uuid, payment_method: 'cash' };
function mockClient(t, steps) {
  const calls = [];
  const client = { async query(sql, values = []) {
    calls.push(sql);
    const step = steps.shift(); assert.ok(step, `Unexpected SQL: ${sql}`); assert.match(sql, step.sql);
    step.check?.(values, sql); if (step.error) throw step.error; return { rows: step.rows ?? [] };
  }, release() { calls.push('RELEASE'); } };
  t.mock.method(pool, 'connect', async () => client);
  t.mock.method(pool, 'query', async () => assert.fail('Unexpected real/pool DB query'));
  t.after(() => assert.equal(steps.length, 0)); return calls;
}
const begin = { sql: /^BEGIN$/ }; const commit = { sql: /^COMMIT$/ }; const rollback = { sql: /^ROLLBACK$/ };
function creationSteps(paymentError) {
  return [begin,
    { sql: /SELECT id FROM users.*FOR UPDATE/, rows: [{ id: uuid }] },
    { sql: /SELECT id, duration_days, price.*FOR UPDATE/, rows: [{ id: uuid, price: '150000.00', duration_days: 30 }] },
    { sql: /GREATEST/, rows: [{ start_date: '2026-11-25' }] },
    { sql: /SELECT to_char\(COALESCE/, rows: [{ start_date: '2026-11-25', end_date: '2026-12-24' }] },
    { sql: /SELECT id FROM subscriptions/ },
    { sql: /INSERT INTO subscriptions/, rows: [{ id: 'sub' }], check(v) { assert.equal(v[6], '150000.00'); } },
    { sql: /INSERT INTO membership_payments/, rows: [{ id: 'payment', amount: '150000.00' }], error: paymentError,
      check(v) { assert.equal(v[3], '150000.00'); assert.equal(v[4], 'cash'); } },
    ...(paymentError ? [rollback] : [{ sql: /s\.price_snapshot[\s\S]*FROM subscriptions s/, rows: [{ id: 'sub', price_snapshot: '150000.00' }] }, commit])];
}
test('all routes import without startup errors', async () => {
  for (const name of ['auth', 'attendance', 'categories', 'members', 'membershipPayments', 'plans', 'products', 'reports', 'sales', 'subscriptions']) {
    const { default: router } = await import(`../src/routes/${name}.routes.js`); assert.ok(router.stack.length);
  }
});
test('subscription cash creation snapshots price and commits payment atomically', async (t) => {
  const calls = mockClient(t, creationSteps());
  const result = await subscriptions.createSubscription(data, 'admin');
  assert.equal(result.price_snapshot, '150000.00');
  assert.equal(result.payment.id, 'payment'); assert.equal(calls.at(-2), 'COMMIT');
});
test('payment failure rolls back subscription; no success commit', async (t) => {
  const failure = new Error('payment write failed'); const calls = mockClient(t, creationSteps(failure));
  await assert.rejects(subscriptions.createSubscription(data, 'admin'), failure);
  assert.ok(!calls.includes('COMMIT')); assert.equal(calls.at(-2), 'ROLLBACK');
});
test('QRIS confirmation required before DB for both flows', async (t) => {
  t.mock.method(pool, 'connect', async () => assert.fail('DB must not be touched'));
  await assert.rejects(subscriptions.createSubscription({ ...data, payment_method: 'qris' }, 'admin'), { status: 400 });
  await assert.rejects(sales.createSale({ items: [], payment_method: 'qris' }, 'admin'), { status: 400 });
});
test('stale displayed subscription price returns 409 before subscription insert', async (t) => {
  mockClient(t, [begin, { sql: /FROM users/, rows: [{ id: uuid }] }, { sql: /FROM membership_plans/, rows: [{ price: '160000.00' }] }, rollback]);
  await assert.rejects(subscriptions.createSubscription({ ...data, expected_amount: 150000 }, 'admin'), { status: 409 });
});
test('legacy subscription payment not inferred from live plan price', async (t) => {
  mockClient(t, [begin, { sql: /FROM subscriptions.*FOR UPDATE/, rows: [{ id: 'legacy', status: 'active', price_snapshot: null }] }, rollback]);
  await assert.rejects(payments.createMembershipPayment({ subscription_id: 'legacy', payment_method: 'cash' }, 'admin'), { status: 409 });
});
test('cancelled or confirmed existing payment blocks repayment', async (t) => {
  mockClient(t, [begin, { sql: /FROM subscriptions.*FOR UPDATE/, rows: [{ id: 'sub', status: 'active', price_snapshot: '10' }] },
    { sql: /SELECT id FROM membership_payments WHERE subscription_id = \$1$/, rows: [{ id: 'cancelled-payment' }] }, rollback]);
  await assert.rejects(payments.createMembershipPayment({ subscription_id: 'sub', payment_method: 'cash' }, 'admin'), { status: 409 });
});
test('subscription idempotent retry returns original payment without inserts', async (t) => {
  const request_snapshot = JSON.stringify({ user_id: uuid, plan_id: uuid, start_date: null, payment_method: 'cash', expected_amount: null });
  mockClient(t, [begin, { sql: /pg_advisory_xact_lock/ }, { sql: /WHERE idempotency_key/, rows: [{ id: 'sub', created_by: 'admin', request_snapshot }] },
    { sql: /FROM subscriptions s/, rows: [{ id: 'sub' }] }, { sql: /SELECT \* FROM membership_payments/, rows: [{ id: 'original' }] }, commit]);
  assert.equal((await subscriptions.createSubscription({ ...data, idempotency_key: uuid }, 'admin')).payment.id, 'original');
});
test('POS retry returns original sale and persisted payment method', async (t) => {
  mockClient(t, [begin, { sql: /pg_advisory_xact_lock/ }, { sql: /WHERE idempotency_key/, rows: [{ id: 'sale', cashier_admin_id: 'admin', request_snapshot: JSON.stringify({ member_id: null, items: [], payment_method: 'cash' }) }] },
    { sql: /s.payment_method/, rows: [{ id: 'sale', payment_method: 'cash' }] }, { sql: /FROM sale_items/ }, commit]);
  assert.equal((await sales.createSale({ items: [], payment_method: 'cash', idempotency_key: uuid }, 'admin')).payment_method, 'cash');
});
test('POS stale displayed total rolls back after all product locks and before inserts', async (t) => {
  const second = '22222222-2222-4222-8222-222222222222';
  const calls = mockClient(t, [begin,
    { sql: /FROM products.*FOR UPDATE OF p, c/, rows: [{ id: uuid, name: 'Water', price: '12000.00' }] },
    { sql: /FROM products.*FOR UPDATE OF p, c/, rows: [{ id: second, name: 'Snack', price: '5000.00' }] }, rollback]);
  await assert.rejects(sales.createSale({ items: [{ product_id: uuid, quantity: 2 }, { product_id: second, quantity: 1 }], expected_amount: 25000 }, 'admin'), { status: 409 });
  assert.ok(!calls.some(sql => /INSERT|COMMIT/.test(sql)));
});
test('POS matching total and legacy omitted total preserve server price snapshots', async (t) => {
  for (const expected_amount of [25000, undefined, 0]) {
    const price = expected_amount === 0 ? '0.00' : '12500.00';
    const total = Number(price) * 2;
    mockClient(t, [begin,
      { sql: /FROM products.*FOR UPDATE OF p, c/, rows: [{ id: uuid, name: 'Water', price }] },
      { sql: /INSERT INTO sales/, rows: [{ id: 'sale' }], check(v) {
        assert.equal(v[3], total);
        assert.equal(v[6], JSON.stringify({ member_id: null, items: [{ product_id: uuid, quantity: 1 }, { product_id: uuid, quantity: 1 }], payment_method: 'cash' }));
      } },
      { sql: /INSERT INTO sale_items/, check(v) { assert.deepEqual(v, ['sale', uuid, 'Water', Number(price), 2, total]); } }, commit]);
    t.mock.method(sequelize, 'query', async (sql) => {
      if (/FROM "sales"/.test(sql)) {
        assert.doesNotMatch(sql, /request_snapshot|idempotency_key/);
        return { id: 'sale', total_amount: total };
      }
      assert.match(sql, /FROM "sale_items"/);
      return [];
    });
    const result = await sales.createSale({ items: [{ product_id: uuid, quantity: 1 }, { product_id: uuid, quantity: 1 }], expected_amount }, 'admin');
    assert.equal(result.total_amount, total);
  }
});
test('POS retry with stale expected amount returns original sale before current price lookup', async (t) => {
  const items = [{ product_id: uuid, quantity: 1 }];
  mockClient(t, [begin, { sql: /pg_advisory_xact_lock/ },
    { sql: /WHERE idempotency_key/, rows: [{ id: 'sale', cashier_admin_id: 'admin', request_snapshot: JSON.stringify({ member_id: null, items, payment_method: 'cash' }) }] },
    { sql: /FROM sales s/, rows: [{ id: 'sale', total_amount: '10000.00' }] }, { sql: /FROM sale_items/ }, commit]);
  assert.equal((await sales.createSale({ items, expected_amount: 10000, idempotency_key: uuid }, 'admin')).total_amount, '10000.00');
});
test('POS expected amount does not weaken conflicting key or cashier checks', async (t) => {
  for (const cashier of ['admin', 'other']) {
    mockClient(t, [begin, { sql: /pg_advisory_xact_lock/ },
      { sql: /WHERE idempotency_key/, rows: [{ id: 'sale', cashier_admin_id: cashier, request_snapshot: JSON.stringify({ member_id: null, items: [], payment_method: cashier === 'admin' ? 'qris' : 'cash' }) }] }, rollback]);
    await assert.rejects(sales.createSale({ items: [], expected_amount: 10000, idempotency_key: uuid }, 'admin'), { status: 409 });
  }
});
test('POS route accepts optional finite nonnegative numeric expected amount only', async () => {
  const { default: router } = await import('../src/routes/sales.routes.js');
  const validate = router.stack.find(x => x.route?.methods.post && x.route.path === '/').route.stack[2].handle;
  for (const value of [undefined, 0, 25000, 12500.5, -1, '25000', null, Infinity, NaN]) {
    const body = { items: [{ product_id: uuid, quantity: 1 }] };
    if (value !== undefined) body.expected_amount = value;
    const req = { body };
    const res = { status(code) { this.code = code; return this; }, json() { return this; } };
    let passed = false; validate(req, res, () => { passed = true; });
    const valid = value === undefined || (typeof value === 'number' && Number.isFinite(value) && value >= 0);
    assert.equal(passed, valid, `expected_amount=${String(value)}`);
    if (!valid) assert.equal(res.code, 400);
  }
});
test('combined report uses Jakarta boundaries, confirmed only, daily and merged pagination', async (t) => {
  const queries = [];
  t.mock.method(pool, 'query', async (sql, values) => {
    queries.push({ sql, values });
    if (/FROM day_pass_payments dp/.test(sql)) return { rows: /GROUP BY/.test(sql) ? [] : [{ total_transaksi: 0, total_pendapatan: '0' }] };
    if (/COUNT\(\*\)::int AS total_transaksi, COALESCE/.test(sql)) return { rows: [{ total_transaksi: 1, total_pendapatan: '150000' }] };
    if (/jumlah_item_terjual/.test(sql)) return { rows: [{ jumlah_item_terjual: 2 }] };
    return { rows: [] };
  });
  const result = await reports.combinedRevenueReport({ from: '2026-11-25', to: '2026-11-25', jenis: 'membership', metode: 'qris', page: 2, limit: 10 });
  assert.equal(result.total_transaksi, 1); assert.equal(result.history.pagination.page, 2);
  for (const {sql} of queries) { assert.match(sql, /Asia\/Jakarta/); assert.ok(!sql.includes("'confirmed' WHERE")); }
  assert.match(queries.at(-1).sql, /UNION ALL/); assert.deepEqual(queries.at(-1).values, ['2026-11-25', '2026-11-25', 'membership', 'qris', 10, 10]);
  assert.match(queries.at(-1).sql, /'Day Pass'::text, dp\.status FROM day_pass_payments dp/);
  assert.match(queries.at(-1).sql, /dp\.status = 'confirmed'/);
});
test('subscription QRIS confirmed commits same atomic transaction', async (t) => {
  const steps = creationSteps();
  steps[7].check = (v) => { assert.equal(v[4], 'qris'); assert.equal(v[3], '150000.00'); };
  mockClient(t, steps);
  assert.equal((await subscriptions.createSubscription({ ...data, payment_method: 'qris', payment_confirmed: true }, 'admin')).payment.id, 'payment');
});
test('reused subscription key with different request returns 409', async (t) => {
  mockClient(t, [begin, { sql: /pg_advisory_xact_lock/ }, { sql: /WHERE idempotency_key/, rows: [{ id: 'sub', created_by: 'admin', request_snapshot: '{}' }] }, rollback]);
  await assert.rejects(subscriptions.createSubscription({ ...data, idempotency_key: uuid }, 'admin'), { status: 409 });
});
test('subscription and POS routes validate confirmation and idempotency fields', async () => {
  for (const [name, body] of [['subscriptions', { ...data }], ['sales', { items: [{ product_id: uuid, quantity: 1 }] }]]) {
    const { default: router } = await import(`../src/routes/${name}.routes.js`);
    const route = router.stack.find(x => x.route?.methods.post && x.route.path === '/').route;
    const validate = route.stack[2].handle;
    for (const confirmed of [false, true]) {
      const req = { body: { ...body, payment_method: 'qris', payment_confirmed: confirmed, idempotency_key: uuid } };
      const res = { status(code) { this.code = code; return this; }, json(body) { this.body = body; return this; } };
      let passed = false; validate(req, res, () => { passed = true; });
      assert.equal(passed, confirmed); if (!confirmed) assert.equal(res.code, 400);
    }
  }
});
test('server startup loads routes and listens without DB connection', { timeout: 10000 }, async () => {
  const child = spawn(process.execPath, ['src/server.js'], { cwd: process.cwd(), env: { ...process.env, PORT: '0' }, stdio: ['ignore', 'pipe', 'pipe'] });
  let stderr = ''; child.stderr.on('data', chunk => { stderr += chunk; });
  try {
    await new Promise((resolve, reject) => {
      child.stdout.on('data', chunk => { if (chunk.toString().includes('AyoFitness API berjalan')) resolve(); });
      child.once('error', reject);
      child.once('exit', code => reject(new Error(`Server exited ${code}: ${stderr}`)));
    });
  } finally { child.kill(); await once(child, 'exit'); }
});
test.after(async () => pool.end());
