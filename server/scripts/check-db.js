// npm run check-db : uji koneksi (SELECT 1) + satu query ke vw_distribution_report.
import { pool } from '../src/db.js';

try {
  const one = await pool.query('SELECT 1 AS ok');
  console.log('SELECT 1 ->', one.rows[0]);

  const ver = await pool.query('SHOW server_version');
  console.log('PostgreSQL versi', ver.rows[0].server_version);

  const view = await pool.query(
    `SELECT service_date, school_name, kitchen_name, required_portion, qty_sent, qty_received,
            qty_distributed, arrival_status
       FROM vw_distribution_report
      ORDER BY service_date DESC, school_name
      LIMIT 5`,
  );
  console.log(`vw_distribution_report -> ${view.rowCount} baris (maks 5 ditampilkan)`);
  console.table(view.rows);

  const users = await pool.query('SELECT user_role, COUNT(*) AS total FROM ms_user GROUP BY user_role ORDER BY user_role');
  console.log('Jumlah user per role:');
  console.table(users.rows);
} catch (e) {
  console.error('Gagal:', e.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
