import { useState } from 'react';
import { History, PackageCheck, Pencil, Plus, Soup, XCircle } from 'lucide-react';
import { api } from '../../lib/api';
import { useFetch } from '../../lib/useFetch';
import { ResourcePage } from '../../components/ResourcePage';
import { Empty, ErrorBox, Field, Modal, PageHeader, Spinner, StatusBadge, SuccessBox } from '../../components/ui';
import { fmtDate, fmtDateTime, fmtNum, fmtTime, nowInput, toInputDateTime, todayInput } from '../../lib/format';
import type { Delivery, Distribution, Receipt, Requirement } from '../../lib/types';
import { DeliveryTimeline } from '../shared/DeliveryTimeline';

/* ================================ SISWA ================================ */

interface Student {
  student_id: string;
  nis: string;
  student_name: string;
  gender: 'L' | 'P';
  grade: number;
  class_name: string;
  is_active: boolean;
}

export function SchoolStudents() {
  return (
    <ResourcePage<Student>
      title="Siswa"
      subtitle="Data siswa sekolahmu. Siswa yang pindah/lulus cukup dinonaktifkan."
      endpoint="/students"
      idKey="student_id"
      canCreate
      canEdit
      canToggle
      searchKeys={['student_name', 'nis', 'class_name']}
      emptyValues={{ gender: 'L' }}
      columns={[
        { label: 'NIS', render: (s) => <span className="font-mono text-xs">{s.nis}</span> },
        { label: 'Nama', render: (s) => <span className="font-semibold text-navy">{s.student_name}</span> },
        { label: 'L/P', render: (s) => s.gender },
        { label: 'Kelas', render: (s) => s.grade },
        { label: 'Rombel', render: (s) => s.class_name },
      ]}
      fields={[
        { name: 'nis', label: 'NIS', required: true },
        { name: 'student_name', label: 'Nama siswa', required: true },
        { name: 'gender', label: 'Jenis kelamin', type: 'select', required: true, options: [{ value: 'L', label: 'Laki-laki' }, { value: 'P', label: 'Perempuan' }] },
        { name: 'grade', label: 'Kelas (1–12)', type: 'number', required: true },
        { name: 'class_name', label: 'Rombel (mis. 4B)', required: true },
      ]}
      toBody={(v) => ({ ...v, grade: Number(v.grade) })}
    />
  );
}

/* =========================== KEBUTUHAN PORSI =========================== */

