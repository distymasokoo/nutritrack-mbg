import { useEffect, type ReactNode } from 'react';
import { AlertCircle, CheckCircle2, Inbox, Loader2, X } from 'lucide-react';

/* ----------------------------- Badge status ----------------------------- */

const STATUS_STYLE: Record<string, string> = {
  // merah: Cancelled/Terlambat/rusak
  Cancelled: 'bg-alert/10 text-alert ring-alert/30',
  Terlambat: 'bg-alert/10 text-alert ring-alert/30',
  Rusak: 'bg-alert/10 text-alert ring-alert/30',
  'Tidak Sesuai': 'bg-alert/10 text-alert ring-alert/30',
  'Sebagian Rusak': 'bg-gold/15 text-amber-700 ring-gold/40',
  // emas: menunggu
  Submitted: 'bg-gold/15 text-amber-700 ring-gold/40',
  Pending: 'bg-gold/15 text-amber-700 ring-gold/40',
  Planned: 'bg-gold/15 text-amber-700 ring-gold/40',
  'Belum Tiba': 'bg-slate-100 text-slate-600 ring-slate-300',
  // biru: proses
  Preparing: 'bg-sky text-royal ring-royal/30',
  'In Progress': 'bg-sky text-royal ring-royal/30',
  Ready: 'bg-sky text-navy ring-navy/30',
  'In Transit': 'bg-royal/10 text-royal ring-royal/40',
  Acknowledged: 'bg-sky text-navy ring-navy/30',
  // hijau: selesai
  Delivered: 'bg-emerald-50 text-emerald-700 ring-emerald-300',
  Completed: 'bg-emerald-50 text-emerald-700 ring-emerald-300',
  'Tepat Waktu': 'bg-emerald-50 text-emerald-700 ring-emerald-300',
  Baik: 'bg-emerald-50 text-emerald-700 ring-emerald-300',
  Aktif: 'bg-emerald-50 text-emerald-700 ring-emerald-300',
  Nonaktif: 'bg-slate-100 text-slate-500 ring-slate-300',
};

export function StatusBadge({ status }: { status?: string | null }) {
  if (!status) return <span className="text-slate-400">–</span>;
  const cls = STATUS_STYLE[status] || 'bg-slate-100 text-slate-600 ring-slate-300';
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${cls}`}>
      {status}
    </span>
  );
}

/* ------------------------------ Feedback ------------------------------- */

export function Spinner({ label = 'Memuat…' }: { label?: string }) {
  return (
    <div className="flex items-center gap-2 py-8 text-sm text-slate-500" role="status">
      <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> {label}
    </div>
  );
}

export function ErrorBox({ message }: { message?: string | null }) {
  if (!message) return null;
  return (
    <div className="flex items-start gap-2 rounded-xl border border-alert/30 bg-alert/5 px-4 py-3 text-sm text-alert" role="alert">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <span>{message}</span>
    </div>
  );
}

export function SuccessBox({ message }: { message?: string | null }) {
  if (!message) return null;
  return (
    <div className="flex items-start gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-700" role="status">
      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <span>{message}</span>
    </div>
  );
}

export function Empty({ text = 'Belum ada data.' }: { text?: string }) {
  return (
    <div className="flex flex-col items-center gap-2 py-10 text-sm text-slate-500">
      <Inbox className="h-8 w-8 text-card" aria-hidden />
      {text}
    </div>
  );
}

/* -------------------------------- Layout ------------------------------- */

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-extrabold text-navy">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function StatCard({ label, value, hint, tone = 'navy', icon }: { label: string; value: ReactNode; hint?: string; tone?: 'navy' | 'royal' | 'gold' | 'alert' | 'green'; icon?: ReactNode }) {
  const tones = {
    navy: 'bg-navy text-white',
    royal: 'bg-royal text-white',
    gold: 'bg-gold text-navy',
    alert: 'bg-alert text-white',
    green: 'bg-emerald-600 text-white',
  };
  return (
    <div className="panel flex items-start gap-4">
      {icon && <div className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${tones[tone]}`}>{icon}</div>}
      <div className="min-w-0">
        <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</div>
        <div className="mt-1 text-2xl font-extrabold text-ink">{value}</div>
        {hint && <div className="mt-0.5 text-xs text-slate-500">{hint}</div>}
      </div>
    </div>
  );
}

/* -------------------------------- Modal -------------------------------- */

export function Modal({ open, title, onClose, children, wide }: { open: boolean; title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink/50 p-4 sm:items-center" data-lenis-prevent>
      <div className="absolute inset-0" onClick={onClose} aria-hidden />
      <div role="dialog" aria-modal="true" aria-label={title} className={`relative w-full ${wide ? 'max-w-3xl' : 'max-w-lg'} rounded-2xl bg-white shadow-xl`}>
        <div className="flex items-center justify-between border-b border-card/60 px-5 py-4">
          <h2 className="text-lg font-bold text-navy">{title}</h2>
          <button className="rounded-lg p-1 text-slate-500 hover:bg-sky" onClick={onClose} aria-label="Tutup">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="max-h-[75vh] overflow-y-auto px-5 py-4">{children}</div>
      </div>
    </div>
  );
}

/* -------------------------------- Form --------------------------------- */

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}
    </label>
  );
}

/* -------------------------- Grafik batang sederhana -------------------------- */

export function BarChart({
  data,
  series,
  height = 180,
}: {
  data: { label: string; values: number[] }[];
  series: { name: string; color: string }[];
  height?: number;
}) {
  if (!data.length) return <Empty text="Belum ada data untuk grafik." />;
  const max = Math.max(1, ...data.flatMap((d) => d.values));
  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-4 text-xs text-slate-600">
        {series.map((s) => (
          <span key={s.name} className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: s.color }} /> {s.name}
          </span>
        ))}
      </div>
      <div className="flex items-stretch gap-3 overflow-x-auto pb-1" style={{ height }}>
        {data.map((d) => (
          <div key={d.label} className="flex min-w-[56px] flex-1 flex-col items-center gap-1">
            <div className="flex w-full flex-1 items-end justify-center gap-1">
              {d.values.map((v, i) => (
                <div
                  key={i}
                  title={`${series[i]?.name}: ${v.toLocaleString('id-ID')}`}
                  className="w-3 rounded-t-md sm:w-4"
                  style={{ height: `${(v / max) * 100}%`, minHeight: v > 0 ? 3 : 0, background: series[i]?.color }}
                />
              ))}
            </div>
            <div className="whitespace-nowrap text-[11px] text-slate-500">{d.label}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
