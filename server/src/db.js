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

/**
 * Konfigurasi koneksi:
 * - Produksi (Neon/Render): DATABASE_URL, dengan SSL.
 * - Lokal: DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD (tanpa SSL).
 * DB_SSL=false mematikan SSL, DB_SSL=true memaksa SSL.
 */
function buildConfig() {
  const url = process.env.DATABASE_URL;
  if (url) {
    const ssl = process.env.DB_SSL === 'false' ? false : { rejectUnauthorized: true };
    // sslmode di URL dihapus supaya opsi ssl di atas yang dipakai (perilaku pg untuk sslmode berubah-ubah antarversi).
    const cleaned = url.replace(/([?&])sslmode=[^&]*&?/, '$1').replace(/[?&]$/, '');
    return { connectionString: cleaned, ssl, max: 10 };
  }
  const required = ['DB_HOST', 'DB_PORT', 'DB_NAME', 'DB_USER', 'DB_PASSWORD'];
  const missing = required.filter((k) => process.env[k] === undefined || process.env[k] === '');
  if (missing.length) {
    console.error(
      `Konfigurasi database belum lengkap: isi DATABASE_URL, atau ${missing.join(', ')}. Salin server/.env.example menjadi server/.env.`,
    );
    process.exit(1);
  }
  return {
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    database: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: true } : false,
    max: 10,
  };
}

const config = buildConfig();

/** Keterangan koneksi untuk log, tanpa password. */
export const dbLabel = config.connectionString
  ? (() => {
      try {
        const u = new URL(config.connectionString);
        return `${u.hostname}${u.pathname}${config.ssl ? ' (SSL)' : ''}`;
      } catch {
        return 'DATABASE_URL';
      }
    })()
  : `${config.host}:${config.port}/${config.database}`;

export const pool = new Pool(config);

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
