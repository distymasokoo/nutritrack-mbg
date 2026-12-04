import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { query } from '../db.js';
import { ah, notFound, badRequest } from '../errors.js';
import { requireRole } from '../auth.js';
import {
  str,
  optStr,
  int,
  optNum,
  activeBody,
  kitchenId,
  schoolId,
  userId,
  menuId,
  ingredientId,
  studentId,
} from '../validation.js';

const r = Router();
const phone = (f = 'Telepon') => str(f, 15).regex(/^[0-9+\-\s]{6,15}$/, `${f} hanya boleh angka (6-15 karakter)`);
const one = (rows, what) => {
  if (!rows[0]) throw notFound(what);
  return rows[0];
};

/* ============================== DAPUR ============================== */

const kitchenSchema = z.object({
  kitchen_name: str('Nama dapur', 100),
  address: str('Alamat', 255),
  phone: phone(),
  daily_capacity: int('Kapasitas harian', 1),
});

r.get(
  '/kitchens',
  requireRole('Admin', 'Kitchen', 'Officer', 'School'),
  ah(async (req, res) => {
    const u = req.user;
    const params = [];
    let where = '';
    if (u.user_role === 'Kitchen' || u.user_role === 'Officer') {
      params.push(u.kitchen_id);
      where = 'WHERE k.kitchen_id = $1';
    } else if (u.user_role === 'School') {
      params.push(u.school_id);
      where = 'WHERE k.kitchen_id = (SELECT kitchen_id FROM ms_school WHERE school_id = $1)';
    }
    const { rows } = await query(
      `SELECT k.*,
              (SELECT COUNT(*) FROM ms_school s WHERE s.kitchen_id = k.kitchen_id AND s.is_active) AS school_count
         FROM ms_kitchen k ${where}
        ORDER BY k.kitchen_id`,
      params,
    );
    res.json(rows);
  }),
);

r.post(
  '/kitchens',
  requireRole('Admin'),
  ah(async (req, res) => {
    const b = kitchenSchema.parse(req.body);
    const { rows } = await query(
      `INSERT INTO ms_kitchen (kitchen_name, address, phone, daily_capacity)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [b.kitchen_name, b.address, b.phone, b.daily_capacity],
    );
    res.status(201).json(rows[0]);
  }),
);

r.put(
  '/kitchens/:id',
  requireRole('Admin'),
  ah(async (req, res) => {
    const id = kitchenId.parse(req.params.id);
    const b = kitchenSchema.parse(req.body);
    const { rows } = await query(
      `UPDATE ms_kitchen SET kitchen_name = $1, address = $2, phone = $3, daily_capacity = $4
        WHERE kitchen_id = $5 RETURNING *`,
      [b.kitchen_name, b.address, b.phone, b.daily_capacity, id],
    );
    res.json(one(rows, 'Dapur'));
  }),
);

r.patch(
  '/kitchens/:id/active',
  requireRole('Admin'),
  ah(async (req, res) => {
    const id = kitchenId.parse(req.params.id);
    const { is_active } = activeBody.parse(req.body);
    const { rows } = await query('UPDATE ms_kitchen SET is_active = $1 WHERE kitchen_id = $2 RETURNING *', [
      is_active,
      id,
    ]);
    res.json(one(rows, 'Dapur'));
  }),
);

/* ============================= SEKOLAH ============================= */

const schoolSchema = z.object({
  kitchen_id: kitchenId,
  npsn: z.string({ required_error: 'NPSN wajib diisi' }).trim().regex(/^[0-9]{8}$/, 'NPSN harus 8 digit angka'),
  school_name: str('Nama sekolah', 100),
  school_level: z.enum(['SD', 'SMP', 'SMA', 'SMK'], { errorMap: () => ({ message: 'Jenjang harus SD/SMP/SMA/SMK' }) }),
  address: str('Alamat', 255),
  phone: phone(),
});

r.get(
  '/schools',
  requireRole('Admin', 'Kitchen', 'Officer', 'School'),
  ah(async (req, res) => {
    const u = req.user;
    const params = [];
    let where = '';
    if (u.user_role === 'Kitchen' || u.user_role === 'Officer') {
      params.push(u.kitchen_id);
      where = 'WHERE s.kitchen_id = $1';
    } else if (u.user_role === 'School') {
      params.push(u.school_id);
      where = 'WHERE s.school_id = $1';
    }
    const { rows } = await query(
      `SELECT s.*, k.kitchen_name,
              (SELECT COUNT(*) FROM ms_student st WHERE st.school_id = s.school_id AND st.is_active) AS student_count
         FROM ms_school s JOIN ms_kitchen k ON k.kitchen_id = s.kitchen_id
         ${where}
        ORDER BY s.school_id`,
      params,
    );
    res.json(rows);
  }),
);

r.post(
  '/schools',
  requireRole('Admin'),
  ah(async (req, res) => {
    const b = schoolSchema.parse(req.body);
    const { rows } = await query(
      `INSERT INTO ms_school (kitchen_id, npsn, school_name, school_level, address, phone)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [b.kitchen_id, b.npsn, b.school_name, b.school_level, b.address, b.phone],
    );
    res.status(201).json(rows[0]);
  }),
);

