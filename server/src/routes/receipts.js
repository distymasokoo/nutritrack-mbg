import { Router } from 'express';
import { z } from 'zod';
import { query } from '../db.js';
import { ah, notFound, badRequest } from '../errors.js';
import { requireRole } from '../auth.js';
import { int, optStr, optDatetime, deliveryId, receiptId, distributionId } from '../validation.js';

/* ============================ PENERIMAAN ============================ */

export const receipts = Router();

const CONDITIONS = ['Baik', 'Sebagian Rusak', 'Rusak', 'Tidak Sesuai'];

receipts.get(
  '/',
  requireRole('Admin', 'School'),
  ah(async (req, res) => {
    const school = req.user.user_role === 'School' ? req.user.school_id : null;
    const { rows } = await query(
      `SELECT rc.*, d.qty_sent, d.departed_at, d.arrived_at, rq.service_date, rq.school_id, s.school_name,
              u.full_name AS received_by_name, ds.distribution_id
         FROM tr_receipt rc
         JOIN tr_delivery d ON d.delivery_id = rc.delivery_id
         JOIN tr_meal_requirement rq ON rq.requirement_id = d.requirement_id
         JOIN ms_school s ON s.school_id = rq.school_id
         JOIN ms_user u ON u.user_id = rc.received_by
         LEFT JOIN tr_distribution ds ON ds.receipt_id = rc.receipt_id
        WHERE ($1::text IS NULL OR rq.school_id = $1)
        ORDER BY rc.received_at DESC`,
      [school],
    );
    res.json(rows);
  }),
);

const receiptSchema = z.object({
  delivery_id: deliveryId,
  received_at: optDatetime('Waktu diterima'),
  qty_received: int('Jumlah diterima', 0),
  qty_damaged: int('Jumlah rusak', 0).default(0),
  food_condition: z.enum(CONDITIONS, { errorMap: () => ({ message: 'Kondisi makanan tidak valid' }) }),
  notes: optStr(2000),
});

receipts.post(
  '/',
  requireRole('School'),
  ah(async (req, res) => {
    const b = receiptSchema.parse(req.body);
    const own = await query(
      `SELECT 1 FROM tr_delivery d JOIN tr_meal_requirement rq ON rq.requirement_id = d.requirement_id
        WHERE d.delivery_id = $1 AND rq.school_id = $2`,
      [b.delivery_id, req.user.school_id],
    );
    if (!own.rows[0]) throw notFound('Pengiriman ke sekolahmu');
    if (b.food_condition === 'Baik' && b.qty_damaged !== 0) throw badRequest('Kondisi Baik berarti jumlah rusak harus 0.');
    if (b.food_condition !== 'Baik' && b.qty_damaged <= 0) {
      throw badRequest('Kondisi selain Baik wajib mengisi jumlah rusak lebih dari 0.');
    }
    // Trigger trg_check_receipt memastikan status Delivered, qty ≤ dikirim, dan waktu valid.
    const { rows } = await query(
      `INSERT INTO tr_receipt (delivery_id, received_by, received_at, qty_received, qty_damaged, food_condition, notes)
       VALUES ($1, $2, COALESCE($3::timestamp, LOCALTIMESTAMP(0)), $4, $5, $6, $7) RETURNING *`,
      [b.delivery_id, req.user.user_id, b.received_at, b.qty_received, b.qty_damaged, b.food_condition, b.notes],
    );
    res.status(201).json(rows[0]);
  }),
);

/* ============================ DISTRIBUSI ============================ */

export const distributions = Router();

const HANDLING = ['Tidak Ada', 'Dikembalikan ke Dapur', 'Dimusnahkan', 'Lainnya'];

distributions.get(
  '/',
  requireRole('Admin', 'School'),
  ah(async (req, res) => {
    const school = req.user.user_role === 'School' ? req.user.school_id : null;
    const { rows } = await query(
      `SELECT ds.*, rc.delivery_id, rc.qty_received, rc.qty_damaged, rc.received_at,
              (rc.qty_received - rc.qty_damaged) AS qty_good,
              rq.service_date, rq.school_id, s.school_name, u.full_name AS recorded_by_name
         FROM tr_distribution ds
         JOIN tr_receipt rc ON rc.receipt_id = ds.receipt_id
         JOIN tr_delivery d ON d.delivery_id = rc.delivery_id
         JOIN tr_meal_requirement rq ON rq.requirement_id = d.requirement_id
         JOIN ms_school s ON s.school_id = rq.school_id
         JOIN ms_user u ON u.user_id = ds.recorded_by
        WHERE ($1::text IS NULL OR rq.school_id = $1)
        ORDER BY ds.distributed_at DESC`,
      [school],
    );
    res.json(rows);
  }),
);

