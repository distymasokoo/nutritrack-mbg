import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChefHat, ClipboardCheck, Flame, MapPin, Search, Soup, Truck, Beef, School } from 'lucide-react';
import { api } from '../../lib/api';
import { useFetch } from '../../lib/useFetch';
import { AnimatedHeading, CardGrid, MotionCard } from '../../lib/motion';
import { ErrorBox, Spinner, StatusBadge } from '../../components/ui';
import { fmtNum } from '../../lib/format';
import type { Menu } from '../../lib/types';

interface Stats {
  schools: number;
  kitchens: number;
  menus: number;
  portions_distributed: number;
  portions_received: number;
  on_time: number;
  arrived: number;
}
interface SearchResult {
  schools: { school_id: string; school_name: string; school_level: string; address: string; kitchen_name: string }[];
  menus: { menu_id: string; menu_name: string; calories_kcal: number | null; protein_gram: number | null; kitchen_name: string }[];
  kitchens: { kitchen_id: string; kitchen_name: string; address: string }[];
}
interface TodayRow {
  school_name: string;
  kitchen_name: string;
  required_portion: number;
  delivery_status: string | null;
  arrival_status: string;
}

const CATEGORIES = [
  { title: 'Sekolah Terdekat', desc: 'Sekolah yang dilayani dapur MBG', icon: School, href: '#cari', tone: 'bg-sky text-navy' },
  { title: 'Menu Hari Ini', desc: 'Kalori & protein tiap menu', icon: Soup, href: '/menu-gizi', tone: 'bg-gold/20 text-amber-700' },
  { title: 'Status Pengiriman', desc: 'Pantau makanan menuju sekolah', icon: Truck, href: '#hari-ini', tone: 'bg-royal/10 text-royal' },
  { title: 'Laporan Gizi', desc: 'Porsi tersalurkan & tepat waktu', icon: ClipboardCheck, href: '/laporan', tone: 'bg-emerald-50 text-emerald-700' },
];

export default function Home() {
  const stats = useFetch<Stats>('/public/stats');
  const menus = useFetch<Menu[]>('/public/menus');
  const today = useFetch<TodayRow[]>('/public/today');

  return (
    <>
      <Hero />

      {/* Kartu kategori */}
      <section className="mx-auto -mt-10 max-w-6xl px-4">
        <CardGrid className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {CATEGORIES.map((c) => {
            const Icon = c.icon;
            const inner = (
              <MotionCard className="h-full rounded-2xl border border-card/70 bg-white p-5 shadow-sm">
                <div className={`mb-4 grid h-12 w-12 place-items-center rounded-2xl ${c.tone}`}>
                  <Icon className="h-6 w-6" aria-hidden />
                </div>
                <div className="font-bold text-navy">{c.title}</div>
                <div className="mt-1 text-sm text-slate-500">{c.desc}</div>
              </MotionCard>
            );
            return c.href.startsWith('#') ? (
              <a key={c.title} href={c.href} className="block">
                {inner}
              </a>
            ) : (
              <Link key={c.title} to={c.href} className="block">
                {inner}
              </Link>
            );
          })}
        </CardGrid>
      </section>

      {/* Menu */}
      <section className="mx-auto mt-20 max-w-6xl px-4">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-bold uppercase tracking-widest text-royal">Menu bergizi</p>
            <AnimatedHeading text="Pilihan menu dari dapur MBG" className="mt-2 text-3xl font-extrabold text-navy sm:text-4xl" />
          </div>
          <Link to="/menu-gizi" className="btn-ghost">
            Lihat semua <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        {menus.loading ? (
          <Spinner />
        ) : menus.error ? (
          <ErrorBox message={menus.error} />
        ) : (
          <CardGrid className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {(menus.data || []).slice(0, 6).map((m) => (
              <MenuCard key={m.menu_id} m={m} />
            ))}
          </CardGrid>
        )}
      </section>

      {/* Statistik */}
      <section className="mt-20 bg-sky py-16">
        <div className="mx-auto max-w-6xl px-4">
          <p className="text-sm font-bold uppercase tracking-widest text-royal">Dampak program</p>
          <AnimatedHeading text="Angka yang tercatat dari lapangan" className="mt-2 text-3xl font-extrabold text-navy sm:text-4xl" />
          {stats.error && <div className="mt-6"><ErrorBox message={stats.error} /></div>}
          <CardGrid className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatTile label="Sekolah dilayani" value={stats.data?.schools} />
            <StatTile label="Dapur aktif" value={stats.data?.kitchens} />
            <StatTile label="Porsi tersalurkan" value={stats.data?.portions_distributed} highlight />
            <StatTile
              label="Tiba tepat waktu"
              value={stats.data ? (stats.data.arrived ? Math.round((stats.data.on_time / stats.data.arrived) * 100) : 0) : undefined}
              suffix="%"
            />
          </CardGrid>
        </div>
      </section>

      {/* Status hari ini */}
      <section id="hari-ini" className="mx-auto mt-20 max-w-6xl scroll-mt-24 px-4">
        <p className="text-sm font-bold uppercase tracking-widest text-royal">Hari ini</p>
        <AnimatedHeading text="Status pengiriman ke sekolah" className="mt-2 text-3xl font-extrabold text-navy sm:text-4xl" />
        <div className="mt-8">
          {today.loading ? (
            <Spinner />
          ) : (today.data || []).length === 0 ? (
            <div className="panel text-sm text-slate-500">Belum ada jadwal pengiriman untuk hari ini.</div>
          ) : (
            <CardGrid className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {today.data!.map((t, i) => (
                <MotionCard key={i} className="panel">
                  <div className="font-bold text-navy">{t.school_name}</div>
                  <div className="text-sm text-slate-500">{t.kitchen_name} · {fmtNum(t.required_portion)} porsi</div>
                  <div className="mt-3 flex gap-2">
                    <StatusBadge status={t.delivery_status || 'Belum dijadwalkan'} />
                    <StatusBadge status={t.arrival_status} />
                  </div>
                </MotionCard>
              ))}
            </CardGrid>
          )}
        </div>
      </section>
    </>
  );
}

