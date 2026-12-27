import assert from 'node:assert/strict';
import { test } from 'node:test';
import nodemailer from 'nodemailer';
import { createResetEmailSender, resetEmailConfigured, smtpOptions } from '../src/services/emailService.js';

function configure(t) {
  const values = {
    SMTP_HOST: 'smtp.gmail.com', SMTP_PORT: '465', SMTP_SECURE: 'true',
    SMTP_USER: 'sender@gmail.com', SMTP_PASS: 'abcd efgh ijkl mnop',
    RESET_FROM_EMAIL: 'AyoFitness <sender@gmail.com>', RESET_CODE_SECRET: 'a'.repeat(32)
  };
  const previous = Object.fromEntries(Object.keys(values).map(key => [key, process.env[key]]));
  Object.assign(process.env, values);
  t.after(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
}

test('Gmail TLS configuration and App Password normalization', t => {
  configure(t);
  assert.equal(resetEmailConfigured(), true);
  const options = smtpOptions();
  assert.equal(options.auth.pass, 'abcdefghijklmnop');
  assert.equal(options.secure, true);
  assert.equal(options.requireTLS, true);
  assert.equal(options.tls.rejectUnauthorized, true);
  assert.equal(options.logger, false);
  assert.equal(options.debug, false);
  process.env.SMTP_PORT = '587';
  assert.equal(resetEmailConfigured(), false);
  process.env.SMTP_SECURE = 'false';
  assert.equal(resetEmailConfigured(), true);
});

for (const [key, value] of [
  ['SMTP_HOST', ''], ['SMTP_USER', ''], ['SMTP_PASS', ''],
  ['SMTP_SECURE', 'false'], ['SMTP_PORT', '25'],
  ['RESET_FROM_EMAIL', 'other@gmail.com'], ['RESET_CODE_SECRET', 'short']
]) {
  test(`rejects invalid configuration ${key}`, async t => {
    configure(t);
    process.env[key] = value;
    assert.equal(resetEmailConfigured(), false);
    const sender = createResetEmailSender({ transportFactory: () => assert.fail('must not connect') });
    await assert.rejects(sender('recipient@gmail.com', '123456'), /Pengiriman email tidak tersedia/);
  });
}

test('SMTP sender builds code email and closes connection', async t => {
  configure(t);
  let closed = false;
  let message;
  const sender = createResetEmailSender({ transportFactory: options => {
    assert.equal(options.host, 'smtp.gmail.com');
    assert.equal(options.port, 465);
    return {
      async sendMail(mail) { message = mail; return { accepted: ['recipient@gmail.com'], rejected: [] }; },
      close() { closed = true; }
    };
  } });
  await sender('recipient@gmail.com', '012345');
  assert.equal(message.from, 'AyoFitness <sender@gmail.com>');
  assert.equal(message.to, 'recipient@gmail.com');
  assert.equal(message.subject, 'Kode reset password AyoFitness');
  assert.match(message.text, /012345/);
  assert.match(message.text, /15 menit/);
  assert.equal(closed, true);
});

for (const mode of ['auth', 'timeout', 'rejected', 'not-accepted']) {
  test(`SMTP ${mode} failure is sanitized and connection closed`, async t => {
    configure(t);
    let closed = false;
    const sender = createResetEmailSender({ transportFactory: () => ({
      async sendMail() {
        if (mode === 'auth' || mode === 'timeout') throw new Error('private password/server details');
        return { accepted: [], rejected: mode === 'rejected' ? ['recipient@gmail.com'] : [] };
      },
      close() { closed = true; }
    }) });
    await assert.rejects(sender('recipient@gmail.com', '123456'), {
      message: 'Pengiriman email tidak tersedia.'
    });
    assert.equal(closed, true);
  });
}

test('real Nodemailer builds MIME email without network delivery', async t => {
  configure(t);
  let raw;
  const sender = createResetEmailSender({ transportFactory: () => {
    const transport = nodemailer.createTransport({ streamTransport: true, buffer: true });
    return {
      async sendMail(mail) {
        const result = await transport.sendMail(mail);
        raw = result.message.toString();
        return { accepted: [result.envelope.to[0]], rejected: [] };
      },
      close() { transport.close(); }
    };
  } });
  await sender('recipient@gmail.com', '012345');
  assert.match(raw, /Subject: Kode reset password AyoFitness/);
  assert.match(raw, /To: recipient@gmail.com/);
  assert.match(raw, /012345/);
});
