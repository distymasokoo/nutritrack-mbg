import { ResourcePage } from '../../components/ResourcePage';
import { fmtNum } from '../../lib/format';
import type { Ingredient, Menu } from '../../lib/types';

export function KitchenMenus() {
  return (
    <ResourcePage<Menu & { is_active: boolean }>
      title="Menu"
      subtitle="Menu milik dapurmu. Menu nonaktif tidak tampil di halaman publik dan tidak bisa dipilih untuk produksi baru."
      endpoint="/menus"
      idKey="menu_id"
      canCreate
      canEdit
      canToggle
      searchKeys={['menu_name', 'description']}
      columns={[
        { label: 'ID', render: (m) => <span className="font-mono text-xs">{m.menu_id}</span> },
        {
          label: 'Menu',
          render: (m) => (
            <div>
              <div className="font-semibold text-navy">{m.menu_name}</div>
              <div className="text-xs text-slate-500">{m.description}</div>
            </div>
          ),
        },
        { label: 'Kalori', render: (m) => `${fmtNum(m.calories_kcal)} kkal`, className: 'whitespace-nowrap' },
        { label: 'Protein', render: (m) => `${fmtNum(m.protein_gram, 1)} g`, className: 'whitespace-nowrap' },
      ]}
      fields={[
        { name: 'menu_name', label: 'Nama menu', required: true, full: true },
        { name: 'description', label: 'Deskripsi / komponen', type: 'textarea' },
        { name: 'calories_kcal', label: 'Kalori (kkal)', type: 'number', step: '0.01' },
        { name: 'protein_gram', label: 'Protein (gram)', type: 'number', step: '0.01' },
      ]}
    />
  );
}

export function KitchenIngredients() {
  return (
    <ResourcePage<Ingredient>
      title="Bahan"
      subtitle="Bahan baku dapurmu, dipakai saat mencatat detail produksi."
      endpoint="/ingredients"
      idKey="ingredient_id"
      canCreate
      canEdit
      canToggle
      searchKeys={['ingredient_name', 'unit']}
      columns={[
        { label: 'ID', render: (i) => <span className="font-mono text-xs">{i.ingredient_id}</span> },
        { label: 'Nama bahan', render: (i) => <span className="font-semibold text-navy">{i.ingredient_name}</span> },
        { label: 'Satuan', render: (i) => i.unit },
      ]}
      fields={[
        { name: 'ingredient_name', label: 'Nama bahan', required: true },
        {
          name: 'unit',
          label: 'Satuan',
          type: 'select',
          required: true,
          options: ['kg', 'gram', 'liter', 'ml', 'pcs', 'ikat'].map((u) => ({ value: u, label: u })),
        },
      ]}
    />
  );
}
