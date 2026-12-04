import type { ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, PackageCheck, Soup, Truck, Utensils } from 'lucide-react';
import { useFetch } from '../../lib/useFetch';
import { BarChart, ErrorBox, PageHeader, Spinner, StatCard, StatusBadge } from '../../components/ui';
import { fmtDate, fmtNum } from '../../lib/format';
import type { Summary } from '../../lib/types';

export function SummaryDashboard({ title, subtitle, children }: { title: string; subtitle?: string; children?: ReactNode }) {
  const { data, error, loading } = useFetch<Summary>('/reports/summary');

  if (loading && !data) return <Spinner />;
  if (error) return <ErrorBox message={error} />;
  if (!data) return null;
  const t = data.totals;
  const arrived = t.on_time + t.late;

  return (
    <div>
      <PageHeader title={title} subtitle={subtitle || 'Ringkasan dari vw_distribution_report'} />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Porsi diminta" value={fmtNum(t.required)} hint={`${fmtNum(t.requirements)} kebutuhan`} icon={<Utensils className="h-5 w-5" />} />
        <StatCard label="Porsi dikirim" value={fmtNum(t.sent)} tone="royal" icon={<Truck className="h-5 w-5" />} />
        <StatCard label="Porsi diterima" value={fmtNum(t.received)} hint={`${fmtNum(t.damaged)} rusak`} tone="gold" icon={<PackageCheck className="h-5 w-5" />} />
        <StatCard label="Porsi dibagikan" value={fmtNum(t.distributed)} hint={`${fmtNum(t.leftover)} sisa`} tone="green" icon={<Soup className="h-5 w-5" />} />
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <StatCard label="Tepat waktu" value={fmtNum(t.on_time)} hint={arrived ? `${Math.round((t.on_time / arrived) * 100)}% dari yang tiba` : undefined} tone="green" icon={<CheckCircle2 className="h-5 w-5" />} />
        <StatCard label="Terlambat" value={fmtNum(t.late)} tone="alert" icon={<AlertTriangle className="h-5 w-5" />} />
        <StatCard label="Tidak tercatat" value={fmtNum(t.unaccounted)} hint="Diterima − rusak − dibagikan − sisa" tone="navy" icon={<PackageCheck className="h-5 w-5" />} />
      </div>

      {children}

      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        <div className="panel lg:col-span-3">
          <h2 className="mb-4 font-bold text-navy">Porsi per tanggal layanan (14 hari terakhir)</h2>
          <BarChart
            data={data.by_date.map((d) => ({ label: fmtDate(d.service_date).slice(0, 6), values: [d.required, d.sent, d.distributed] }))}
            series={[
              { name: 'Diminta', color: '#D1D9E6' },
              { name: 'Dikirim', color: '#2F6FD6' },
              { name: 'Dibagikan', color: '#0B2D6B' },
            ]}
          />
        </div>
        <div className="panel lg:col-span-2">
          <h2 className="mb-4 font-bold text-navy">Status kedatangan</h2>
          <ul className="space-y-3">
            {['Tepat Waktu', 'Terlambat', 'Belum Tiba'].map((s) => {
              const n = data.by_status.find((b) => b.arrival_status === s)?.total || 0;
              const pct = t.requirements ? (n / t.requirements) * 100 : 0;
              const color = s === 'Tepat Waktu' ? 'bg-emerald-500' : s === 'Terlambat' ? 'bg-alert' : 'bg-card';
              return (
                <li key={s}>
                  <div className="mb-1 flex items-center justify-between text-sm">
                    <StatusBadge status={s} />
                    <span className="font-semibold">{fmtNum(n)}</span>
                  </div>
                  <div className="h-2 rounded-full bg-sky">
                    <div className={`h-2 rounded-full ${color}`} style={{ width: `${pct}%` }} />
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      {data.by_school.length > 0 && (
        <div className="mt-6 table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Sekolah</th>
                <th>Dapur</th>
                <th className="text-right">Diminta</th>
                <th className="text-right">Diterima</th>
                <th className="text-right">Dibagikan</th>
                <th className="text-right">Terlambat</th>
              </tr>
            </thead>
            <tbody>
              {data.by_school.map((s) => (
                <tr key={s.school_id}>
                  <td className="font-semibold text-navy">{s.school_name}</td>
                  <td>{s.kitchen_name}</td>
                  <td className="text-right">{fmtNum(s.required)}</td>
                  <td className="text-right">{fmtNum(s.received)}</td>
                  <td className="text-right">{fmtNum(s.distributed)}</td>
                  <td className={`text-right ${s.late > 0 ? 'font-bold text-alert' : ''}`}>{fmtNum(s.late)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
