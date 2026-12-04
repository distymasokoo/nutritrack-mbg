import { ZodError } from 'zod';

export class AppError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export const notFound = (what = 'Data') => new AppError(404, `${what} tidak ditemukan`);
export const forbidden = (msg = 'Kamu tidak punya akses ke data ini') => new AppError(403, msg);
export const badRequest = (msg) => new AppError(400, msg);

const UNIQUE_MESSAGES = {
  ms_kitchen_kitchen_name_key: 'Nama dapur sudah dipakai.',
  ms_school_npsn_key: 'NPSN sudah terdaftar untuk sekolah lain.',
  ms_user_email_key: 'Email sudah terdaftar.',
  uq_student_nis: 'NIS sudah dipakai siswa lain di sekolah ini.',
  uq_menu_name_per_kitchen: 'Nama menu sudah ada di dapur ini.',
  uq_ingredient_name_per_kitchen: 'Nama bahan sudah ada di dapur ini.',
  uq_requirement_school_date: 'Kebutuhan porsi untuk sekolah ini pada tanggal tersebut sudah diajukan.',
  uq_production_kitchen_date_menu: 'Produksi menu ini pada tanggal tersebut sudah dicatat.',
  tr_production_detail_pkey: 'Bahan ini sudah tercatat pada produksi tersebut.',
  tr_receipt_delivery_id_key: 'Penerimaan untuk pengiriman ini sudah dicatat.',
  tr_distribution_receipt_id_key: 'Distribusi untuk penerimaan ini sudah dicatat.',
};

const CHECK_MESSAGES = {
  chk_user_email: 'Format email tidak valid.',
  chk_user_role_link:
    'Kombinasi role tidak sesuai: Admin tanpa sekolah/dapur, School wajib memilih sekolah, Kitchen/Officer wajib memilih dapur.',
  chk_school_npsn: 'NPSN harus 8 digit angka.',
  ms_kitchen_daily_capacity_check: 'Kapasitas harian harus lebih dari 0.',
  ms_school_school_level_check: 'Jenjang sekolah harus SD, SMP, SMA, atau SMK.',
  ms_student_gender_check: 'Jenis kelamin harus L atau P.',
  ms_student_grade_check: 'Kelas harus antara 1 sampai 12.',
  ms_menu_calories_kcal_check: 'Kalori tidak boleh negatif.',
  ms_menu_protein_gram_check: 'Protein tidak boleh negatif.',
  ms_ingredient_unit_check: 'Satuan harus kg, gram, liter, ml, pcs, atau ikat.',
  tr_meal_requirement_required_portion_check: 'Jumlah porsi harus lebih dari 0.',
  chk_production_completed: 'Produksi Completed wajib punya waktu selesai dan jumlah porsi lebih dari 0.',
  chk_production_time: 'Waktu selesai produksi harus setelah waktu mulai (dan waktu mulai wajib diisi).',
  tr_production_produced_portion_check: 'Jumlah porsi produksi tidak boleh negatif.',
  tr_production_detail_quantity_used_check: 'Jumlah bahan yang dipakai harus lebih dari 0.',
  tr_delivery_qty_sent_check: 'Jumlah dikirim harus lebih dari 0.',
  chk_delivery_status_fields:
    'Status In Transit/Delivered wajib punya petugas dan waktu berangkat; Delivered wajib punya waktu tiba.',
  chk_delivery_time: 'Waktu tiba harus setelah waktu berangkat.',
  chk_receipt_condition: 'Kondisi Baik berarti jumlah rusak 0; kondisi lain wajib jumlah rusak lebih dari 0.',
  chk_receipt_damaged: 'Jumlah rusak tidak boleh melebihi jumlah diterima.',
  tr_receipt_qty_received_check: 'Jumlah diterima tidak boleh negatif.',
  tr_receipt_qty_damaged_check: 'Jumlah rusak tidak boleh negatif.',
  chk_leftover_fields: 'Data sisa (jumlah, penanganan, waktu catat) harus diisi semua atau dikosongkan semua.',
  chk_leftover_handling: 'Sisa 0 berarti penanganan "Tidak Ada"; sisa lebih dari 0 wajib penanganan selain "Tidak Ada".',
  chk_leftover_time: 'Waktu pencatatan sisa tidak boleh sebelum waktu pembagian.',
  tr_distribution_qty_distributed_check: 'Jumlah dibagikan tidak boleh negatif.',
  tr_distribution_qty_leftover_check: 'Jumlah sisa tidak boleh negatif.',
};

/** Mengubah error PostgreSQL menjadi AppError dengan pesan bahasa Indonesia. */
export function mapPgError(err) {
  switch (err.code) {
    case '23505':
      return new AppError(409, UNIQUE_MESSAGES[err.constraint] || 'Data yang sama sudah ada.');
    case '23503':
      // Saat INSERT/UPDATE: data rujukan tidak ada. Saat DELETE: data masih dipakai.
      return new AppError(
        409,
        /still referenced|masih/i.test(err.detail || '')
          ? 'Data masih dipakai oleh data lain, jadi tidak bisa dihapus. Nonaktifkan saja.'
          : 'Data terkait (rujukan) tidak ditemukan.',
      );
    case '23514':
      return new AppError(400, CHECK_MESSAGES[err.constraint] || 'Data melanggar aturan validasi database.');
    case '23502':
      return new AppError(400, `Kolom ${err.column || ''} wajib diisi.`.replace('  ', ' '));
    case 'P0001':
      // Pesan dari trigger ditampilkan apa adanya.
      return new AppError(400, err.message);
    case '22P02':
    case '22007':
    case '22008':
      return new AppError(400, 'Format data tidak valid (cek angka/tanggal/waktu).');
    case '22001':
      return new AppError(400, 'Teks terlalu panjang untuk kolom tersebut.');
    default:
      return null;
  }
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (err instanceof ZodError) {
    const issues = err.issues.map((i) => ({ field: i.path.join('.'), message: i.message }));
    return res.status(400).json({ message: issues[0]?.message || 'Input tidak valid', issues });
  }
  if (err instanceof AppError) {
    return res.status(err.status).json({ message: err.message, details: err.details });
  }
  const mapped = err && err.code ? mapPgError(err) : null;
  if (mapped) return res.status(mapped.status).json({ message: mapped.message });
  if (err?.type === 'entity.parse.failed') return res.status(400).json({ message: 'Body JSON tidak valid.' });

  console.error(err);
  return res.status(500).json({ message: 'Terjadi kesalahan pada server.' });
}

/** Membungkus handler async supaya error diteruskan ke errorHandler. */
export const ah = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
