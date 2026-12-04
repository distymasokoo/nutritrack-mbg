import { z } from 'zod';

const msg = (field) => ({ required_error: `${field} wajib diisi`, invalid_type_error: `${field} tidak valid` });

export const str = (field, max) =>
  z.string(msg(field)).trim().min(1, `${field} wajib diisi`).max(max, `${field} maksimal ${max} karakter`);

export const optStr = (max) =>
  z
    .string()
    .trim()
    .max(max, `Maksimal ${max} karakter`)
    .optional()
    .nullable()
    .transform((v) => (v === undefined || v === null || v === '' ? null : v));

export const int = (field, min = 0) =>
  z.coerce.number(msg(field)).int(`${field} harus bilangan bulat`).min(min, `${field} minimal ${min}`);

export const num = (field, min = 0) => z.coerce.number(msg(field)).min(min, `${field} minimal ${min}`);

export const optNum = (field, min = 0) =>
  z
    .union([z.coerce.number(msg(field)).min(min, `${field} minimal ${min}`), z.literal(''), z.null()])
    .optional()
    .transform((v) => (v === '' || v === undefined ? null : v));

export const id = (prefix, digits, field) =>
  z
    .string(msg(field))
    .trim()
    .regex(new RegExp(`^${prefix}[0-9]{${digits}}$`), `${field} tidak valid`);

export const date = (field) => z.string(msg(field)).regex(/^\d{4}-\d{2}-\d{2}$/, `${field} harus format YYYY-MM-DD`);

// Menerima "YYYY-MM-DDTHH:mm" (input datetime-local) atau "YYYY-MM-DD HH:mm[:ss]".
export const datetime = (field) =>
  z
    .string(msg(field))
    .regex(/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2})?$/, `${field} harus berisi tanggal dan jam`)
    .transform((v) => v.replace('T', ' '));

export const optDatetime = (field) =>
  z
    .union([datetime(field), z.literal(''), z.null()])
    .optional()
    .transform((v) => (v === '' || v === undefined ? null : v));

export const time = (field) =>
  z.string(msg(field)).regex(/^\d{2}:\d{2}(:\d{2})?$/, `${field} harus format HH:mm`);

export const bool = z.coerce.boolean();

export const kitchenId = id('KT', 3, 'Dapur');
export const schoolId = id('SC', 3, 'Sekolah');
export const userId = id('US', 3, 'User');
export const menuId = id('MN', 3, 'Menu');
export const ingredientId = id('IG', 3, 'Bahan');
export const studentId = id('ST', 5, 'Siswa');
export const requirementId = id('MR', 5, 'Kebutuhan');
export const productionId = id('PR', 5, 'Produksi');
export const deliveryId = id('DL', 5, 'Pengiriman');
export const receiptId = id('RC', 5, 'Penerimaan');
export const distributionId = id('DS', 5, 'Distribusi');

export const activeBody = z.object({ is_active: z.boolean({ required_error: 'is_active wajib diisi' }) });

/** Memvalidasi req.params.id dengan skema ID tertentu. */
export const parseId = (schema, value) => schema.parse(value);
