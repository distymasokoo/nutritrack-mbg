import { Router } from 'express';
import { z } from 'zod';
import { query, withTransaction } from '../db.js';
import { ah, notFound, badRequest } from '../errors.js';
import { requireRole } from '../auth.js';
import { int, num, optStr, date, optDatetime, menuId, ingredientId, productionId } from '../validation.js';

const r = Router();

const STATUSES = ['Planned', 'In Progress', 'Completed', 'Cancelled'];

const headerSchema = z.object({
  menu_id: menuId,
  production_date: date('Tanggal produksi'),
  produced_portion: int('Porsi diproduksi', 0).default(0),
  prod_status: z.enum(STATUSES, { errorMap: () => ({ message: 'Status produksi tidak valid' }) }).default('Planned'),
  started_at: optDatetime('Waktu mulai'),
  finished_at: optDatetime('Waktu selesai'),
  notes: optStr(2000),
});

const detailSchema = z.object({
  ingredient_id: ingredientId,
  quantity_used: num('Jumlah bahan', 0).refine((v) => v > 0, 'Jumlah bahan harus lebih dari 0'),
});

const createSchema = headerSchema.extend({
  details: z.array(detailSchema).max(100).default([]),
});

/** Bahan harus milik dapur yang sama (tidak dijaga FK, jadi dicek di sini). */
async function assertIngredientsOwned(c, kitchenId, ingredientIds) {
  if (!ingredientIds.length) return;
  const { rows } = await c.query(
    'SELECT ingredient_id FROM ms_ingredient WHERE kitchen_id = $1 AND ingredient_id = ANY($2::text[])',
    [kitchenId, ingredientIds],
  );
  const owned = new Set(rows.map((x) => x.ingredient_id));
  const bad = ingredientIds.filter((i) => !owned.has(i));
  if (bad.length) throw badRequest(`Bahan ${bad.join(', ')} bukan milik dapurmu.`);
}

function scope(user) {
  return user.user_role === 'Kitchen' ? user.kitchen_id : null;
}

async function loadProduction(id, kitchen) {
  const { rows } = await query(
    `SELECT p.*, m.menu_name, k.kitchen_name, ru.full_name AS recorded_by_name,
            COALESCE((SELECT SUM(d.qty_sent) FROM tr_delivery d
                       WHERE d.production_id = p.production_id AND d.delivery_status <> 'Cancelled'), 0) AS qty_allocated
       FROM tr_production p
       JOIN ms_menu m ON m.menu_id = p.menu_id
       JOIN ms_kitchen k ON k.kitchen_id = p.kitchen_id
       JOIN ms_user ru ON ru.user_id = p.recorded_by
      WHERE p.production_id = $1 AND ($2::text IS NULL OR p.kitchen_id = $2)`,
    [id, kitchen],
  );
  if (!rows[0]) throw notFound('Produksi');
  const details = await query(
    `SELECT d.production_id, d.ingredient_id, d.quantity_used, i.ingredient_name, i.unit
       FROM tr_production_detail d JOIN ms_ingredient i ON i.ingredient_id = d.ingredient_id
      WHERE d.production_id = $1 ORDER BY i.ingredient_name`,
    [id],
  );
  return { ...rows[0], details: details.rows };
}

r.get(
  '/',
  requireRole('Admin', 'Kitchen'),
  ah(async (req, res) => {
    const { rows } = await query(
      `SELECT p.*, m.menu_name, k.kitchen_name,
              (SELECT COUNT(*) FROM tr_production_detail d WHERE d.production_id = p.production_id) AS ingredient_count,
              COALESCE((SELECT SUM(d.qty_sent) FROM tr_delivery d
                         WHERE d.production_id = p.production_id AND d.delivery_status <> 'Cancelled'), 0) AS qty_allocated
         FROM tr_production p
         JOIN ms_menu m ON m.menu_id = p.menu_id
         JOIN ms_kitchen k ON k.kitchen_id = p.kitchen_id
        WHERE ($1::text IS NULL OR p.kitchen_id = $1)
        ORDER BY p.production_date DESC, p.production_id DESC`,
      [scope(req.user)],
    );
    res.json(rows);
  }),
);

r.get(
  '/:id',
  requireRole('Admin', 'Kitchen'),
  ah(async (req, res) => {
    const id = productionId.parse(req.params.id);
    res.json(await loadProduction(id, scope(req.user)));
  }),
);

