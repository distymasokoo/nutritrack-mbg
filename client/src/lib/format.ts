const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

/** "2026-11-23" -> "23 Nov 2026" */
export function fmtDate(v?: string | null) {
  if (!v) return '–';
  const [y, m, d] = v.slice(0, 10).split('-');
  return `${Number(d)} ${MONTHS[Number(m) - 1]} ${y}`;
}

/** "2026-11-23 09:40:00" -> "23 Nov 2026, 09:40" */
export function fmtDateTime(v?: string | null) {
  if (!v) return '–';
  return `${fmtDate(v)}, ${v.slice(11, 16)}`;
}

export function fmtTime(v?: string | null) {
  return v ? v.slice(0, 5) : '–';
}

export function fmtNum(v?: number | null, digits = 0) {
  if (v === null || v === undefined) return '–';
  return Number(v).toLocaleString('id-ID', { maximumFractionDigits: digits });
}

/** Nilai untuk input datetime-local dari string DB. */
export function toInputDateTime(v?: string | null) {
  return v ? v.slice(0, 16).replace(' ', 'T') : '';
}

/** Waktu sekarang (lokal) untuk input datetime-local. */
export function nowInput() {
  const d = new Date();
  const pad = (x: number) => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function todayInput() {
  return nowInput().slice(0, 10);
}
