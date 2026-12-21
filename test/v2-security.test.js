import assert from 'node:assert/strict';
import { test } from 'node:test';
process.env.DATABASE_URL = 'postgresql://test:test@127.0.0.1:1/unused';
process.env.JWT_ACCESS_SECRET = 'test-only-access';
process.env.JWT_REFRESH_SECRET = 'test-only-refresh';
const { signRefreshToken, verifyRefreshToken } = await import('../src/utils/jwt.js');
const { requireAdmin } = await import('../src/middleware/role.js');
const { default: products } = await import('../src/routes/products.routes.js');
const { default: categories } = await import('../src/routes/categories.routes.js');
test('refresh tokens issued in same second have different jti and hash input', () => {
  const first = signRefreshToken({ id: 'test-member', auth_version: 0 });
  const second = signRefreshToken({ id: 'test-member', auth_version: 0 });
  assert.notEqual(first, second);
  assert.notEqual(verifyRefreshToken(first).jti, verifyRefreshToken(second).jti);
});
for (const [name, router] of [['products', products], ['categories', categories]]) {
  test(`${name} GET endpoints are admin-only`, () => {
    const gets = router.stack.filter(x => x.route?.methods.get);
    assert.equal(gets.length, 2);
    for (const {route} of gets) assert.ok(route.stack.some(x => x.handle === requireAdmin));
  });
}
