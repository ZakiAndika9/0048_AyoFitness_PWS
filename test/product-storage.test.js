import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { once } from 'node:events';
import express from 'express';
import { localFetch } from './helpers/http.js';
import { uploadProductImage } from '../src/middleware/upload.js';
import { errorHandler } from '../src/middleware/errorHandler.js';
import { storageConfig, validateImage, saveImage, discardImage } from '../src/services/productStorage.js';

process.env.DATABASE_URL = 'postgresql://test:test@127.0.0.1:1/unused';
process.env.SUPABASE_URL = 'https://project-test.supabase.co';
process.env.SUPABASE_SECRET_KEY = 'sb_secret_dummy';
process.env.SUPABASE_STORAGE_BUCKET = 'product-images';
const { Product, sequelize } = await import('../src/models/index.js');
const { updateProductImage, deleteProductImage } = await import('../src/services/productService.js');
const file = { mimetype: 'image/png', buffer: await readFile(new URL('../public/assets/favicon.png', import.meta.url)) };

test('Vercel never falls back to temporary disk or incomplete storage configuration', () => {
  assert.equal(storageConfig({}), null);
  for (const env of [{ VERCEL: '1' }, { SUPABASE_URL: process.env.SUPABASE_URL },
    { SUPABASE_SECRET_KEY: 'x', SUPABASE_URL: 'https://other.example.com' }]) {
    assert.throws(() => storageConfig(env), { status: 503 });
  }
  assert.throws(() => validateImage({ ...file, mimetype: 'image/jpeg' }), { status: 400 });
});

test('Multer accepts one PNG, rejects mismatches, extra files and over 2 MiB', async t => {
  const app = express();
  app.post('/upload', uploadProductImage.single('image'), (req, res) => res.json({ ext: validateImage(req.file) }));
  t.mock.method(console, 'error', () => {});
  app.use(errorHandler);
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  const send = localFetch(t, server);
  for (const [buffers, status] of [
    [[file.buffer], 200], [[Buffer.from('invalid')], 400],
    [[file.buffer, file.buffer], 400], [[Buffer.alloc(2097153)], 400]
  ]) {
    const form = new FormData();
    for (const data of buffers) form.append('image', new Blob([data], { type: 'image/png' }), 'example.png');
    const multipart = new Response(form);
    const res = await send('http://127.0.0.1:' + server.address().port + '/upload', {
      method: 'POST', headers: { 'content-type': multipart.headers.get('content-type') },
      body: Buffer.from(await multipart.arrayBuffer())
    });
    assert.equal(res.status, status);
    if (status === 200) assert.equal((await res.json()).ext, '.png');
  }
});

function mockStorage(t) {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.ok(url.startsWith('https://project-test.supabase.co/storage/v1/'));
    assert.equal(options.headers.apikey, 'sb_secret_dummy');
    assert.equal(options.headers.Authorization, undefined);
    calls.push({ url, ...options });
    return Response.json(options.method === 'GET' ? { public: true } : {});
  });
  return calls;
}

test('upload and deletion only manage objects in this project and product prefix', async t => {
  const calls = mockStorage(t);
  const url = await saveImage(file);
  assert.match(url, /\/object\/public\/product-images\/products\/product-[a-f0-9-]+\.png$/);
  assert.equal(calls[1].body, file.buffer);
  assert.equal(calls[1].method, 'POST');
  await discardImage(url.replace('project-test', 'foreign'));
  await discardImage(url + '/../other.png');
  assert.equal(calls.length, 2);
  await discardImage(url);
  assert.equal(calls[2].method, 'DELETE');
  assert.deepEqual(JSON.parse(calls[2].body), { prefixes: ['products/' + url.split('/').pop()] });
});

test('private bucket or failed upstream request produces a sanitized 503', async t => {
  for (const result of [Response.json({ public: false }), new Response('sensitive details', { status: 403 })]) {
    t.mock.method(globalThis, 'fetch', async () => result);
    await assert.rejects(saveImage(file), { status: 503, code: 'STORAGE_UNAVAILABLE' });
  }
});

test('database failure cleans up new file without deleting the previous one', async t => {
  const calls = mockStorage(t);
  t.mock.method(sequelize, 'transaction', async callback => callback({ LOCK: { UPDATE: 'UPDATE' } }));
  t.mock.method(Product, 'findByPk', async () => ({
    image_path: 'previous', async update() { throw new Error('update failed'); }
  }));
  await assert.rejects(updateProductImage('id', file), /update failed/);
  assert.equal(calls.length, 3);
  assert.ok(calls[1].url.endsWith(JSON.parse(calls[2].body).prefixes[0]));
});

test('deleting a photo releases its object only after the product transaction commits', async t => {
  const calls = mockStorage(t);
  const url = await saveImage(file);
  const row = { image_path: url, async update(fields) { Object.assign(this, fields); } };
  t.mock.method(Product, 'findByPk', async () => row);
  t.mock.method(sequelize, 'transaction', async callback => {
    await callback({ LOCK: { UPDATE: 'UPDATE' } });
    assert.equal(calls.length, 2);
  });
  assert.equal((await deleteProductImage('id')).image_path, null);
  assert.equal(calls.at(-1).method, 'DELETE');
});
