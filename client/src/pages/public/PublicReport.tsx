import { useFetch } from '../../lib/useFetch';
import { AnimatedHeading, CardGrid, MotionCard } from '../../lib/motion';
import { ErrorBox, Spinner } from '../../components/ui';
import { fmtNum } from '../../lib/format';

interface Stats {
  schools: number;
  kitchens: number;
  menus: number;
  portions_distributed: number;
  portions_received: number;
  on_time: number;
  arrived: number;
}

export default function PublicReport() {
  const { data, error, loading } = useFetch<Stats>('/public/stats');
  const pct = data && data.arrived ? Math.round((data.on_time / data.arrived) * 100) : 0;
  const items = data
    ? [
        { label: 'Sekolah dilayani', value: fmtNum(data.schools) },
        { label: 'Dapur aktif', value: fmtNum(data.kitchens) },
        { label: 'Menu aktif', value: fmtNum(data.menus) },
        { label: 'Porsi diterima sekolah', value: fmtNum(data.portions_received) },
        { label: 'Porsi dibagikan ke siswa', value: fmtNum(data.portions_distributed) },
        { label: 'Pengiriman tepat waktu', value: `${pct}%`, sub: `${fmtNum(data.on_time)} dari ${fmtNum(data.arrived)} pengiriman yang sudah tiba` },
      ]
    : [];

  return (
    <>
      <section className="bg-mbg-gradient py-14 text-white">
        <div className="mx-auto max-w-6xl px-4">
          <h1 className="text-4xl font-extrabold">Laporan Ringkas</h1>
          <p className="mt-2 max-w-2xl text-white/85">Ringkasan distribusi MBG dari seluruh dapur dan sekolah. Laporan rinci tersedia setelah masuk.</p>
        </div>
      </section>
      <section className="mx-auto max-w-6xl px-4 py-10">
        <AnimatedHeading text="Capaian distribusi sejauh ini" className="mb-8 text-3xl font-extrabold text-navy" />
        {loading ? (
          <Spinner />
        ) : error ? (
          <ErrorBox message={error} />
        ) : (
          <CardGrid className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((it) => (
              <MotionCard key={it.label} className="panel">
                <div className="text-sm font-semibold text-slate-500">{it.label}</div>
                <div className="mt-2 text-4xl font-extrabold text-navy">{it.value}</div>
                {it.sub && <div className="mt-1 text-xs text-slate-500">{it.sub}</div>}
              </MotionCard>
            ))}
          </CardGrid>
        )}
      </section>
    </>
  );
}
