import { useState } from 'react';
import { MapPin, Phone, Truck, PackageCheck } from 'lucide-react';
import { api } from '../../lib/api';
import { useFetch } from '../../lib/useFetch';
import { Empty, ErrorBox, Field, PageHeader, Spinner, StatusBadge, SuccessBox } from '../../components/ui';
import { fmtDate, fmtDateTime, fmtNum, fmtTime, nowInput } from '../../lib/format';
import type { Delivery } from '../../lib/types';
import { DeliveryTimeline } from '../shared/DeliveryTimeline';

export default function OfficerDeliveries() {
  const { data, error, loading, reload } = useFetch<Delivery[]>('/deliveries');
  const [selId, setSelId] = useState<string | null>(null);
  const [filter, setFilter] = useState<'aktif' | 'semua'>('aktif');

  const list = (data || []).filter((d) => filter === 'semua' || ['Pending', 'Preparing', 'Ready', 'In Transit'].includes(d.delivery_status));
  const sel = (data || []).find((d) => d.delivery_id === selId) || null;

  return (
    <div>
      <PageHeader
        title="Pengiriman Saya"
        subtitle="Pengiriman yang ditugaskan kepadamu. Ubah status Ready → In Transit → Delivered."
        actions={
          <div className="flex gap-2">
            <button className={filter === 'aktif' ? 'btn-primary' : 'btn-ghost'} onClick={() => setFilter('aktif')}>Aktif</button>
            <button className={filter === 'semua' ? 'btn-primary' : 'btn-ghost'} onClick={() => setFilter('semua')}>Semua</button>
          </div>
        }
      />
      {loading && !data ? (
        <Spinner />
      ) : error ? (
        <ErrorBox message={error} />
      ) : (
        <div className="grid gap-6 lg:grid-cols-5">
          <div className="space-y-3 lg:col-span-2">
            {list.length === 0 && <div className="panel"><Empty text="Tidak ada pengiriman." /></div>}
            {list.map((d) => (
              <button
                key={d.delivery_id}
                onClick={() => setSelId(d.delivery_id)}
                className={`panel block w-full text-left transition-colors hover:border-royal ${selId === d.delivery_id ? 'border-royal ring-2 ring-royal/20' : ''}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-bold text-navy">{d.school_name}</div>
                    <div className="text-xs text-slate-500">{d.delivery_id} · {fmtDate(d.service_date)} · target {fmtTime(d.target_arrival_time)}</div>
                  </div>
                  <StatusBadge status={d.delivery_status} />
                </div>
                <div className="mt-2 text-sm">{fmtNum(d.qty_sent)} porsi · {d.menu_name}</div>
              </button>
            ))}
          </div>
          <div className="lg:col-span-3">
            {sel ? <DeliveryDetail d={sel} onChanged={reload} /> : <div className="panel text-sm text-slate-500">Pilih pengiriman untuk melihat detail dan timeline.</div>}
          </div>
        </div>
      )}
    </div>
  );
}

function DeliveryDetail({ d, onChanged }: { d: Delivery; onChanged: () => void }) {
  const [time, setTime] = useState(nowInput());
  const [note, setNote] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [refresh, setRefresh] = useState(0);

  const next = d.delivery_status === 'Ready' ? 'In Transit' : d.delivery_status === 'In Transit' ? 'Delivered' : null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!next) return;
    setBusy(true);
    setErr(null);
    try {
      await api.patch(`/deliveries/${d.delivery_id}/status`, {
        status: next,
        note: note || (next === 'In Transit' ? 'Berangkat dari dapur' : 'Tiba di sekolah'),
        ...(next === 'In Transit' ? { departed_at: time } : { arrived_at: time }),
      });
      setMsg(`Status diubah ke ${next}.`);
      setNote('');
      setTime(nowInput());
      setRefresh((x) => x + 1);
      onChanged();
    } catch (e2) {
      setErr((e2 as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="panel">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-navy">{d.school_name}</h2>
            <p className="flex items-center gap-1 text-sm text-slate-500"><MapPin className="h-4 w-4" aria-hidden /> {d.school_address}</p>
          </div>
          <StatusBadge status={d.delivery_status} />
        </div>
        <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
          <div><dt className="label">Dapur</dt><dd>{d.kitchen_name}</dd></div>
          <div><dt className="label">Menu</dt><dd>{d.menu_name}</dd></div>
          <div><dt className="label">Jumlah</dt><dd>{fmtNum(d.qty_sent)} porsi</dd></div>
          <div><dt className="label">Target tiba</dt><dd>{fmtDate(d.service_date)}, {fmtTime(d.target_arrival_time)}</dd></div>
          <div><dt className="label">Berangkat</dt><dd>{fmtDateTime(d.departed_at)}</dd></div>
          <div><dt className="label">Tiba</dt><dd>{fmtDateTime(d.arrived_at)}</dd></div>
        </dl>
        {d.officer_phone && <p className="mt-3 flex items-center gap-1 text-xs text-slate-500"><Phone className="h-3.5 w-3.5" aria-hidden /> Kontakmu: {d.officer_phone}</p>}
      </div>

      {next ? (
        <form onSubmit={submit} className="panel space-y-3">
          <h3 className="font-bold text-navy">Ubah ke {next}</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={next === 'In Transit' ? 'Waktu berangkat' : 'Waktu tiba'}>
              <input type="datetime-local" required className="input" value={time} onChange={(e) => setTime(e.target.value)} />
            </Field>
            <Field label="Catatan (opsional)">
              <input className="input" maxLength={255} value={note} onChange={(e) => setNote(e.target.value)} placeholder={next === 'In Transit' ? 'Berangkat dari dapur' : 'Tiba di sekolah'} />
            </Field>
          </div>
          <ErrorBox message={err} />
          <SuccessBox message={msg} />
          <button className="btn-primary" disabled={busy}>
            {next === 'In Transit' ? <Truck className="h-4 w-4" /> : <PackageCheck className="h-4 w-4" />}
            {busy ? 'Menyimpan…' : next === 'In Transit' ? 'Berangkat sekarang' : 'Tandai sudah tiba'}
          </button>
        </form>
      ) : (
        <div className="panel text-sm text-slate-500">
          {d.delivery_status === 'Delivered' ? 'Pengiriman sudah selesai.' : d.delivery_status === 'Cancelled' ? 'Pengiriman dibatalkan.' : 'Menunggu dapur menyiapkan sampai status Ready.'}
          <SuccessBox message={msg} />
        </div>
      )}

      <div className="panel">
        <h3 className="mb-4 font-bold text-navy">Timeline status</h3>
        <DeliveryTimeline deliveryId={d.delivery_id} refreshKey={refresh} />
      </div>
    </div>
  );
}
