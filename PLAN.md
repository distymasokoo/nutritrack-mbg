# Rencana NutriTrack (menunggu persetujuan)

Sumber skema: `mmg1.3.sql` (pg_dump 18.6) di folder ini. File bernama `mbg.sql` tidak ada, jadi file ini yang dipakai.
Database tidak diubah strukturnya. Tidak ada migrasi, ALTER, DROP, TRUNCATE. ID selalu dari DEFAULT + sequence.

## Temuan dari skema dan data

- Sequence di dump sudah sinkron dengan data (mis. `seq_user` = 8 untuk US008, `seq_student` = 1002). DB live akan dicek ulang setelah `.env` diisi; script `npm run sync-seq` akan menjalankan `setval(seq, MAX(angka ID))` hanya jika sequence tertinggal.
- `vw_distribution_report` tidak punya kolom `kitchen_id`, hanya `kitchen_name` dan `school_id`. Filter per dapur dilakukan dengan `JOIN ms_school` lewat `school_id`.
- `tr_delivery_status_history.changed_by` NOT NULL, jadi setiap perubahan status mencatat user dari JWT.
- Akun contoh: 8 user (`admin@`, `sdn01@`, `smpn02@`, `sdn03@`, `dapur.melati@`, `dapur.cempaka@`, `kurir.andi@`, `kurir.budi@` `nutritrack.test`), semua berpassword `NutriTrack123!` (bcrypt `$2b$10`, cocok dengan `bcryptjs`).
- Hapus data master = soft delete (`is_active = false`), karena banyak FK. Tidak ada DELETE fisik kecuali baris `tr_production_detail` (bahan salah input) saat produksi belum Completed.

## Halaman per role

| Role | Halaman |
|---|---|
| Publik | Beranda (header, search bar, hero gradasi, kartu kategori, menu, statistik), Menu Gizi, Laporan ringkas, Login |
| Admin | Dashboard global (kartu angka + grafik dari view), Dapur (CRUD), Sekolah (CRUD), User (CRUD, form menyesuaikan role), Transaksi (kebutuhan, produksi, pengiriman, penerimaan, distribusi; baca saja), Laporan distribusi (filter tanggal/dapur/sekolah + export CSV) |
| Kitchen | Dashboard dapur, Menu, Bahan, Kebutuhan Porsi (Acknowledge), Produksi + detail bahan, Pengiriman (buat, tugaskan Officer, ubah Pending → Preparing → Ready, Cancel) |
| Officer | Pengiriman Saya (daftar), Detail + timeline, tombol Ready → In Transit → Delivered |
| School | Dashboard sekolah, Siswa (CRUD), Kebutuhan Porsi (ajukan, batalkan), Penerimaan, Distribusi & Sisa, Riwayat Pengiriman |

## Endpoint REST (prefix `/api`)

Semua query parameterized. Filter role dilakukan di backend dari JWT (`user_id`, `user_role`, `school_id`, `kitchen_id`).

### Publik dan auth
| Method | Path | Role | Tabel |
|---|---|---|---|
| GET | /public/stats | publik | ms_school, ms_kitchen, vw_distribution_report |
| GET | /public/menus | publik | ms_menu (aktif), ms_kitchen |
| GET | /public/search?q= | publik | ms_school, ms_menu, ms_kitchen (aktif, kolom non-sensitif) |
| POST | /auth/login | publik | ms_user |
| GET | /auth/me | semua login | ms_user |

### Master
| Method | Path | Role | Tabel |
|---|---|---|---|
| GET, POST | /kitchens | Admin (GET juga Kitchen/Officer: dapurnya sendiri) | ms_kitchen |
| PUT, PATCH /:id/active | /kitchens/:id | Admin | ms_kitchen |
| GET, POST | /schools | Admin (GET Kitchen: sekolah yang dilayani; School: sekolahnya) | ms_school |
| PUT, PATCH /:id/active | /schools/:id | Admin | ms_school |
| GET, POST | /users | Admin (GET `?role=Officer` juga Kitchen: officer dapurnya) | ms_user |
| PUT, PATCH /:id/active, PATCH /:id/password | /users/:id | Admin | ms_user |
| GET, POST | /students | School (Admin: GET semua) | ms_student |
| PUT, PATCH /:id/active | /students/:id | School | ms_student |
| GET, POST | /menus | Kitchen (Admin: GET semua) | ms_menu |
| PUT, PATCH /:id/active | /menus/:id | Kitchen | ms_menu |
| GET, POST | /ingredients | Kitchen (Admin: GET semua) | ms_ingredient |
| PUT, PATCH /:id/active | /ingredients/:id | Kitchen | ms_ingredient |

