import { useState } from 'react';
import { KeyRound } from 'lucide-react';
import { ResourcePage, type FormValues } from '../../components/ResourcePage';
import { ErrorBox, Field, Modal, SuccessBox } from '../../components/ui';
import { api } from '../../lib/api';
import { useFetch } from '../../lib/useFetch';
import { fmtNum } from '../../lib/format';
import type { Kitchen, School, User } from '../../lib/types';

export function AdminKitchens() {
  return (
    <ResourcePage<Kitchen>
      title="Dapur"
      subtitle="Dapur penyedia makanan MBG. Menonaktifkan dapur tidak menghapus datanya."
      endpoint="/kitchens"
      idKey="kitchen_id"
      canCreate
      canEdit
      canToggle
      searchKeys={['kitchen_name', 'address', 'kitchen_id']}
      columns={[
        { label: 'ID', render: (k) => <span className="font-mono text-xs">{k.kitchen_id}</span> },
        { label: 'Nama dapur', render: (k) => <span className="font-semibold text-navy">{k.kitchen_name}</span> },
        { label: 'Alamat', render: (k) => k.address },
        { label: 'Telepon', render: (k) => k.phone },
        { label: 'Kapasitas/hari', render: (k) => `${fmtNum(k.daily_capacity)} porsi`, className: 'whitespace-nowrap' },
        { label: 'Sekolah', render: (k) => fmtNum(k.school_count) },
      ]}
      fields={[
        { name: 'kitchen_name', label: 'Nama dapur', required: true, full: true },
        { name: 'address', label: 'Alamat', required: true, full: true },
        { name: 'phone', label: 'Telepon', required: true },
        { name: 'daily_capacity', label: 'Kapasitas harian (porsi)', type: 'number', required: true },
      ]}
      toBody={(v) => ({ ...v, daily_capacity: Number(v.daily_capacity) })}
    />
  );
}

export function AdminSchools() {
  const kitchens = useFetch<Kitchen[]>('/kitchens');
  return (
    <ResourcePage<School>
      title="Sekolah"
      subtitle="Sekolah penerima MBG dan dapur yang melayaninya."
      endpoint="/schools"
      idKey="school_id"
      canCreate
      canEdit
      canToggle
      searchKeys={['school_name', 'npsn', 'address', 'kitchen_name']}
      columns={[
        { label: 'ID', render: (s) => <span className="font-mono text-xs">{s.school_id}</span> },
        { label: 'NPSN', render: (s) => <span className="font-mono text-xs">{s.npsn}</span> },
        { label: 'Nama sekolah', render: (s) => <span className="font-semibold text-navy">{s.school_name}</span> },
        { label: 'Jenjang', render: (s) => s.school_level },
        { label: 'Dapur', render: (s) => s.kitchen_name },
        { label: 'Siswa aktif', render: (s) => fmtNum(s.student_count) },
        { label: 'Telepon', render: (s) => s.phone },
      ]}
      fields={[
        { name: 'school_name', label: 'Nama sekolah', required: true, full: true },
        { name: 'npsn', label: 'NPSN (8 digit)', required: true },
        {
          name: 'school_level',
          label: 'Jenjang',
          type: 'select',
          required: true,
          options: ['SD', 'SMP', 'SMA', 'SMK'].map((x) => ({ value: x, label: x })),
        },
        {
          name: 'kitchen_id',
          label: 'Dapur yang melayani',
          type: 'select',
          required: true,
          full: true,
          options: (kitchens.data || []).filter((k) => k.is_active).map((k) => ({ value: k.kitchen_id, label: k.kitchen_name })),
        },
        { name: 'address', label: 'Alamat', required: true, full: true },
        { name: 'phone', label: 'Telepon', required: true },
      ]}
    />
  );
}

