import { Router } from 'express';
import { z } from 'zod';
import { query, withTransaction } from '../db.js';
import { ah, notFound, forbidden, badRequest } from '../errors.js';
import { requireRole } from '../auth.js';
import { int, optStr, optDatetime, productionId, requirementId, deliveryId, userId } from '../validation.js';

const r = Router();

const SELECT = `
  SELECT d.*, p.kitchen_id, p.production_date, p.produced_portion, m.menu_name, k.kitchen_name,
         rq.school_id, rq.service_date, rq.target_arrival_time, rq.required_portion, s.school_name, s.address AS school_address,
         o.full_name AS officer_name, o.phone AS officer_phone,
         rc.receipt_id, ds.distribution_id
    FROM tr_delivery d
    JOIN tr_production p ON p.production_id = d.production_id
    JOIN ms_menu m ON m.menu_id = p.menu_id
    JOIN ms_kitchen k ON k.kitchen_id = p.kitchen_id
    JOIN tr_meal_requirement rq ON rq.requirement_id = d.requirement_id
    JOIN ms_school s ON s.school_id = rq.school_id
    LEFT JOIN ms_user o ON o.user_id = d.officer_id
    LEFT JOIN tr_receipt rc ON rc.delivery_id = d.delivery_id
    LEFT JOIN tr_distribution ds ON ds.receipt_id = rc.receipt_id`;

/** Kondisi WHERE sesuai role. Nomor parameter dimulai dari `start`. */
function scopeClause(user, start = 1) {
  switch (user.user_role) {
    case 'Kitchen':
      return { sql: `p.kitchen_id = $${start}`, params: [user.kitchen_id] };
    case 'Officer':
      return { sql: `d.officer_id = $${start}`, params: [user.user_id] };
    case 'School':
      return { sql: `rq.school_id = $${start}`, params: [user.school_id] };
    default:
      return { sql: 'TRUE', params: [] };
  }
}

async function loadDelivery(id, user) {
  const sc = scopeClause(user, 2);
  const { rows } = await query(`${SELECT} WHERE d.delivery_id = $1 AND ${sc.sql}`, [id, ...sc.params]);
  if (!rows[0]) throw notFound('Pengiriman');
  return rows[0];
}

r.get(
  '/',
  requireRole('Admin', 'Kitchen', 'Officer', 'School'),
  ah(async (req, res) => {
    const sc = scopeClause(req.user, 2);
    const status = typeof req.query.status === 'string' && req.query.status ? req.query.status : null;
    const { rows } = await query(
      `${SELECT} WHERE ($1::text IS NULL OR d.delivery_status = $1) AND ${sc.sql}
        ORDER BY rq.service_date DESC, d.delivery_id DESC`,
      [status, ...sc.params],
    );
    res.json(rows);
  }),
);

r.get(
  '/:id',
  requireRole('Admin', 'Kitchen', 'Officer', 'School'),
  ah(async (req, res) => {
    const id = deliveryId.parse(req.params.id);
    res.json(await loadDelivery(id, req.user));
  }),
);

r.get(
  '/:id/history',
  requireRole('Admin', 'Kitchen', 'Officer', 'School'),
  ah(async (req, res) => {
    const id = deliveryId.parse(req.params.id);
    await loadDelivery(id, req.user); // cek akses
    const { rows } = await query(
      `SELECT h.history_id, h.status, h.changed_at, h.note, h.changed_by, u.full_name AS changed_by_name, u.user_role
         FROM tr_delivery_status_history h JOIN ms_user u ON u.user_id = h.changed_by
        WHERE h.delivery_id = $1
        ORDER BY h.history_id`,
      [id],
    );
    res.json(rows);
  }),
);

async function assertOfficer(c, officerId, kitchenId) {
  const { rows } = await c.query(
    `SELECT 1 FROM ms_user WHERE user_id = $1 AND user_role = 'Officer' AND kitchen_id = $2 AND is_active`,
    [officerId, kitchenId],
  );
  if (!rows[0]) throw badRequest('Petugas harus Officer aktif dari dapur yang sama.');
}

const createSchema = z.object({
  production_id: productionId,
  requirement_id: requirementId,
  officer_id: z
    .union([userId, z.literal(''), z.null()])
    .optional()
    .transform((v) => v || null),
  qty_sent: int('Jumlah dikirim', 1),
  note: optStr(255),
});

r.post(
  '/',
  requireRole('Kitchen'),
  ah(async (req, res) => {
    const b = createSchema.parse(req.body);
    const u = req.user;
    const id = await withTransaction(async (c) => {
      const p = await c.query('SELECT kitchen_id, prod_status FROM tr_production WHERE production_id = $1', [
        b.production_id,
      ]);
      if (!p.rows[0] || p.rows[0].kitchen_id !== u.kitchen_id) throw badRequest('Produksi tidak ditemukan di dapurmu.');
      if (p.rows[0].prod_status === 'Cancelled') throw badRequest('Produksi yang dibatalkan tidak bisa dikirim.');

      const rq = await c.query('SELECT req_status FROM tr_meal_requirement WHERE requirement_id = $1', [b.requirement_id]);
      if (!rq.rows[0]) throw badRequest('Kebutuhan porsi tidak ditemukan.');
      if (rq.rows[0].req_status !== 'Acknowledged') {
        throw badRequest('Kebutuhan porsi harus berstatus Acknowledged sebelum dibuatkan pengiriman.');
      }
      if (b.officer_id) await assertOfficer(c, b.officer_id, u.kitchen_id);

      // Trigger trg_check_delivery_qty akan memeriksa dapur & total porsi.
      const ins = await c.query(
        `INSERT INTO tr_delivery (production_id, requirement_id, officer_id, qty_sent)
         VALUES ($1, $2, $3, $4) RETURNING delivery_id, delivery_status`,
        [b.production_id, b.requirement_id, b.officer_id, b.qty_sent],
      );
      const row = ins.rows[0];
      await c.query(
        `INSERT INTO tr_delivery_status_history (delivery_id, status, changed_by, note) VALUES ($1, $2, $3, $4)`,
        [row.delivery_id, row.delivery_status, u.user_id, b.note || 'Pengiriman dibuat'],
      );
      return row.delivery_id;
    });
    res.status(201).json(await loadDelivery(id, u));
  }),
);

