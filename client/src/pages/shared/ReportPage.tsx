import { useState } from 'react';
import { Download, Filter } from 'lucide-react';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { useFetch } from '../../lib/useFetch';
import { Empty, ErrorBox, Field, PageHeader, Spinner, StatusBadge } from '../../components/ui';
import { fmtDate, fmtDateTime, fmtNum } from '../../lib/format';
import type { Kitchen, ReportRow, School } from '../../lib/types';

export function ReportPage() {
  const { user } = useAuth();
  const isAdmin = user?.user_role === 'Admin';
  const [draft, setDraft] = useState({ from: '', to: '', kitchen_id: '', school_id: '' });
  const [filters, setFilters] = useState(draft);
  const [dlError, setDlError] = useState<string | null>(null);

  const { data, error, loading } = useFetch<ReportRow[]>('/reports/distribution', filters);
  const kitchens = useFetch<Kitchen[]>(isAdmin ? '/kitchens' : null);
  const schools = useFetch<School[]>(user?.user_role === 'School' ? null : '/schools');

  const schoolOptions = (schools.data || []).filter((s) => !draft.kitchen_id || s.kitchen_id === draft.kitchen_id);
  const rows = data || [];
  const sum = (k: keyof ReportRow) => rows.reduce((a, r) => a + (Number(r[k]) || 0), 0);

  const exportCsv = async () => {
    setDlError(null);
    try {
      await api.download('/reports/distribution.csv', filters, 'laporan-distribusi.csv');
    } catch (e) {
      setDlError((e as Error).message);
    }
  };

  return (
    <div>
      <PageHeader
        title="Laporan Distribusi"
        subtitle="Per kebutuhan porsi: diminta, dikirim, diterima, rusak, dibagikan, sisa, dan status kedatangan."
        actions={
          isAdmin && (
            <button className="btn-primary" onClick={exportCsv}>
              <Download className="h-4 w-4" /> Export CSV
            </button>
          )
        }
      />
      <form
        className="panel mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5"
        onSubmit={(e) => {
          e.preventDefault();
          setFilters(draft);
        }}
      >
        <Field label="Dari tanggal">
          <input type="date" className="input" value={draft.from} onChange={(e) => setDraft({ ...draft, from: e.target.value })} />
        </Field>
        <Field label="Sampai tanggal">
          <input type="date" className="input" value={draft.to} onChange={(e) => setDraft({ ...draft, to: e.target.value })} />
        </Field>
        {isAdmin && (
          <Field label="Dapur">
            <select className="input" value={draft.kitchen_id} onChange={(e) => setDraft({ ...draft, kitchen_id: e.target.value, school_id: '' })}>
              <option value="">Semua dapur</option>
              {(kitchens.data || []).map((k) => (
                <option key={k.kitchen_id} value={k.kitchen_id}>
                  {k.kitchen_name}
                </option>
              ))}
            </select>
          </Field>
        )}
        {user?.user_role !== 'School' && (
          <Field label="Sekolah">
            <select className="input" value={draft.school_id} onChange={(e) => setDraft({ ...draft, school_id: e.target.value })}>
              <option value="">Semua sekolah</option>
              {schoolOptions.map((s) => (
                <option key={s.school_id} value={s.school_id}>
                  {s.school_name}
                </option>
              ))}
            </select>
          </Field>
        )}
        <div className="flex items-end gap-2">
          <button className="btn-primary flex-1">
            <Filter className="h-4 w-4" /> Terapkan
          </button>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => {
              const empty = { from: '', to: '', kitchen_id: '', school_id: '' };
              setDraft(empty);
              setFilters(empty);
            }}
          >
            Reset
          </button>
        </div>
      </form>

      <div className="mb-4 space-y-2">
        <ErrorBox message={dlError} />
      </div>

      {loading && !data ? (
        <Spinner />
      ) : error ? (
        <ErrorBox message={error} />
      ) : rows.length === 0 ? (
        <div className="panel">
          <Empty text="Tidak ada data untuk filter ini." />
        </div>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Tanggal</th>
                <th>Sekolah</th>
                <th>Dapur</th>
                <th className="text-right">Diminta</th>
                <th className="text-right">Dikirim</th>
                <th className="text-right">Diterima</th>
                <th className="text-right">Selisih</th>
                <th className="text-right">Rusak</th>
                <th className="text-right">Dibagikan</th>
                <th className="text-right">Sisa</th>
                <th className="text-right">Tak tercatat</th>
                <th>Tiba</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={`${r.school_id}-${r.service_date}-${r.delivery_id ?? i}`}>
                  <td className="whitespace-nowrap">{fmtDate(r.service_date)}</td>
                  <td className="font-semibold text-navy">{r.school_name}</td>
                  <td>{r.kitchen_name}</td>
                  <td className="text-right">{fmtNum(r.required_portion)}</td>
                  <td className="text-right">{fmtNum(r.qty_sent)}</td>
                  <td className="text-right">{fmtNum(r.qty_received)}</td>
                  <td className={`text-right ${(r.qty_difference || 0) > 0 ? 'font-bold text-alert' : ''}`}>{fmtNum(r.qty_difference)}</td>
                  <td className={`text-right ${(r.qty_damaged || 0) > 0 ? 'text-alert' : ''}`}>{fmtNum(r.qty_damaged)}</td>
                  <td className="text-right">{fmtNum(r.qty_distributed)}</td>
                  <td className="text-right">{fmtNum(r.qty_leftover)}</td>
                  <td className={`text-right ${(r.qty_unaccounted || 0) !== 0 ? 'font-bold text-alert' : ''}`}>{fmtNum(r.qty_unaccounted)}</td>
                  <td className="whitespace-nowrap">{fmtDateTime(r.arrived_at)}</td>
                  <td>
                    <StatusBadge status={r.arrival_status} />
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-sky font-bold text-navy">
                <td colSpan={3} className="px-4 py-3">
                  Total ({rows.length} baris)
                </td>
                {(['required_portion', 'qty_sent', 'qty_received', 'qty_difference', 'qty_damaged', 'qty_distributed', 'qty_leftover', 'qty_unaccounted'] as const).map((k) => (
                  <td key={k} className="px-4 py-3 text-right">
                    {fmtNum(sum(k))}
                  </td>
                ))}
                <td colSpan={2} />
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  );
}
