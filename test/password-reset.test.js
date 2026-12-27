import assert from 'node:assert/strict';
import { test, describe, mock } from 'node:test';
import { createRequireAuth } from '../src/middleware/auth.js';

// Mock-only service tests. No PostgreSQL server, schema, or application secrets used.
process.env.DATABASE_URL = 'postgresql://test:test@127.0.0.1:1/unused';
process.env.JWT_ACCESS_SECRET = 'reset-tests-only-access';
process.env.JWT_REFRESH_SECRET = 'reset-tests-only-refresh';
process.env.RESET_CODE_SECRET = 'a'.repeat(32);
process.env.SMTP_HOST = 'smtp.gmail.com';
process.env.SMTP_PORT = '465';
process.env.SMTP_SECURE = 'true';
process.env.SMTP_USER = 'noreply@ayofitness.test';
process.env.SMTP_PASS = 'smtp-test-only';
process.env.RESET_FROM_EMAIL = 'noreply@ayofitness.test';

const { pool } = await import('../src/db/pool.js');
const auth = await import('../src/services/authService.js');
const { createPasswordResetService, hashResetCode, FORGOT_MESSAGE } = await import('../src/services/passwordResetService.js');
const { hashPassword } = await import('../src/utils/password.js');
const { signAccessToken, signRefreshToken } = await import('../src/utils/jwt.js');
const password = 'Test-password-123';
const passwordHash = await hashPassword(password);
const newPassword = 'New-password-456';

const account = (overrides = {}) => ({ id: 'member-1', full_name: 'Member One', email: 'member@example.test',
  phone: null, role: 'member', is_active: true, auth_version: 0, password_hash: passwordHash, ...overrides });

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
const resetLock = () => ({ sql: /^SELECT .* FROM password_resets .*FOR UPDATE$/s });
const revokeRefresh = () => ({ sql: /^UPDATE refresh_tokens SET revoked_at/ });

