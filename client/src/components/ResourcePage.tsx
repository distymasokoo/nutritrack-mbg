import { useMemo, useState, type ReactNode } from 'react';
import { Pencil, Plus, Power, Search } from 'lucide-react';
import { api } from '../lib/api';
import { useFetch } from '../lib/useFetch';
import { Empty, ErrorBox, Field, Modal, PageHeader, Spinner, StatusBadge, SuccessBox } from './ui';

export type FormValues = Record<string, string>;

export interface FieldDef {
  name: string;
  label: string;
  type?: 'text' | 'number' | 'email' | 'password' | 'textarea' | 'select' | 'date' | 'time';
  options?: { value: string; label: string }[];
  required?: boolean;
  placeholder?: string;
  hint?: string;
  step?: string;
  /** Tampilkan field hanya jika fungsi ini true (mis. sesuai role). */
  visible?: (v: FormValues, editing: boolean) => boolean;
  full?: boolean;
}

export interface ColumnDef<T> {
  label: string;
  render: (row: T) => ReactNode;
  className?: string;
}

interface Props<T> {
  title: string;
  subtitle?: string;
  endpoint: string;
  idKey: keyof T & string;
  columns: ColumnDef<T>[];
  fields?: FieldDef[];
  canCreate?: boolean;
  canEdit?: boolean;
  canToggle?: boolean;
  searchKeys?: (keyof T & string)[];
  emptyValues?: FormValues;
  toForm?: (row: T) => FormValues;
  /** Ubah nilai form (string) menjadi body request. */
  toBody?: (v: FormValues, editing: boolean) => Record<string, unknown>;
  extraActions?: (row: T, reload: () => void) => ReactNode;
  headerExtra?: ReactNode;
}

export function ResourcePage<T extends { is_active?: boolean }>(p: Props<T>) {
  const { data, error, loading, reload } = useFetch<T[]>(p.endpoint);
  const [q, setQ] = useState('');
  const [modal, setModal] = useState<{ editing: T | null } | null>(null);
  const [form, setForm] = useState<FormValues>({});
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const rows = useMemo(() => {
    const list = data || [];
    if (!q.trim() || !p.searchKeys) return list;
    const needle = q.toLowerCase();
    return list.filter((r) => p.searchKeys!.some((k) => String(r[k] ?? '').toLowerCase().includes(needle)));
  }, [data, q, p.searchKeys]);

  const open = (row: T | null) => {
    setFormError(null);
    setForm(row ? (p.toForm ? p.toForm(row) : stringify(row)) : { ...(p.emptyValues || {}) });
    setModal({ editing: row });
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modal) return;
    setSaving(true);
    setFormError(null);
    const editing = !!modal.editing;
    const visibleFields = (p.fields || []).filter((f) => !f.visible || f.visible(form, editing));
    const raw: FormValues = {};
    for (const f of visibleFields) raw[f.name] = form[f.name] ?? '';
    const body = p.toBody ? p.toBody({ ...form, ...raw }, editing) : raw;
    try {
      if (editing) await api.put(`${p.endpoint}/${modal.editing![p.idKey]}`, body);
      else await api.post(p.endpoint, body);
      setModal(null);
      setFlash(editing ? 'Perubahan tersimpan.' : 'Data baru berhasil ditambahkan.');
      reload();
    } catch (err) {
      setFormError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (row: T) => {
    setActionError(null);
    try {
      await api.patch(`${p.endpoint}/${row[p.idKey]}/active`, { is_active: !row.is_active });
      setFlash(row.is_active ? 'Data dinonaktifkan.' : 'Data diaktifkan kembali.');
      reload();
    } catch (err) {
      setActionError((err as Error).message);
    }
  };

  const showActions = p.canEdit || p.canToggle || p.extraActions;

  return (
    <div>
      <PageHeader
        title={p.title}
        subtitle={p.subtitle}
        actions={
          <>
            {p.headerExtra}
            {p.canCreate && (
              <button className="btn-primary" onClick={() => open(null)}>
                <Plus className="h-4 w-4" /> Tambah
              </button>
            )}
          </>
        }
      />

      <div className="mb-4 space-y-3">
        <SuccessBox message={flash} />
        <ErrorBox message={actionError} />
      </div>

      {p.searchKeys && (
        <div className="relative mb-4 max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" aria-hidden />
          <input className="input pl-9" placeholder="Cari…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Cari" />
        </div>
      )}

      {loading && !data ? (
        <Spinner />
      ) : error ? (
        <ErrorBox message={error} />
      ) : rows.length === 0 ? (
        <div className="panel">
          <Empty />
        </div>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                {p.columns.map((c) => (
                  <th key={c.label}>{c.label}</th>
                ))}
                {'is_active' in (rows[0] || {}) && <th>Status</th>}
                {showActions && <th className="text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={String(row[p.idKey])} className={row.is_active === false ? 'bg-slate-50 text-slate-500' : ''}>
                  {p.columns.map((c) => (
                    <td key={c.label} className={c.className}>
                      {c.render(row)}
                    </td>
                  ))}
                  {'is_active' in row && (
                    <td>
                      <StatusBadge status={row.is_active ? 'Aktif' : 'Nonaktif'} />
                    </td>
                  )}
                  {showActions && (
                    <td className="whitespace-nowrap text-right">
                      <div className="inline-flex gap-1">
                        {p.extraActions?.(row, reload)}
                        {p.canEdit && (
                          <button className="btn-ghost px-2.5 py-1.5" onClick={() => open(row)} aria-label="Ubah">
                            <Pencil className="h-4 w-4" />
                          </button>
                        )}
                        {p.canToggle && (
                          <button
                            className={`btn-ghost px-2.5 py-1.5 ${row.is_active ? 'text-alert' : 'text-emerald-700'}`}
                            onClick={() => toggle(row)}
                            title={row.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                            aria-label={row.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                          >
                            <Power className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={!!modal} title={modal?.editing ? `Ubah ${p.title}` : `Tambah ${p.title}`} onClose={() => setModal(null)}>
        <form onSubmit={submit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            {(p.fields || [])
              .filter((f) => !f.visible || f.visible(form, !!modal?.editing))
              .map((f) => (
                <div key={f.name} className={f.full || f.type === 'textarea' ? 'sm:col-span-2' : ''}>
                  <Field label={f.label + (f.required ? ' *' : '')} hint={f.hint}>
                    <FieldInput def={f} value={form[f.name] ?? ''} onChange={(v) => setForm((s) => ({ ...s, [f.name]: v }))} />
                  </Field>
                </div>
              ))}
          </div>
          <ErrorBox message={formError} />
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" className="btn-ghost" onClick={() => setModal(null)}>
              Batal
            </button>
            <button className="btn-primary" disabled={saving}>
              {saving ? 'Menyimpan…' : 'Simpan'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

function FieldInput({ def, value, onChange }: { def: FieldDef; value: string; onChange: (v: string) => void }) {
  const common = { id: def.name, required: def.required, placeholder: def.placeholder, value };
  if (def.type === 'textarea') return <textarea {...common} className="input min-h-[90px]" onChange={(e) => onChange(e.target.value)} />;
  if (def.type === 'select')
    return (
      <select {...common} className="input" onChange={(e) => onChange(e.target.value)}>
        <option value="">– Pilih –</option>
        {def.options?.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    );
  return <input {...common} type={def.type || 'text'} step={def.step} className="input" onChange={(e) => onChange(e.target.value)} />;
}

function stringify(row: object): FormValues {
  const out: FormValues = {};
  for (const [k, v] of Object.entries(row)) out[k] = v === null || v === undefined ? '' : String(v);
  return out;
}
