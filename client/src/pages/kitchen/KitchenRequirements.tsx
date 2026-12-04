import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCheck, Truck } from 'lucide-react';
import { api } from '../../lib/api';
import { useFetch } from '../../lib/useFetch';
import { Empty, ErrorBox, PageHeader, Spinner, StatusBadge, SuccessBox } from '../../components/ui';
import { fmtDate, fmtNum, fmtTime } from '../../lib/format';
import type { Requirement } from '../../lib/types';

export default function KitchenRequirements() {
  const [status, setStatus] = useState('');
  const { data, error, loading, reload } = useFetch<Requirement[]>('/requirements', { status });
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const ack = async (r: Requirement) => {
    setErr(null);
    setMsg(null);
    try {
      await api.patch(`/requirements/${r.requirement_id}/status`, { status: 'Acknowledged' });
      setMsg(`Kebutuhan ${r.school_name} tanggal ${fmtDate(r.service_date)} diterima (Acknowledged).`);
      reload();
    } catch (e) {
      setErr((e as Error).message);
    }
  };

  return (
    <div>
      <PageHeader
        title="Kebutuhan Porsi"
        subtitle="Pengajuan porsi harian dari sekolah yang dilayani dapurmu."
        actions={
          <select className="input w-auto" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter status">
            <option value="">Semua status</option>
            <option>Submitted</option>
            <option>Acknowledged</option>
            <option>Cancelled</option>
          </select>
        }
      />
      <div className="mb-4 space-y-2">
        <SuccessBox message={msg} />
        <ErrorBox message={err} />
      </div>
      {loading && !data ? (
        <Spinner />
      ) : error ? (
        <ErrorBox message={error} />
      ) : !data?.length ? (
        <div className="panel"><Empty /></div>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>ID</th><th>Tanggal</th><th>Sekolah</th><th className="text-right">Porsi</th><th className="text-right">Sudah dijadwalkan</th><th>Target tiba</th><th>Catatan</th><th>Status</th><th className="text-right">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {data.map((r) => (
                <tr key={r.requirement_id}>
                  <td className="font-mono text-xs">{r.requirement_id}</td>
                  <td className="whitespace-nowrap">{fmtDate(r.service_date)}</td>
                  <td className="font-semibold text-navy">{r.school_name}</td>
                  <td className="text-right">{fmtNum(r.required_portion)}</td>
                  <td className={`text-right ${r.req_status === 'Acknowledged' && r.qty_planned < r.required_portion ? 'font-bold text-alert' : ''}`}>{fmtNum(r.qty_planned)}</td>
                  <td>{fmtTime(r.target_arrival_time)}</td>
                  <td className="max-w-[200px] text-slate-500">{r.notes || '–'}</td>
                  <td><StatusBadge status={r.req_status} /></td>
                  <td className="whitespace-nowrap text-right">
                    {r.req_status === 'Submitted' && (
                      <button className="btn-primary px-3 py-1.5" onClick={() => ack(r)}>
                        <CheckCheck className="h-4 w-4" /> Acknowledge
                      </button>
                    )}
                    {r.req_status === 'Acknowledged' && r.qty_planned < r.required_portion && (
                      <Link to={`/dapur/pengiriman?requirement=${r.requirement_id}`} className="btn-ghost px-3 py-1.5">
                        <Truck className="h-4 w-4" /> Buat pengiriman
                      </Link>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
