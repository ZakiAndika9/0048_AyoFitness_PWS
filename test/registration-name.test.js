import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.DATABASE_URL = 'postgresql://test:test@127.0.0.1:1/unused';
const { default: router } = await import('../src/routes/auth.routes.js');
const { pool } = await import('../src/db/pool.js');
const route = router.stack.find(({ route }) => route?.path === '/register')?.route;
const validate = route.stack[0].handle;

for (const name of ['Muhammad Zaki Andika', 'Muhammad', '  Muhammad  Zaki Andika  ', 'Émile Zaki', 'MUHAMMAD ZAKI']) {
  test(`registration accepts capitalized name: ${name}`, () => {
    let passed = false;
    const req = { body: { name, email: 'member@example.test', password: 'ValidPassword123' } };
    const res = { status() { return this; }, json() { assert.fail('Unexpected validation failure'); } };
    validate(req, res, () => { passed = true; });
    assert.equal(passed, true);
    assert.equal(req.body.name, name.trim());
  });
}
for (const [input, expected] of [['zaki Andika', 'Zaki Andika'], ['MUHAMMAD zAKI ANDIKA', 'Muhammad Zaki Andika'], ['  zaki   andika  ', 'Zaki Andika'], ['?mile zaki', '?mile Zaki']]) {
  test(`registration normalizes mixed case: ${input}`, async () => {
    const { normalizeRegistrationName } = await import('../src/utils/name.js');
    let passed = false;
    validate({ body: { name: input, email: 'member@example.test', password: 'ValidPassword123' } },
      { status() { return this; }, json() { assert.fail('Unexpected rejection'); } }, () => { passed = true; });
    assert.equal(passed, true);
    assert.equal(normalizeRegistrationName(input), expected);
  });
}
for (const name of ['Zaki123', '123', 'Zaki \u0662', 'Zaki \uff12', 'Zaki \u00b2', 'A'.repeat(51)]) {
  test(`registration rejects numeric or oversized name: ${name}`, () => {
    let status;
    const res = { status(code) { status = code; return this; }, json(body) { assert.equal(body.success, false); } };
    validate({ body: { name, email: 'member@example.test', password: 'ValidPassword123' } }, res,
      () => assert.fail('Invalid name reached controller'));
    assert.equal(status, 400);
  });
}
test('registration accepts exactly 50 characters', () => {
  let passed = false;
  validate({ body: { name: 'a'.repeat(50), email: 'member@example.test', password: 'ValidPassword123' } },
    { status() { return this; }, json() { assert.fail('Unexpected rejection'); } }, () => { passed = true; });
  assert.equal(passed, true);
});
test.after(async () => pool.end());
