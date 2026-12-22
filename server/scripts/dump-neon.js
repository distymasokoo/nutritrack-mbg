// Membuat file .sql terbaru dari database Neon (yang dipakai website).
// Jalankan: npm run dump-neon   (dari folder server/)
// Butuh NEON_DATABASE_URL di server/.env dan pg_dump versi 18.
import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const url = process.env.NEON_DATABASE_URL;
if (!url) {
  console.error('NEON_DATABASE_URL belum diisi di server/.env');
  process.exit(1);
}

const pgDump = process.env.PG_DUMP || 'C:/Program Files/PostgreSQL/18/bin/pg_dump.exe';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const out = path.join(root, 'nutritrack_neon_final.sql');

const r = spawnSync(pgDump, ['-d', url, '--no-owner', '--no-privileges', '--schema=public', '-f', out], { encoding: 'utf8' });
if (r.status !== 0) {
  const pw = new URL(url).password;
  console.error('pg_dump gagal:', (r.stderr || String(r.error)).replaceAll(pw || '\u0000', '***'));
  process.exit(1);
}
const kb = Math.round(fs.statSync(out).size / 1024);
console.log(`Selesai: ${out} (${kb} KB), diambil dari Neon pada ${new Date().toLocaleString('id-ID')}`);