const leftoverFields = {
  qty_distributed: int('Jumlah dibagikan', 0),
  distributed_at: optDatetime('Waktu pembagian'),
  qty_leftover: z
    .union([int('Jumlah sisa', 0), z.literal(''), z.null()])
    .optional()
    .transform((v) => (v === '' || v === undefined ? null : v)),
  leftover_handling: z
    .union([z.enum(HANDLING), z.literal(''), z.null()])
    .optional()
    .transform((v) => v || null),
  leftover_recorded_at: optDatetime('Waktu catat sisa'),
  notes: optStr(2000),
};

/** Tiga kolom sisa harus terisi semua atau kosong semua (chk_leftover_fields). */
function normalizeLeftover(b) {
  if (b.qty_leftover === null) {
    if (b.leftover_handling || b.leftover_recorded_at) {
      throw badRequest('Isi jumlah sisa jika memilih penanganan atau waktu catat sisa.');
    }
    return { qty_leftover: null, leftover_handling: null, leftover_recorded_at: null, fillNow: false };
  }
  const handling = b.leftover_handling || (b.qty_leftover === 0 ? 'Tidak Ada' : null);
  if (!handling) throw badRequest('Pilih penanganan sisa makanan.');
  if (b.qty_leftover === 0 && handling !== 'Tidak Ada') throw badRequest('Sisa 0 berarti penanganan "Tidak Ada".');
  if (b.qty_leftover > 0 && handling === 'Tidak Ada') throw badRequest('Ada sisa makanan, pilih penanganan selain "Tidak Ada".');
  return {
    qty_leftover: b.qty_leftover,
    leftover_handling: handling,
    leftover_recorded_at: b.leftover_recorded_at,
    fillNow: !b.leftover_recorded_at,
  };
}

distributions.post(
  '/',
  requireRole('School'),
  ah(async (req, res) => {
    const b = z.object({ receipt_id: receiptId, ...leftoverFields }).parse(req.body);
    const own = await query(
      `SELECT 1 FROM tr_receipt rc
         JOIN tr_delivery d ON d.delivery_id = rc.delivery_id
         JOIN tr_meal_requirement rq ON rq.requirement_id = d.requirement_id
        WHERE rc.receipt_id = $1 AND rq.school_id = $2`,
      [b.receipt_id, req.user.school_id],
    );
    if (!own.rows[0]) throw notFound('Penerimaan di sekolahmu');
    const lo = normalizeLeftover(b);
    // Trigger trg_check_distribution memeriksa jumlah dan waktu.
    const { rows } = await query(
      `INSERT INTO tr_distribution (receipt_id, distributed_at, qty_distributed, qty_leftover, leftover_handling,
                                    leftover_recorded_at, recorded_by, notes)
       VALUES ($1, COALESCE($2::timestamp, LOCALTIMESTAMP(0)), $3, $4, $5,
               CASE WHEN $4::int IS NULL THEN NULL
                    ELSE COALESCE($6::timestamp, GREATEST(LOCALTIMESTAMP(0), COALESCE($2::timestamp, LOCALTIMESTAMP(0)))) END,
               $7, $8)
       RETURNING *`,
      [
        b.receipt_id,
        b.distributed_at,
        b.qty_distributed,
        lo.qty_leftover,
        lo.leftover_handling,
        lo.leftover_recorded_at,
        req.user.user_id,
        b.notes,
      ],
    );
    res.status(201).json(rows[0]);
  }),
);

distributions.put(
  '/:id',
  requireRole('School'),
  ah(async (req, res) => {
    const id = distributionId.parse(req.params.id);
    const b = z.object(leftoverFields).parse(req.body);
    const lo = normalizeLeftover(b);
    const { rows } = await query(
      `UPDATE tr_distribution ds
          SET qty_distributed = $1,
              distributed_at = COALESCE($2::timestamp, ds.distributed_at),
              qty_leftover = $3, leftover_handling = $4,
              leftover_recorded_at = CASE WHEN $3::int IS NULL THEN NULL
                                          ELSE COALESCE($5::timestamp, ds.leftover_recorded_at,
                                                        GREATEST(LOCALTIMESTAMP(0), COALESCE($2::timestamp, ds.distributed_at))) END,
              notes = $6
         FROM tr_receipt rc, tr_delivery d, tr_meal_requirement rq
        WHERE ds.distribution_id = $7
          AND rc.receipt_id = ds.receipt_id AND d.delivery_id = rc.delivery_id
          AND rq.requirement_id = d.requirement_id AND rq.school_id = $8
        RETURNING ds.*`,
      [b.qty_distributed, b.distributed_at, lo.qty_leftover, lo.leftover_handling, lo.leftover_recorded_at, b.notes, id, req.user.school_id],
    );
    if (!rows[0]) throw notFound('Distribusi');
    res.json(rows[0]);
  }),
);
