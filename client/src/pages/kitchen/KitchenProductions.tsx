import { useState } from 'react';
import { Eye, Pencil, Plus, Trash2 } from 'lucide-react';
import { api } from '../../lib/api';
import { useFetch } from '../../lib/useFetch';
import { Empty, ErrorBox, Field, Modal, PageHeader, Spinner, StatusBadge, SuccessBox } from '../../components/ui';
import { fmtDate, fmtDateTime, fmtNum, todayInput, toInputDateTime } from '../../lib/format';
import type { Ingredient, Menu, ProdStatus, Production } from '../../lib/types';

const STATUSES: ProdStatus[] = ['Planned', 'In Progress', 'Completed', 'Cancelled'];

interface Header {
  menu_id: string;
  production_date: string;
  produced_portion: string;
  prod_status: ProdStatus;
  started_at: string;
  finished_at: string;
  notes: string;
}
type DetailRow = { ingredient_id: string; quantity_used: string };

const emptyHeader = (): Header => ({
  menu_id: '',
  production_date: todayInput(),
  produced_portion: '0',
  prod_status: 'Planned',
  started_at: '',
  finished_at: '',
  notes: '',
});

export default function KitchenProductions() {
  const { data, error, loading, reload } = useFetch<Production[]>('/productions');
  const menus = useFetch<(Menu & { is_active: boolean })[]>('/menus');
  const ingredients = useFetch<Ingredient[]>('/ingredients');
  const [form, setForm] = useState<{ id: string | null; header: Header; details: DetailRow[] } | null>(null);
  const [viewId, setViewId] = useState<string | null>(null);
  const [formErr, setFormErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const activeMenus = (menus.data || []).filter((m) => m.is_active || m.menu_id === form?.header.menu_id);
  const activeIngredients = (ingredients.data || []).filter((i) => i.is_active);

  const openCreate = () => {
    setFormErr(null);
    setForm({ id: null, header: emptyHeader(), details: [{ ingredient_id: '', quantity_used: '' }] });
  };
  const openEdit = (p: Production) => {
    setFormErr(null);
    setForm({
      id: p.production_id,
      header: {
        menu_id: p.menu_id,
        production_date: p.production_date,
        produced_portion: String(p.produced_portion),
        prod_status: p.prod_status,
        started_at: toInputDateTime(p.started_at),
        finished_at: toInputDateTime(p.finished_at),
        notes: p.notes || '',
      },
      details: [],
    });
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    setFormErr(null);
    const h = form.header;
    const body = { ...h, produced_portion: Number(h.produced_portion || 0) };
    try {
      if (form.id) {
        await api.put(`/productions/${form.id}`, body);
        setMsg(`Produksi ${form.id} diperbarui.`);
      } else {
        const details = form.details
          .filter((d) => d.ingredient_id)
          .map((d) => ({ ingredient_id: d.ingredient_id, quantity_used: Number(d.quantity_used) }));
        const created = await api.post<Production>('/productions', { ...body, details });
        setMsg(`Produksi ${created.production_id} dicatat.`);
      }
      setForm(null);
      reload();
    } catch (err) {
      setFormErr((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const setH = (k: keyof Header, v: string) => setForm((f) => (f ? { ...f, header: { ...f.header, [k]: v } } : f));

  return (
    <div>
      <PageHeader
        title="Produksi"
        subtitle="Catat produksi harian beserta bahan yang dipakai. Completed wajib waktu selesai dan porsi > 0."
        actions={
          <button className="btn-primary" onClick={openCreate}>
            <Plus className="h-4 w-4" /> Catat produksi
          </button>
        }
      />
      <div className="mb-4"><SuccessBox message={msg} /></div>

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
              <tr><th>ID</th><th>Tanggal</th><th>Menu</th><th className="text-right">Porsi</th><th className="text-right">Dialokasikan</th><th className="text-right">Bahan</th><th>Status</th><th>Mulai – Selesai</th><th className="text-right">Aksi</th></tr>
            </thead>
            <tbody>
              {data.map((p) => (
                <tr key={p.production_id}>
                  <td className="font-mono text-xs">{p.production_id}</td>
                  <td className="whitespace-nowrap">{fmtDate(p.production_date)}</td>
                  <td className="font-semibold text-navy">{p.menu_name}</td>
                  <td className="text-right">{fmtNum(p.produced_portion)}</td>
                  <td className="text-right">{fmtNum(p.qty_allocated)}</td>
                  <td className="text-right">{fmtNum(p.ingredient_count)}</td>
                  <td><StatusBadge status={p.prod_status} /></td>
                  <td className="whitespace-nowrap text-xs">{fmtDateTime(p.started_at)}<br />{fmtDateTime(p.finished_at)}</td>
                  <td className="whitespace-nowrap text-right">
                    <div className="inline-flex gap-1">
                      <button className="btn-ghost px-2.5 py-1.5" onClick={() => setViewId(p.production_id)} aria-label="Detail bahan"><Eye className="h-4 w-4" /></button>
                      <button className="btn-ghost px-2.5 py-1.5" onClick={() => openEdit(p)} aria-label="Ubah"><Pencil className="h-4 w-4" /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={!!form} title={form?.id ? `Ubah produksi ${form.id}` : 'Catat produksi baru'} onClose={() => setForm(null)} wide>
        {form && (
          <form onSubmit={save} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Menu *">
                <select className="input" required value={form.header.menu_id} onChange={(e) => setH('menu_id', e.target.value)}>
                  <option value="">– Pilih menu –</option>
                  {activeMenus.map((m) => <option key={m.menu_id} value={m.menu_id}>{m.menu_name}</option>)}
                </select>
              </Field>
              <Field label="Tanggal produksi *">
                <input type="date" className="input" required value={form.header.production_date} onChange={(e) => setH('production_date', e.target.value)} />
              </Field>
              <Field label="Status *">
                <select className="input" value={form.header.prod_status} onChange={(e) => setH('prod_status', e.target.value)}>
                  {STATUSES.map((s) => <option key={s}>{s}</option>)}
                </select>
              </Field>
              <Field label="Porsi diproduksi">
                <input type="number" min={0} className="input" value={form.header.produced_portion} onChange={(e) => setH('produced_portion', e.target.value)} />
              </Field>
              <Field label="Waktu mulai">
                <input type="datetime-local" className="input" value={form.header.started_at} onChange={(e) => setH('started_at', e.target.value)} />
              </Field>
              <Field label="Waktu selesai">
                <input type="datetime-local" className="input" value={form.header.finished_at} onChange={(e) => setH('finished_at', e.target.value)} />
              </Field>
              <div className="sm:col-span-2">
                <Field label="Catatan">
                  <textarea className="input" value={form.header.notes} onChange={(e) => setH('notes', e.target.value)} />
                </Field>
              </div>
            </div>

            {!form.id && (
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="label mb-0">Bahan yang dipakai</span>
                  <button type="button" className="btn-ghost px-3 py-1" onClick={() => setForm({ ...form, details: [...form.details, { ingredient_id: '', quantity_used: '' }] })}>
                    <Plus className="h-4 w-4" /> Bahan
                  </button>
                </div>
                <div className="space-y-2">
                  {form.details.map((d, i) => {
                    const unit = activeIngredients.find((x) => x.ingredient_id === d.ingredient_id)?.unit;
                    const update = (patch: Partial<DetailRow>) =>
                      setForm({ ...form, details: form.details.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
                    return (
                      <div key={i} className="flex gap-2">
                        <select className="input" value={d.ingredient_id} onChange={(e) => update({ ingredient_id: e.target.value })} aria-label="Bahan">
                          <option value="">– Pilih bahan –</option>
                          {activeIngredients.map((x) => <option key={x.ingredient_id} value={x.ingredient_id}>{x.ingredient_name} ({x.unit})</option>)}
                        </select>
                        <input type="number" step="0.01" min="0.01" className="input w-40" placeholder={unit ? `Jumlah (${unit})` : 'Jumlah'} value={d.quantity_used} required={!!d.ingredient_id} onChange={(e) => update({ quantity_used: e.target.value })} aria-label="Jumlah" />
                        <button type="button" className="btn-ghost px-2.5 text-alert" onClick={() => setForm({ ...form, details: form.details.filter((_, j) => j !== i) })} aria-label="Hapus baris">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
            {form.id && <p className="text-sm text-slate-500">Detail bahan diubah lewat tombol lihat (ikon mata) pada tabel.</p>}

            <ErrorBox message={formErr} />
            <div className="flex justify-end gap-2">
              <button type="button" className="btn-ghost" onClick={() => setForm(null)}>Batal</button>
              <button className="btn-primary" disabled={saving}>{saving ? 'Menyimpan…' : 'Simpan'}</button>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={!!viewId} title={`Detail bahan ${viewId ?? ''}`} onClose={() => { setViewId(null); reload(); }} wide>
        {viewId && <ProductionDetailPanel id={viewId} ingredients={activeIngredients} />}
      </Modal>
    </div>
  );
}

function ProductionDetailPanel({ id, ingredients }: { id: string; ingredients: Ingredient[] }) {
  const { data, error, loading, setData } = useFetch<Production>(`/productions/${id}`);
  const [add, setAdd] = useState<DetailRow>({ ingredient_id: '', quantity_used: '' });
  const [err, setErr] = useState<string | null>(null);

  if (loading && !data) return <Spinner />;
  if (error || !data) return <ErrorBox message={error} />;
  const used = new Set((data.details || []).map((d) => d.ingredient_id));
  const locked = data.prod_status === 'Cancelled';
  const run = async (fn: () => Promise<Production>) => {
    setErr(null);
    try {
      setData(await fn());
    } catch (e) {
      setErr((e as Error).message);
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-2 text-sm sm:grid-cols-3">
        <div><span className="label">Menu</span>{data.menu_name}</div>
        <div><span className="label">Porsi</span>{fmtNum(data.produced_portion)} ({fmtNum(data.qty_allocated)} dialokasikan)</div>
        <div><span className="label">Status</span><StatusBadge status={data.prod_status} /></div>
      </div>
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>Bahan</th><th className="text-right">Jumlah</th><th>Satuan</th><th /></tr></thead>
          <tbody>
            {(data.details || []).map((d) => (
              <tr key={d.ingredient_id}>
                <td className="font-semibold text-navy">{d.ingredient_name}</td>
                <td className="text-right">
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    disabled={locked}
                    defaultValue={d.quantity_used}
                    className="input w-28 text-right"
                    aria-label={`Jumlah ${d.ingredient_name}`}
                    onBlur={(e) => {
                      const v = Number(e.target.value);
                      if (v !== Number(d.quantity_used)) run(() => api.put(`/productions/${id}/details/${d.ingredient_id}`, { quantity_used: v }));
                    }}
                  />
                </td>
                <td>{d.unit}</td>
                <td className="text-right">
                  {data.prod_status !== 'Completed' && !locked && (
                    <button className="btn-ghost px-2.5 py-1.5 text-alert" aria-label="Hapus bahan" onClick={() => run(() => api.del(`/productions/${id}/details/${d.ingredient_id}`))}>
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </td>
              </tr>
            ))}
            {!data.details?.length && <tr><td colSpan={4} className="text-slate-500">Belum ada bahan.</td></tr>}
          </tbody>
        </table>
      </div>
      {!locked && (
        <form
          className="flex flex-wrap gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            run(async () => {
              const r = await api.post<Production>(`/productions/${id}/details`, { ingredient_id: add.ingredient_id, quantity_used: Number(add.quantity_used) });
              setAdd({ ingredient_id: '', quantity_used: '' });
              return r;
            });
          }}
        >
          <select className="input flex-1" required value={add.ingredient_id} onChange={(e) => setAdd({ ...add, ingredient_id: e.target.value })} aria-label="Bahan baru">
            <option value="">– Tambah bahan –</option>
            {ingredients.filter((i) => !used.has(i.ingredient_id)).map((i) => <option key={i.ingredient_id} value={i.ingredient_id}>{i.ingredient_name} ({i.unit})</option>)}
          </select>
          <input type="number" step="0.01" min="0.01" required className="input w-32" placeholder="Jumlah" value={add.quantity_used} onChange={(e) => setAdd({ ...add, quantity_used: e.target.value })} aria-label="Jumlah bahan baru" />
          <button className="btn-primary"><Plus className="h-4 w-4" /> Tambah</button>
        </form>
      )}
      <ErrorBox message={err} />
    </div>
  );
}
