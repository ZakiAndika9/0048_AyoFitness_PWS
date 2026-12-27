import assert from 'node:assert/strict';
import { test } from 'node:test';
import { errorHandler } from '../src/middleware/errorHandler.js';

function response() {
  return {
    status(code) { this.code = code; return this; },
    json(body) { this.body = body; return this; }
  };
}

test('public reset unavailability preserves 503 with fixed safe message', t => {
  t.mock.method(console, 'error', () => {});
  const res = response();
  errorHandler(Object.assign(new Error('private configuration detail'), {
    status: 503, publicError: true
  }), {}, res, () => {});
  assert.equal(res.code, 503);
  assert.deepEqual(res.body, {
    success: false,
    message: 'Layanan reset password tidak tersedia. Coba lagi nanti.',
    errors: []
  });
});

test('unmarked 503 never exposes provider details in production', t => {
  t.mock.method(console, 'error', () => {});
  const previous = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  try {
    const res = response();
    errorHandler(Object.assign(new Error('private provider detail'), { status: 503 }), {}, res, () => {});
    assert.equal(res.code, 500);
    assert.equal(res.body.message, 'Terjadi kesalahan pada server.');
  } finally {
    if (previous === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previous;
  }
});
