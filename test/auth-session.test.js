import assert from 'node:assert/strict';
import { test } from 'node:test';
import jwt from 'jsonwebtoken';

// Mock-only service tests. No PostgreSQL server, schema, or application secrets used.
process.env.DATABASE_URL = 'postgresql://test:test@127.0.0.1:1/unused';
process.env.JWT_ACCESS_SECRET = 'session-tests-only-access';
process.env.JWT_REFRESH_SECRET = 'session-tests-only-refresh';
const { pool } = await import('../src/db/pool.js');
const auth = await import('../src/services/authService.js');
const members = await import('../src/services/memberService.js');
const { createRequireAuth } = await import('../src/middleware/auth.js');
const { signAccessToken, signRefreshToken, verifyToken, verifyRefreshToken, hashToken } = await import('../src/utils/jwt.js');
const { hashPassword } = await import('../src/utils/password.js');
const password = 'Test-password-123';
const passwordHash = await hashPassword(password);
const account = () => ({ id: 'member-1', full_name: 'Member One', email: 'member@example.test',
  phone: null, role: 'member', is_active: true, auth_version: 0, password_hash: passwordHash });

function mockClient(t, steps) {
  const calls = [];
  const client = {
    async query(sql, values = []) {
      calls.push({ sql, values });
      const step = steps.shift();
      assert.ok(step, `Unexpected query: ${sql}`);
      assert.match(sql, step.sql);
      if (step.check) step.check(values, sql);
      return { rows: step.rows || [] };
    },
    release() { calls.push({ sql: 'RELEASE' }); }
  };
  t.mock.method(pool, 'connect', async () => client);
  t.mock.method(pool, 'query', async () => { assert.fail('Unexpected pool query / real database access'); });
  t.after(() => assert.equal(steps.length, 0, 'All expected transaction operations executed'));
  return calls;
}
const begin = () => ({ sql: /^BEGIN$/ });
const commit = () => ({ sql: /^COMMIT$/ });
const rollback = () => ({ sql: /^ROLLBACK$/ });
const userLock = (user) => ({ sql: /^SELECT .* FROM users .*FOR UPDATE$/s, rows: user ? [user] : [] });
const revokeRefresh = () => ({ sql: /^UPDATE refresh_tokens SET revoked_at/ });
const revokeQr = () => ({ sql: /^UPDATE qr_tokens SET is_active = FALSE/ });

async function checkAccess(token, user) {
  const req = { headers: { authorization: `Bearer ${token}` } };
  const res = { status(code) { this.code = code; return this; }, json(body) { this.body = body; return this; } };
  let passed = false;
  await createRequireAuth(async () => user)(req, res, (error) => { assert.ifError(error); passed = true; });
  return { passed, code: res.code };
}

test('login commits refresh persistence before returning tokens; inactive login rolls back', async (t) => {
  const user = account();
  let storedHash;
  const calls = mockClient(t, [begin(), userLock(user), { sql: /^INSERT INTO refresh_tokens/, check(v) { storedHash = v[1]; } }, commit(),
    begin(), userLock({ ...user, is_active: false }), rollback()]);
  const result = await auth.login({ email: ' MEMBER@EXAMPLE.TEST ', password });
  assert.equal(verifyToken(result.accessToken).auth_version, 0);
  assert.equal(verifyRefreshToken(result.refreshToken).auth_version, 0);
  assert.equal(storedHash, hashToken(result.refreshToken));
  assert.equal(calls[1].values[0], user.email);
  assert.equal(calls[1].sql.includes('password_hash'), true);
  assert.equal(calls[3].sql, 'COMMIT');
  await assert.rejects(auth.login({ email: user.email, password }), { status: 401 });
});

test('wrong password rolls back after user lock without saving any refresh token', async (t) => {
  const user = account();
  mockClient(t, [begin(), userLock(user), rollback()]);
  await assert.rejects(auth.login({ email: user.email, password: 'wrong-password' }), {
    status: 401, message: 'Kata sandi salah.'
  });
});

test('refresh locks user FIRST, rotates once, then rejects replay', async (t) => {
  const user = account();
  const token = signRefreshToken(user);
  let newHash;
  const calls = mockClient(t, [begin(), userLock(user),
    { sql: /^SELECT id, user_id FROM refresh_tokens[\s\S]*FOR UPDATE$/, rows: [{ id: 'refresh-1', user_id: user.id }] },
    revokeRefresh(), { sql: /^INSERT INTO refresh_tokens/, check(v) { newHash = v[1]; } }, commit(),
    begin(), userLock(user), { sql: /^SELECT id, user_id FROM refresh_tokens/ }, rollback()]);
  const result = await auth.refresh(token);
  assert.notEqual(result.refreshToken, token);
  assert.notEqual(verifyRefreshToken(result.refreshToken).jti, verifyRefreshToken(token).jti);
  assert.equal(newHash, hashToken(result.refreshToken));
  assert.deepEqual(calls[2].values, [hashToken(token), user.id]);
  await assert.rejects(auth.refresh(token), { status: 401 });
});

