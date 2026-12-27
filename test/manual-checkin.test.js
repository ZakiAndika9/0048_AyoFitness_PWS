import assert from 'node:assert/strict';
import { test } from 'node:test';
import { once } from 'node:events';
import express from 'express';
import { localFetch } from './helpers/http.js';
process.env.DATABASE_URL = 'postgresql://test:test@127.0.0.1:1/unused';
process.env.JWT_ACCESS_SECRET = 'manual-checkin-test-only';
const { pool } = await import('../src/db/pool.js');
const service = await import('../src/services/attendanceService.js');
const { default: router } = await import('../src/routes/attendance.routes.js');
const { signAccessToken } = await import('../src/utils/jwt.js');
const id = '11111111-1111-4111-8111-111111111111';
const member = { user_id: id, full_name: 'Member', email: 'member@example.test', is_active: true };
const begin = { sql: /^BEGIN$/ }, rollback = { sql: /^ROLLBACK$/ }, commit = { sql: /^COMMIT$/ };
function assertPaidActiveMembership(sql) {
  assert.match(sql, /s.status = 'active' AND \(now\(\) AT TIME ZONE 'Asia\/Jakarta'\)::date BETWEEN s.start_date AND s.end_date\s+AND EXISTS/);
  assert.match(sql, /FROM membership_payments mp\s+WHERE mp.subscription_id = s.id AND mp.member_id = s.user_id AND mp.status = 'confirmed'/);
}
function mockClient(t, steps) {
  const calls = [];
  t.mock.method(pool, 'query', async () => assert.fail('Unexpected pool query'));
  t.mock.method(pool, 'connect', async () => ({
    async query(sql, values) {
      calls.push(sql); const step = steps.shift(); assert.ok(step, `Unexpected SQL: ${sql}`);
      assert.match(sql, step.sql); step.check?.(values, sql);
      if (step.error) throw step.error;
      return { rows: step.rows ?? [] };
    }, release() { calls.push('RELEASE'); }
  }));
  t.after(() => assert.equal(steps.length, 0)); return calls;
}
const userStep = (row = member) => ({ sql: /FROM users WHERE.*FOR UPDATE/, rows: row ? [row] : [] });
const membershipStep = (rows = [{ plan_name: 'Monthly', end_date: '2026-12-01', effective_status: 'active' }]) => ({
  sql: /FROM subscriptions/, rows, check(v, sql) { assert.deepEqual(v, [id]); assert.match(sql, /Asia\/Jakarta/); assert.doesNotMatch(sql, /CURRENT_DATE/); assert.match(sql, /LIMIT 1 FOR SHARE OF s\s*$/); assert.match(sql, /s.status = 'active' AND/); assertPaidActiveMembership(sql); }
});
const dayPassStep = (rows = []) => ({
  sql: /FROM day_pass_payments dp/, rows, check(v, sql) {
    assert.deepEqual(v, [id]); assert.match(sql, /Asia\/Jakarta/); assert.match(sql, /dp.status = 'confirmed'/);
  }
});
const duplicateStep = (rows = []) => ({ sql: /SELECT id FROM attendance/, rows, check(v, sql) { assert.match(sql, /Asia\/Jakarta/); } });
for (const method of ['MANUAL', 'QR']) {
  test(`${method} check-in locks user first and records method/admin/Jakarta date`, async t => {
    const steps = [begin];
    if (method === 'QR') steps.push({ sql: /SELECT created_by FROM qr_tokens/, rows: [{ created_by: id }] });
    steps.push(userStep());
    if (method === 'QR') steps.push({ sql: /FROM qr_tokens.*created_by[\s\S]*FOR UPDATE/, rows: [{ id: 'token' }] });
    steps.push(membershipStep(), duplicateStep(), { sql: /INSERT INTO attendance/, rows: [{ id: 'attendance', method, recorded_by: 'admin', check_in_at: '2026-11-25T02:00:00.000Z' }],
      check(values, sql) { assert.deepEqual(values, [id, 'admin', method]); assert.match(sql, /Asia\/Jakarta/); } }, commit);
    const calls = mockClient(t, steps);
    const result = method === 'QR' ? await service.checkIn('q'.repeat(32), 'admin') : await service.manualCheckIn(id, 'admin');
    assert.equal(result.method, method); assert.equal(result.member.id, id); assert.equal(result.recorded_by, 'admin');
    assert.equal(result.member.name, 'Member'); assert.equal(result.id, 'attendance');
    assert.equal(result.check_in_at, '2026-11-25T02:00:00.000Z');
    assert.equal(calls.at(-2), 'COMMIT'); assert.equal(calls.at(-1), 'RELEASE');
  });
}
test('manual accepts confirmed day pass today with inactive card status', async t => {
  const calls = mockClient(t, [begin, userStep(), membershipStep([]),
    dayPassStep([{ id: null, end_date: '2026-11-25', plan_name: 'Day Pass', effective_status: 'inactive' }]),
    duplicateStep(), { sql: /INSERT INTO attendance/, rows: [{ id: 'attendance', method: 'MANUAL', recorded_by: 'admin' }] }, commit]);
  const result = await service.manualCheckIn(id, 'admin');
  assert.equal(result.membership.plan, 'Day Pass');
  assert.equal(result.membership.effective_status, 'inactive');
  assert.equal(result.membership.end_date, '2026-11-25');
  assert.equal(calls.at(-2), 'COMMIT');
});
test('QR rejects day pass only even when membership query is empty', async t => {
  const calls = mockClient(t, [begin, { sql: /SELECT created_by FROM qr_tokens/, rows: [{ created_by: id }] }, userStep(),
    { sql: /FROM qr_tokens.*created_by[\s\S]*FOR UPDATE/, rows: [{ id: 'token' }] }, membershipStep([]), rollback]);
  await assert.rejects(service.checkIn('q'.repeat(32), 'admin'), { status: 403 });
  assert.ok(!calls.some(sql => /day_pass_payments/.test(sql)));
});
test('manual rejects missing member, inactive account, inactive period and duplicate', async t => {
  for (const scenario of [
    { steps: [userStep(null)], status: 404 },
    { steps: [userStep({ ...member, is_active: false })], status: 403 },
    { steps: [userStep(), membershipStep([]), dayPassStep([])], status: 403 },
    { steps: [userStep(), membershipStep(), duplicateStep([{ id: 'existing' }])], status: 409 }
  ]) {
    await t.test(`status ${scenario.status}`, async child => {
      const calls = mockClient(child, [begin, ...scenario.steps, rollback]);
      await assert.rejects(service.manualCheckIn(id, 'admin'), { status: scenario.status });
      assert.ok(!calls.includes('COMMIT'));
    });
  }
});
test('unique race maps to 409 and rolls back', async t => {
  mockClient(t, [begin, userStep(), membershipStep(), duplicateStep(), { sql: /INSERT INTO attendance/, error: Object.assign(new Error('duplicate'), { code: '23505' }) }, rollback]);
  await assert.rejects(service.manualCheckIn(id, 'admin'), { status: 409 });
});
test('revoked QR rejected after user lock; manual does not need QR token', async t => {
  mockClient(t, [begin, { sql: /SELECT created_by FROM qr_tokens/, rows: [{ created_by: id }] }, userStep(), { sql: /FROM qr_tokens.*created_by[\s\S]*FOR UPDATE/ }, rollback]);
  await assert.rejects(service.checkIn('q'.repeat(32), 'admin'), { status: 404 });
});
test('member search only includes paid active memberships and derives attendance eligibility', async t => {
  const calls = [];
  t.mock.method(pool, 'query', async (sql, values) => {
    calls.push({ sql, values: [...values] });
    return { rows: /COUNT/.test(sql) ? [{ total: 1 }] : [{ id, name: 'Member', is_active: false, membership_status: 'active', plan_name: 'Monthly', end_date: '2026-12-01', checked_in_today: false, can_check_in: false }] };
  });
  const result = await service.listCheckInMembers({ q: '11_%', page: 2, limit: 10 });
  assert.equal(result.items[0].can_check_in, false); assert.equal(result.pagination.total, 1);
  for (const { sql } of calls) {
    assertPaidActiveMembership(sql);
    assert.match(sql, /u.role = 'member' AND u.is_active = TRUE AND \(/);
    assert.match(sql, /WHERE s.user_id = u.id AND/);
    assert.match(sql, /FROM day_pass_payments dp/);
  }
  // Count and page use identical candidate restrictions; lateral details must also be paid.
  assert.equal(calls[1].sql.split("mp.status = 'confirmed'").length - 1, 2);
  assert.deepEqual(calls[1].values, ['%11\\_\\%%', 10, 10]);
  assert.match(calls[1].sql, /u.id::text ILIKE/); assert.match(calls[1].sql, /Asia\/Jakarta/);
  assert.match(calls[1].sql, /u.is_active AND/); assert.match(calls[1].sql, /checked_in_today/);
  assert.match(calls[1].sql, /WHEN s.status = 'expired' OR \(s.status = 'active' AND[\s\S]*?\) THEN 'expired'/);
});
test('member picker returns empty page when no paid active membership matches', async t => {
  t.mock.method(pool, 'query', async sql => {
    assertPaidActiveMembership(sql);
    return { rows: /COUNT/.test(sql) ? [{ total: 0 }] : [] };
  });
  assert.deepEqual(await service.listCheckInMembers({ page: 1, limit: 20 }), {
    items: [], pagination: { page: 1, limit: 20, total: 0 }
  });
});
test('real HTTP routes enforce authentication, admin authorization and strict inputs', async t => {
  let accountRole = 'admin';
  t.mock.method(pool, 'query', async (sql) => {
    assert.match(sql, /SELECT id, role, is_active, auth_version FROM users/);
    return { rows: [{ id, role: accountRole, is_active: true, auth_version: 0 }] };
  });
  t.mock.method(pool, 'connect', async () => assert.fail('Validation must stop before transaction'));
  const app = express(); app.use(express.json()); app.use('/attendance', router);
  const server = app.listen(0, '127.0.0.1'); await once(server, 'listening');
  const fetch = localFetch(t, server);
  t.after(() => new Promise(resolve => { server.close(resolve); server.closeAllConnections(); }));
  const base = `http://127.0.0.1:${server.address().port}/attendance`;
  const token = signAccessToken({ id, role: 'admin', auth_version: 0 });
  const request = (path, body, auth = true) => fetch(base + path, { method: body === undefined ? 'GET' : 'POST', headers: { 'Content-Type': 'application/json', ...(auth ? { Authorization: `Bearer ${token}` } : {}) }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
  assert.equal((await request('/check-in/manual', { member_id: id }, false)).status, 401);
  assert.equal((await request('/check-in/members', undefined, false)).status, 401);
  accountRole = 'member';
  assert.equal((await request('/check-in/manual', { member_id: id })).status, 403);
  assert.equal((await request('/check-in/members')).status, 403);
  accountRole = 'admin';
  for (const body of [{}, { member_id: 'bad' }, { member_id: id, recorded_by: id }, { member_id: id, token_value: 'q'.repeat(32) }]) {
    assert.equal((await request('/check-in/manual', body)).status, 400);
  }
  for (const query of ['?page=0', '?limit=101', '?q=' + 'x'.repeat(121), '?unknown=1']) {
    assert.equal((await request('/check-in/members' + query)).status, 400);
  }
  assert.equal((await request('/check-in', { member_id: id })).status, 400);
});
test('real HTTP manual and QR routes reject membership no longer eligible at locked read', async t => {
  const { errorHandler } = await import('../src/middleware/errorHandler.js');
  const steps = [begin, userStep(), membershipStep([]), dayPassStep([]), rollback,
    begin, { sql: /SELECT created_by FROM qr_tokens/, rows: [{ created_by: id }] }, userStep(),
    { sql: /FROM qr_tokens.*created_by[\s\S]*FOR UPDATE/, rows: [{ id: 'token' }] }, membershipStep([]), rollback];
  mockClient(t, steps);
  t.mock.method(pool, 'query', async sql => {
    assert.match(sql, /SELECT id, role, is_active, auth_version FROM users/);
    return { rows: [{ id, role: 'admin', is_active: true, auth_version: 0 }] };
  });
  t.mock.method(console, 'error', () => {});
  const app = express(); app.use(express.json()); app.use('/attendance', router); app.use(errorHandler);
  const server = app.listen(0, '127.0.0.1'); await once(server, 'listening');
  const fetch = localFetch(t, server);
  t.after(() => new Promise(resolve => { server.close(resolve); server.closeAllConnections(); }));
  const token = signAccessToken({ id, role: 'admin', auth_version: 0 });
  for (const [path, body] of [['/check-in/manual', { member_id: id }], ['/check-in', { token_value: 'q'.repeat(32) }]]) {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/attendance${path}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify(body)
    });
    assert.equal(response.status, 403);
    assert.deepEqual(await response.json(), { success: false, message: 'Membership tidak aktif. Check-in ditolak.', errors: [] });
  }
});
test.after(async () => pool.end());
