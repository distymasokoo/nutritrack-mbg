// npm run seed
// Hanya MENAMBAH data contoh yang belum ada. Tidak menimpa, menghapus, atau TRUNCATE.
// Kolom ID tidak pernah diisi; ID dibuat oleh DEFAULT + sequence.
// Password di-hash dengan bcrypt di Node (tanpa pgcrypto).
import bcrypt from 'bcryptjs';
import { pool, withTransaction } from '../src/db.js';
import { syncSequences } from './sequences.js';

const DEMO_PASSWORD = 'NutriTrack123!';

const kitchens = [
  { name: 'Dapur Sehat Melati', address: 'Jl. Kenanga No. 12, Kecamatan Contoh Utara', phone: '081200000001', capacity: 1500 },
  { name: 'Dapur Gizi Cempaka', address: 'Jl. Flamboyan No. 5, Kecamatan Contoh Selatan', phone: '081200000002', capacity: 800 },
];

const schools = [
  { kitchen: 'Dapur Sehat Melati', npsn: '99000001', name: 'SD Negeri Melati 01', level: 'SD', address: 'Jl. Melati No. 1, Kecamatan Contoh Utara', phone: '0210000001' },
  { kitchen: 'Dapur Sehat Melati', npsn: '99000002', name: 'SMP Negeri Melati 02', level: 'SMP', address: 'Jl. Anggrek No. 8, Kecamatan Contoh Utara', phone: '0210000002' },
  { kitchen: 'Dapur Gizi Cempaka', npsn: '99000003', name: 'SD Negeri Cempaka 03', level: 'SD', address: 'Jl. Dahlia No. 3, Kecamatan Contoh Selatan', phone: '0210000003' },
];

const users = [
  { name: 'Admin NutriTrack', email: 'admin@nutritrack.test', phone: '081300000001', role: 'Admin' },
  { name: 'Operator SDN Melati 01', email: 'sdn01@nutritrack.test', phone: '081300000002', role: 'School', npsn: '99000001' },
  { name: 'Operator SMPN Melati 02', email: 'smpn02@nutritrack.test', phone: '081300000003', role: 'School', npsn: '99000002' },
  { name: 'Operator SDN Cempaka 03', email: 'sdn03@nutritrack.test', phone: '081300000004', role: 'School', npsn: '99000003' },
  { name: 'Kepala Dapur Melati', email: 'dapur.melati@nutritrack.test', phone: '081300000005', role: 'Kitchen', kitchen: 'Dapur Sehat Melati' },
  { name: 'Kepala Dapur Cempaka', email: 'dapur.cempaka@nutritrack.test', phone: '081300000006', role: 'Kitchen', kitchen: 'Dapur Gizi Cempaka' },
  { name: 'Petugas Distribusi Andi', email: 'kurir.andi@nutritrack.test', phone: '081300000007', role: 'Officer', kitchen: 'Dapur Sehat Melati' },
  { name: 'Petugas Distribusi Budi', email: 'kurir.budi@nutritrack.test', phone: '081300000008', role: 'Officer', kitchen: 'Dapur Gizi Cempaka' },
];

const menus = [
  { kitchen: 'Dapur Sehat Melati', name: 'Nasi Ayam Goreng Tumis Buncis', desc: 'Nasi putih, ayam goreng, tumis wortel buncis, pisang', kcal: 650, protein: 28 },
  { kitchen: 'Dapur Sehat Melati', name: 'Nasi Telur Balado Sayur Sop', desc: 'Nasi putih, telur balado, sayur sop, pisang', kcal: 600, protein: 20 },
  { kitchen: 'Dapur Sehat Melati', name: 'Nasi Ikan Kembung Sayur Asem', desc: 'Nasi putih, ikan kembung bakar, sayur asem, semangka', kcal: 610, protein: 26 },
  { kitchen: 'Dapur Gizi Cempaka', name: 'Nasi Lele Sayur Bayam', desc: 'Nasi putih, lele goreng, sayur bayam, jeruk', kcal: 620, protein: 25 },
  { kitchen: 'Dapur Gizi Cempaka', name: 'Nasi Tempe Bacem Sayur Bayam', desc: 'Nasi putih, tempe bacem, sayur bayam, jeruk', kcal: 580, protein: 18 },
];

const ingredients = [
  ['Dapur Sehat Melati', 'Beras', 'kg'],
  ['Dapur Sehat Melati', 'Daging Ayam', 'kg'],
  ['Dapur Sehat Melati', 'Wortel', 'kg'],
  ['Dapur Sehat Melati', 'Buncis', 'kg'],
  ['Dapur Sehat Melati', 'Telur Ayam', 'pcs'],
  ['Dapur Sehat Melati', 'Minyak Goreng', 'liter'],
  ['Dapur Sehat Melati', 'Pisang', 'pcs'],
  ['Dapur Sehat Melati', 'Ikan Kembung', 'kg'],
  ['Dapur Gizi Cempaka', 'Beras', 'kg'],
  ['Dapur Gizi Cempaka', 'Ikan Lele', 'kg'],
  ['Dapur Gizi Cempaka', 'Bayam', 'ikat'],
  ['Dapur Gizi Cempaka', 'Tempe', 'kg'],
  ['Dapur Gizi Cempaka', 'Jeruk', 'pcs'],
];

const portions = { '99000001': 500, '99000002': 300, '99000003': 200 };

