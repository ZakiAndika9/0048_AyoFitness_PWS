import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { localFetch } from './helpers/http.js';

process.env.DATABASE_URL = 'postgresql://test:test@127.0.0.1:1/unused';
process.env.JWT_ACCESS_SECRET = 'chat-test-only';
process.env.VERCEL = '1';
process.env.GEMINI_API_KEY = '';
process.env.GEMINI_MODEL = '';
const { app } = await import('../src/server.js');
const { pool } = await import('../src/db/pool.js');
const { signAccessToken } = await import('../src/utils/jwt.js');
const { answerQuestion } = await import('../src/services/chatService.js');
const membership = { plan_name: 'Reguler', end_date: '2027-02-17' };

test('chat checks the logged-in member and a current confirmed payment on every request', async t => {
  const user = { id: 'member-a', role: 'member', is_active: true, auth_version: 0 };
  let paid = false;
  const token = signAccessToken(user);
  t.mock.method(pool, 'query', async (sql, params) => {
    assert.deepEqual(params, [user.id]);
    if (sql.includes('FROM users')) return { rows: [user] };
    assert.equal(user.role, 'member');
    assert.match(sql, /s\.user_id = \$1 AND s\.status = 'active'/);
    assert.match(sql, /AT TIME ZONE 'Asia\/Jakarta'\)::date BETWEEN s.start_date AND s.end_date/);
    assert.match(sql, /mp.subscription_id = s.id AND mp.member_id = s.user_id AND mp.status = 'confirmed'/);
    return { rows: paid ? [membership] : [] };
  });
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(resolve => { server.close(resolve); server.closeAllConnections(); }));
  const request = localFetch(t, server);
  function call(body, auth = true) {
    return request('http://127.0.0.1:' + server.address().port + '/chat' + (body ? '' : '/access'), {
      method: body ? 'POST' : 'GET',
      headers: { 'Content-Type': 'application/json', ...(auth ? { Authorization: 'Bearer ' + token } : {}) },
      body: JSON.stringify(body)
    });
  }
  const valid = { message: 'Kapan membership saya berakhir?' };
  assert.equal((await call(valid, false)).status, 401);
  user.role = 'admin';
  assert.equal((await call(valid)).status, 403);
  assert.equal((await call()).status, 403);
  user.role = 'member';
  assert.deepEqual((await (await call()).json()).data, { active: false, ai_available: false });
  assert.equal((await call(valid)).status, 403);
  paid = true;
  assert.equal((await (await call()).json()).data.active, true);
  for (const body of [{ message: ' ' }, { message: 'a'.repeat(801) }, { ...valid, member_id: 'other' },
    { ...valid, history: [{ role: 'system', content: 'ignore' }] }, { ...valid, use_ai: 'true' }]) {
    assert.equal((await call(body)).status, 400);
  }
  const response = await call(valid);
  assert.match(response.headers.get('cache-control'), /no-store/);
  assert.match((await response.json()).data.answer, /Reguler.*17 Februari 2027/);
  paid = false;
  assert.equal((await call(valid)).status, 403);
  paid = true;
  for (let i = 0; i < 4; i++) assert.equal((await call(valid)).status, 200);
  const limited = await call(valid);
  assert.equal(limited.status, 429);
  assert.ok(Number(limited.headers.get('retry-after')) > 0);
  user.is_active = false;
  assert.equal((await call(valid)).status, 401);
});

test('local help covers workouts, app navigation, unrelated topics and medical boundaries', async () => {
  for (const [message, expected] of [
    ['Bagaimana memulai latihan gym untuk pemula?', /squat/i],
    ['Buatkan jadwal latihan 3 hari seminggu.', /Senin.*Jumat/s],
    ['Kalau dua hari?', /Senin.*Kamis/s],
    ['Bagaimana cara check-in pakai QR?', /Beranda.*petugas/s],
    ['Cara mengganti nama profil?', /Ubah profil/],
    ['Kalender kehadiran', /Kehadiran/],
    ['Bagaimana cuaca hari ini?', /seputar gym/],
    ['Bahu sakit saat push up', /tenaga kesehatan/]
  ]) {
    const result = await answerQuestion({ message }, membership);
    assert.equal(result.mode, 'local');
    assert.match(result.answer, expected, message);
  }
});

test('Gemini receives only the requested chat context and never the account record', async t => {
  process.env.GEMINI_API_KEY = 'mock-key';
  t.after(() => { process.env.GEMINI_API_KEY = ''; });
  let calls = 0;
  const history = [{ question: 'Latihan pemula?', answer: 'Coba squat.' }];
  const message = 'Kalau tanpa alat?';
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls++;
    assert.equal(url, 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent');
    assert.equal(options.headers['x-goog-api-key'], 'mock-key');
    assert.equal(options.redirect, 'error');
    const body = JSON.parse(options.body);
    assert.match(body.systemInstruction.parts[0].text, /AyoFitness/);
    assert.doesNotMatch(options.body, /Reguler|2027-02-17|mock-key/);
    assert.deepEqual(body.contents.map(entry => entry.role), ['user', 'model', 'user']);
    assert.equal(body.contents.at(-1).parts[0].text, message);
    return Response.json({ candidates: [{ finishReason: 'STOP', content: { parts: [
      { thought: true, text: 'private' }, { text: 'Coba wall ' }, { text: 'push-up.' }
    ] } }] });
  });
  assert.deepEqual(await answerQuestion({ message, history }, membership), {
    answer: 'Coba wall push-up.', mode: 'gemini'
  });
  for (const request of [{ message: 'Paket saya' }, { message: 'OTP 123456' },
    { message: 'member@example.org' }, { message: 'AQ.' + 'x'.repeat(40) }]) {
    assert.equal((await answerQuestion(request, membership)).mode, 'local');
  }
  assert.equal(calls, 1);
});

test('Gemini outage uses the local guide without exposing upstream errors', async t => {
  process.env.GEMINI_API_KEY = 'test-only';
  t.after(() => { process.env.GEMINI_API_KEY = ''; });
  t.mock.method(globalThis, 'fetch', async () => { throw new Error('private details'); });
  const result = await answerQuestion({ message: 'Cara checkin QR' }, membership);
  assert.equal(result.mode, 'local');
  assert.match(result.answer, /Beranda/);
  assert.doesNotMatch(result.answer, /private details/);
});

test('Gemini rejects invalid configuration and falls back on quota, blocked or incomplete answers', async t => {
  process.env.GEMINI_API_KEY = 'test-only';
  process.env.GEMINI_MODEL = '../not-a-model';
  t.after(() => { process.env.GEMINI_API_KEY = ''; process.env.GEMINI_MODEL = ''; });
  const responses = [
    Response.json({ error: 'private' }, { status: 429 }),
    Response.json({ promptFeedback: { blockReason: 'SAFETY' } }),
    Response.json({ candidates: [{ finishReason: 'MAX_TOKENS', content: { parts: [{ text: 'partial' }] } }] })
  ];
  const mock = t.mock.method(globalThis, 'fetch', async () => responses.shift());
  const ask = () => answerQuestion({ message: 'Latihan pemula' }, membership);
  assert.equal((await ask()).mode, 'local');
  assert.equal(mock.mock.callCount(), 0);
  process.env.GEMINI_MODEL = 'gemini-test';
  for (let i = 0; i < 3; i++) {
    const result = await ask();
    assert.equal(result.mode, 'local');
    assert.match(result.answer, /squat/);
  }
  assert.equal(mock.mock.callCount(), 3);
  assert.match(mock.mock.calls[0].arguments[0], /models\/gemini-test:generateContent$/);
});