export function SchoolRequirements() {
  const { data, error, loading, reload } = useFetch<Requirement[]>('/requirements');
  const [form, setForm] = useState<{ id: string | null; service_date: string; required_portion: string; target_arrival_time: string; notes: string } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [listErr, setListErr] = useState<string | null>(null);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    setErr(null);
    const body = { service_date: form.service_date, required_portion: Number(form.required_portion), target_arrival_time: form.target_arrival_time, notes: form.notes };
    try {
      if (form.id) await api.put(`/requirements/${form.id}`, body);
      else await api.post('/requirements', body);
      setMsg(form.id ? 'Kebutuhan diperbarui.' : 'Kebutuhan porsi diajukan ke dapur.');
      setForm(null);
      reload();
    } catch (e2) {
      setErr((e2 as Error).message);
    }
  };

  const cancel = async (r: Requirement) => {
    if (!window.confirm(`Batalkan kebutuhan tanggal ${fmtDate(r.service_date)}?`)) return;
    setListErr(null);
    try {
      await api.patch(`/requirements/${r.requirement_id}/status`, { status: 'Cancelled' });
      setMsg('Kebutuhan dibatalkan.');
      reload();
    } catch (e) {
      setListErr((e as Error).message);
    }
  };

  return (
    <div>
      <PageHeader
        title="Kebutuhan Porsi"
        subtitle="Ajukan jumlah porsi harian. Satu pengajuan per tanggal; bisa diubah selama masih Submitted."
        actions={
          <button className="btn-primary" onClick={() => { setErr(null); setForm({ id: null, service_date: todayInput(), required_portion: '', target_arrival_time: '10:00', notes: '' }); }}>
            <Plus className="h-4 w-4" /> Ajukan kebutuhan
          </button>
        }
      />
      <div className="mb-4 space-y-2"><SuccessBox message={msg} /><ErrorBox message={listErr} /></div>
      {loading && !data ? <Spinner /> : error ? <ErrorBox message={error} /> : !data?.length ? <div className="panel"><Empty /></div> : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>ID</th><th>Tanggal</th><th className="text-right">Porsi</th><th className="text-right">Dijadwalkan dapur</th><th>Target tiba</th><th>Catatan</th><th>Status</th><th className="text-right">Aksi</th></tr></thead>
            <tbody>
              {data.map((r) => (
                <tr key={r.requirement_id}>
                  <td className="font-mono text-xs">{r.requirement_id}</td>
                  <td className="whitespace-nowrap">{fmtDate(r.service_date)}</td>
                  <td className="text-right">{fmtNum(r.required_portion)}</td>
                  <td className="text-right">{fmtNum(r.qty_planned)}</td>
                  <td>{fmtTime(r.target_arrival_time)}</td>
                  <td className="text-slate-500">{r.notes || '–'}</td>
                  <td><StatusBadge status={r.req_status} /></td>
                  <td className="whitespace-nowrap text-right">
                    {r.req_status === 'Submitted' && (
                      <div className="inline-flex gap-1">
                        <button className="btn-ghost px-2.5 py-1.5" aria-label="Ubah" onClick={() => { setErr(null); setForm({ id: r.requirement_id, service_date: r.service_date, required_portion: String(r.required_portion), target_arrival_time: fmtTime(r.target_arrival_time), notes: r.notes || '' }); }}>
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button className="btn-ghost px-2.5 py-1.5 text-alert" aria-label="Batalkan" onClick={() => cancel(r)}>
                          <XCircle className="h-4 w-4" />
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Modal open={!!form} title={form?.id ? 'Ubah kebutuhan' : 'Ajukan kebutuhan porsi'} onClose={() => setForm(null)}>
        {form && (
          <form onSubmit={save} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Tanggal layanan *"><input type="date" required className="input" value={form.service_date} onChange={(e) => setForm({ ...form, service_date: e.target.value })} /></Field>
              <Field label="Jumlah porsi *"><input type="number" min={1} required className="input" value={form.required_portion} onChange={(e) => setForm({ ...form, required_portion: e.target.value })} /></Field>
              <Field label="Target jam tiba"><input type="time" className="input" value={form.target_arrival_time} onChange={(e) => setForm({ ...form, target_arrival_time: e.target.value })} /></Field>
            </div>
            <Field label="Catatan"><textarea className="input" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></Field>
            <ErrorBox message={err} />
            <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={() => setForm(null)}>Batal</button><button className="btn-primary">Simpan</button></div>
          </form>
        )}
      </Modal>
    </div>
  );
}

/* ============================== PENERIMAAN ============================== */

const CONDITIONS = ['Baik', 'Sebagian Rusak', 'Rusak', 'Tidak Sesuai'];

export function SchoolReceipts() {
  const deliveries = useFetch<Delivery[]>('/deliveries', { status: 'Delivered' });
  const receipts = useFetch<Receipt[]>('/receipts');
  const [sel, setSel] = useState<Delivery | null>(null);
  const [f, setF] = useState({ received_at: '', qty_received: '', qty_damaged: '0', food_condition: 'Baik', notes: '' });
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const pending = (deliveries.data || []).filter((d) => !d.receipt_id);

  const open = (d: Delivery) => {
    setErr(null);
    setSel(d);
    setF({ received_at: nowInput(), qty_received: String(d.qty_sent), qty_damaged: '0', food_condition: 'Baik', notes: '' });
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sel) return;
    setErr(null);
    try {
      await api.post('/receipts', { delivery_id: sel.delivery_id, ...f, qty_received: Number(f.qty_received), qty_damaged: Number(f.qty_damaged || 0) });
      setMsg(`Penerimaan ${sel.delivery_id} dicatat.`);
      setSel(null);
      deliveries.reload();
      receipts.reload();
    } catch (e2) {
      setErr((e2 as Error).message);
    }
  };

  return (
    <div>
      <PageHeader title="Penerimaan" subtitle="Catat makanan yang tiba: jumlah diterima, kondisi, dan jumlah rusak." />
      <SuccessBox message={msg} />
      <h2 className="mb-3 mt-4 font-bold text-navy">Menunggu dicatat</h2>
      {deliveries.loading && !deliveries.data ? <Spinner /> : deliveries.error ? <ErrorBox message={deliveries.error} /> : pending.length === 0 ? (
        <div className="panel text-sm text-slate-500">Tidak ada pengiriman Delivered yang belum dicatat.</div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {pending.map((d) => (
            <div key={d.delivery_id} className="panel flex items-center justify-between gap-3">
              <div>
                <div className="font-bold text-navy">{d.delivery_id} · {fmtNum(d.qty_sent)} porsi</div>
                <div className="text-xs text-slate-500">{d.menu_name} · tiba {fmtDateTime(d.arrived_at)}</div>
              </div>
              <button className="btn-primary" onClick={() => open(d)}><PackageCheck className="h-4 w-4" /> Catat</button>
            </div>
          ))}
        </div>
      )}

      <h2 className="mb-3 mt-8 font-bold text-navy">Riwayat penerimaan</h2>
      {receipts.loading && !receipts.data ? <Spinner /> : receipts.error ? <ErrorBox message={receipts.error} /> : !receipts.data?.length ? <div className="panel"><Empty /></div> : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>ID</th><th>Tanggal layanan</th><th>Diterima</th><th className="text-right">Dikirim</th><th className="text-right">Diterima</th><th className="text-right">Rusak</th><th>Kondisi</th><th>Catatan</th></tr></thead>
            <tbody>
              {receipts.data.map((r) => (
                <tr key={r.receipt_id}>
                  <td className="font-mono text-xs">{r.receipt_id}</td>
                  <td>{fmtDate(r.service_date)}</td>
                  <td className="whitespace-nowrap">{fmtDateTime(r.received_at)}</td>
                  <td className="text-right">{fmtNum(r.qty_sent)}</td>
                  <td className="text-right">{fmtNum(r.qty_received)}</td>
                  <td className="text-right">{fmtNum(r.qty_damaged)}</td>
                  <td><StatusBadge status={r.food_condition} /></td>
                  <td className="text-slate-500">{r.notes || '–'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={!!sel} title={`Catat penerimaan ${sel?.delivery_id ?? ''}`} onClose={() => setSel(null)}>
        {sel && (
          <form onSubmit={submit} className="space-y-4">
            <p className="text-sm text-slate-500">Dikirim {fmtNum(sel.qty_sent)} porsi, tiba {fmtDateTime(sel.arrived_at)}.</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Waktu diterima *"><input type="datetime-local" required className="input" value={f.received_at} onChange={(e) => setF({ ...f, received_at: e.target.value })} /></Field>
              <Field label="Jumlah diterima *"><input type="number" min={0} max={sel.qty_sent} required className="input" value={f.qty_received} onChange={(e) => setF({ ...f, qty_received: e.target.value })} /></Field>
              <Field label="Kondisi makanan *">
                <select className="input" value={f.food_condition} onChange={(e) => setF({ ...f, food_condition: e.target.value, qty_damaged: e.target.value === 'Baik' ? '0' : f.qty_damaged === '0' ? '' : f.qty_damaged })}>
                  {CONDITIONS.map((c) => <option key={c}>{c}</option>)}
                </select>
              </Field>
              <Field label="Jumlah rusak" hint={f.food_condition === 'Baik' ? 'Kondisi Baik berarti 0.' : 'Wajib lebih dari 0.'}>
                <input type="number" min={f.food_condition === 'Baik' ? 0 : 1} required disabled={f.food_condition === 'Baik'} className="input" value={f.qty_damaged} onChange={(e) => setF({ ...f, qty_damaged: e.target.value })} />
              </Field>
            </div>
            <Field label="Catatan"><textarea className="input" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>
            <ErrorBox message={err} />
            <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={() => setSel(null)}>Batal</button><button className="btn-primary">Simpan penerimaan</button></div>
          </form>
        )}
      </Modal>
    </div>
  );
}

/* ============================== DISTRIBUSI ============================== */

const HANDLING = ['Tidak Ada', 'Dikembalikan ke Dapur', 'Dimusnahkan', 'Lainnya'];
type DistForm = { id: string | null; receipt_id: string; good: number; distributed_at: string; qty_distributed: string; withLeftover: boolean; qty_leftover: string; leftover_handling: string; leftover_recorded_at: string; notes: string };

export function SchoolDistributions() {
  const receipts = useFetch<Receipt[]>('/receipts');
  const dists = useFetch<Distribution[]>('/distributions');
  const [f, setF] = useState<DistForm | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const pending = (receipts.data || []).filter((r) => !r.distribution_id);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!f) return;
    setErr(null);
    const body = {
      distributed_at: f.distributed_at,
      qty_distributed: Number(f.qty_distributed),
      qty_leftover: f.withLeftover ? Number(f.qty_leftover) : null,
      leftover_handling: f.withLeftover ? f.leftover_handling : null,
      leftover_recorded_at: f.withLeftover ? f.leftover_recorded_at : null,
      notes: f.notes,
    };
    try {
      if (f.id) await api.put(`/distributions/${f.id}`, body);
      else await api.post('/distributions', { receipt_id: f.receipt_id, ...body });
      setMsg(f.id ? 'Distribusi diperbarui.' : 'Distribusi dicatat.');
      setF(null);
      receipts.reload();
      dists.reload();
    } catch (e2) {
      setErr((e2 as Error).message);
    }
  };

  return (
    <div>
      <PageHeader title="Distribusi & Sisa" subtitle="Catat porsi yang dibagikan ke siswa dan sisa makanan. Dibagikan + sisa tidak boleh melebihi porsi layak." />
      <SuccessBox message={msg} />
      <h2 className="mb-3 mt-4 font-bold text-navy">Penerimaan yang belum dibagikan</h2>
      {receipts.loading && !receipts.data ? <Spinner /> : pending.length === 0 ? <div className="panel text-sm text-slate-500">Semua penerimaan sudah dicatat distribusinya.</div> : (
        <div className="grid gap-3 sm:grid-cols-2">
          {pending.map((r) => {
            const good = r.qty_received - r.qty_damaged;
            return (
              <div key={r.receipt_id} className="panel flex items-center justify-between gap-3">
                <div>
                  <div className="font-bold text-navy">{r.receipt_id} · {fmtNum(good)} porsi layak</div>
                  <div className="text-xs text-slate-500">{fmtDate(r.service_date)} · diterima {fmtDateTime(r.received_at)}</div>
                </div>
                <button className="btn-primary" onClick={() => { setErr(null); setF({ id: null, receipt_id: r.receipt_id, good, distributed_at: nowInput(), qty_distributed: String(good), withLeftover: true, qty_leftover: '0', leftover_handling: 'Tidak Ada', leftover_recorded_at: nowInput(), notes: '' }); }}>
                  <Soup className="h-4 w-4" /> Catat
                </button>
              </div>
            );
          })}
        </div>
      )}

      <h2 className="mb-3 mt-8 font-bold text-navy">Riwayat distribusi</h2>
      {dists.loading && !dists.data ? <Spinner /> : dists.error ? <ErrorBox message={dists.error} /> : !dists.data?.length ? <div className="panel"><Empty /></div> : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>ID</th><th>Tanggal layanan</th><th>Dibagikan</th><th className="text-right">Layak</th><th className="text-right">Dibagikan</th><th className="text-right">Sisa</th><th>Penanganan</th><th className="text-right">Aksi</th></tr></thead>
            <tbody>
              {dists.data.map((d) => (
                <tr key={d.distribution_id}>
                  <td className="font-mono text-xs">{d.distribution_id}</td>
                  <td>{fmtDate(d.service_date)}</td>
                  <td className="whitespace-nowrap">{fmtDateTime(d.distributed_at)}</td>
                  <td className="text-right">{fmtNum(d.qty_good)}</td>
                  <td className="text-right">{fmtNum(d.qty_distributed)}</td>
                  <td className="text-right">{fmtNum(d.qty_leftover)}</td>
                  <td>{d.leftover_handling || <span className="font-semibold text-alert">Sisa belum dicatat</span>}</td>
                  <td className="text-right">
                    <button className="btn-ghost px-2.5 py-1.5" aria-label="Ubah" onClick={() => { setErr(null); setF({ id: d.distribution_id, receipt_id: d.receipt_id, good: d.qty_good, distributed_at: toInputDateTime(d.distributed_at), qty_distributed: String(d.qty_distributed), withLeftover: true, qty_leftover: d.qty_leftover === null ? '0' : String(d.qty_leftover), leftover_handling: d.leftover_handling || 'Tidak Ada', leftover_recorded_at: d.leftover_recorded_at ? toInputDateTime(d.leftover_recorded_at) : nowInput(), notes: d.notes || '' }); }}>
                      <Pencil className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={!!f} title={f?.id ? `Ubah distribusi ${f.id}` : `Catat distribusi ${f?.receipt_id ?? ''}`} onClose={() => setF(null)}>
        {f && (
          <form onSubmit={submit} className="space-y-4">
            <p className="text-sm text-slate-500">Porsi layak (diterima − rusak): <b>{fmtNum(f.good)}</b></p>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Waktu pembagian *"><input type="datetime-local" required className="input" value={f.distributed_at} onChange={(e) => setF({ ...f, distributed_at: e.target.value })} /></Field>
              <Field label="Jumlah dibagikan *"><input type="number" min={0} required className="input" value={f.qty_distributed} onChange={(e) => setF({ ...f, qty_distributed: e.target.value })} /></Field>
            </div>
            <label className="flex items-center gap-2 text-sm font-semibold text-navy">
              <input type="checkbox" checked={f.withLeftover} onChange={(e) => setF({ ...f, withLeftover: e.target.checked })} /> Catat sisa makanan sekarang
            </label>
            {f.withLeftover && (
              <div className="grid gap-4 rounded-xl bg-sky p-4 sm:grid-cols-3">
                <Field label="Jumlah sisa">
                  <input type="number" min={0} required className="input" value={f.qty_leftover} onChange={(e) => { const v = e.target.value; setF({ ...f, qty_leftover: v, leftover_handling: v === '0' ? 'Tidak Ada' : f.leftover_handling === 'Tidak Ada' ? '' : f.leftover_handling }); }} />
                </Field>
                <Field label="Penanganan">
                  <select className="input" required value={f.leftover_handling} onChange={(e) => setF({ ...f, leftover_handling: e.target.value })}>
                    <option value="">– Pilih –</option>
                    {HANDLING.filter((h) => (f.qty_leftover === '0' ? h === 'Tidak Ada' : h !== 'Tidak Ada')).map((h) => <option key={h}>{h}</option>)}
                  </select>
                </Field>
                <Field label="Waktu catat sisa"><input type="datetime-local" required className="input" value={f.leftover_recorded_at} onChange={(e) => setF({ ...f, leftover_recorded_at: e.target.value })} /></Field>
              </div>
            )}
            <Field label="Catatan"><textarea className="input" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>
            <ErrorBox message={err} />
            <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={() => setF(null)}>Batal</button><button className="btn-primary">Simpan</button></div>
          </form>
        )}
      </Modal>
    </div>
  );
}

/* ========================== RIWAYAT PENGIRIMAN ========================== */

export function SchoolDeliveryHistory() {
  const { data, error, loading } = useFetch<Delivery[]>('/deliveries');
  const [sel, setSel] = useState<Delivery | null>(null);
  return (
    <div>
      <PageHeader title="Riwayat Pengiriman" subtitle="Semua pengiriman ke sekolahmu beserta timeline statusnya." />
      {loading && !data ? <Spinner /> : error ? <ErrorBox message={error} /> : !data?.length ? <div className="panel"><Empty /></div> : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>ID</th><th>Tanggal</th><th>Dapur</th><th>Menu</th><th className="text-right">Qty</th><th>Petugas</th><th>Berangkat</th><th>Tiba</th><th>Status</th><th /></tr></thead>
            <tbody>
              {data.map((d) => (
                <tr key={d.delivery_id}>
                  <td className="font-mono text-xs">{d.delivery_id}</td>
                  <td className="whitespace-nowrap">{fmtDate(d.service_date)}<div className="text-xs text-slate-500">target {fmtTime(d.target_arrival_time)}</div></td>
                  <td>{d.kitchen_name}</td>
                  <td>{d.menu_name}</td>
                  <td className="text-right">{fmtNum(d.qty_sent)}</td>
                  <td>{d.officer_name || '–'}</td>
                  <td className="whitespace-nowrap">{fmtDateTime(d.departed_at)}</td>
                  <td className="whitespace-nowrap">{fmtDateTime(d.arrived_at)}</td>
                  <td><StatusBadge status={d.delivery_status} /></td>
                  <td><button className="btn-ghost px-2.5 py-1.5" aria-label="Timeline" onClick={() => setSel(d)}><History className="h-4 w-4" /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Modal open={!!sel} title={`Timeline ${sel?.delivery_id ?? ''}`} onClose={() => setSel(null)}>
        {sel && <DeliveryTimeline deliveryId={sel.delivery_id} />}
      </Modal>
    </div>
  );
}
