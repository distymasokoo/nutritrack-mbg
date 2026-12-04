// Sinkronisasi sequence dengan ID terbesar yang sudah ada.
// Nama tabel/kolom ditulis tetap di sini (bukan input user); nilai dikirim sebagai parameter.

const ITEMS = [
  { seq: 'seq_kitchen', maxSql: `SELECT COALESCE(MAX(SUBSTRING(kitchen_id FROM 3)::int), 0) AS m FROM ms_kitchen` },
  { seq: 'seq_school', maxSql: `SELECT COALESCE(MAX(SUBSTRING(school_id FROM 3)::int), 0) AS m FROM ms_school` },
  { seq: 'seq_user', maxSql: `SELECT COALESCE(MAX(SUBSTRING(user_id FROM 3)::int), 0) AS m FROM ms_user` },
  { seq: 'seq_student', maxSql: `SELECT COALESCE(MAX(SUBSTRING(student_id FROM 3)::int), 0) AS m FROM ms_student` },
  { seq: 'seq_menu', maxSql: `SELECT COALESCE(MAX(SUBSTRING(menu_id FROM 3)::int), 0) AS m FROM ms_menu` },
  { seq: 'seq_ingredient', maxSql: `SELECT COALESCE(MAX(SUBSTRING(ingredient_id FROM 3)::int), 0) AS m FROM ms_ingredient` },
  { seq: 'seq_requirement', maxSql: `SELECT COALESCE(MAX(SUBSTRING(requirement_id FROM 3)::int), 0) AS m FROM tr_meal_requirement` },
  { seq: 'seq_production', maxSql: `SELECT COALESCE(MAX(SUBSTRING(production_id FROM 3)::int), 0) AS m FROM tr_production` },
  { seq: 'seq_delivery', maxSql: `SELECT COALESCE(MAX(SUBSTRING(delivery_id FROM 3)::int), 0) AS m FROM tr_delivery` },
  { seq: 'seq_receipt', maxSql: `SELECT COALESCE(MAX(SUBSTRING(receipt_id FROM 3)::int), 0) AS m FROM tr_receipt` },
  { seq: 'seq_distribution', maxSql: `SELECT COALESCE(MAX(SUBSTRING(distribution_id FROM 3)::int), 0) AS m FROM tr_distribution` },
  {
    seq: 'tr_delivery_status_history_history_id_seq',
    maxSql: `SELECT COALESCE(MAX(history_id), 0) AS m FROM tr_delivery_status_history`,
  },
];

/**
 * Untuk tiap sequence: jika nilai berikutnya <= ID terbesar di tabel, setval ke ID terbesar.
 * Tidak pernah menurunkan sequence. Mengembalikan daftar laporan.
 */
export async function syncSequences(client, { dryRun = false } = {}) {
  const report = [];
  for (const it of ITEMS) {
    const max = (await client.query(it.maxSql)).rows[0].m;
    const s = await client.query(
      `SELECT last_value FROM pg_sequences WHERE schemaname = 'public' AND sequencename = $1`,
      [it.seq],
    );
    const last = s.rows[0]?.last_value; // null = belum pernah dipakai
    const next = last === null || last === undefined ? 1 : Number(last) + 1;
    const lagging = max > 0 && next <= max;
    if (lagging && !dryRun) {
      await client.query('SELECT setval($1::regclass, $2, true)', [`public.${it.seq}`, max]);
    }
    report.push({ sequence: it.seq, max_id: max, next_before: next, action: lagging ? (dryRun ? 'PERLU setval' : `setval ${max}`) : 'ok' });
  }
  return report;
}