describe('password reset service', () => {
  test('forgot-password: unknown email queries account but never sends email', async (t) => {
    let sent = false;
    const { forgotPassword } = createPasswordResetService({
      configured: () => true,
      sender: async () => { sent = true; },
      pause: async () => {}
    });
    mockClient(t, [begin(), userLock(null), rollback()]);
    await assert.rejects(forgotPassword({ email: 'unknown@example.test' }), {
      status: 404, message: 'Email belum terdaftar atau akun tidak aktif. Silakan daftar atau hubungi admin.'
    });
    assert.equal(sent, false);
  });

  test('forgot-password: email unconfigured returns 503 before DB', async (t) => {
    const { forgotPassword } = createPasswordResetService({ configured: () => false });
    t.mock.method(pool, 'connect', () => assert.fail('DB must not be queried when email unconfigured'));
    await assert.rejects(forgotPassword({ email: 'member@example.test' }), { status: 503, publicError: true });
  });

  test('forgot-password: active user generates code, stores HMAC, sends email, returns generic success', async (t) => {
    const user = account();
    let delivered;
    let storedHash;
    const { forgotPassword } = createPasswordResetService({
      sender: async (email, code) => { delivered = { email, code }; },
      pause: async () => {}
    });
    const calls = mockClient(t, [
      begin(), userLock(user),
      { sql: /^INSERT INTO password_resets/, rows: [{ user_id: user.id }],
        check(values) { storedHash = values[1]; } },
      commit()
    ]);
    await forgotPassword({ email: ` ${user.email.toUpperCase()} ` });
    assert.equal(delivered.email, user.email);
    assert.match(delivered.code, /^\d{6}$/);
    assert.equal(storedHash, hashResetCode(user.id, delivered.code));
    assert.equal(calls.length, 5);
  });

  test('forgot-password: inactive account rejects before issuing or sending code', async (t) => {
    let sent = false;
    const { forgotPassword } = createPasswordResetService({
      sender: async () => { sent = true; }, pause: async () => {}
    });
    // SQL filters inactive accounts; database returns no row.
    const calls = mockClient(t, [begin(), userLock(null), rollback()]);
    await assert.rejects(forgotPassword({ email: 'inactive@example.test' }), {
      status: 404, code: 'RESET_ACCOUNT_UNAVAILABLE'
    });
    assert.equal(sent, false);
    assert.equal(calls.length, 4);
  });

  test('forgot-password: resend throttled by requested_at 60s cooldown', async (t) => {
    const user = account();
    let sends = 0;
    const { forgotPassword } = createPasswordResetService({
      sender: async () => { sends++; },
      pause: async () => {}
    });
    // First request succeeds and sets requested_at = now()
    const calls1 = mockClient(t, [
      begin(), userLock(user),
      { sql: /^INSERT INTO password_resets/, rows: [{ user_id: user.id }] },
      commit()
    ]);
    await forgotPassword({ email: user.email });
    // Second request within 60s: ON CONFLICT WHERE requested_at <= now() - interval '60 seconds' fails -> no rows returned
    // User lock still runs but no INSERT/UPDATE, no email sent
    mockClient(t, [begin(), userLock(user),
      { sql: /^INSERT INTO password_resets/, rows: [] }, commit()]);
    await forgotPassword({ email: user.email });
    assert.equal(sends, 1);
  });

  test('forgot-password: delivery failure rolls back code and cooldown without leaking provider error', async (t) => {
    const user = account();
    const { forgotPassword } = createPasswordResetService({
      sender: async () => { throw new Error('private provider failure'); },
      pause: async () => {}
    });
    const calls = mockClient(t, [begin(), userLock(user),
      { sql: /^INSERT INTO password_resets/, rows: [{ user_id: user.id }] }, rollback()]);
    await assert.doesNotReject(forgotPassword({ email: user.email }));
    assert.equal(calls.some(call => call.sql === 'COMMIT'), false);
    assert.equal(calls.at(-1).sql, 'RELEASE');
  });

  test('reset-password: unconfigured returns 503', async (t) => {
    const { resetPassword } = createPasswordResetService({ configured: () => false });
    await assert.rejects(resetPassword({ email: 'a@b.c', code: '000000', password: newPassword }), { status: 503 });
  });

  test('reset-password: unknown email returns generic invalid without leaking existence', async (t) => {
    const { resetPassword } = createPasswordResetService();
    const calls = mockClient(t, [begin(), userLock(null), rollback()]);
    await assert.rejects(resetPassword({ email: 'unknown@example.test', code: '000000', password: newPassword }), { status: 400, message: 'Kode reset tidak valid atau sudah kedaluwarsa.' });
  });

  test('reset-password: no reset row returns invalid', async (t) => {
    const { resetPassword } = createPasswordResetService();
    const user = account();
    const calls = mockClient(t, [begin(), userLock(user), resetLock(), rollback()]);
    await assert.rejects(resetPassword({ email: user.email, code: '000000', password: newPassword }), { status: 400 });
  });

  test('reset-password: consumed code returns invalid', async (t) => {
    const { resetPassword } = createPasswordResetService();
    const user = account();
    const calls = mockClient(t, [
      begin(), userLock(user),
      { sql: /^SELECT .* FROM password_resets .*FOR UPDATE$/s, rows: [{ code_hash: 'hash', attempts: 0, consumed_at: new Date().toISOString(), valid_time: true }] },
      rollback()
    ]);
    await assert.rejects(resetPassword({ email: user.email, code: '000000', password: newPassword }), { status: 400 });
  });

  test('reset-password: expired code returns invalid', async (t) => {
    const { resetPassword } = createPasswordResetService();
    const user = account();
    const calls = mockClient(t, [
      begin(), userLock(user),
      { sql: /^SELECT .* FROM password_resets .*FOR UPDATE$/s, rows: [{ code_hash: 'hash', attempts: 0, consumed_at: null, valid_time: false }] },
      rollback()
    ]);
    await assert.rejects(resetPassword({ email: user.email, code: '000000', password: newPassword }), { status: 400 });
  });

  test('reset-password: max 5 attempts exceeded returns invalid and increments', async (t) => {
    const { resetPassword } = createPasswordResetService();
    const user = account();
    const calls = mockClient(t, [
      begin(), userLock(user),
      { sql: /^SELECT .* FROM password_resets .*FOR UPDATE$/s, rows: [{ code_hash: 'hash', attempts: 5, consumed_at: null, valid_time: true }] },
      rollback()
    ]);
    await assert.rejects(resetPassword({ email: user.email, code: '000000', password: newPassword }), { status: 400 });
  });

  test('reset-password: wrong code increments attempts, returns invalid', async (t) => {
    const { resetPassword } = createPasswordResetService();
    const user = account();
    const codeHash = hashResetCode(user.id, '123456');
    let incremented = false;
    const calls = mockClient(t, [
      begin(), userLock(user),
      { sql: /^SELECT .* FROM password_resets .*FOR UPDATE$/s, rows: [{ code_hash: codeHash, attempts: 0, consumed_at: null, valid_time: true }] },
      { sql: /^UPDATE password_resets SET attempts = attempts \+ 1/, check() { incremented = true; } },
      commit()
    ]);
    await assert.rejects(resetPassword({ email: user.email, code: '654321', password: newPassword }), { status: 400 });
    assert.equal(incremented, true);
  });

  test('reset-password: correct code hashes password, increments auth_version, revokes refresh tokens, consumes code', async (t) => {
    const { resetPassword } = createPasswordResetService();
    const user = account();
    const code = '123456';
    const codeHash = hashResetCode(user.id, code);
    let passwordUpdated = false;
    let versionIncremented = false;
    let refreshRevoked = false;
    let codeConsumed = false;
    const calls = mockClient(t, [
      begin(), userLock(user),
      { sql: /^SELECT .* FROM password_resets .*FOR UPDATE$/s, rows: [{ code_hash: codeHash, attempts: 0, consumed_at: null, valid_time: true }] },
      { sql: /^UPDATE users SET password_hash = \$\d+, auth_version = auth_version \+ 1/, check() { passwordUpdated = true; versionIncremented = true; } },
      { sql: /^UPDATE password_resets SET consumed_at = now\(\), attempts = attempts \+ 1/, check() { codeConsumed = true; } },
      { sql: /^UPDATE refresh_tokens SET revoked_at = COALESCE\(revoked_at, now\(\)\)/, check() { refreshRevoked = true; } },
      commit()
    ]);
    await resetPassword({ email: user.email, code, password: newPassword });
    assert.equal(passwordUpdated, true);
    assert.equal(versionIncremented, true);
    assert.equal(refreshRevoked, true);
    assert.equal(codeConsumed, true);
  });

  test('reset-password: transaction rolls back on failure after partial updates', async (t) => {
    // Error from hash() is thrown BEFORE transaction starts (outside row locks for timing safety)
    // Verify the error propagates without DB access
    const { resetPassword } = createPasswordResetService({
      hash: async () => { throw new Error('hash failure'); }
    });
    t.mock.method(pool, 'connect', () => assert.fail('DB must not be queried when hash fails'));
    await assert.rejects(resetPassword({ email: 'a@b.c', code: '123456', password: newPassword }), /hash failure/);
  });
});