r.put(
  '/schools/:id',
  requireRole('Admin'),
  ah(async (req, res) => {
    const id = schoolId.parse(req.params.id);
    const b = schoolSchema.parse(req.body);
    const { rows } = await query(
      `UPDATE ms_school SET kitchen_id = $1, npsn = $2, school_name = $3, school_level = $4, address = $5, phone = $6
        WHERE school_id = $7 RETURNING *`,
      [b.kitchen_id, b.npsn, b.school_name, b.school_level, b.address, b.phone, id],
    );
    res.json(one(rows, 'Sekolah'));
  }),
);

r.patch(
  '/schools/:id/active',
  requireRole('Admin'),
  ah(async (req, res) => {
    const id = schoolId.parse(req.params.id);
    const { is_active } = activeBody.parse(req.body);
    const { rows } = await query('UPDATE ms_school SET is_active = $1 WHERE school_id = $2 RETURNING *', [
      is_active,
      id,
    ]);
    res.json(one(rows, 'Sekolah'));
  }),
);

/* =============================== USER ============================== */

const ROLES = ['Admin', 'School', 'Kitchen', 'Officer'];
const userBase = {
  full_name: str('Nama lengkap', 100),
  email: z.string({ required_error: 'Email wajib diisi' }).trim().toLowerCase().email('Format email tidak valid').max(100),
  phone: phone(),
  user_role: z.enum(ROLES, { errorMap: () => ({ message: 'Role tidak valid' }) }),
  school_id: z.union([schoolId, z.literal(''), z.null()]).optional(),
  kitchen_id: z.union([kitchenId, z.literal(''), z.null()]).optional(),
};
const password = z
  .string({ required_error: 'Password wajib diisi' })
  .min(8, 'Password minimal 8 karakter')
  .max(72, 'Password maksimal 72 karakter');

/** Menyesuaikan school_id/kitchen_id dengan aturan chk_user_role_link. */
function linkForRole(b) {
  const school = b.school_id || null;
  const kitchen = b.kitchen_id || null;
  if (b.user_role === 'Admin') return { school_id: null, kitchen_id: null };
  if (b.user_role === 'School') {
    if (!school) throw badRequest('User dengan role School wajib memilih sekolah.');
    return { school_id: school, kitchen_id: null };
  }
  if (!kitchen) throw badRequest(`User dengan role ${b.user_role} wajib memilih dapur.`);
  return { school_id: null, kitchen_id: kitchen };
}

const USER_COLS = `u.user_id, u.full_name, u.email, u.phone, u.user_role, u.school_id, u.kitchen_id, u.is_active,
                   u.created_at, s.school_name, k.kitchen_name`;

r.get(
  '/users',
  requireRole('Admin', 'Kitchen'),
  ah(async (req, res) => {
    const u = req.user;
    if (u.user_role === 'Kitchen') {
      // Dapur hanya boleh melihat Officer dari dapurnya sendiri (untuk penugasan).
      const { rows } = await query(
        `SELECT u.user_id, u.full_name, u.phone, u.user_role, u.kitchen_id, u.is_active
           FROM ms_user u
          WHERE u.user_role = 'Officer' AND u.kitchen_id = $1
          ORDER BY u.full_name`,
        [u.kitchen_id],
      );
      return res.json(rows);
    }
    const role = ROLES.includes(req.query.role) ? req.query.role : null;
    const { rows } = await query(
      `SELECT ${USER_COLS}
         FROM ms_user u
         LEFT JOIN ms_school s ON s.school_id = u.school_id
         LEFT JOIN ms_kitchen k ON k.kitchen_id = u.kitchen_id
        WHERE ($1::text IS NULL OR u.user_role = $1)
        ORDER BY u.user_id`,
      [role],
    );
    return res.json(rows);
  }),
);

r.post(
  '/users',
  requireRole('Admin'),
  ah(async (req, res) => {
    const b = z.object({ ...userBase, password }).parse(req.body);
    const link = linkForRole(b);
    const hash = await bcrypt.hash(b.password, 10);
    const { rows } = await query(
      `INSERT INTO ms_user (full_name, email, phone, password_hash, user_role, school_id, kitchen_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING user_id, full_name, email, phone, user_role, school_id, kitchen_id, is_active, created_at`,
      [b.full_name, b.email, b.phone, hash, b.user_role, link.school_id, link.kitchen_id],
    );
    res.status(201).json(rows[0]);
  }),
);