r.patch(
  '/:id/officer',
  requireRole('Kitchen'),
  ah(async (req, res) => {
    const id = deliveryId.parse(req.params.id);
    const { officer_id } = z.object({ officer_id: userId }).parse(req.body);
    const u = req.user;
    await withTransaction(async (c) => {
      const cur = await c.query(
        `SELECT d.delivery_status, p.kitchen_id FROM tr_delivery d
           JOIN tr_production p ON p.production_id = d.production_id
          WHERE d.delivery_id = $1 FOR UPDATE OF d`,
        [id],
      );
      const row = cur.rows[0];
      if (!row || row.kitchen_id !== u.kitchen_id) throw notFound('Pengiriman');
      if (!['Pending', 'Preparing', 'Ready'].includes(row.delivery_status)) {
        throw badRequest(`Petugas tidak bisa diganti saat status ${row.delivery_status}.`);
      }
      await assertOfficer(c, officer_id, u.kitchen_id);
      await c.query('UPDATE tr_delivery SET officer_id = $1 WHERE delivery_id = $2', [officer_id, id]);
    });
    res.json(await loadDelivery(id, u));
  }),
);

// Transisi status yang diizinkan per role.
const TRANSITIONS = {
  Kitchen: {
    Pending: ['Preparing', 'Cancelled'],
    Preparing: ['Ready', 'Cancelled'],
    Ready: ['Cancelled'],
  },
  Officer: {
    Ready: ['In Transit'],
    'In Transit': ['Delivered'],
  },
};

const statusSchema = z.object({
  status: z.enum(['Pending', 'Preparing', 'Ready', 'In Transit', 'Delivered', 'Cancelled']),
  note: optStr(255),
  departed_at: optDatetime('Waktu berangkat'),
  arrived_at: optDatetime('Waktu tiba'),
});

r.patch(
  '/:id/status',
  requireRole('Kitchen', 'Officer'),
  ah(async (req, res) => {
    const id = deliveryId.parse(req.params.id);
    const b = statusSchema.parse(req.body);
    const u = req.user;

    await withTransaction(async (c) => {
      const cur = await c.query(
        `SELECT d.delivery_status, d.officer_id, p.kitchen_id FROM tr_delivery d
           JOIN tr_production p ON p.production_id = d.production_id
          WHERE d.delivery_id = $1 FOR UPDATE OF d`,
        [id],
      );
      const row = cur.rows[0];
      if (!row) throw notFound('Pengiriman');
      if (u.user_role === 'Kitchen' && row.kitchen_id !== u.kitchen_id) throw notFound('Pengiriman');
      if (u.user_role === 'Officer' && row.officer_id !== u.user_id) {
        throw forbidden('Pengiriman ini tidak ditugaskan kepadamu.');
      }

      const allowed = TRANSITIONS[u.user_role][row.delivery_status] || [];
      if (!allowed.includes(b.status)) {
        throw badRequest(`Status tidak bisa diubah dari ${row.delivery_status} ke ${b.status}.`);
      }

      let changedAt = null;
      if (b.status === 'In Transit') {
        // departed_at diisi; jika kosong pakai waktu sekarang.
        const upd = await c.query(
          `UPDATE tr_delivery SET delivery_status = $1, departed_at = COALESCE($2::timestamp, LOCALTIMESTAMP(0))
            WHERE delivery_id = $3 RETURNING departed_at`,
          [b.status, b.departed_at, id],
        );
        changedAt = upd.rows[0].departed_at;
      } else if (b.status === 'Delivered') {
        const upd = await c.query(
          `UPDATE tr_delivery SET delivery_status = $1, arrived_at = COALESCE($2::timestamp, LOCALTIMESTAMP(0))
            WHERE delivery_id = $3 RETURNING arrived_at`,
          [b.status, b.arrived_at, id],
        );
        changedAt = upd.rows[0].arrived_at;
      } else {
        await c.query('UPDATE tr_delivery SET delivery_status = $1 WHERE delivery_id = $2', [b.status, id]);
      }

      // Riwayat status wajib ditulis dalam transaksi yang sama.
      await c.query(
        `INSERT INTO tr_delivery_status_history (delivery_id, status, changed_at, changed_by, note)
         VALUES ($1, $2, COALESCE($3::timestamp, LOCALTIMESTAMP(0)), $4, $5)`,
        [id, b.status, changedAt, u.user_id, b.note],
      );
    });
    res.json(await loadDelivery(id, u));
  }),
);

export default r;
