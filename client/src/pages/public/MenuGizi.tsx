import { useMemo, useState } from 'react';
import { useFetch } from '../../lib/useFetch';
import { AnimatedHeading, CardGrid } from '../../lib/motion';
import { Empty, ErrorBox, Spinner } from '../../components/ui';
import { MenuCard } from './Home';
import type { Menu } from '../../lib/types';

export default function MenuGizi() {
  const { data, error, loading } = useFetch<Menu[]>('/public/menus');
  const [kitchen, setKitchen] = useState('');
  const [sort, setSort] = useState<'name' | 'kcal' | 'protein'>('name');

  const kitchens = useMemo(() => Array.from(new Set((data || []).map((m) => m.kitchen_name))), [data]);
  const list = useMemo(() => {
    const rows = (data || []).filter((m) => !kitchen || m.kitchen_name === kitchen);
    return [...rows].sort((a, b) =>
      sort === 'kcal'
        ? (b.calories_kcal || 0) - (a.calories_kcal || 0)
        : sort === 'protein'
          ? (b.protein_gram || 0) - (a.protein_gram || 0)
          : a.menu_name.localeCompare(b.menu_name),
    );
  }, [data, kitchen, sort]);

  return (
    <>
      <section className="bg-mbg-gradient py-14 text-white">
        <div className="mx-auto max-w-6xl px-4">
          <h1 className="text-4xl font-extrabold">Menu Gizi</h1>
          <p className="mt-2 max-w-2xl text-white/85">Daftar menu aktif dari setiap dapur MBG, lengkap dengan kalori dan protein per porsi.</p>
        </div>
      </section>
      <section className="mx-auto max-w-6xl px-4 py-10">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <AnimatedHeading text="Semua menu aktif" className="text-3xl font-extrabold text-navy" />
          <div className="flex flex-wrap gap-3">
            <select className="input w-auto" value={kitchen} onChange={(e) => setKitchen(e.target.value)} aria-label="Filter dapur">
              <option value="">Semua dapur</option>
              {kitchens.map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
            <select className="input w-auto" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} aria-label="Urutkan">
              <option value="name">Urut nama</option>
              <option value="kcal">Kalori tertinggi</option>
              <option value="protein">Protein tertinggi</option>
            </select>
          </div>
        </div>
        {loading ? (
          <Spinner />
        ) : error ? (
          <ErrorBox message={error} />
        ) : list.length === 0 ? (
          <Empty text="Belum ada menu aktif." />
        ) : (
          <CardGrid className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((m) => (
              <MenuCard key={m.menu_id} m={m} />
            ))}
          </CardGrid>
        )}
      </section>
    </>
  );
}
