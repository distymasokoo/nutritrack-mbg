import { useState } from 'react';
import { useFetch } from '../../lib/useFetch';
import { Empty, ErrorBox, Modal, PageHeader, Spinner, StatusBadge } from '../../components/ui';
import { fmtDate, fmtDateTime, fmtNum, fmtTime } from '../../lib/format';
import type { Delivery, Distribution, Production, Receipt, Requirement } from '../../lib/types';
import { DeliveryTimeline } from '../shared/DeliveryTimeline';

const TABS = ['Kebutuhan', 'Produksi', 'Pengiriman', 'Penerimaan', 'Distribusi'] as const;
type Tab = (typeof TABS)[number];

export default function AdminTransactions() {
  const [tab, setTab] = useState<Tab>('Kebutuhan');
  return (
    <div>
      <PageHeader title="Semua Transaksi" subtitle="Tampilan baca saja untuk seluruh dapur dan sekolah." />
      <div className="mb-5 flex flex-wrap gap-2" role="tablist">
        {TABS.map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={tab === t ? 'btn-primary' : 'btn-ghost'}>
            {t}
          </button>
        ))}
      </div>
      {tab === 'Kebutuhan' && <Requirements />}
      {tab === 'Produksi' && <Productions />}
      {tab === 'Pengiriman' && <Deliveries />}
      {tab === 'Penerimaan' && <Receipts />}
      {tab === 'Distribusi' && <Distributions />}
    </div>
  );
}

function Wrap<T>({ path, children }: { path: string; children: (rows: T[]) => React.ReactNode }) {
  const { data, error, loading } = useFetch<T[]>(path);
  if (loading && !data) return <Spinner />;
  if (error) return <ErrorBox message={error} />;
  if (!data?.length) return <div className="panel"><Empty /></div>;
  return <div className="table-wrap">{children(data)}</div>;
}

function Requirements() {
  return (
    <Wrap<Requirement> path="/requirements">
      {(rows) => (
        <table className="table">
          <thead><tr><th>ID</th><th>Tanggal</th><th>Sekolah</th><th>Dapur</th><th className="text-right">Porsi</th><th>Target tiba</th><th>Status</th><th>Diajukan oleh</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.requirement_id}>
                <td className="font-mono text-xs">{r.requirement_id}</td>
                <td>{fmtDate(r.service_date)}</td>
                <td className="font-semibold text-navy">{r.school_name}</td>
                <td>{r.kitchen_name}</td>
                <td className="text-right">{fmtNum(r.required_portion)}</td>
                <td>{fmtTime(r.target_arrival_time)}</td>
                <td><StatusBadge status={r.req_status} /></td>
                <td>{r.created_by_name}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Wrap>
  );
}

function Productions() {
  return (
    <Wrap<Production> path="/productions">
      {(rows) => (
        <table className="table">
          <thead><tr><th>ID</th><th>Tanggal</th><th>Dapur</th><th>Menu</th><th className="text-right">Porsi</th><th className="text-right">Dialokasikan</th><th>Status</th><th>Selesai</th></tr></thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.production_id}>
                <td className="font-mono text-xs">{p.production_id}</td>
                <td>{fmtDate(p.production_date)}</td>
                <td>{p.kitchen_name}</td>
                <td className="font-semibold text-navy">{p.menu_name}</td>
                <td className="text-right">{fmtNum(p.produced_portion)}</td>
                <td className="text-right">{fmtNum(p.qty_allocated)}</td>
                <td><StatusBadge status={p.prod_status} /></td>
                <td>{fmtDateTime(p.finished_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Wrap>
  );
}

function Deliveries() {
  const [sel, setSel] = useState<Delivery | null>(null);
  return (
    <>
      <Wrap<Delivery> path="/deliveries">
        {(rows) => (
          <table className="table">
            <thead><tr><th>ID</th><th>Tanggal</th><th>Dapur → Sekolah</th><th>Menu</th><th className="text-right">Qty</th><th>Petugas</th><th>Status</th><th /></tr></thead>
            <tbody>
              {rows.map((d) => (
                <tr key={d.delivery_id}>
                  <td className="font-mono text-xs">{d.delivery_id}</td>
                  <td>{fmtDate(d.service_date)}</td>
                  <td><span className="text-slate-500">{d.kitchen_name}</span> → <span className="font-semibold text-navy">{d.school_name}</span></td>
                  <td>{d.menu_name}</td>
                  <td className="text-right">{fmtNum(d.qty_sent)}</td>
                  <td>{d.officer_name || <span className="text-alert">Belum ditugaskan</span>}</td>
                  <td><StatusBadge status={d.delivery_status} /></td>
                  <td><button className="btn-ghost px-3 py-1" onClick={() => setSel(d)}>Riwayat</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Wrap>
      <Modal open={!!sel} title={`Riwayat ${sel?.delivery_id ?? ''}`} onClose={() => setSel(null)}>
        {sel && <DeliveryTimeline deliveryId={sel.delivery_id} />}
      </Modal>
    </>
  );
}

function Receipts() {
  return (
    <Wrap<Receipt> path="/receipts">
      {(rows) => (
        <table className="table">
          <thead><tr><th>ID</th><th>Pengiriman</th><th>Sekolah</th><th>Diterima</th><th className="text-right">Dikirim</th><th className="text-right">Diterima</th><th className="text-right">Rusak</th><th>Kondisi</th><th>Oleh</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.receipt_id}>
                <td className="font-mono text-xs">{r.receipt_id}</td>
                <td className="font-mono text-xs">{r.delivery_id}</td>
                <td className="font-semibold text-navy">{r.school_name}</td>
                <td>{fmtDateTime(r.received_at)}</td>
                <td className="text-right">{fmtNum(r.qty_sent)}</td>
                <td className="text-right">{fmtNum(r.qty_received)}</td>
                <td className="text-right">{fmtNum(r.qty_damaged)}</td>
                <td><StatusBadge status={r.food_condition} /></td>
                <td>{r.received_by_name}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Wrap>
  );
}

function Distributions() {
  return (
    <Wrap<Distribution> path="/distributions">
      {(rows) => (
        <table className="table">
          <thead><tr><th>ID</th><th>Sekolah</th><th>Dibagikan</th><th className="text-right">Layak</th><th className="text-right">Dibagikan</th><th className="text-right">Sisa</th><th>Penanganan sisa</th><th>Oleh</th></tr></thead>
          <tbody>
            {rows.map((d) => (
              <tr key={d.distribution_id}>
                <td className="font-mono text-xs">{d.distribution_id}</td>
                <td className="font-semibold text-navy">{d.school_name}</td>
                <td>{fmtDateTime(d.distributed_at)}</td>
                <td className="text-right">{fmtNum(d.qty_good)}</td>
                <td className="text-right">{fmtNum(d.qty_distributed)}</td>
                <td className="text-right">{fmtNum(d.qty_leftover)}</td>
                <td>{d.leftover_handling || <span className="text-slate-400">Belum dicatat</span>}</td>
                <td>{d.recorded_by_name}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Wrap>
  );
}
