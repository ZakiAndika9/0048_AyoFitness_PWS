import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.DATABASE_URL = 'postgresql://test:test@127.0.0.1:1/unused';
const { default: router } = await import('../src/routes/auth.routes.js');
const route = router.stack.find(layer => layer.route?.path === '/reset-password').route;
// Rate limiter first, body validator second; no controller or database access.
const validate = route.stack[1].handle;

for (const code of ['012345', '000000', '999999']) {
  test(`reset route accepts six digits including leading zeros: ${code}`, () => {
    let nextCalled = false;
    const req = { body: { email: 'member@example.com', code, password: 'NewPass123' } };
    validate(req, {}, () => { nextCalled = true; });
    assert.equal(nextCalled, true);
    assert.equal(req.body.code, code);
  });
}

for (const code of ['', '12345', '1234567', '12345678', 'abcdef', '12 456', 123456]) {
  test(`reset route rejects invalid code ${JSON.stringify(code)}`, () => {
    const res = {
      status(status) { this.code = status; return this; },
      json(body) { this.body = body; return this; }
    };
    validate({ body: { email: 'member@example.com', code, password: 'NewPass123' } }, res,
      () => assert.fail('Invalid reset code must not reach controller'));
    assert.equal(res.code, 400);
    assert.ok(res.body.errors.some(error => error.field === 'code'));
  });
}
