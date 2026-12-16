import 'dotenv/config';
import { createApp } from './app.js';
import { pool, dbLabel } from './db.js';

const port = Number(process.env.PORT || 4000);

try {
  await pool.query('SELECT 1');
  console.log(`Terhubung ke PostgreSQL ${dbLabel}`);
} catch (e) {
  console.error('Gagal terhubung ke database:', e.message);
  process.exit(1);
}

createApp().listen(port, '0.0.0.0', () => {
  console.log(`NutriTrack API berjalan di port ${port}`);
});
