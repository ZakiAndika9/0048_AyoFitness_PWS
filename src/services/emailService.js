import nodemailer from 'nodemailer';

// Server-only credentials. Never log transport errors, email contents, or passwords.
export function smtpOptions() {
  return {
    host: process.env.SMTP_HOST?.trim(),
    port: Number(process.env.SMTP_PORT),
    secure: process.env.SMTP_SECURE === 'true',
    requireTLS: true,
    auth: {
      user: process.env.SMTP_USER?.trim(),
      pass: process.env.SMTP_PASS?.replace(/\s/g, '')
    },
    connectionTimeout: 5000,
    greetingTimeout: 5000,
    socketTimeout: 10000,
    logger: false,
    debug: false,
    tls: { minVersion: 'TLSv1.2', rejectUnauthorized: true }
  };
}

export function resetEmailConfigured() {
  const options = smtpOptions();
  const from = process.env.RESET_FROM_EMAIL?.trim() || '';
  const match = from.match(/<([^<>]+)>$/);
  const address = match ? match[1].trim() : from;
  return Boolean(options.host === 'smtp.gmail.com'
    && ((options.port === 465 && options.secure) || (options.port === 587 && !options.secure))
    && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(options.auth.user || '')
    && options.auth.pass && address.toLowerCase() === options.auth.user?.toLowerCase()
    && process.env.RESET_CODE_SECRET?.length >= 32);
}

function buildResetEmailText(code) {
  return [
    'Halo,',
    '',
    'Kami menerima permintaan untuk mereset kata sandi akun AyoFitness Anda.',
    '',
    `Kode Verifikasi Anda: ${code}`,
    '',
    'Kode ini berlaku selama 15 menit dan hanya dapat digunakan satu kali.',
    'Demi keamanan akun Anda, jangan bagikan kode ini kepada siapa pun.',
    '',
    'Jika Anda tidak meminta reset kata sandi, abaikan email ini — akun Anda tetap aman.',
    '',
    'Salam sehat,',
    'Tim AyoFitness',
    'Your Fitness, Your Hub'
  ].join('\n');
}

function buildResetEmailHtml(code) {
  const safeCode = String(code).replace(/[^0-9]/g, '');
  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Kode Reset Password AyoFitness</title>
</head>
<body style="margin:0;padding:0;background-color:#F5F6FA;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1D2230;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#F5F6FA;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:520px;background-color:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #E5E7EB;">
          <tr>
            <td style="height:4px;background-color:#FF4B0A;font-size:0;line-height:0;">&nbsp;</td>
          </tr>
          <tr>
            <td style="background-color:#1B1F2A;padding:24px 32px;">
              <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td style="vertical-align:middle;">
                    <div style="font-size:20px;font-weight:800;color:#FFFFFF;letter-spacing:-0.02em;line-height:1.2;">Ayo<span style="color:#FF7A00;">Fitness</span></div>
                    <div style="font-size:12px;color:#A0A7B8;margin-top:2px;">Your Fitness, Your Hub</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:32px 32px 24px 32px;">
              <h1 style="margin:0 0 12px 0;font-size:20px;font-weight:800;color:#1B1F2A;letter-spacing:-0.015em;">Kode Verifikasi Reset Kata Sandi</h1>
              <p style="margin:0 0 22px 0;font-size:14.5px;line-height:1.6;color:#4B5563;">
                Halo,<br />
                Kami menerima permintaan untuk mereset kata sandi akun <strong>AyoFitness</strong> Anda. Masukkan kode verifikasi berikut pada halaman reset kata sandi:
              </p>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 18px 0;">
                <tr>
                  <td align="center" style="background-color:#FFF4EE;border:1.5px solid #FFD4BF;border-radius:12px;padding:20px 16px;">
                    <div style="font-size:11px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:#EA580C;margin-bottom:6px;">Kode Verifikasi</div>
                    <div style="font-family:'SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace;font-size:34px;font-weight:800;letter-spacing:0.28em;color:#1B1F2A;padding-left:0.28em;">${safeCode}</div>
                  </td>
                </tr>
              </table>
              <p style="margin:0 0 20px 0;font-size:13px;line-height:1.55;color:#6B7280;text-align:center;">
                Berlaku selama <strong style="color:#1B1F2A;">15 menit</strong> &bull; Hanya dapat digunakan <strong style="color:#1B1F2A;">satu kali</strong>
              </p>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#F8FAFC;border-left:3px solid #FF4B0A;border-radius:0 8px 8px 0;">
                <tr>
                  <td style="padding:12px 14px;font-size:12.5px;line-height:1.55;color:#4B5563;">
                    <strong>Keamanan Akun:</strong> Jangan bagikan kode ini kepada siapa pun, termasuk pihak yang mengaku sebagai staf AyoFitness. Jika Anda tidak merasa meminta reset kata sandi, silakan abaikan email ini.
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:18px 32px;background-color:#F9FAFB;border-top:1px solid #EDEFF4;text-align:center;">
              <p style="margin:0;font-size:11.5px;color:#9CA3AF;line-height:1.5;">
                Email ini dikirim secara otomatis oleh sistem AyoFitness. Mohon tidak membalas email ini.<br />
                &copy; 2026 AyoFitness. All rights reserved.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

// Lazy construction reads configuration after dotenv initialization.
// Transport injection keeps unit tests independent of Gmail and real credentials.
export function createResetEmailSender({ transportFactory = nodemailer.createTransport } = {}) {
  return async (email, code) => {
    let transport;
    try {
      if (!resetEmailConfigured()) throw new Error();
      transport = transportFactory(smtpOptions());
      const result = await transport.sendMail({
        from: process.env.RESET_FROM_EMAIL.trim(),
        to: email,
        subject: 'Kode reset password AyoFitness',
        text: buildResetEmailText(code),
        html: buildResetEmailHtml(code)
      });
      if (!result.accepted?.some(address => address.toLowerCase() === email.toLowerCase())
        || result.rejected?.length) throw new Error();
    } catch (_) {
      throw new Error('Pengiriman email tidak tersedia.');
    } finally {
      transport?.close();
    }
  };
}

export async function verifyResetEmailConnection() {
  let transport;
  try {
    if (!resetEmailConfigured()) throw new Error();
    transport = nodemailer.createTransport(smtpOptions());
    await transport.verify();
  } catch (_) {
    throw new Error('Koneksi SMTP gagal. Periksa jaringan, Gmail pengirim, dan App Password.');
  } finally {
    transport?.close();
  }
}

export const sendPasswordResetEmail = createResetEmailSender();