export function AdminUsers() {
  const kitchens = useFetch<Kitchen[]>('/kitchens');
  const schools = useFetch<School[]>('/schools');
  const [pwUser, setPwUser] = useState<User | null>(null);

  return (
    <>
      <ResourcePage<User>
        title="User"
        subtitle="Akun pengguna. Admin tanpa sekolah/dapur, School wajib sekolah, Kitchen & Officer wajib dapur."
        endpoint="/users"
        idKey="user_id"
        canCreate
        canEdit
        canToggle
        searchKeys={['full_name', 'email', 'user_role', 'school_name', 'kitchen_name']}
        emptyValues={{ user_role: 'School' }}
        columns={[
          { label: 'ID', render: (u) => <span className="font-mono text-xs">{u.user_id}</span> },
          {
            label: 'Nama',
            render: (u) => (
              <div>
                <div className="font-semibold text-navy">{u.full_name}</div>
                <div className="text-xs text-slate-500">{u.email}</div>
              </div>
            ),
          },
          { label: 'Role', render: (u) => <span className="rounded-full bg-gold/20 px-2 py-0.5 text-xs font-bold text-navy">{u.user_role}</span> },
          { label: 'Sekolah / Dapur', render: (u) => u.school_name || u.kitchen_name || '–' },
          { label: 'Telepon', render: (u) => u.phone },
        ]}
        fields={[
          { name: 'full_name', label: 'Nama lengkap', required: true, full: true },
          { name: 'email', label: 'Email', type: 'email', required: true },
          { name: 'phone', label: 'Telepon', required: true },
          {
            name: 'user_role',
            label: 'Role',
            type: 'select',
            required: true,
            options: ['Admin', 'School', 'Kitchen', 'Officer'].map((r) => ({ value: r, label: r })),
          },
          {
            name: 'school_id',
            label: 'Sekolah',
            type: 'select',
            required: true,
            visible: (v) => v.user_role === 'School',
            options: (schools.data || []).filter((s) => s.is_active).map((s) => ({ value: s.school_id, label: s.school_name })),
          },
          {
            name: 'kitchen_id',
            label: 'Dapur',
            type: 'select',
            required: true,
            visible: (v) => v.user_role === 'Kitchen' || v.user_role === 'Officer',
            options: (kitchens.data || []).filter((k) => k.is_active).map((k) => ({ value: k.kitchen_id, label: k.kitchen_name })),
          },
          {
            name: 'password',
            label: 'Password awal',
            type: 'password',
            required: true,
            hint: 'Minimal 8 karakter. Disimpan sebagai hash bcrypt.',
            visible: (_v, editing) => !editing,
          },
        ]}
        toBody={(v: FormValues, editing) => ({
          full_name: v.full_name,
          email: v.email,
          phone: v.phone,
          user_role: v.user_role,
          school_id: v.user_role === 'School' ? v.school_id || null : null,
          kitchen_id: v.user_role === 'Kitchen' || v.user_role === 'Officer' ? v.kitchen_id || null : null,
          ...(editing ? {} : { password: v.password }),
        })}
        extraActions={(u) => (
          <button className="btn-ghost px-2.5 py-1.5" title="Ganti password" aria-label="Ganti password" onClick={() => setPwUser(u)}>
            <KeyRound className="h-4 w-4" />
          </button>
        )}
      />
      <PasswordModal user={pwUser} onClose={() => setPwUser(null)} />
    </>
  );
}

function PasswordModal({ user, onClose }: { user: User | null; onClose: () => void }) {
  const [pw, setPw] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const close = () => {
    setPw('');
    setErr(null);
    setOk(null);
    onClose();
  };
  return (
    <Modal open={!!user} title={`Ganti password ${user?.full_name ?? ''}`} onClose={close}>
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setErr(null);
          try {
            const r = await api.patch<{ message: string }>(`/users/${user!.user_id}/password`, { password: pw });
            setOk(r.message);
            setPw('');
          } catch (e2) {
            setErr((e2 as Error).message);
          }
        }}
      >
        <Field label="Password baru" hint="Minimal 8 karakter.">
          <input className="input" type="password" required minLength={8} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" />
        </Field>
        <ErrorBox message={err} />
        <SuccessBox message={ok} />
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={close}>
            Tutup
          </button>
          <button className="btn-primary">Simpan password</button>
        </div>
      </form>
    </Modal>
  );
}
