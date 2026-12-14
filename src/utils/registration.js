import { z } from 'zod';

const emailPattern = /^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i;
export function normalizePhone(value) {
  const phone = value.trim();
  if (!phone) return null;
  if (phone.startsWith('08')) return '+62' + phone.slice(1);
  if (phone.startsWith('62')) return '+' + phone;
  return phone;
}
export const registrationSchema = z.object({
  name: z.string().trim().superRefine((value, ctx) => {
    const message = !value ? 'Nama lengkap wajib diisi.' : value.length < 2 ? 'Nama minimal 2 karakter.' : value.length > 50 ? 'Nama maksimal 50 karakter.' : /\p{N}/u.test(value) ? 'Nama tidak boleh mengandung angka.' : null;
    if (message) ctx.addIssue({ code: 'custom', message });
  }),
  email: z.string().trim().toLowerCase().superRefine((value, ctx) => {
    const message = !value ? 'Alamat email wajib diisi.' : value.length > 254 ? 'Alamat email maksimal 254 karakter.' : !emailPattern.test(value) || value.split('@')[0].length > 64 ? 'Format alamat email tidak valid.' : null;
    if (message) ctx.addIssue({ code: 'custom', message });
  }),
  password: z.string().superRefine((value, ctx) => {
    const message = !value ? 'Kata sandi wajib diisi.' : value.length < 8 ? 'Kata sandi minimal 8 karakter.' : value.length > 64 ? 'Kata sandi maksimal 64 karakter.' : !/\p{L}/u.test(value) || !/\p{N}/u.test(value) ? 'Kata sandi harus mengandung huruf dan angka.' : null;
    if (message) ctx.addIssue({ code: 'custom', message });
  }),
  phone: z.string().nullish().transform(value => value == null ? null : value.trim()).superRefine((value, ctx) => {
    if (!value) return;
    const message = !/^\+?[0-9]+$/.test(value) ? 'Format nomor telepon tidak valid.' : !/^\+628[1-9][0-9]{7,10}$/.test(normalizePhone(value)) ? 'Nomor telepon harus menggunakan nomor Indonesia yang valid.' : null;
    if (message) ctx.addIssue({ code: 'custom', message });
  }).transform(value => value ? normalizePhone(value) : null)
}).strict('Field tidak diizinkan pada registrasi.');
