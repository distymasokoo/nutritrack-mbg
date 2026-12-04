import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { LayoutDashboard, LogIn, Menu as MenuIcon, X } from 'lucide-react';
import { Logo } from './Logo';
import { SmoothScroll } from '../lib/motion';
import { ROLE_HOME, useAuth } from '../lib/auth';

const NAV = [
  { to: '/', label: 'Beranda', end: true },
  { to: '/menu-gizi', label: 'Menu Gizi' },
  { to: '/laporan', label: 'Laporan' },
];

export function PublicLayout() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const linkCls = ({ isActive }: { isActive: boolean }) =>
    `rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${isActive ? 'text-navy bg-sky' : 'text-slate-600 hover:text-royal'}`;

  return (
    <SmoothScroll>
      <header className="sticky top-0 z-40 border-b border-card/60 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
          <Link to="/" aria-label="NutriTrack beranda">
            <Logo />
          </Link>
          <nav className="hidden items-center gap-1 md:flex" aria-label="Navigasi utama">
            {NAV.map((n) => (
              <NavLink key={n.to} to={n.to} end={n.end} className={linkCls}>
                {n.label}
              </NavLink>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            {user ? (
              <Link to={ROLE_HOME[user.user_role]} className="btn-primary">
                <LayoutDashboard className="h-4 w-4" /> Dashboard
              </Link>
            ) : (
              <Link to="/masuk" className="btn-primary">
                <LogIn className="h-4 w-4" /> Masuk
              </Link>
            )}
            <button className="rounded-lg p-2 text-navy md:hidden" onClick={() => setOpen((v) => !v)} aria-label="Buka menu">
              {open ? <X className="h-5 w-5" /> : <MenuIcon className="h-5 w-5" />}
            </button>
          </div>
        </div>
        {open && (
          <nav className="border-t border-card/60 px-4 py-2 md:hidden" aria-label="Navigasi seluler">
            {NAV.map((n) => (
              <NavLink key={n.to} to={n.to} end={n.end} className={(s) => `block ${linkCls(s)}`} onClick={() => setOpen(false)}>
                {n.label}
              </NavLink>
            ))}
          </nav>
        )}
      </header>

      <main>
        <Outlet />
      </main>

      <footer className="mt-16 bg-navy text-sky">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-10 sm:flex-row sm:items-center sm:justify-between">
          <Logo light />
          <p className="text-sm text-sky/80">Sistem manajemen distribusi Makan Bergizi Gratis untuk sekolah.</p>
        </div>
      </footer>
    </SmoothScroll>
  );
}