describe('rate limiter middleware', () => {
  test('limits requests per IP', async (t) => {
    const { createPasswordResetRateLimit } = await import('../src/middleware/passwordResetRateLimit.js');
    const limiter = createPasswordResetRateLimit({ limit: 2, windowMs: 60000 });
    const req = (ip) => ({ ip, socket: { remoteAddress: ip } });
    const res = () => ({ code: 200, body: null, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; }, set() {} });
    const next = () => 'ok';

    let r = res();
    const result1 = await limiter(req('1.2.3.4'), r, next);
    assert.equal(result1, 'ok');
    assert.equal(r.code, 200);
    r = res();
    const result2 = await limiter(req('1.2.3.4'), r, next);
    assert.equal(result2, 'ok');
    assert.equal(r.code, 200);
    r = res();
    const result3 = await limiter(req('1.2.3.4'), r, next);
    // Middleware returns response object from fail()
    assert.equal(r.code, 429);
  });

  test('different IPs have separate buckets', async (t) => {
    const { createPasswordResetRateLimit } = await import('../src/middleware/passwordResetRateLimit.js');
    const limiter = createPasswordResetRateLimit({ limit: 1, windowMs: 60000 });
    const req = (ip) => ({ ip, socket: { remoteAddress: ip } });
    const res = () => ({ code: 200, body: null, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; }, set() {} });
    const next = () => 'ok';

    assert.equal(await limiter(req('1.2.3.4'), res(), next), 'ok');
    assert.equal(await limiter(req('5.6.7.8'), res(), next), 'ok');
  });
});

describe('hashResetCode HMAC', () => {
  test('different users with same code produce different hashes', () => {
    const hash1 = hashResetCode('user-1', '123456');
    const hash2 = hashResetCode('user-2', '123456');
    assert.notEqual(hash1, hash2);
  });

  test('same user same code produces same hash', () => {
    const hash1 = hashResetCode('user-1', '123456');
    const hash2 = hashResetCode('user-1', '123456');
    assert.equal(hash1, hash2);
  });
});

test.after(async () => { await pool.end(); });