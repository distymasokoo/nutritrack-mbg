import 'dotenv/config';
import pg from 'pg';

const { Pool, types } = pg;

// Kolom timestamp/date tanpa zona waktu dikembalikan apa adanya (string),
// supaya jam tidak bergeser karena konversi zona waktu JavaScript.
types.setTypeParser(1114, (v) => v); // timestamp
types.setTypeParser(1082, (v) => v); // date
types.setTypeParser(1083, (v) => v); // time
types.setTypeParser(1700, (v) => (v === null ? null : Number(v))); // numeric
types.setTypeParser(20, (v) => (v === null ? null : Number(v))); // bigint (COUNT, SUM)

const required = ['DB_HOST', 'DB_PORT', 'DB_NAME', 'DB_USER', 'DB_PASSWORD'];
const missing = required.filter((k) => process.env[k] === undefined || process.env[k] === '');
if (missing.length) {
  console.error(`Variabel .env belum diisi: ${missing.join(', ')}. Salin server/.env.example menjadi server/.env.`);
  process.exit(1);
}

export const pool = new Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  max: 10,
});

pool.on('error', (err) => {
  console.error('Koneksi PostgreSQL error:', err.message);
});

export function query(text, params = []) {
  return pool.query(text, params);
}

/** Menjalankan fn(client) di dalam BEGIN/COMMIT, ROLLBACK jika error. */
export async function withTransaction(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}