### Transaksi
| Method | Path | Role | Tabel |
|---|---|---|---|
| GET | /requirements | Admin, School (sekolahnya), Kitchen (sekolah yang dilayani) | tr_meal_requirement, ms_school |
| POST | /requirements | School | tr_meal_requirement |
| PUT | /requirements/:id | School (hanya selagi Submitted) | tr_meal_requirement |
| PATCH | /requirements/:id/status | Kitchen → Acknowledged; School → Cancelled | tr_meal_requirement |
| GET | /productions, /productions/:id | Admin, Kitchen | tr_production, tr_production_detail, ms_menu, ms_ingredient |
| POST | /productions | Kitchen (header + detail dalam satu transaksi) | tr_production, tr_production_detail |
| PUT | /productions/:id | Kitchen (status, porsi, waktu, catatan) | tr_production |
| PUT, DELETE | /productions/:id/details/:ingredientId | Kitchen | tr_production_detail |
| GET | /deliveries, /deliveries/:id | Admin, Kitchen (dapurnya), Officer (ditugaskan), School (ke sekolahnya) | tr_delivery + join |
| GET | /deliveries/:id/history | sama dengan atas | tr_delivery_status_history, ms_user |
| POST | /deliveries | Kitchen (+ baris history "Pending", satu transaksi) | tr_delivery, tr_delivery_status_history |
| PATCH | /deliveries/:id/officer | Kitchen (officer dari dapur yang sama) | tr_delivery |
| PATCH | /deliveries/:id/status | Kitchen: Pending→Preparing→Ready, Cancelled. Officer: Ready→In Transit (isi departed_at), In Transit→Delivered (isi arrived_at). BEGIN, UPDATE, INSERT history, COMMIT | tr_delivery, tr_delivery_status_history |
| GET | /receipts | Admin, School | tr_receipt |
| POST | /receipts | School (hanya pengiriman Delivered ke sekolahnya) | tr_receipt |
| GET | /distributions | Admin, School | tr_distribution |
| POST | /distributions | School | tr_distribution |
| PUT | /distributions/:id | School (lengkapi data sisa) | tr_distribution |

### Laporan
| Method | Path | Role | Tabel |
|---|---|---|---|
| GET | /reports/summary | Admin (global), Kitchen, School (terfilter) | vw_distribution_report |
| GET | /reports/distribution?from=&to=&kitchen_id=&school_id= | Admin, Kitchen, School | vw_distribution_report + ms_school |
| GET | /reports/distribution.csv (filter sama) | Admin | vw_distribution_report |

Error PostgreSQL dipetakan: 23505 (data sudah ada), 23503 (data terkait tidak ditemukan / masih dipakai), 23514 (melanggar aturan, dengan pesan per nama constraint), P0001 (pesan trigger ditampilkan apa adanya).

## Stack dan struktur
- `/server`: Express, `pg` Pool, `bcryptjs`, `jsonwebtoken`, `zod`, `dotenv`, `cors`. `scripts/seed.js` (hanya menambah data contoh yang belum ada, tanpa kolom ID, bcrypt di Node), `scripts/sync-seq.js`, `scripts/check-db.js` (`SELECT 1` + query view).
- `/client`: React + Vite + TypeScript, Tailwind (semua warna palet sebagai token), React Router, Lenis + GSAP ScrollTrigger (judul section per kata), `motion/react` (kartu), `prefers-reduced-motion` dihormati.
- `.env.example`, `.gitignore`, `README.md` (restore pakai psql 18, isi `.env`, seed, menjalankan server/client, akun demo).