/** Tanggal hari sekolah (Senin–Jumat) berikutnya, format YYYY-MM-DD (waktu lokal). */
function nextSchoolDays(n) {
  const out = [];
  const d = new Date();
  while (out.length < n) {
    d.setDate(d.getDate() + 1);
    const day = d.getDay();
    if (day !== 0 && day !== 6) {
      const pad = (x) => String(x).padStart(2, '0');
      out.push(`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`);
    }
  }
  return out;
}

const added = {};
const count = (k) => (added[k] = (added[k] || 0) + 1);

try {
  await withTransaction(async (c) => {
    // 1) Sinkronkan sequence dulu supaya INSERT tidak bentrok dengan ID yang diisi manual.
    const seq = await syncSequences(c);
    const fixed = seq.filter((s) => s.action !== 'ok');
    if (fixed.length) console.log('Sequence disinkronkan:', fixed.map((s) => `${s.sequence} -> ${s.max_id}`).join(', '));

    const hash = await bcrypt.hash(DEMO_PASSWORD, 10);
    const kitchenId = {};
    const schoolId = {};

    for (const k of kitchens) {
      const ex = await c.query('SELECT kitchen_id FROM ms_kitchen WHERE kitchen_name = $1', [k.name]);
      if (ex.rows[0]) kitchenId[k.name] = ex.rows[0].kitchen_id;
      else {
        const ins = await c.query(
          'INSERT INTO ms_kitchen (kitchen_name, address, phone, daily_capacity) VALUES ($1, $2, $3, $4) RETURNING kitchen_id',
          [k.name, k.address, k.phone, k.capacity],
        );
        kitchenId[k.name] = ins.rows[0].kitchen_id;
        count('dapur');
      }
    }

    for (const s of schools) {
      const ex = await c.query('SELECT school_id FROM ms_school WHERE npsn = $1', [s.npsn]);
      if (ex.rows[0]) schoolId[s.npsn] = ex.rows[0].school_id;
      else {
        const ins = await c.query(
          `INSERT INTO ms_school (kitchen_id, npsn, school_name, school_level, address, phone)
           VALUES ($1, $2, $3, $4, $5, $6) RETURNING school_id`,
          [kitchenId[s.kitchen], s.npsn, s.name, s.level, s.address, s.phone],
        );
        schoolId[s.npsn] = ins.rows[0].school_id;
        count('sekolah');
      }
    }

    const userIdByEmail = {};
    for (const u of users) {
      const ex = await c.query('SELECT user_id FROM ms_user WHERE LOWER(email) = LOWER($1)', [u.email]);
      if (ex.rows[0]) {
        userIdByEmail[u.email] = ex.rows[0].user_id;
        continue; // akun yang sudah ada TIDAK diubah (termasuk password-nya)
      }
      const ins = await c.query(
        `INSERT INTO ms_user (full_name, email, phone, password_hash, user_role, school_id, kitchen_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING user_id`,
        [u.name, u.email, u.phone, hash, u.role, u.npsn ? schoolId[u.npsn] : null, u.kitchen ? kitchenId[u.kitchen] : null],
      );
      userIdByEmail[u.email] = ins.rows[0].user_id;
      count('user');
    }

    for (const m of menus) {
      const res = await c.query(
        `INSERT INTO ms_menu (kitchen_id, menu_name, description, calories_kcal, protein_gram)
         SELECT $1::char(5), $2::varchar, $3::text, $4::numeric, $5::numeric
          WHERE NOT EXISTS (SELECT 1 FROM ms_menu WHERE kitchen_id = $1 AND menu_name = $2)`,
        [kitchenId[m.kitchen], m.name, m.desc, m.kcal, m.protein],
      );
      if (res.rowCount) count('menu');
    }

    for (const [k, name, unit] of ingredients) {
      const res = await c.query(
        `INSERT INTO ms_ingredient (kitchen_id, ingredient_name, unit)
         SELECT $1::char(5), $2::varchar, $3::varchar
          WHERE NOT EXISTS (SELECT 1 FROM ms_ingredient WHERE kitchen_id = $1 AND ingredient_name = $2)`,
        [kitchenId[k], name, unit],
      );
      if (res.rowCount) count('bahan');
    }

    // Kebutuhan porsi (Submitted) untuk 3 hari sekolah ke depan, supaya alur demo bisa dicoba.
    const schoolUsers = { '99000001': 'sdn01@nutritrack.test', '99000002': 'smpn02@nutritrack.test', '99000003': 'sdn03@nutritrack.test' };
    for (const day of nextSchoolDays(3)) {
      for (const npsn of Object.keys(portions)) {
        const res = await c.query(
          `INSERT INTO tr_meal_requirement (school_id, service_date, required_portion, target_arrival_time, created_by, notes)
           SELECT $1::char(5), $2::date, $3::int, '10:00'::time, $4::char(5), 'Data contoh dari seed'
            WHERE NOT EXISTS (SELECT 1 FROM tr_meal_requirement WHERE school_id = $1 AND service_date = $2)`,
          [schoolId[npsn], day, portions[npsn], userIdByEmail[schoolUsers[npsn]]],
        );
        if (res.rowCount) count('kebutuhan porsi');
      }
    }
  });

  const summary = Object.entries(added).map(([k, v]) => `${v} ${k}`);
  console.log(summary.length ? `Seed selesai, ditambahkan: ${summary.join(', ')}.` : 'Seed selesai, semua data contoh sudah ada (tidak ada yang ditambahkan).');
  console.log(`Akun demo baru memakai password: ${DEMO_PASSWORD}`);
} catch (e) {
  console.error('Seed gagal, tidak ada perubahan yang disimpan:', e.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
