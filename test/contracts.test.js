import test from 'node:test';
import assert from 'node:assert/strict';
import { catalogQuery, date, price, transactionQuery } from '../src/routes/schemas.js';
import { swaggerSpec } from '../src/config/swagger.js';

process.env.DATABASE_URL = 'postgresql://test:test@127.0.0.1:1/unused';
const { sequelize, Sale, MembershipPayment } = await import('../src/models/index.js');
const { listSales, cancelSale } = await import('../src/services/saleService.js');
const { listMembershipPayments, cancelMembershipPayment } = await import('../src/services/membershipPaymentService.js');

test('five CRUDS resources expose all operations and searchable collections', () => {
  for (const resource of ['members', 'membership-plans', 'subscriptions', 'categories', 'products']) {
    const collection = swaggerSpec.paths['/' + resource];
    const detail = swaggerSpec.paths['/' + resource + '/{id}'];
    assert.ok(collection.post && collection.get && detail.get && detail.put && detail.delete, resource);
    for (const name of ['q', 'page', 'limit']) {
      assert.ok(collection.get.parameters.some(p => p.in === 'query' && p.name === name), resource + ' ' + name);
    }
  }
  assert.ok(swaggerSpec.paths['/products/{id}/image'].post.responses[503]);
});

test('catalog query preserves false, trims search, and rejects unknown parameters', () => {
  const schema = catalogQuery();
  assert.deepEqual(schema.parse({ q: '  gym ', is_active: 'false' }),
    { page: 1, limit: 20, q: 'gym', isActive: false });
  for (const query of [{ limit: '101' }, { page: '0' }, { role: 'admin' }, { is_active: '0' }]) {
    assert.equal(schema.safeParse(query).success, false);
  }
});

test('calendar dates and Jakarta ranges must be valid', () => {
  assert.equal(date.safeParse('2028-02-29').success, true);
  for (const invalid of ['2026-02-29', '2026-06-31', '0000-01-01', '31-12-2026']) {
    assert.equal(date.safeParse(invalid).success, false);
  }
  assert.equal(transactionQuery().safeParse({ from: '2026-02-02', to: '2026-01-01' }).success, false);
});

test('catalog price respects NUMERIC(12,2) and does not coerce empty input to zero', () => {
  for (const invalid of ['', ' ', null, true, -1, 0.001, 1e10, '1e7']) {
    assert.equal(price.safeParse(invalid).success, false);
  }
  assert.equal(price.parse('15000.25'), 15000.25);
  assert.equal(price.parse(0), 0);
});

test('Sequelize financial searches honor Jakarta dates, pagination and status without exposing internal fields', async t => {
  const statements = [];
  t.mock.method(sequelize, 'query', async sql => {
    statements.push(sql);
    return /count\(/i.test(sql) ? { count: 3 } : [];
  });
  for (const fetchPage of [listSales, listMembershipPayments]) {
    const data = await fetchPage({
      page: 2, limit: 2, from: '2026-01-31', to: '2026-01-31', status: 'cancelled', q: "O'Neil"
    });
    assert.equal(data.pagination.total, 3);
    assert.equal(statements.length, 2);
    for (const sql of statements) {
      assert.match(sql, /ILIKE '%O''Neil%'/);
      assert.match(sql, /2026-01-31 00:00:00/);
      assert.match(sql, /2026-02-01 00:00:00/);
      assert.doesNotMatch(sql, /request_snapshot|idempotency_key|password_hash/);
      if (fetchPage === listMembershipPayments) {
        assert.match(sql, /JOIN "subscriptions" AS "subscription"/);
        assert.match(sql, /END = 'cancelled'/);
      }
    }
    assert.ok(statements.some(sql => sql.includes('LIMIT 2 OFFSET 2')));
    statements.length = 0;
  }
});

for (const [model, cancel] of [[Sale, cancelSale], [MembershipPayment, cancelMembershipPayment]]) {
  test(model.name + ' cancellation locks the row and rejects an already cancelled record', async t => {
    const tx = { LOCK: { UPDATE: 'UPDATE' } };
    t.mock.method(sequelize, 'transaction', async callback => callback(tx));
    t.mock.method(model, 'findByPk', async (id, options) => {
      assert.equal(options.transaction, tx);
      assert.equal(options.lock, 'UPDATE');
      return { id, status: 'cancelled' };
    });
    await assert.rejects(cancel('id', 'Duplikat'), { status: 409 });
  });
}
