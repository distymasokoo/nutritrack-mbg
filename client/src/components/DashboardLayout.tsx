import { useState } from 'react';
import { Link, NavLink, Navigate, Outlet, useLocation } from 'react-router-dom';
import {
  BarChart3,
  Building2,
  ChefHat,
  ClipboardList,
  Factory,
  FileSpreadsheet,
  GraduationCap,
  Home,
  LogOut,
  Menu as MenuIcon,
  PackageCheck,
  Salad,
  School,
  Soup,
  Truck,
  Users,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { Logo } from './Logo';
import { useAuth } from '../lib/auth';
import type { Role } from '../lib/types';
import { Spinner } from './ui';

type Item = { to: string; label: string; icon: ReactNode; end?: boolean };
const ic = 'h-4 w-4';

const MENU: Record<Role, Item[]> = {
  Admin: [
    { to: '/admin', label: 'Dashboard', icon: <BarChart3 className={ic} />, end: true },
    { to: '/admin/dapur', label: 'Dapur', icon: <ChefHat className={ic} /> },
    { to: '/admin/sekolah', label: 'Sekolah', icon: <School className={ic} /> },
    { to: '/admin/user', label: 'User', icon: <Users className={ic} /> },
    { to: '/admin/transaksi', label: 'Transaksi', icon: <ClipboardList className={ic} /> },
    { to: '/admin/laporan', label: 'Laporan Distribusi', icon: <FileSpreadsheet className={ic} /> },
  ],
  Kitchen: [
    { to: '/dapur', label: 'Dashboard', icon: <BarChart3 className={ic} />, end: true },
    { to: '/dapur/kebutuhan', label: 'Kebutuhan Porsi', icon: <ClipboardList className={ic} /> },
    { to: '/dapur/produksi', label: 'Produksi', icon: <Factory className={ic} /> },
    { to: '/dapur/pengiriman', label: 'Pengiriman', icon: <Truck className={ic} /> },
    { to: '/dapur/menu', label: 'Menu', icon: <UtensilsCrossed className={ic} /> },
    { to: '/dapur/bahan', label: 'Bahan', icon: <Salad className={ic} /> },
    { to: '/dapur/laporan', label: 'Laporan', icon: <FileSpreadsheet className={ic} /> },
  ],
  Officer: [{ to: '/petugas', label: 'Pengiriman Saya', icon: <Truck className={ic} />, end: true }],
  School: [
    { to: '/sekolah', label: 'Dashboard', icon: <BarChart3 className={ic} />, end: true },
    { to: '/sekolah/kebutuhan', label: 'Kebutuhan Porsi', icon: <ClipboardList className={ic} /> },
    { to: '/sekolah/penerimaan', label: 'Penerimaan', icon: <PackageCheck className={ic} /> },
    { to: '/sekolah/distribusi', label: 'Distribusi & Sisa', icon: <Soup className={ic} /> },
    { to: '/sekolah/riwayat', label: 'Riwayat Pengiriman', icon: <Truck className={ic} /> },
    { to: '/sekolah/siswa', label: 'Siswa', icon: <GraduationCap className={ic} /> },
    { to: '/sekolah/laporan', label: 'Laporan', icon: <FileSpreadsheet className={ic} /> },
  ],
};

export function DashboardLayout({ role }: { role: Role }) {
  const { user, loading, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const location = useLocation();

  if (loading) return <div className="p-8"><Spinner /></div>;
  if (!user) return <Navigate to="/masuk" replace state={{ from: location.pathname }} />;
  if (user.user_role !== role) return <Navigate to="/" replace />;

  const scope = user.school_name || user.kitchen_name || 'Semua dapur & sekolah';

  const nav = (
    <nav className="flex flex-col gap-1" aria-label="Menu dashboard">
      {MENU[role].map((m) => (
        <NavLink
          key={m.to}
          to={m.to}
          end={m.end}
          onClick={() => setOpen(false)}
          className={({ isActive }) =>
            `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors ${
              isActive ? 'bg-white text-navy' : 'text-sky/90 hover:bg-white/10'
            }`
          }
        >
          {m.icon} {m.label}
        </NavLink>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen lg:flex">
      <aside className={`fixed inset-y-0 left-0 z-40 w-64 transform bg-navy p-4 transition-transform lg:static lg:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="mb-6 flex items-center justify-between">
          <Link to="/" aria-label="Ke beranda">
            <Logo light />
          </Link>
          <button className="text-white lg:hidden" onClick={() => setOpen(false)} aria-label="Tutup menu">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="mb-6 rounded-xl bg-white/10 p-3 text-sky">
          <div className="text-sm font-bold text-white">{user.full_name}</div>
          <div className="mt-0.5 flex items-center gap-1.5 text-xs">
            <span className="rounded-full bg-gold px-2 py-0.5 font-bold text-navy">{role}</span>
            <span className="truncate">{scope}</span>
          </div>
        </div>
        {nav}
        <div className="mt-6 border-t border-white/10 pt-4">
          <Link to="/" className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm text-sky/90 hover:bg-white/10">
            <Home className="h-4 w-4" /> Beranda publik
          </Link>
          <button onClick={logout} className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm text-sky/90 hover:bg-white/10">
            <LogOut className="h-4 w-4" /> Keluar
          </button>
        </div>
      </aside>
      {open && <div className="fixed inset-0 z-30 bg-ink/40 lg:hidden" onClick={() => setOpen(false)} aria-hidden />}

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-card/60 bg-white px-4 lg:hidden">
          <button onClick={() => setOpen(true)} aria-label="Buka menu" className="text-navy">
            <MenuIcon className="h-5 w-5" />
          </button>
          <Building2 className="h-4 w-4 text-royal" aria-hidden />
          <span className="truncate text-sm font-semibold text-navy">{scope}</span>
        </header>
        <main className="mx-auto max-w-6xl px-4 py-6 lg:px-8 lg:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