function Hero() {
  const [q, setQ] = useState('');
  const [res, setRes] = useState<SearchResult | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) {
      setRes(null);
      return;
    }
    const t = setTimeout(() => {
      api
        .get<SearchResult>('/public/search', { q: term })
        .then((r) => {
          setRes(r);
          setErr(null);
        })
        .catch((e) => setErr(e.message));
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  const total = res ? res.schools.length + res.menus.length + res.kitchens.length : 0;

  return (
    <section id="cari" className="bg-mbg-gradient pb-24 pt-10 text-white">
      <div className="mx-auto max-w-6xl px-4">
        {/* Search bar besar selebar halaman */}
        <div className="relative">
          <Search className="pointer-events-none absolute left-5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" aria-hidden />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Cari sekolah, menu, atau dapur…"
            aria-label="Cari sekolah, menu, atau dapur"
            className="w-full rounded-2xl border-0 bg-white py-4 pl-14 pr-5 text-base text-ink shadow-lift placeholder:text-slate-400 focus:ring-4 focus:ring-gold/60"
          />
          {res && (
            <div className="absolute left-0 right-0 top-full z-30 mt-2 max-h-96 overflow-y-auto rounded-2xl bg-white p-2 text-ink shadow-lift" data-lenis-prevent>
              {total === 0 && <div className="px-4 py-6 text-center text-sm text-slate-500">Tidak ada hasil untuk “{q}”.</div>}
              <ResultGroup title="Sekolah">
                {res.schools.map((s) => (
                  <ResultItem key={s.school_id} icon={<School className="h-4 w-4" />} title={s.school_name} sub={`${s.school_level} · ${s.address} · ${s.kitchen_name}`} />
                ))}
              </ResultGroup>
              <ResultGroup title="Menu">
                {res.menus.map((m) => (
                  <ResultItem key={m.menu_id} icon={<Soup className="h-4 w-4" />} title={m.menu_name} sub={`${fmtNum(m.calories_kcal)} kkal · ${fmtNum(m.protein_gram, 1)} g protein · ${m.kitchen_name}`} />
                ))}
              </ResultGroup>
              <ResultGroup title="Dapur">
                {res.kitchens.map((k) => (
                  <ResultItem key={k.kitchen_id} icon={<ChefHat className="h-4 w-4" />} title={k.kitchen_name} sub={k.address} />
                ))}
              </ResultGroup>
            </div>
          )}
        </div>
        {err && <p className="mt-2 text-sm text-white/90">{err}</p>}

        <div className="mx-auto mt-14 max-w-3xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-4 py-1.5 text-sm font-semibold backdrop-blur">
            <span className="h-2 w-2 rounded-full bg-gold" /> Program Makan Bergizi Gratis
          </span>
          <h1 className="mt-5 text-4xl font-extrabold leading-tight sm:text-5xl lg:text-6xl">
            Gizi anak sekolah, tersalurkan tepat waktu
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-lg text-white/85">
            Dari dapur ke ruang kelas: pantau kebutuhan porsi, produksi, pengiriman, sampai makanan dibagikan ke siswa.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link to="/menu-gizi" className="btn bg-white px-6 py-3 text-navy hover:bg-sky">
              Lihat Menu Gizi
            </Link>
            <Link to="/masuk" className="btn bg-navy px-6 py-3 text-white ring-1 ring-white/30 hover:bg-royal">
              Masuk ke Dashboard
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

function ResultGroup({ title, children }: { title: string; children: React.ReactNode[] }) {
  if (!children.length) return null;
  return (
    <div className="py-1">
      <div className="px-3 pb-1 pt-2 text-xs font-bold uppercase tracking-wide text-slate-400">{title}</div>
      {children}
    </div>
  );
}

function ResultItem({ icon, title, sub }: { icon: React.ReactNode; title: string; sub: string }) {
  return (
    <div className="flex items-start gap-3 rounded-xl px-3 py-2 hover:bg-sky">
      <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-sky text-navy">{icon}</span>
      <span className="min-w-0">
        <span className="block font-semibold text-navy">{title}</span>
        <span className="block truncate text-xs text-slate-500">{sub}</span>
      </span>
    </div>
  );
}

export function MenuCard({ m }: { m: Menu }) {
  return (
    <MotionCard className="flex h-full flex-col overflow-hidden rounded-2xl border border-card/70 bg-white">
      <div className="relative flex h-28 items-end bg-mbg-gradient p-4">
        <Soup className="absolute right-4 top-4 h-10 w-10 text-white/40" aria-hidden />
        <span className="inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-xs font-semibold text-navy">
          <MapPin className="h-3 w-3" aria-hidden /> {m.kitchen_name}
        </span>
      </div>
      <div className="flex flex-1 flex-col p-5">
        <h3 className="font-bold text-navy">{m.menu_name}</h3>
        <p className="mt-1 flex-1 text-sm text-slate-500">{m.description || 'Menu bergizi seimbang.'}</p>
        <div className="mt-4 flex gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-gold/20 px-3 py-1 text-xs font-bold text-amber-700">
            <Flame className="h-3.5 w-3.5" aria-hidden /> {fmtNum(m.calories_kcal)} kkal
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-sky px-3 py-1 text-xs font-bold text-navy">
            <Beef className="h-3.5 w-3.5" aria-hidden /> {fmtNum(m.protein_gram, 1)} g protein
          </span>
        </div>
      </div>
    </MotionCard>
  );
}

function StatTile({ label, value, suffix = '', highlight }: { label: string; value?: number; suffix?: string; highlight?: boolean }) {
  return (
    <MotionCard className={`rounded-2xl p-6 ${highlight ? 'bg-navy text-white' : 'bg-white text-navy'} border border-card/60`}>
      <div className="text-3xl font-extrabold sm:text-4xl">{value === undefined ? '…' : `${fmtNum(value)}${suffix}`}</div>
      <div className={`mt-1 text-sm ${highlight ? 'text-sky' : 'text-slate-500'}`}>{label}</div>
    </MotionCard>
  );
}
