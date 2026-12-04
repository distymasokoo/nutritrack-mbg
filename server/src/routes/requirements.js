import { Router } from 'express';
import { z } from 'zod';
import { query, withTransaction } from '../db.js';
import { ah, notFound, forbidden, badRequest } from '../errors.js';
import { requireRole } from '../auth.js';
import { int, optStr, date, time, requirementId } from '../validation.js';

const r = Router();

const reqSchema = z.object({
  service_date: date('Tanggal layanan'),
  required_portion: int('Jumlah porsi', 1),
  target_arrival_time: z
    .union([time('Target jam tiba'), z.literal('')])
    .optional()
    .transform((v) => v || null),
  notes: optStr(2000),
});

r.get(
  '/',
  requireRole('Admin', 'School', 'Kitchen'),
  ah(async (req, res) => {
    const u = req.user;
    const status = ['Submitted', 'Acknowledged', 'Cancelled'].includes(req.query.status) ? req.query.status : null;
    const from = /^\d{4}-\d{2}-\d{2}$/.test(req.query.from || '') ? req.query.from : null;
    const to = /^\d{4}-\d{2}-\d{2}$/.test(req.query.to || '') ? req.query.to : null;
    const schoolScope = u.user_role === 'School' ? u.school_id : null;
    const kitchenScope = u.user_role === 'Kitchen' ? u.kitchen_id : null;

    const { rows } = await query(
      `SELECT r.*, s.school_name, s.kitchen_id, k.kitchen_name, cu.full_name AS created_by_name,
              COALESCE((SELECT SUM(d.qty_sent) FROM tr_delivery d
                         WHERE d.requirement_id = r.requirement_id AND d.delivery_status <> 'Cancelled'), 0) AS qty_planned
         FROM tr_meal_requirement r
         JOIN ms_school s ON s.school_id = r.school_id
         JOIN ms_kitchen k ON k.kitchen_id = s.kitchen_id
         JOIN ms_user cu ON cu.user_id = r.created_by
        WHERE ($1::text IS NULL OR r.school_id = $1)
          AND ($2::text IS NULL OR s.kitchen_id = $2)
          AND ($3::text IS NULL OR r.req_status = $3)
          AND ($4::date IS NULL OR r.service_date >= $4)
          AND ($5::date IS NULL OR r.service_date <= $5)
        ORDER BY r.service_date DESC, s.school_name`,
      [schoolScope, kitchenScope, status, from, to],
    );
    res.json(rows);
  }),
);

r.post(
  '/',
  requireRole('School'),
  ah(async (req, res) => {
    const b = reqSchema.parse(req.body);
    const { rows } = await query(
      `INSERT INTO tr_meal_requirement (school_id, service_date, required_portion, target_arrival_time, notes, created_by)
       VALUES ($1, $2, $3, COALESCE($4::time, '10:00'::time), $5, $6) RETURNING *`,
      [req.user.school_id, b.service_date, b.required_portion, b.target_arrival_time, b.notes, req.user.user_id],
    );
    res.status(201).json(rows[0]);
  }),
);

r.put(
  '/:id',
  requireRole('School'),
  ah(async (req, res) => {
    const id = requirementId.parse(req.params.id);
    const b = reqSchema.parse(req.body);
    const cur = await query('SELECT req_status FROM tr_meal_requirement WHERE requirement_id = $1 AND school_id = $2', [
      id,
      req.user.school_id,
    ]);
    if (!cur.rows[0]) throw notFound('Kebutuhan porsi');
    if (cur.rows[0].req_status !== 'Submitted') {
      throw badRequest('Kebutuhan yang sudah diproses dapur atau dibatalkan tidak bisa diubah.');
    }
    const { rows } = await query(
      `UPDATE tr_meal_requirement
          SET service_date = $1, required_portion = $2, target_arrival_time = COALESCE($3::time, target_arrival_time), notes = $4
        WHERE requirement_id = $5 AND school_id = $6 AND req_status = 'Submitted'
        RETURNING *`,
      [b.service_date, b.required_portion, b.target_arrival_time, b.notes, id, req.user.school_id],
    );
    if (!rows[0]) throw badRequest('Status kebutuhan berubah, muat ulang halaman.');
    res.json(rows[0]);
  }),
);

const statusSchema = z.object({ status: z.enum(['Acknowledged', 'Cancelled']) });

r.patch(
  '/:id/status',
  requireRole('Kitchen', 'School'),
  ah(async (req, res) => {
    const id = requirementId.parse(req.params.id);
    const { status } = statusSchema.parse(req.body);
    const u = req.user;

    const result = await withTransaction(async (c) => {
      const cur = await c.query(
        `SELECT r.req_status, r.school_id, s.kitchen_id
           FROM tr_meal_requirement r JOIN ms_school s ON s.school_id = r.school_id
          WHERE r.requirement_id = $1 FOR UPDATE OF r`,
        [id],
      );
      const row = cur.rows[0];
      if (!row) throw notFound('Kebutuhan porsi');

      if (u.user_role === 'Kitchen') {
        if (row.kitchen_id !== u.kitchen_id) throw forbidden('Sekolah ini tidak dilayani dapurmu.');
        if (status !== 'Acknowledged') throw forbidden('Dapur hanya bisa mengubah status ke Acknowledged.');
      } else {
        if (row.school_id !== u.school_id) throw forbidden();
        if (status !== 'Cancelled') throw forbidden('Sekolah hanya bisa membatalkan kebutuhan.');
        const active = await c.query(
          `SELECT 1 FROM tr_delivery WHERE requirement_id = $1 AND delivery_status <> 'Cancelled' LIMIT 1`,
          [id],
        );
        if (active.rows[0]) throw badRequest('Kebutuhan ini sudah punya pengiriman aktif, jadi tidak bisa dibatalkan.');
      }
      if (row.req_status !== 'Submitted') {
        throw badRequest(`Kebutuhan berstatus ${row.req_status}, hanya yang Submitted yang bisa diubah.`);
      }
      const upd = await c.query('UPDATE tr_meal_requirement SET req_status = $1 WHERE requirement_id = $2 RETURNING *', [
        status,
        id,
      ]);
      return upd.rows[0];
    });
    res.json(result);
  }),
);

export default r;
