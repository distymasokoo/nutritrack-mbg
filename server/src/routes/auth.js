import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { query } from '../db.js';
import { ah, AppError } from '../errors.js';
import { requireAuth, signToken } from '../auth.js';

const r = Router();

const loginSchema = z.object({
  email: z.string({ required_error: 'Email wajib diisi' }).trim().toLowerCase().email('Format email tidak valid'),
  password: z.string({ required_error: 'Password wajib diisi' }).min(1, 'Password wajib diisi'),
});

const USER_COLS = `u.user_id, u.full_name, u.email, u.phone, u.user_role, u.school_id, u.kitchen_id, u.is_active,
                   s.school_name, k.kitchen_name`;

r.post(
  '/login',
  ah(async (req, res) => {
    const { email, password } = loginSchema.parse(req.body);
    const { rows } = await query(
      `SELECT ${USER_COLS}, u.password_hash
         FROM ms_user u
         LEFT JOIN ms_school s ON s.school_id = u.school_id
         LEFT JOIN ms_kitchen k ON k.kitchen_id = u.kitchen_id
        WHERE LOWER(u.email) = $1`,
      [email],
    );
    const user = rows[0];
    const ok = user ? await bcrypt.compare(password, user.password_hash) : false;
    if (!ok) throw new AppError(401, 'Email atau password salah.');
    if (!user.is_active) throw new AppError(403, 'Akun ini sedang dinonaktifkan. Hubungi Admin.');
    delete user.password_hash;
    res.json({ token: signToken(user), user });
  }),
);

r.get(
  '/me',
  requireAuth,
  ah(async (req, res) => {
    const { rows } = await query(
      `SELECT ${USER_COLS}
         FROM ms_user u
         LEFT JOIN ms_school s ON s.school_id = u.school_id
         LEFT JOIN ms_kitchen k ON k.kitchen_id = u.kitchen_id
        WHERE u.user_id = $1`,
      [req.user.user_id],
    );
    if (!rows[0] || !rows[0].is_active) throw new AppError(401, 'Akun tidak aktif, silakan masuk lagi.');
    res.json(rows[0]);
  }),
);

export default r;
