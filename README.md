# NutriTrack – Sistem Manajemen Distribusi MBG

Website manajemen distribusi Makan Bergizi Gratis yang terhubung langsung ke database PostgreSQL dari `mmg1.3.sql`.

```
project SQL/
├─ mmg1.3.sql        dump PostgreSQL 18.6 (sumber skema + data contoh)
├─ PLAN.md           rencana halaman per role + daftar endpoint
├─ server/           Node.js + Express + pg (API di :4000)
└─ client/           React + Vite + TypeScript + Tailwind (UI di :5173)
```

Struktur database tidak pernah diubah oleh aplikasi: tidak ada migrasi, ALTER, DROP, atau TRUNCATE. ID selalu dibuat oleh `DEFAULT` + sequence di database.

## 1. Prasyarat

- PostgreSQL 18 (psql 18 wajib untuk restore, karena dump berisi perintah `\restrict` / `\unrestrict` yang belum dikenal psql versi lama).
- Node.js 20 atau lebih baru (diuji dengan Node 26.14).

## 2. Restore database dari `mmg1.3.sql`

Jalankan di PowerShell (ganti `postgres` jika user-mu berbeda; password akan ditanya):

```powershell
$bin = "C:\Program Files\PostgreSQL\18\bin"
& "$bin\createdb.exe" -h localhost -U postgres mmg
& "$bin\psql.exe" -h localhost -U postgres -d mmg -c "DROP SCHEMA public"
& "$bin\psql.exe" -h localhost -U postgres -d mmg -v ON_ERROR_STOP=1 -f "mmg1.3.sql"
```

Baris `DROP SCHEMA public` hanya untuk database **baru yang masih kosong**, karena dump membuat ulang schema `public` sendiri. Jangan jalankan di database yang sudah berisi data.

## 3. Konfigurasi `.env`

```powershell
cd server
Copy-Item .env.example .env
```

Isi `server/.env`:

| Variabel | Keterangan |
|---|---|
| `DATABASE_URL` | Opsional. Connection string (mis. Neon), otomatis pakai SSL. Jika diisi, `DB_*` diabaikan |
| `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` | Koneksi PostgreSQL lokal (`DB_NAME=mmg`) |
| `JWT_SECRET` | String acak panjang, minimal 16 karakter |
| `JWT_EXPIRES_IN` | Masa berlaku token, default `8h` |
| `PORT` | Port API, default `4000` |
| `CORS_ORIGIN` | Asal frontend untuk CORS, pisahkan koma; default `http://localhost:5173` |

Frontend membaca `VITE_API_URL` (lihat `client/.env.example`); kosongkan saat lokal. Panduan deploy ke Neon + Render + Vercel ada di [DEPLOY.md](DEPLOY.md).

`.env` sudah masuk `.gitignore` dan tidak boleh di-commit.

## 4. Menjalankan

```powershell
cd server
npm install
npm run check-db     # SELECT 1 + contoh query ke vw_distribution_report
npm run dev          # API di http://localhost:4000
```

Di terminal lain:

```powershell
cd client
npm install
npm run dev          # buka http://localhost:5173
```

Vite mem-proxy `/api` ke `http://localhost:4000`. Untuk build produksi: `npm run build` di folder `client`.

> **Catatan Windows Smart App Control:** laptop ini memblokir file native `.node`/`.exe` dari npm (sama seperti pgcrypto). Karena itu `client/package.json` memakai `overrides` ke `@rollup/wasm-node` dan `esbuild-wasm`, jadi Vite tetap jalan tanpa binary native.

## 5. Script database (dijalankan manual)

| Perintah | Fungsi |
|---|---|
| `npm run check-db` | Uji koneksi: `SELECT 1`, versi server, 5 baris `vw_distribution_report`, jumlah user per role |
| `npm run sync-seq -- --check` | Cek apakah sequence tertinggal dari ID terbesar (tidak mengubah apa pun) |
| `npm run sync-seq` | `setval` sequence yang tertinggal ke ID terbesar (tidak pernah menurunkan) |
| `npm run seed` | Opsional. Menyinkronkan sequence, lalu **hanya menambah** data contoh yang belum ada: dapur (cek nama), sekolah (cek NPSN), user (cek email), menu & bahan (cek nama per dapur), dan kebutuhan porsi 3 hari sekolah ke depan. Tidak mengisi kolom ID, tidak mengubah/menghapus data yang ada, password di-hash bcrypt di Node (tanpa pgcrypto). Semua dalam satu transaksi. |

