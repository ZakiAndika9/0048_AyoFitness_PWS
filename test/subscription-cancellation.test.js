import assert from 'node:assert/strict';
import { test } from 'node:test';
process.env.DATABASE_URL = 'postgresql://test:test@127.0.0.1:1/unused';
process.env.JWT_ACCESS_SECRET = 'cancellation-test-only';
const { pool } = await import('../src/db/pool.js');
const { sequelize } = await import('../src/models/index.js');
const subscriptions = await import('../src/services/subscriptionService.js');
const reports = await import('../src/services/reportService.js');
const payments = await import('../src/services/membershipPaymentService.js');
const id = '11111111-1111-4111-8111-111111111111';
const current = { id, user_id: id, status: 'active', start_date: '2026-11-26', end_date: '2026-12-25' };
function mockTransaction(t, steps) {
  const calls = [];
  t.mock.method(pool, 'query', async () => assert.fail('Unexpected query outside transaction'));
  t.mock.method(pool, 'connect', async () => ({
    async query(sql, values) {
      calls.push(sql);
      const step = steps.shift();
      assert.ok(step, `Unexpected SQL: ${sql}`);
      assert.match(sql, step.sql);
      step.check?.(sql, values);
      if (step.error) throw step.error;
      return { rows: step.rows ?? [] };
    },
    release() { calls.push('RELEASE'); }
  }));
  t.after(() => assert.equal(steps.length, 0));
  return calls;
}
const begin = { sql: /^BEGIN$/ };
const lock = { sql: /FROM subscriptions WHERE id = \$1 FOR UPDATE/, rows: [{ id }] };
const detail = { sql: /FROM subscriptions s/, rows: [current] };
const cancelPayment = {
  sql: /UPDATE membership_payments SET status = 'cancelled'/,
  check(sql, values) {
    assert.deepEqual(values, [id]);
    assert.match(sql, /cancelled_at = now\(\)/);
    assert.match(sql, /cancellation_reason = 'Membership dibatalkan.'/);
    assert.match(sql, /WHERE subscription_id = \$1 AND status = 'confirmed'/);
    assert.doesNotMatch(sql, /amount\s*=/);
  }
};
for (const action of ['update', 'delete']) {
  for (const fails of [false, true]) {
    test(`${action} cancellation ${fails ? 'rolls back both records on payment failure' : 'cancels payment atomically without changing paid amount'}`, async t => {
      const steps = [begin, lock];
      if (action === 'update') steps.push(detail);
      steps.push({ sql: /UPDATE subscriptions SET/ }, { ...cancelPayment, ...(fails ? { error: new Error('payment update failed') } : {}) });
      // UPDATE subscriptions needs its RETURNING row.
      steps[steps.length - 2].rows = [{ id }];
      if (!fails && action === 'update') steps.push({ ...detail, rows: [{ ...current, status: 'cancelled' }] });
      steps.push({ sql: fails ? /^ROLLBACK$/ : /^COMMIT$/ });
      const calls = mockTransaction(t, steps);
      const request = action === 'update'
        ? subscriptions.updateSubscription(id, { status: 'cancelled' })
        : subscriptions.deleteSubscription(id);
      if (fails) await assert.rejects(request, /payment update failed/);
      else await request;
      assert.equal(calls.at(-2), fails ? 'ROLLBACK' : 'COMMIT');
      assert.equal(calls.at(-1), 'RELEASE');
    });
  }
}
test('membership revenue excludes previously cancelled subscriptions in totals and methods', async t => {
  const calls = [];
  t.mock.method(pool, 'query', async sql => {
    calls.push(sql);
    if (/day_pass_payments/.test(sql)) {
      return { rows: /GROUP BY/.test(sql) ? [] : [{ total_transaksi: 0, total_pendapatan: '0' }] };
    }
    assert.match(sql, /mp.status = 'confirmed' AND EXISTS/);
    assert.match(sql, /subscription.id = mp.subscription_id AND subscription.status <> 'cancelled'/);
    assert.match(sql, /SUM\(amount\)/);
    return { rows: [{ total_transaksi: 1, total_pendapatan: '150000.00' }] };
  });
  const result = await reports.membershipRevenueReport({});
  assert.equal(result.total_pendapatan, 150000);
  assert.equal(calls.length, 4);
});
test('payment history exposes old cancelled memberships as cancelled without fabricating payments', async t => {
  t.mock.method(sequelize, 'query', async sql => {
    assert.match(sql, /"subscription"."status" = 'cancelled'/);
    assert.match(sql, /THEN 'cancelled' ELSE "MembershipPayment"."status"::text END AS "status"/);
    assert.match(sql, /JOIN "subscriptions" AS "subscription"/);
    return { id, status: 'cancelled', amount: '550000.00' };
  });
  assert.equal((await payments.getMembershipPayment(id)).status, 'cancelled');
});
test.after(async () => pool.end());
