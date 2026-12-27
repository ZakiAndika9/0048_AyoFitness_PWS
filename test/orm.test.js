import test from 'node:test';
import assert from 'node:assert/strict';

process.env.DATABASE_URL = 'postgresql://test:test@127.0.0.1:1/unused';
const { sequelize, Category, Product, Attendance, User, QrToken } = await import('../src/models/index.js');
const { listProducts } = await import('../src/services/productService.js');
const { deleteCategory } = await import('../src/services/categoryService.js');
const { listSubscriptions, listMySubscriptions } = await import('../src/services/subscriptionService.js');
const { listAttendance, correctAttendance } = await import('../src/services/attendanceService.js');
const { createMember } = await import('../src/services/memberService.js');
const { errorHandler } = await import('../src/middleware/errorHandler.js');

const page = { page: 2, limit: 5 };
const id = '10000000-1111-4222-8333-123456789abc';

test('membership history includes the original price and restricts the fallback to the matching payment', async t => {
  const query = t.mock.method(sequelize, 'query', async () => []);
  await listMySubscriptions(id);
  const [sql] = query.mock.calls[0].arguments;
  assert.match(sql, /"Subscription"\."price_snapshot"/);
  assert.match(sql, /CASE WHEN "Subscription".price_snapshot IS NULL THEN/);
  assert.match(sql, /SELECT mp.amount FROM membership_payments mp/);
  assert.match(sql, /mp.subscription_id = "Subscription".id AND mp.member_id = "Subscription".user_id/);
  assert.match(sql, /mp.plan_id = "Subscription".plan_id AND mp.status = 'confirmed'/);
  assert.match(sql, /AS "legacy_payment_amount"/);
  assert.ok(sql.includes(`"Subscription"."user_id" = '${id}'`));
  assert.doesNotMatch(sql, /"plan"\."price"|request_snapshot|idempotency_key/);
});

test('ORM joins preserve visibility, effective membership filters, and pagination', async t => {
  const sql = [];
  t.mock.method(sequelize, 'query', async statement => {
    sql.push(statement);
    return /count\(/i.test(statement) ? { count: 12 } : [];
  });
  const result = await listProducts({ ...page, q: "O'Neil", isActive: false });
  assert.deepEqual(result.pagination, { ...page, total: 12 });
  assert.equal(sql.length, 2);
  for (const statement of sql) {
    assert.match(statement, /INNER JOIN "categories"/);
    assert.match(statement, /"Product"."is_active" = false OR "category"."is_active" = false/);
    assert.match(statement, /ILIKE '%O''Neil%'/);
  }
  assert.ok(sql.some(s => /LIMIT 5 OFFSET 5/.test(s)));
  sql.length = 0;
  await listSubscriptions({ ...page, status: 'active', q: 'Gym' });
  assert.equal(sql.length, 2);
  for (const statement of sql) {
    assert.match(statement, /CURRENT_DATE > "Subscription".end_date/);
    assert.match(statement, /END = 'active'/);
    assert.match(statement, /"plan"."name" ILIKE/);
  }
  sql.length = 0;
  await listAttendance({ ...page, user_id: 'another-member' }, { role: 'member', id });
  assert.equal(sql.length, 2);
  for (const statement of sql) {
    assert.ok(statement.includes(id));
    assert.doesNotMatch(statement, /another-member|password_hash/);
  }
});

test('catalog deletes lock the row and preserve referenced categories', async t => {
  const tx = { LOCK: { UPDATE: 'UPDATE' } };
  t.mock.method(sequelize, 'transaction', async callback => callback(tx));
  const calls = [];
  t.mock.method(Category, 'findByPk', async (key, options) => {
    assert.equal(key, id);
    assert.equal(options.transaction, tx);
    assert.equal(options.lock, 'UPDATE');
    return {
      async update(data, options) { assert.equal(options.transaction, tx); calls.push(data); },
      async destroy(options) { assert.equal(options.transaction, tx); calls.push('destroy'); }
    };
  });
  let used = true;
  t.mock.method(Product, 'findOne', async options => {
    assert.equal(options.transaction, tx);
    assert.deepEqual(options.where, { category_id: id });
    return used ? { id } : null;
  });
  assert.deepEqual(await deleteCategory(id), { id, deletion: 'soft' });
  used = false;
  assert.deepEqual(await deleteCategory(id), { id, deletion: 'hard' });
  assert.deepEqual(calls, [{ is_active: false }, 'destroy']);
});

test('member and QR creation share a transaction and never expose credentials', async t => {
  const tx = {};
  t.mock.method(sequelize, 'transaction', async callback => callback(tx));
  t.mock.method(User, 'create', async (values, options) => {
    assert.equal(options.transaction, tx);
    assert.equal(values.role, 'member');
    return { ...values, id, member_code: 'AF-000001' };
  });
  t.mock.method(QrToken, 'create', async (values, options) => {
    assert.equal(options.transaction, tx);
    assert.equal(values.created_by, id);
    assert.equal(values.is_active, false);
    assert.notEqual(values.token_hash, values.token_value);
  });
  const member = await createMember({ name: 'Demo Gym', email: 'Demo@example.com', password: 'Demo12345', is_active: false });
  assert.equal(member.member_code, 'AF-000001');
  assert.equal(member.email, 'demo@example.com');
  assert.ok(!('password_hash' in member) && !('qr_token' in member));
});

test('attendance correction respects Jakarta midnight and maps wrapped unique conflicts to 409', async t => {
  t.mock.method(Attendance, 'update', async changes => {
    assert.equal(changes.attendance_date, '2026-01-02');
    return [1];
  });
  t.mock.method(Attendance, 'findByPk', async () => ({ id }));
  await correctAttendance(id, { check_in_at: '2026-01-01T18:30:00Z' }, id);
  t.mock.method(console, 'error', () => {});
  const response = { status(code) { this.code = code; return this; }, json(body) { this.body = body; } };
  errorHandler({ original: { code: '23505', constraint: 'attendance_one_check_in_per_day' } }, {}, response);
  assert.equal(response.code, 409);
  assert.match(response.body.message, /sudah check-in/);
});
