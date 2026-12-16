# Panduan Deploy NutriTrack (gratis)

Susunannya:

| Bagian | Layanan | Isi |
|---|---|---|
| Database | **Neon** (PostgreSQL) | data dari `mmg` |
| API | **Render** (Web Service) | folder `server/` |
| Website | **Vercel** | folder `client/` |

Urutannya penting: **Neon → Render → Vercel → kembali ke Render untuk CORS.**

> Jangan pernah menaruh password atau connection string di file yang di-commit. Semuanya diisi di dashboard Neon/Render/Vercel.

---

## Langkah 0 – Siapkan file dump

File **`mmg_neon.sql`** sudah dibuat di folder `project SQL` dari database `mmg` lokal (termasuk data uji 25 Nov). Bedanya dengan `mmg1.3.sql`: dibuat dengan `--no-owner --no-privileges`, karena di Neon tidak ada user `postgres`, jadi baris `OWNER TO postgres` akan gagal.

File `.sql` diabaikan `.gitignore`, jadi tidak ikut ter-push. Simpan baik-baik.

Kalau perlu membuat ulang (password lokal akan ditanya):

```powershell
& "C:\Program Files\PostgreSQL\18\bin\pg_dump.exe" -h localhost -U postgres -d mmg --no-owner --no-privileges --schema=public -f mmg_neon.sql
```

---

## Langkah 1 – Database di Neon

1. Buka https://neon.tech, daftar (bisa pakai akun GitHub).
2. **Create project**: nama bebas (mis. `nutritrack`), **Postgres version 18** bila tersedia (17 juga bisa), region terdekat (mis. *AWS Asia Pacific – Singapore*).
3. Setelah jadi, klik **Connect**. Salin **connection string** yang bentuknya:
   ```
   postgresql://neondb_owner:xxxxx@ep-xxxx.ap-southeast-1.aws.neon.tech/neondb?sslmode=require
   ```
   Pilih yang **tanpa "-pooler"** (matikan opsi *Connection pooling*) untuk langkah restore ini.
4. Restore dump dari laptop. Wajib pakai **psql versi 18**, karena dump berisi perintah `\restrict` yang tidak dikenal psql lama. Buka PowerShell di folder `project SQL`:

   ```powershell
   $neon = "TEMPEL_CONNECTION_STRING_NEON_DI_SINI"
   $psql = "C:\Program Files\PostgreSQL\18\bin\psql.exe"
   & $psql $neon -c "DROP SCHEMA public CASCADE"
   & $psql $neon -v ON_ERROR_STOP=1 -f mmg_neon.sql
   ```

   Baris pertama mengosongkan schema bawaan database Neon yang **baru dan masih kosong**, karena dump membuat ulang schema `public` sendiri. Jangan jalankan di database yang sudah berisi data penting.

5. Cek hasilnya:
   ```powershell
   & $psql $neon -c "SELECT user_role, COUNT(*) FROM ms_user GROUP BY 1"
   ```
   Harus muncul Admin 1, Kitchen 2, Officer 2, School 3.

---

## Langkah 2 – API di Render

1. Buka https://render.com, daftar dengan akun GitHub, beri akses ke repo `nutritrack-mbg`.
2. **New → Web Service** → pilih repo `nutritrack-mbg`.
3. Isi pengaturan:

   | Kolom | Nilai |
   |---|---|
   | Name | `nutritrack-api` (bebas, menentukan alamat) |
   | Region | Singapore |
   | Branch | `main` |
   | **Root Directory** | `server` |
   | Runtime | Node |
   | **Build Command** | `npm ci` |
   | **Start Command** | `npm start` |
   | Instance Type | Free |

4. Bagian **Environment Variables**, tambahkan:

   | Key | Value |
   |---|---|
   | `DATABASE_URL` | connection string Neon (boleh yang *pooler*) |
   | `JWT_SECRET` | klik **Generate** (atau string acak ≥ 48 karakter) |
   | `JWT_EXPIRES_IN` | `8h` |
   | `CORS_ORIGIN` | sementara `http://localhost:5173` (diganti di Langkah 4) |
   | `NODE_VERSION` | `22` |

   `PORT` tidak perlu diisi; Render mengisinya otomatis.

5. (Opsional) **Settings → Health Check Path**: `/api/health`.
6. Klik **Create Web Service** dan tunggu log menampilkan `Terhubung ke PostgreSQL ...` lalu `NutriTrack API berjalan di port ...`.
7. Salin alamatnya, mis. `https://nutritrack-api.onrender.com`. Coba buka `https://nutritrack-api.onrender.com/api/health`, harus tampil `{"ok":true,"db":"connected"}`.

> **Cold start:** server gratis Render tidur setelah ±15 menit tanpa pengunjung. Permintaan pertama sesudahnya bisa lambat (±30–60 detik). Itu normal; buka `/api/health` dulu sebelum demo.

---

## Langkah 3 – Website di Vercel

1. Buka https://vercel.com, daftar dengan GitHub.
2. **Add New → Project** → import repo `nutritrack-mbg`.
3. Isi:

   | Kolom | Nilai |
   |---|---|
   | Framework Preset | Vite |
   | **Root Directory** | `client` (klik *Edit* lalu pilih folder `client`) |
   | Build Command | `npm run build` (bawaan) |
   | Output Directory | `dist` (bawaan) |

4. **Environment Variables**:

   | Key | Value |
   |---|---|
   | `VITE_API_URL` | alamat Render, mis. `https://nutritrack-api.onrender.com` (tanpa `/api` dan tanpa `/` di akhir) |

5. Klik **Deploy**. Setelah selesai, salin alamat website, mis. `https://nutritrack-mbg.vercel.app`.

Catatan: `client/vercel.json` sudah mengatur agar alamat seperti `/admin` atau `/dapur/produksi` tidak 404 saat di-refresh. Build memakai versi WASM dari rollup/esbuild (lihat `overrides` di `client/package.json`), yang juga jalan di server Linux Vercel.

---

## Langkah 4 – Sambungkan CORS

1. Kembali ke Render → service `nutritrack-api` → **Environment**.
2. Ubah `CORS_ORIGIN` menjadi alamat Vercel-mu, boleh ditambah localhost (pisahkan koma, tanpa `/` di akhir):
   ```
   https://nutritrack-mbg.vercel.app,http://localhost:5173
   ```
3. **Save Changes**. Render akan deploy ulang otomatis.
4. Buka website Vercel, lalu masuk dengan akun demo (mis. `admin@nutritrack.test` / `NutriTrack123!`).

Kalau login gagal dengan pesan "Tidak bisa terhubung ke server", cek: `VITE_API_URL` di Vercel benar (lalu **Redeploy**, karena nilai ini dibaca saat build), `CORS_ORIGIN` di Render sama persis dengan alamat Vercel, dan server Render sudah bangun dari cold start.

> Akun demo memakai password yang tertulis di README. Untuk situs publik, ganti password akun-akun itu lewat menu **Admin → User → ikon kunci**.

---

## Setelah ada perubahan kode

Commit dan push lewat GitHub Desktop. Render dan Vercel otomatis deploy ulang dari branch `main`.

## Menjalankan script di database Neon (opsional)

Dari laptop, isi sementara `DATABASE_URL` di `server/.env` dengan connection string Neon, lalu:

```powershell
cd server
npm run check-db
```

Kembalikan `DATABASE_URL=` (kosong) setelahnya supaya server lokal kembali ke database lokal.
