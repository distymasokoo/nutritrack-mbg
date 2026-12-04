import { Router } from 'express';
import { query } from '../db.js';
import { ah } from '../errors.js';

const r = Router();

r.get(
  '/stats',
  ah(async (req, res) => {
    const { rows } = await query(
      `SELECT
         (SELECT COUNT(*) FROM ms_school  WHERE is_active) AS schools,
         (SELECT COUNT(*) FROM ms_kitchen WHERE is_active) AS kitchens,
         (SELECT COUNT(*) FROM ms_menu    WHERE is_active) AS menus,
         (SELECT COALESCE(SUM(qty_distributed), 0) FROM vw_distribution_report) AS portions_distributed,
         (SELECT COALESCE(SUM(qty_received), 0)    FROM vw_distribution_report) AS portions_received,
         (SELECT COUNT(*) FROM vw_distribution_report WHERE arrival_status = 'Tepat Waktu') AS on_time,
         (SELECT COUNT(*) FROM vw_distribution_report WHERE arrival_status <> 'Belum Tiba') AS arrived`,
    );
    res.json(rows[0]);
  }),
);

r.get(
  '/menus',
  ah(async (req, res) => {
    const { rows } = await query(
      `SELECT m.menu_id, m.menu_name, m.description, m.calories_kcal, m.protein_gram,
              k.kitchen_id, k.kitchen_name
         FROM ms_menu m JOIN ms_kitchen k ON k.kitchen_id = m.kitchen_id
        WHERE m.is_active AND k.is_active
        ORDER BY k.kitchen_name, m.menu_name`,
    );
    res.json(rows);
  }),
);

// Status pengiriman hari ini (ringkas, tanpa data pribadi).
r.get(
  '/today',
  ah(async (req, res) => {
    const { rows } = await query(
      `SELECT school_name, kitchen_name, required_portion, delivery_status, arrival_status
         FROM vw_distribution_report
        WHERE service_date = CURRENT_DATE
        ORDER BY school_name`,
    );
    res.json(rows);
  }),
);

r.get(
  '/search',
  ah(async (req, res) => {
    const q = String(req.query.q || '').trim().slice(0, 60);
    if (q.length < 2) return res.json({ schools: [], menus: [], kitchens: [] });
    const like = `%${q}%`;
    const [schools, menus, kitchens] = await Promise.all([
      query(
        `SELECT s.school_id, s.school_name, s.school_level, s.address, k.kitchen_name
           FROM ms_school s JOIN ms_kitchen k ON k.kitchen_id = s.kitchen_id
          WHERE s.is_active AND (s.school_name ILIKE $1 OR s.address ILIKE $1)
          ORDER BY s.school_name LIMIT 10`,
        [like],
      ),
      query(
        `SELECT m.menu_id, m.menu_name, m.calories_kcal, m.protein_gram, k.kitchen_name
           FROM ms_menu m JOIN ms_kitchen k ON k.kitchen_id = m.kitchen_id
          WHERE m.is_active AND (m.menu_name ILIKE $1 OR m.description ILIKE $1)
          ORDER BY m.menu_name LIMIT 10`,
        [like],
      ),
      query(
        `SELECT kitchen_id, kitchen_name, address
           FROM ms_kitchen
          WHERE is_active AND (kitchen_name ILIKE $1 OR address ILIKE $1)
          ORDER BY kitchen_name LIMIT 10`,
        [like],
      ),
    ]);
    res.json({ schools: schools.rows, menus: menus.rows, kitchens: kitchens.rows });
  }),
);

export default r;
