import assert from 'node:assert/strict';
import { test } from 'node:test';
import { registrationSchema } from '../src/utils/registration.js';
import { hashRegistrationPassword, hashPassword, comparePassword } from '../src/utils/password.js';

import { errorHandler } from '../src/middleware/errorHandler.js';

const valid = { name: "nur-aini O'Connor", email: ' Zaki@Gmail.com ', password: 'Zaki@2026' };
for (const [field, value, message] of [
  ['name', '', 'Nama lengkap wajib diisi.'], ['name', 'Zaki١٢٣', 'Nama tidak boleh mengandung angka.'],
  ['name', 'A', 'Nama minimal 2 karakter.'], ['name', 'a'.repeat(51), 'Nama maksimal 50 karakter.'],
  ['email', '', 'Alamat email wajib diisi.'], ['email', 'zaki@', 'Format alamat email tidak valid.'],
  ['email', 'z aki@gmail.com', 'Format alamat email tidak valid.'], ['email', 'a'.repeat(245) + '@gmail.com', 'Alamat email maksimal 254 karakter.'],
  ['password', '', 'Kata sandi wajib diisi.'], ['password', 'zaki123', 'Kata sandi minimal 8 karakter.'],
  ['password', '12345678', 'Kata sandi harus mengandung huruf dan angka.'], ['password', 'abcdefgh', 'Kata sandi harus mengandung huruf dan angka.'],
  ['password', 'a1'.repeat(33), 'Kata sandi maksimal 64 karakter.'], ['phone', '0812abc123', 'Format nomor telepon tidak valid.'],
  ['phone', '08123', 'Nomor telepon harus menggunakan nomor Indonesia yang valid.']
]) test(`registration rejects ${field}: ${message}`, () => {
  const result = registrationSchema.safeParse({ ...valid, [field]: value });
  assert.equal(result.success, false);
  assert.ok(result.error.issues.some(issue => issue.path[0] === field && issue.message === message));
});
for (const phone of ['081234567890', '6281234567890', '+6281234567890']) {
  test(`normalizes mobile ${phone}`, () => {
    const result = registrationSchema.parse({ ...valid, phone });
    assert.equal(result.phone, '+6281234567890');
    assert.equal(result.email, 'zaki@gmail.com');
  });
}
for (const phone of [undefined, null, '']) test(`optional phone ${phone}`, () => {
  assert.equal(registrationSchema.parse({ ...valid, phone }).phone, null);
});
test('duplicate email uses existing constraint and field envelope', (t) => {
  t.mock.method(console, 'error', () => {});
  let status;
  let payload;
  errorHandler({ code: '23505', constraint: 'users_email_key', message: 'internal duplicate detail' }, {},
    { status(code) { status = code; return this; }, json(body) { payload = body; } }, () => {});
  assert.equal(status, 409);
  assert.equal(payload.message, 'Alamat email sudah terdaftar.');
  assert.equal(payload.errors[0].field, 'email');
  assert.equal(JSON.stringify(payload).includes('internal duplicate'), false);
});
test('password preserves whitespace and unicode suffix beyond bcrypt byte boundary', async () => {
  const password = 'é'.repeat(60) + '1 X';
  assert.equal(registrationSchema.parse({ ...valid, password }).password, password);
  const hash = await hashRegistrationPassword(password);
  assert.equal(await comparePassword(password, hash), true);
  assert.equal(await comparePassword(password.slice(0, -1) + 'Y', hash), false);
  const legacy = await hashPassword('Legacy123');
  assert.equal(await comparePassword('Legacy123', legacy), true);
});
