import 'dotenv/config';
import { createApp } from './app.js';
import { pool } from './db.js';

const port = Number(process.env.PORT || 4000);

try {
  await pool.query('SELECT 1');
  console.log(`Terhubung ke PostgreSQL ${process.env.DB_HOST}:${process.env.DB_PORT}/${process.env.DB_NAME}`);
} catch (e) {
  console.error('Gagal terhubung ke database:', e.message);
  process.exit(1);
}

createApp().listen(port, () => {
  console.log(`NutriTrack API berjalan di http://localhost:${port}`);
});