r.post(
  '/',
  requireRole('Kitchen'),
  ah(async (req, res) => {
    const b = createSchema.parse(req.body);
    const kitchen = req.user.kitchen_id;
    const ids = b.details.map((d) => d.ingredient_id);
    if (new Set(ids).size !== ids.length) throw badRequest('Ada bahan yang dimasukkan lebih dari sekali.');

    const id = await withTransaction(async (c) => {
      await assertIngredientsOwned(c, kitchen, ids);
      const ins = await c.query(
        `INSERT INTO tr_production (kitchen_id, menu_id, production_date, produced_portion, prod_status,
                                    started_at, finished_at, notes, recorded_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING production_id`,
        [
          kitchen,
          b.menu_id,
          b.production_date,
          b.produced_portion,
          b.prod_status,
          b.started_at,
          b.finished_at,
          b.notes,
          req.user.user_id,
        ],
      );
      const pid = ins.rows[0].production_id;
      for (const d of b.details) {
        await c.query(
          'INSERT INTO tr_production_detail (production_id, ingredient_id, quantity_used) VALUES ($1, $2, $3)',
          [pid, d.ingredient_id, d.quantity_used],
        );
      }
      return pid;
    });
    res.status(201).json(await loadProduction(id, kitchen));
  }),
);

r.put(
  '/:id',
  requireRole('Kitchen'),
  ah(async (req, res) => {
    const id = productionId.parse(req.params.id);
    const b = headerSchema.parse(req.body);
    const kitchen = req.user.kitchen_id;
    const alloc = await query(
      `SELECT COALESCE(SUM(qty_sent), 0) AS sent FROM tr_delivery
        WHERE production_id = $1 AND delivery_status <> 'Cancelled'`,
      [id],
    );
    if (b.produced_portion < alloc.rows[0].sent) {
      throw badRequest(`Porsi produksi tidak boleh kurang dari total yang sudah dialokasikan ke pengiriman (${alloc.rows[0].sent}).`);
    }
    const { rows } = await query(
      `UPDATE tr_production
          SET menu_id = $1, production_date = $2, produced_portion = $3, prod_status = $4,
              started_at = $5, finished_at = $6, notes = $7
        WHERE production_id = $8 AND kitchen_id = $9
        RETURNING production_id`,
      [b.menu_id, b.production_date, b.produced_portion, b.prod_status, b.started_at, b.finished_at, b.notes, id, kitchen],
    );
    if (!rows[0]) throw notFound('Produksi');
    res.json(await loadProduction(id, kitchen));
  }),
);

async function ownedProduction(id, kitchen) {
  const { rows } = await query('SELECT prod_status FROM tr_production WHERE production_id = $1 AND kitchen_id = $2', [
    id,
    kitchen,
  ]);
  if (!rows[0]) throw notFound('Produksi');
  return rows[0];
}

r.post(
  '/:id/details',
  requireRole('Kitchen'),
  ah(async (req, res) => {
    const id = productionId.parse(req.params.id);
    const b = detailSchema.parse(req.body);
    const kitchen = req.user.kitchen_id;
    const p = await ownedProduction(id, kitchen);
    if (p.prod_status === 'Cancelled') throw badRequest('Produksi yang dibatalkan tidak bisa diubah.');
    await withTransaction(async (c) => {
      await assertIngredientsOwned(c, kitchen, [b.ingredient_id]);
      await c.query('INSERT INTO tr_production_detail (production_id, ingredient_id, quantity_used) VALUES ($1, $2, $3)', [
        id,
        b.ingredient_id,
        b.quantity_used,
      ]);
    });
    res.status(201).json(await loadProduction(id, kitchen));
  }),
);

r.put(
  '/:id/details/:ingredientId',
  requireRole('Kitchen'),
  ah(async (req, res) => {
    const id = productionId.parse(req.params.id);
    const ing = ingredientId.parse(req.params.ingredientId);
    const { quantity_used } = detailSchema.pick({ quantity_used: true }).parse(req.body);
    const kitchen = req.user.kitchen_id;
    const p = await ownedProduction(id, kitchen);
    if (p.prod_status === 'Cancelled') throw badRequest('Produksi yang dibatalkan tidak bisa diubah.');
    const { rowCount } = await query(
      'UPDATE tr_production_detail SET quantity_used = $1 WHERE production_id = $2 AND ingredient_id = $3',
      [quantity_used, id, ing],
    );
    if (!rowCount) throw notFound('Detail bahan');
    res.json(await loadProduction(id, kitchen));
  }),
);

r.delete(
  '/:id/details/:ingredientId',
  requireRole('Kitchen'),
  ah(async (req, res) => {
    const id = productionId.parse(req.params.id);
    const ing = ingredientId.parse(req.params.ingredientId);
    const kitchen = req.user.kitchen_id;
    const p = await ownedProduction(id, kitchen);
    if (p.prod_status === 'Completed' || p.prod_status === 'Cancelled') {
      throw badRequest(`Detail bahan produksi berstatus ${p.prod_status} tidak bisa dihapus.`);
    }
    const { rowCount } = await query('DELETE FROM tr_production_detail WHERE production_id = $1 AND ingredient_id = $2', [
      id,
      ing,
    ]);
    if (!rowCount) throw notFound('Detail bahan');
    res.json(await loadProduction(id, kitchen));
  }),
);

export default r;
