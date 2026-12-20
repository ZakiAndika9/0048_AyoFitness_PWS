import assert from 'node:assert/strict';
import { test } from 'node:test';

// Route imports create a lazy pg Pool. Never point tests at configured application DB.
process.env.DATABASE_URL = 'postgresql://test:test@127.0.0.1:1/unused';
process.env.JWT_ACCESS_SECRET = 'profile-tests-only-access-secret';
process.env.JWT_REFRESH_SECRET = 'profile-tests-only-refresh-secret';

const { default: router } = await import('../src/routes/auth.routes.js');
const { requireAuth, createRequireAuth } = await import('../src/middleware/auth.js');
const { updateMe } = await import('../src/controllers/authController.js');
const { signAccessToken, signRefreshToken } = await import('../src/utils/jwt.js');
const { pool } = await import('../src/db/pool.js');

const route = router.stack.find(({ route }) => route?.path === '/me' && route.methods.put)?.route;
assert.ok(route, 'PUT /me route must exist');
assert.equal(route.stack.length, 3, 'auth, validation, controller expected');
assert.equal(route.stack[0].handle, requireAuth);
assert.equal(route.stack[2].handle, updateMe);
const validateProfile = route.stack[1].handle;

function response() {
  return {
    statusCode: undefined,
    body: undefined,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
  };
}

function validate(body) {
  const req = { body };
  const res = response();
  let nextCalls = 0;
  validateProfile(req, res, () => { nextCalls++; });
  return { req, res, nextCalls };
}

// Invoke actual route middleware, stopping before persistence. No DB mocking needed.
for (const field of ['role', 'email', 'password', 'is_active', 'id', 'userId']) {
  test(`profile rejects forbidden field ${field}`, () => {
    const value = field === 'is_active' ? true : 'attacker-controlled';
    const { res, nextCalls } = validate({ name: 'Member Name', phone: '', [field]: value });
    assert.equal(nextCalls, 0);
    assert.equal(res.statusCode, 400);
    assert.equal(res.body.success, false);
    assert.ok(res.body.errors.some(({ field }) => field === 'body'));
  });
}

for (const [label, body] of [
  ['null body', null],
  ['array body', []],
  ['missing name', { phone: '' }],
  ['missing phone', { name: 'Member Name' }],
  ['null phone', { name: 'Member Name', phone: null }],
  ['numeric phone', { name: 'Member Name', phone: 12345678 }],
  ['short phone', { name: 'Member Name', phone: '1234567' }],
  ['long phone', { name: 'Member Name', phone: '1'.repeat(31) }],
  ['whitespace phone', { name: 'Member Name', phone: '   ' }],
  ['blank name', { name: '  ', phone: '' }],
  ['short name', { name: ' A ', phone: '' }],
  ['long name', { name: 'A'.repeat(121), phone: '' }]
]) {
  test(`profile rejects ${label}`, () => {
    const { res, nextCalls } = validate(body);
    assert.equal(nextCalls, 0);
    assert.equal(res.statusCode, 400);
    assert.equal(res.body.success, false);
    assert.ok(res.body.errors.length > 0);
  });
}

for (const phone of ['', '12345678', '1'.repeat(30), '  08123456789  ']) {
  test(`profile accepts phone ${JSON.stringify(phone)} and trims input`, () => {
    const { req, res, nextCalls } = validate({ name: '  Member Name  ', phone });
    assert.equal(nextCalls, 1);
    assert.equal(res.statusCode, undefined);
    assert.deepEqual(req.body, { name: 'Member Name', phone: phone.trim() });
  });
}

test('auth chooses signed subject, not body or URL identity', async () => {
  const req = {
    headers: { authorization: `Bearer ${signAccessToken({ auth_version: 0, id: 'signed-user', role: 'member' })}` },
    body: { id: 'other-user', role: 'admin' },
    params: { id: 'other-user' },
    user: { id: 'preexisting-user', role: 'admin' }
  };
  const res = response();
  let nextCalls = 0;
  const guard = createRequireAuth(async (id) => {
    assert.equal(id, 'signed-user');
    return { id, role: 'member', is_active: true, auth_version: 0 };
  });
  await guard(req, res, () => { nextCalls++; });
  assert.equal(nextCalls, 1);
  assert.deepEqual(req.user, { id: 'signed-user', role: 'member' });
  assert.equal(res.statusCode, undefined);
});

for (const authorization of [undefined, 'Basic token', 'Bearer ', 'Bearer invalid',
  `Bearer ${signRefreshToken({ id: 'signed-user', auth_version: 0 })}`]) {
  test(`auth rejects invalid authorization case ${authorization === undefined ? 'missing' : authorization.startsWith('Bearer ey') ? 'refresh token' : JSON.stringify(authorization)}`, async () => {
    const req = { headers: { authorization } };
    const res = response();
    let nextCalls = 0;
    const guard = createRequireAuth(async () => { assert.fail('Invalid tokens must not query DB'); });
    await guard(req, res, () => { nextCalls++; });
    assert.equal(nextCalls, 0);
    assert.equal(res.statusCode, 401);
    assert.equal(res.body.success, false);
  });
}

for (const account of [undefined, { auth_version: 0, id: 'signed-user', role: 'admin', is_active: false }]) {
  test(`auth rejects ${account ? 'disabled' : 'deleted'} account with valid access token`, async () => {
    const guard = createRequireAuth(async () => account);
    const req = { headers: { authorization: `Bearer ${signAccessToken({ auth_version: 0, id: 'signed-user', role: 'admin' })}` } };
    const res = response();
    let nextCalls = 0;
    await guard(req, res, () => { nextCalls++; });
    assert.equal(nextCalls, 0);
    assert.equal(res.statusCode, 401);
    assert.equal(req.user, undefined);
  });
}

test('auth uses current DB role instead of stale token role', async () => {
  const guard = createRequireAuth(async (id) => ({ id, role: 'member', is_active: true, auth_version: 0 }));
  const req = { headers: { authorization: `Bearer ${signAccessToken({ auth_version: 0, id: 'signed-user', role: 'admin' })}` } };
  let nextCalls = 0;
  await guard(req, response(), () => { nextCalls++; });
  assert.equal(nextCalls, 1);
  assert.deepEqual(req.user, { id: 'signed-user', role: 'member' });
});

test('auth forwards DB errors without authenticating request', async () => {
  const expected = new Error('DB unavailable');
  const guard = createRequireAuth(async () => { throw expected; });
  const req = { headers: { authorization: `Bearer ${signAccessToken({ auth_version: 0, id: 'signed-user', role: 'admin' })}` } };
  const errors = [];
  const res = response();
  await guard(req, res, (error) => { errors.push(error); });
  assert.deepEqual(errors, [expected]);
  assert.equal(req.user, undefined);
  assert.equal(res.statusCode, undefined);
});

test('profile controller reads authenticated ID and forwards access errors before persistence', async () => {
  const expected = new Error('authenticated ID read sentinel');
  let idReads = 0;
  const req = {
    user: { get id() { idReads++; throw expected; } },
    body: { id: 'untrusted-user', name: 'Member Name', phone: '' },
    params: { id: 'untrusted-user' }
  };
  const res = response();
  const errors = [];
  await updateMe(req, res, (error) => { errors.push(error); });
  assert.equal(idReads, 1);
  assert.deepEqual(errors, [expected]);
  assert.equal(res.statusCode, undefined);
});

test.after(async () => {
  await pool.end();
});
