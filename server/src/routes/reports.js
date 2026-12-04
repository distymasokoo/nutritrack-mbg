import { Router } from 'express';
import { query } from '../db.js';
import { ah } from '../errors.js';
import { requireRole } from '../auth.js';

const r = Router();
const isDate = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
const isKitchen = (v) => typeof v === 'string' && /^KT[0-9]{3}$/.test(v);
const isSchool = (v) => typeof v === 'string' && /^SC[0-9]{3}$/.test(v);

/**
 * Filter laporan. Role Kitchen/School dipaksa ke data miliknya sendiri.
 * vw_distribution_report tidak punya kitchen_id, jadi dapur difilter lewat ms_school.
 * Hasilnya selalu 4 parameter: from, to, kitchen_id, school_id.
 */
function filters(user, q) {
  let kitchen = isKitchen(q.kitchen_id) ? q.kitchen_id : null;
  let school = isSchool(q.school_id) ? q.school_id : null;
  if (user.user_role === 'Kitchen') kitchen = user.kitchen_id;
  if (user.user_role === 'School') {
    school = user.school_id;
    kitchen = null;
  }
  return [isDate(q.from) ? q.from : null, isDate(q.to) ? q.to : null, kitchen, school];
}

const WHERE = `
  WHERE ($1::date IS NULL OR v.service_date >= $1)
    AND ($2::date IS NULL OR v.service_date <= $2)
    AND ($3::text IS NULL OR sc.kitchen_id = $3)
    AND ($4::text IS NULL OR v.school_id = $4)`;

const FROM = 'FROM vw_distribution_report v JOIN ms_school sc ON sc.school_id = v.school_id';

r.get(
  '/summary',
  requireRole('Admin', 'Kitchen', 'School'),
  ah(async (req, res) => {
    const p = filters(req.user, req.query);
    const [totals, byDate, byStatus, bySchool] = await Promise.all([
      query(
        `SELECT COUNT(*) AS requirements,
                COALESCE(SUM(v.required_portion), 0) AS required,
                COALESCE(SUM(v.qty_sent), 0) AS sent,
                COALESCE(SUM(v.qty_received), 0) AS received,
                COALESCE(SUM(v.qty_damaged), 0) AS damaged,
                COALESCE(SUM(v.qty_distributed), 0) AS distributed,
                COALESCE(SUM(v.qty_leftover), 0) AS leftover,
                COALESCE(SUM(v.qty_unaccounted), 0) AS unaccounted,
                COUNT(*) FILTER (WHERE v.arrival_status = 'Tepat Waktu') AS on_time,
                COUNT(*) FILTER (WHERE v.arrival_status = 'Terlambat') AS late,
                COUNT(*) FILTER (WHERE v.arrival_status = 'Belum Tiba') AS not_arrived
           ${FROM} ${WHERE}`,
        p,
      ),
      query(
        `SELECT v.service_date,
                COALESCE(SUM(v.required_portion), 0) AS required,
                COALESCE(SUM(v.qty_sent), 0) AS sent,
                COALESCE(SUM(v.qty_distributed), 0) AS distributed
           ${FROM} ${WHERE}
          GROUP BY v.service_date ORDER BY v.service_date DESC LIMIT 14`,
        p,
      ),
      query(
        `SELECT v.arrival_status, COUNT(*) AS total ${FROM} ${WHERE} GROUP BY v.arrival_status`,
        p,
      ),
      query(
        `SELECT v.school_id, v.school_name, v.kitchen_name,
                COALESCE(SUM(v.required_portion), 0) AS required,
                COALESCE(SUM(v.qty_received), 0) AS received,
                COALESCE(SUM(v.qty_distributed), 0) AS distributed,
                COUNT(*) FILTER (WHERE v.arrival_status = 'Terlambat') AS late
           ${FROM} ${WHERE}
          GROUP BY v.school_id, v.school_name, v.kitchen_name ORDER BY v.school_name`,
        p,
      ),
    ]);
    res.json({
      totals: totals.rows[0],
      by_date: byDate.rows.reverse(),
      by_status: byStatus.rows,
      by_school: bySchool.rows,
    });
  }),
);

const LIST_SQL = `
  SELECT v.*, sc.kitchen_id
    ${FROM} ${WHERE}
   ORDER BY v.service_date DESC, v.school_name`;

r.get(
  '/distribution',
  requireRole('Admin', 'Kitchen', 'School'),
  ah(async (req, res) => {
    const { rows } = await query(LIST_SQL, filters(req.user, req.query));
    res.json(rows);
  }),
);

const CSV_COLUMNS = [
  ['service_date', 'Tanggal'],
  ['school_id', 'ID Sekolah'],
  ['school_name', 'Sekolah'],
  ['kitchen_name', 'Dapur'],
  ['required_portion', 'Porsi Diminta'],
  ['delivery_id', 'ID Pengiriman'],
  ['delivery_status', 'Status Pengiriman'],
  ['qty_sent', 'Dikirim'],
  ['qty_received', 'Diterima'],
  ['qty_difference', 'Selisih'],
  ['qty_damaged', 'Rusak'],
  ['food_condition', 'Kondisi'],
  ['qty_distributed', 'Dibagikan'],
  ['qty_leftover', 'Sisa'],
  ['qty_unaccounted', 'Tidak Tercatat'],
  ['departed_at', 'Berangkat'],
  ['arrived_at', 'Tiba'],
  ['arrival_status', 'Status Kedatangan'],
];

function csvCell(v) {
  if (v === null || v === undefined) return '';
  let s = String(v);
  // Cegah CSV/formula injection saat dibuka di Excel.
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",;\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

r.get(
  '/distribution.csv',
  requireRole('Admin'),
  ah(async (req, res) => {
    const { rows } = await query(LIST_SQL, filters(req.user, req.query));
    const lines = [CSV_COLUMNS.map(([, h]) => h).join(',')];
    for (const row of rows) lines.push(CSV_COLUMNS.map(([k]) => csvCell(row[k])).join(','));
    const stamp = new Date().toISOString().slice(0, 10);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="laporan-distribusi-${stamp}.csv"`);
    res.send(`﻿${lines.join('\r\n')}`);
  }),
);

export default r;
