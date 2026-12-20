import test from 'node:test';
import assert from 'node:assert/strict';
import { swaggerSpec as spec } from '../src/config/swagger.js';

process.env.DATABASE_URL = 'postgresql://test:test@127.0.0.1:1/unused';
process.env.VERCEL = '1';
const { app } = await import('../src/server.js');
const { requireAuth } = await import('../src/middleware/auth.js');
const { requireAdmin } = await import('../src/middleware/role.js');

test('Swagger covers all mounted Express API operations and their access requirements', () => {
  const remaining = new Set();
  for (const [path, methods] of Object.entries(spec.paths)) {
    for (const method of Object.keys(methods)) remaining.add(method + ' ' + path);
  }
  const routers = app.router.stack.filter(layer => layer.handle.stack);
  assert.ok(routers.length > 0);
  for (const layer of routers) {
    const base = Object.keys(spec.paths).map(path => '/' + path.split('/')[1]).find(prefix => layer.match(prefix));
    assert.ok(base, 'Missing Swagger router: ' + layer.handle.stack[0].route.path);
    for (const { route } of layer.handle.stack) {
      if (!route) continue;
      const path = base + (route.path === '/' ? '' : route.path.replace(/:(\w+)/g, '{$1}'));
      const handlers = route.stack.map(l => l.handle);
      for (const method of Object.keys(route.methods)) {
        const key = method + ' ' + path;
        assert.ok(remaining.delete(key), key);
        const op = spec.paths[path][method];
        assert.deepEqual(op.security, handlers.includes(requireAuth) ? [{ BearerAuth: [] }] : [], key);
        if (handlers.includes(requireAdmin)) {
          assert.match(op.description, /^Akses: Admin\./);
          assert.ok(op.responses[403], key);
        }
      }
    }
  }
  assert.ok(app.router.stack.some(l => l.route?.path === '/health' && l.route.methods.get));
  assert.deepEqual([...remaining], ['get /health']);
});

test('OpenAPI has unique operation IDs, resolved references and typed success/error responses', () => {
  const ids = new Set();
  for (const [path, methods] of Object.entries(spec.paths)) {
    for (const [method, op] of Object.entries(methods)) {
      assert.ok(op.operationId && !ids.has(op.operationId));
      ids.add(op.operationId);
      const id = op.parameters.find(p => p.in === 'path' && p.name === 'id' && p.required);
      assert.equal(Boolean(id), path.includes('{id}'));
      const hasBody = method === 'put' || (method === 'post' && !path.endsWith('/qr/regenerate'))
        || (method === 'delete' && path === '/membership-payments/{id}');
      assert.equal(Boolean(op.requestBody), hasBody, op.operationId);
      if (hasBody) {
        assert.equal(op.requestBody.required, true);
        const media = path.endsWith('/image') ? 'multipart/form-data' : 'application/json';
        assert.ok(op.requestBody.content[media].schema.$ref);
      }
      assert.ok(op.responses[200] || op.responses[201]);
      assert.ok(op.responses[500]);
      for (const [status, response] of Object.entries(op.responses)) {
        const schema = response.content['application/json'].schema;
        if (Number(status) < 300) {
          assert.deepEqual(schema.required, ['success', 'message', 'data']);
          assert.ok(schema.properties.data);
        } else assert.equal(schema.$ref, '#/components/schemas/ErrorResponse');
      }
    }
  }
  JSON.stringify(spec, (key, value) => {
    if (key === '$ref') {
      assert.match(value, /^#\/components\/schemas\//);
      assert.ok(spec.components.schemas[value.split('/').pop()], value);
    }
    return value;
  });
});

test('Payment cancellation, member profiles and uploads document the actual request fields', () => {
  const { schemas } = spec.components;
  const payments = spec.paths['/membership-payments/{id}'];
  assert.ok(payments.get.responses[200]);
  assert.equal(payments.delete.requestBody.content['application/json'].schema.$ref, '#/components/schemas/PaymentCancelRequest');
  assert.deepEqual(schemas.PaymentCancelRequest.required, ['reason']);
  assert.deepEqual(schemas.ProfileUpdateRequest.required, ['name', 'phone']);
  assert.equal(schemas.ProductImage.properties.image.format, 'binary');
  assert.equal(schemas.PaymentCreateRequest.then.properties.payment_confirmed.const, true);
});