r.put(
  '/users/:id',
  requireRole('Admin'),
  ah(async (req, res) => {
    const id = userId.parse(req.params.id);
    const b = z.object(userBase).parse(req.body);
    const link = linkForRole(b);
    if (id === req.user.user_id && b.user_role !== 'Admin') {
      throw badRequest('Kamu tidak bisa mengubah role akunmu sendiri.');
    }
    const { rows } = await query(
      `UPDATE ms_user SET full_name = $1, email = $2, phone = $3, user_role = $4, school_id = $5, kitchen_id = $6
        WHERE user_id = $7
        RETURNING user_id, full_name, email, phone, user_role, school_id, kitchen_id, is_active, created_at`,
      [b.full_name, b.email, b.phone, b.user_role, link.school_id, link.kitchen_id, id],
    );
    res.json(one(rows, 'User'));
  }),
);

r.patch(
  '/users/:id/active',
  requireRole('Admin'),
  ah(async (req, res) => {
    const id = userId.parse(req.params.id);
    const { is_active } = activeBody.parse(req.body);
    if (id === req.user.user_id && !is_active) throw badRequest('Kamu tidak bisa menonaktifkan akunmu sendiri.');
    const { rows } = await query(
      'UPDATE ms_user SET is_active = $1 WHERE user_id = $2 RETURNING user_id, is_active',
      [is_active, id],
    );
    res.json(one(rows, 'User'));
  }),
);

r.patch(
  '/users/:id/password',
  requireRole('Admin'),
  ah(async (req, res) => {
    const id = userId.parse(req.params.id);
    const b = z.object({ password }).parse(req.body);
    const hash = await bcrypt.hash(b.password, 10);
    const { rows } = await query('UPDATE ms_user SET password_hash = $1 WHERE user_id = $2 RETURNING user_id', [
      hash,
      id,
    ]);
    one(rows, 'User');
    res.json({ message: 'Password berhasil diganti.' });
  }),
);

/* ============================== SISWA ============================== */

const studentSchema = z.object({
  nis: str('NIS', 20),
  student_name: str('Nama siswa', 100),
  gender: z.enum(['L', 'P'], { errorMap: () => ({ message: 'Jenis kelamin harus L atau P' }) }),
  grade: int('Kelas', 1).max(12, 'Kelas maksimal 12'),
  class_name: str('Rombel', 10),
});

r.get(
  '/students',
  requireRole('Admin', 'School'),
  ah(async (req, res) => {
    const u = req.user;
    const school = u.user_role === 'School' ? u.school_id : req.query.school_id || null;
    const q = String(req.query.q || '').trim();
    const { rows } = await query(
      `SELECT st.*, s.school_name
         FROM ms_student st JOIN ms_school s ON s.school_id = st.school_id
        WHERE ($1::text IS NULL OR st.school_id = $1)
          AND ($2 = '' OR st.student_name ILIKE '%' || $2 || '%' OR st.nis ILIKE '%' || $2 || '%')
        ORDER BY st.school_id, st.grade, st.class_name, st.student_name
        LIMIT 2000`,
      [school, q],
    );
    res.json(rows);
  }),
);

r.post(
  '/students',
  requireRole('School'),
  ah(async (req, res) => {
    const b = studentSchema.parse(req.body);
    const { rows } = await query(
      `INSERT INTO ms_student (school_id, nis, student_name, gender, grade, class_name)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [req.user.school_id, b.nis, b.student_name, b.gender, b.grade, b.class_name],
    );
    res.status(201).json(rows[0]);
  }),
);

r.put(
  '/students/:id',
  requireRole('School'),
  ah(async (req, res) => {
    const id = studentId.parse(req.params.id);
    const b = studentSchema.parse(req.body);
    const { rows } = await query(
      `UPDATE ms_student SET nis = $1, student_name = $2, gender = $3, grade = $4, class_name = $5
        WHERE student_id = $6 AND school_id = $7 RETURNING *`,
      [b.nis, b.student_name, b.gender, b.grade, b.class_name, id, req.user.school_id],
    );
    res.json(one(rows, 'Siswa'));
  }),
);

r.patch(
  '/students/:id/active',
  requireRole('School'),
  ah(async (req, res) => {
    const id = studentId.parse(req.params.id);
    const { is_active } = activeBody.parse(req.body);
    const { rows } = await query(
      'UPDATE ms_student SET is_active = $1 WHERE student_id = $2 AND school_id = $3 RETURNING *',
      [is_active, id, req.user.school_id],
    );
    res.json(one(rows, 'Siswa'));
  }),
);

/* =============================== MENU ============================== */

const menuSchema = z.object({
  menu_name: str('Nama menu', 100),
  description: optStr(2000),
  calories_kcal: optNum('Kalori', 0),
  protein_gram: optNum('Protein', 0),
});

r.get(
  '/menus',
  requireRole('Admin', 'Kitchen'),
  ah(async (req, res) => {
    const kitchen = req.user.user_role === 'Kitchen' ? req.user.kitchen_id : null;
    const { rows } = await query(
      `SELECT m.*, k.kitchen_name FROM ms_menu m JOIN ms_kitchen k ON k.kitchen_id = m.kitchen_id
        WHERE ($1::text IS NULL OR m.kitchen_id = $1)
        ORDER BY m.kitchen_id, m.menu_id`,
      [kitchen],
    );
    res.json(rows);
  }),
);

r.post(
  '/menus',
  requireRole('Kitchen'),
  ah(async (req, res) => {
    const b = menuSchema.parse(req.body);
    const { rows } = await query(
      `INSERT INTO ms_menu (kitchen_id, menu_name, description, calories_kcal, protein_gram)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [req.user.kitchen_id, b.menu_name, b.description, b.calories_kcal, b.protein_gram],
    );
    res.status(201).json(rows[0]);
  }),
);

