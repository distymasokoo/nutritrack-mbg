// npm run sync-seq            -> setval sequence yang tertinggal
// npm run sync-seq -- --check -> hanya cek, tidak mengubah apa pun
import { pool } from '../src/db.js';
import { syncSequences } from './sequences.js';

const dryRun = process.argv.includes('--check');
try {
  const report = await syncSequences(pool, { dryRun });
  console.table(report);
  const lag = report.filter((r) => r.action !== 'ok').length;
  console.log(lag ? `${lag} sequence ${dryRun ? 'tertinggal' : 'disinkronkan'}.` : 'Semua sequence sudah sinkron.');
} catch (e) {
  console.error('Gagal:', e.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