## 6. Akun demo

Semua akun memakai password **`NutriTrack123!`** (ada di dump, dan dibuat ulang oleh seed jika belum ada).

| Role | Email | Lingkup |
|---|---|---|
| Admin | `admin@nutritrack.test` | Semua |
| School | `sdn01@nutritrack.test` | SD Negeri Melati 01 |
| School | `smpn02@nutritrack.test` | SMP Negeri Melati 02 |
| School | `sdn03@nutritrack.test` | SD Negeri Cempaka 03 |
| Kitchen | `dapur.melati@nutritrack.test` | Dapur Sehat Melati |
| Kitchen | `dapur.cempaka@nutritrack.test` | Dapur Gizi Cempaka |
| Officer | `kurir.andi@nutritrack.test` | Dapur Sehat Melati |
| Officer | `kurir.budi@nutritrack.test` | Dapur Gizi Cempaka |

## 7. Fitur per role

- **Publik:** beranda dengan search bar (sekolah/menu/dapur), kartu kategori, menu aktif + kalori & protein, statistik dari view, status pengiriman hari ini, halaman Menu Gizi, Laporan ringkas, Login.
- **Admin:** dashboard global, CRUD dapur, sekolah, user (form menyesuaikan `chk_user_role_link`, ganti password), semua transaksi (baca saja), laporan distribusi dengan filter tanggal/dapur/sekolah + export CSV.
- **Kitchen:** menu & bahan dapurnya, kebutuhan porsi dari sekolah yang dilayani (Acknowledge), produksi + detail bahan, pengiriman (buat, tugaskan Officer dapur yang sama, Pending → Preparing → Ready, batalkan), laporan.
- **Officer:** pengiriman yang ditugaskan, Ready → In Transit (isi waktu berangkat) → Delivered (isi waktu tiba), timeline dari `tr_delivery_status_history`.
- **School:** siswa, pengajuan kebutuhan porsi, penerimaan (kondisi & jumlah rusak), distribusi & sisa makanan, riwayat pengiriman + timeline, laporan.

"Hapus" data master berarti menonaktifkan (`is_active = false`), karena banyak tabel saling terhubung lewat FK.

## 8. Aturan teknis

- Semua query memakai parameter (`$1, $2, …`). Filter per role dilakukan di backend dari isi JWT (`user_id`, `user_role`, `school_id`, `kitchen_id`).
- Input divalidasi dengan zod sebelum ke database.
- Error PostgreSQL dipetakan ke pesan bahasa Indonesia: `23505` (data sudah ada), `23503` (rujukan tidak ada / masih dipakai), `23514` (pesan per nama constraint), `P0001` (pesan trigger ditampilkan apa adanya).
- Setiap perubahan status pengiriman menulis satu baris `tr_delivery_status_history` dalam transaksi `BEGIN/COMMIT` yang sama dengan `UPDATE tr_delivery`.
- Bahan pada detail produksi dicek harus milik dapur yang sama (tidak dijaga FK di database).

## 9. Yang sudah diuji (3 Des 2026, database `mmg`)

- `npm run check-db`: `SELECT 1` dan query ke `vw_distribution_report` berhasil.
- Semua endpoint GET untuk keempat role: lingkup data benar, akses lintas role ditolak (401/403/404).
- Alur lengkap lewat API: Acknowledge MR00007 → produksi PR00006 (+2 bahan) → pengiriman DL00009 → Preparing → Ready → In Transit → Delivered → penerimaan → distribusi → melengkapi sisa, serta 24 cek aturan (trigger, CHECK, UNIQUE, transisi status, kepemilikan data). Semua lolos. Data uji ini tersimpan di database `mmg` (tanggal layanan 25 Nov 2026, SD Negeri Melati 01).
- Seed diuji di salinan database sementara: menambah data yang belum ada, run kedua tidak menambah apa pun, sequence yang sengaja dimundurkan disinkronkan. Database sementara sudah dihapus.
- UI dicek di browser: beranda, pencarian, dashboard & halaman Kitchen, Officer, School, tanpa error di console. `tsc --noEmit` dan `vite build` lolos.