r.put(
  '/menus/:id',
  requireRole('Kitchen'),
  ah(async (req, res) => {
    const id = menuId.parse(req.params.id);
    const b = menuSchema.parse(req.body);
    const { rows } = await query(
      `UPDATE ms_menu SET menu_name = $1, description = $2, calories_kcal = $3, protein_gram = $4
        WHERE menu_id = $5 AND kitchen_id = $6 RETURNING *`,
      [b.menu_name, b.description, b.calories_kcal, b.protein_gram, id, req.user.kitchen_id],
    );
    res.json(one(rows, 'Menu'));
  }),
);

r.patch(
  '/menus/:id/active',
  requireRole('Kitchen'),
  ah(async (req, res) => {
    const id = menuId.parse(req.params.id);
    const { is_active } = activeBody.parse(req.body);
    const { rows } = await query(
      'UPDATE ms_menu SET is_active = $1 WHERE menu_id = $2 AND kitchen_id = $3 RETURNING *',
      [is_active, id, req.user.kitchen_id],
    );
    res.json(one(rows, 'Menu'));
  }),
);

/* =============================== BAHAN ============================= */

const ingredientSchema = z.object({
  ingredient_name: str('Nama bahan', 100),
  unit: z.enum(['kg', 'gram', 'liter', 'ml', 'pcs', 'ikat'], {
    errorMap: () => ({ message: 'Satuan harus kg/gram/liter/ml/pcs/ikat' }),
  }),
});

r.get(
  '/ingredients',
  requireRole('Admin', 'Kitchen'),
  ah(async (req, res) => {
    const kitchen = req.user.user_role === 'Kitchen' ? req.user.kitchen_id : null;
    const { rows } = await query(
      `SELECT i.*, k.kitchen_name FROM ms_ingredient i JOIN ms_kitchen k ON k.kitchen_id = i.kitchen_id
        WHERE ($1::text IS NULL OR i.kitchen_id = $1)
        ORDER BY i.kitchen_id, i.ingredient_id`,
      [kitchen],
    );
    res.json(rows);
  }),
);

r.post(
  '/ingredients',
  requireRole('Kitchen'),
  ah(async (req, res) => {
    const b = ingredientSchema.parse(req.body);
    const { rows } = await query(
      'INSERT INTO ms_ingredient (kitchen_id, ingredient_name, unit) VALUES ($1, $2, $3) RETURNING *',
      [req.user.kitchen_id, b.ingredient_name, b.unit],
    );
    res.status(201).json(rows[0]);
  }),
);

r.put(
  '/ingredients/:id',
  requireRole('Kitchen'),
  ah(async (req, res) => {
    const id = ingredientId.parse(req.params.id);
    const b = ingredientSchema.parse(req.body);
    const { rows } = await query(
      `UPDATE ms_ingredient SET ingredient_name = $1, unit = $2
        WHERE ingredient_id = $3 AND kitchen_id = $4 RETURNING *`,
      [b.ingredient_name, b.unit, id, req.user.kitchen_id],
    );
    res.json(one(rows, 'Bahan'));
  }),
);

r.patch(
  '/ingredients/:id/active',
  requireRole('Kitchen'),
  ah(async (req, res) => {
    const id = ingredientId.parse(req.params.id);
    const { is_active } = activeBody.parse(req.body);
    const { rows } = await query(
      'UPDATE ms_ingredient SET is_active = $1 WHERE ingredient_id = $2 AND kitchen_id = $3 RETURNING *',
      [is_active, id, req.user.kitchen_id],
    );
    res.json(one(rows, 'Bahan'));
  }),
);

export default r;
