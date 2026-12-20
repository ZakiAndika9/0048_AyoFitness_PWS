import { z } from 'zod';

export const uuid = z.string().uuid('ID harus berupa UUID valid.');
export const idParams = z.object({ id: uuid });
export const date = z.iso.date('Tanggal harus valid dengan format YYYY-MM-DD.').refine(
  value => !value.startsWith('0000-'), 'Tahun tidak valid.'
);
export const pagination = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20)
};
export const positiveInteger = z.union([z.number(), z.string().trim().regex(/^\d+$/)])
  .pipe(z.coerce.number().int().positive().max(2147483647));
export const search = { ...pagination, q: z.string().trim().max(120).optional() };

export function catalogQuery(extra = {}) {
  return z.strictObject({
    ...search,
    ...extra,
    is_active: z.enum(['true', 'false']).optional()
  }).transform(({ is_active, ...filters }) => ({
    ...filters, isActive: is_active === undefined ? undefined : is_active === 'true'
  }));
}

export function periodQuery(fields) {
  return z.strictObject({ ...fields, from: date.optional(), to: date.optional() })
    .refine(data => !data.from || !data.to || data.from <= data.to, {
      message: 'Tanggal akhir tidak boleh sebelum tanggal mulai.', path: ['to']
    });
}

export function transactionQuery(maxSearchLength = 120) {
  return periodQuery({
    ...pagination,
    q: z.string().trim().max(maxSearchLength).optional(),
    status: z.enum(['confirmed', 'cancelled']).optional(),
    payment_method: z.enum(['cash', 'qris']).optional(),
    member_id: uuid.optional()
  });
}

export function updateSchemaOf(schema) {
  return schema.partial().refine(data => Object.keys(data).length > 0, 'Minimal satu data harus diisi.');
}

export const price = z.union([z.number(), z.string().trim().regex(/^\d{1,10}(?:\.\d{1,2})?$/)])
  .pipe(z.coerce.number().finite().nonnegative().max(9999999999.99))
  .refine(value => Number(value.toFixed(2)) === value, 'Harga maksimal dua angka desimal.');
