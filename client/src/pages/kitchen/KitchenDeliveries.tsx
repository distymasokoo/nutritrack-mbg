import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { History, Plus, UserCheck } from 'lucide-react';
import { api } from '../../lib/api';
import { useFetch } from '../../lib/useFetch';
import { Empty, ErrorBox, Field, Modal, PageHeader, Spinner, StatusBadge, SuccessBox } from '../../components/ui';
import { fmtDate, fmtNum, fmtTime } from '../../lib/format';
import type { Delivery, DeliveryStatus, Production, Requirement, User } from '../../lib/types';
import { DeliveryTimeline } from '../shared/DeliveryTimeline';

const NEXT: Partial<Record<DeliveryStatus, DeliveryStatus>> = { Pending: 'Preparing', Preparing: 'Ready' };

export default function KitchenDeliveries() {
  const [params, setParams] = useSearchParams();
  const { data, error, loading, reload } = useFetch<Delivery[]>('/deliveries');
  const officers = useFetch<User[]>('/users');
  const [createOpen, setCreateOpen] = useState(false);
  const [timeline, setTimeline] = useState<Delivery | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (params.get('requirement')) setCreateOpen(true);
  }, [params]);

  const activeOfficers = (officers.data || []).filter((o) => o.is_active);

  const setStatus = async (d: Delivery, status: DeliveryStatus) => {
    if (status === 'Cancelled' && !window.confirm(`Batalkan pengiriman ${d.delivery_id}?`)) return;
    setErr(null);
    try {
      await api.patch(`/deliveries/${d.delivery_id}/status`, { status });
      setMsg(`${d.delivery_id} → ${status}`);
      reload();
    } catch (e) {
      setErr((e as Error).message);
    }
  };

  const assign = async (d: Delivery, officer_id: string) => {
    setErr(null);
    try {
      await api.patch(`/deliveries/${d.delivery_id}/officer`, { officer_id });
      setMsg(`Petugas ${d.delivery_id} diperbarui.`);
      reload();
    } catch (e) {
      setErr((e as Error).message);
    }
  };

  return (
    <div>
      <PageHeader
        title="Pengiriman"
        subtitle="Buat pengiriman dari produksi ke sekolah, tugaskan petugas, lalu siapkan sampai Ready."
        actions={
          <button className="btn-primary" onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" /> Buat pengiriman
          </button>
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
              <tr><th>ID</th><th>Tanggal</th><th>Sekolah</th><th>Menu</th><th className="text-right">Qty</th><th>Petugas</th><th>Status</th><th className="text-right">Aksi</th></tr>
            </thead>
            <tbody>
              {data.map((d) => {
                const canAssign = ['Pending', 'Preparing', 'Ready'].includes(d.delivery_status);
                const next = NEXT[d.delivery_status];
                return (
                  <tr key={d.delivery_id}>
                    <td className="font-mono text-xs">{d.delivery_id}</td>
                    <td className="whitespace-nowrap">{fmtDate(d.service_date)}<div className="text-xs text-slate-500">target {fmtTime(d.target_arrival_time)}</div></td>
                    <td className="font-semibold text-navy">{d.school_name}</td>
                    <td>{d.menu_name}<div className="text-xs text-slate-500">{d.production_id}</div></td>
                    <td className="text-right">{fmtNum(d.qty_sent)}</td>
                    <td>
                      {canAssign ? (
                        <select className="input min-w-[160px] py-1.5" value={d.officer_id || ''} onChange={(e) => e.target.value && assign(d, e.target.value)} aria-label="Tugaskan petugas">
                          <option value="">– Belum ditugaskan –</option>
                          {activeOfficers.map((o) => <option key={o.user_id} value={o.user_id}>{o.full_name}</option>)}
                        </select>
                      ) : (
                        d.officer_name || '–'
                      )}
                    </td>
                    <td><StatusBadge status={d.delivery_status} /></td>
                    <td className="whitespace-nowrap text-right">
                      <div className="inline-flex gap-1">
                        {next && (
                          <button className="btn-primary px-3 py-1.5" onClick={() => setStatus(d, next)}>
                            → {next}
                          </button>
                        )}
                        {canAssign && (
                          <button className="btn-ghost px-3 py-1.5 text-alert" onClick={() => setStatus(d, 'Cancelled')}>
                            Batalkan
                          </button>
                        )}
                        <button className="btn-ghost px-2.5 py-1.5" onClick={() => setTimeline(d)} aria-label="Riwayat status">
                          <History className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <CreateDeliveryModal
        open={createOpen}
        initialRequirement={params.get('requirement') || ''}
        officers={activeOfficers}
        onClose={() => {
          setCreateOpen(false);
          if (params.get('requirement')) setParams({}, { replace: true });
        }}
        onCreated={(d) => {
          setMsg(`Pengiriman ${d.delivery_id} dibuat (Pending).`);
          reload();
        }}
      />

      <Modal open={!!timeline} title={`Riwayat ${timeline?.delivery_id ?? ''}`} onClose={() => setTimeline(null)}>
        {timeline && <DeliveryTimeline deliveryId={timeline.delivery_id} />}
      </Modal>
    </div>
  );
}

function CreateDeliveryModal({
  open,
  initialRequirement,
  officers,
  onClose,
  onCreated,
}: {
  open: boolean;
  initialRequirement: string;
  officers: User[];
  onClose: () => void;
  onCreated: (d: Delivery) => void;
}) {
  const reqs = useFetch<Requirement[]>(open ? '/requirements' : null, { status: 'Acknowledged' });
  const prods = useFetch<Production[]>(open ? '/productions' : null);
  const [f, setF] = useState({ requirement_id: '', production_id: '', officer_id: '', qty_sent: '', note: '' });
  const [err, setErr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setErr(null);
      setF({ requirement_id: initialRequirement, production_id: '', officer_id: '', qty_sent: '', note: '' });
    }
  }, [open, initialRequirement]);

  const req = (reqs.data || []).find((r) => r.requirement_id === f.requirement_id);
  const prodOptions = (prods.data || []).filter((p) => p.prod_status !== 'Cancelled' && p.produced_portion - p.qty_allocated > 0);
  const prod = prodOptions.find((p) => p.production_id === f.production_id);

  useEffect(() => {
    if (req && !f.qty_sent) setF((s) => ({ ...s, qty_sent: String(Math.max(req.required_portion - req.qty_planned, 0) || '') }));
  }, [req, f.qty_sent]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErr(null);
    try {
      const d = await api.post<Delivery>('/deliveries', { ...f, qty_sent: Number(f.qty_sent) });
      onCreated(d);
      onClose();
    } catch (e2) {
      setErr((e2 as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} title="Buat pengiriman" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Kebutuhan porsi (Acknowledged) *">
          <select className="input" required value={f.requirement_id} onChange={(e) => setF({ ...f, requirement_id: e.target.value, qty_sent: '' })}>
            <option value="">– Pilih kebutuhan –</option>
            {(reqs.data || []).map((r) => (
              <option key={r.requirement_id} value={r.requirement_id}>
                {fmtDate(r.service_date)} · {r.school_name} · {fmtNum(r.required_portion)} porsi ({fmtNum(r.qty_planned)} terjadwal)
              </option>
            ))}
          </select>
        </Field>
        <Field label="Produksi *" hint={prod ? `Sisa porsi belum dialokasikan: ${fmtNum(prod.produced_portion - prod.qty_allocated)}` : undefined}>
          <select className="input" required value={f.production_id} onChange={(e) => setF({ ...f, production_id: e.target.value })}>
            <option value="">– Pilih produksi –</option>
            {prodOptions.map((p) => (
              <option key={p.production_id} value={p.production_id}>
                {p.production_id} · {fmtDate(p.production_date)} · {p.menu_name} ({fmtNum(p.produced_portion - p.qty_allocated)} tersisa)
              </option>
            ))}
          </select>
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Jumlah dikirim *">
            <input type="number" min={1} required className="input" value={f.qty_sent} onChange={(e) => setF({ ...f, qty_sent: e.target.value })} />
          </Field>
          <Field label="Petugas (opsional)">
            <select className="input" value={f.officer_id} onChange={(e) => setF({ ...f, officer_id: e.target.value })}>
              <option value="">– Tugaskan nanti –</option>
              {officers.map((o) => <option key={o.user_id} value={o.user_id}>{o.full_name}</option>)}
            </select>
          </Field>
        </div>
        <Field label="Catatan riwayat">
          <input className="input" maxLength={255} placeholder="Pengiriman dibuat" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
        </Field>
        <ErrorBox message={err} />
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={onClose}>Batal</button>
          <button className="btn-primary" disabled={saving}><UserCheck className="h-4 w-4" /> {saving ? 'Menyimpan…' : 'Buat'}</button>
        </div>
      </form>
    </Modal>
  );
}