test('refresh rejects current inactive, stale version, and mismatched token subject', async (t) => {
  const user = account();
  const token = signRefreshToken(user);
  mockClient(t, [begin(), userLock({ ...user, is_active: false }), rollback(),
    begin(), userLock({ ...user, auth_version: 1 }), rollback(),
    begin(), userLock(user), { sql: /^SELECT id, user_id FROM refresh_tokens/, rows: [{ id: 'wrong', user_id: 'other' }] }, rollback()]);
  for (let i = 0; i < 3; i++) await assert.rejects(auth.refresh(token), { status: 401 });
});

test('disable then reactivate keeps old access/refresh invalid and replaces QR with 32 hex chars', async (t) => {
  const user = account();
  const oldAccess = signAccessToken(user);
  const oldRefresh = signRefreshToken(user);
  const versionIncrement = { sql: /^UPDATE users SET/, check(_v, sql) { assert.match(sql, /auth_version = auth_version \+ 1/); }, rows: [{ ...user, is_active: false }] };
  mockClient(t, [begin(), userLock(user), versionIncrement, revokeQr(), revokeRefresh(), commit(),
    begin(), userLock({ ...user, is_active: false, auth_version: 1 }),
    { sql: /^UPDATE users SET/, rows: [{ ...user, auth_version: 1 }] }, revokeQr(), revokeRefresh(),
    { sql: /^INSERT INTO qr_tokens/, check(v) { assert.match(v[0], /^[0-9a-f]{32}$/); assert.equal(v[1], hashToken(v[0])); } }, commit(),
    begin(), userLock({ ...user, auth_version: 1 }), rollback()]);
  await members.updateMember(user.id, { is_active: false }, true);
  await members.updateMember(user.id, { is_active: true }, true);
  assert.deepEqual(await checkAccess(oldAccess, { ...user, auth_version: 1 }), { passed: false, code: 401 });
  assert.equal((await checkAccess(signAccessToken({ ...user, auth_version: 1 }), { ...user, auth_version: 1 })).passed, true);
  await assert.rejects(auth.refresh(oldRefresh), { status: 401 });
});

test('soft delete locks user, increments version, revokes QR and refresh in same transaction', async (t) => {
  const user = account();
  mockClient(t, [begin(), userLock(user), { sql: /^SELECT EXISTS/, rows: [{ has_history: true }] },
    { sql: /^UPDATE users SET is_active = FALSE, auth_version = auth_version \+ 1/ }, revokeQr(), revokeRefresh(), commit()]);
  assert.deepEqual(await members.deleteMember(user.id, 'admin-1'), { id: user.id, deletion: 'soft' });
});

test('legacy tokens without version rejected even for active version-zero account', async (t) => {
  const user = account();
  const legacyAccess = jwt.sign({ role: 'member' }, process.env.JWT_ACCESS_SECRET, { subject: user.id });
  assert.equal((await checkAccess(legacyAccess, user)).code, 401);
  t.mock.method(pool, 'connect', async () => assert.fail('Legacy refresh must fail before DB access'));
  const legacyRefresh = jwt.sign({}, process.env.JWT_REFRESH_SECRET, { subject: user.id, jwtid: 'legacy' });
  await assert.rejects(auth.refresh(legacyRefresh), { status: 401 });
});

test('public registration forces member, creates valid QR, grants no membership', async (t) => {
  const user = account();
  mockClient(t, [begin(), { sql: /^INSERT INTO users/, rows: [user], check(v, sql) {
    assert.match(sql, /'member', TRUE/); assert.equal(v.length, 4);
    assert.equal(v[0], 'Member One');
  } }, { sql: /^INSERT INTO qr_tokens/, check(v) { assert.match(v[0], /^[0-9a-f]{32}$/); } },
  { sql: /^INSERT INTO refresh_tokens/ }, commit()]);
  const result = await auth.register({ name: 'member oNE', email: user.email, password, role: 'admin', membership: 'active' });
  assert.equal(result.user.role, 'member');
  assert.equal(result.membership, undefined);
});

test.after(async () => { await pool.end(); });
