import { Link, Route, Routes } from 'react-router-dom';
import { PublicLayout } from './components/PublicLayout';
import { DashboardLayout } from './components/DashboardLayout';
import Home from './pages/public/Home';
import MenuGizi from './pages/public/MenuGizi';
import PublicReport from './pages/public/PublicReport';
import Login from './pages/public/Login';
import { SummaryDashboard } from './pages/shared/SummaryDashboard';
import { ReportPage } from './pages/shared/ReportPage';
import { AdminKitchens, AdminSchools, AdminUsers } from './pages/admin/AdminMaster';
import AdminTransactions from './pages/admin/AdminTransactions';
import { KitchenIngredients, KitchenMenus } from './pages/kitchen/KitchenMaster';
import KitchenRequirements from './pages/kitchen/KitchenRequirements';
import KitchenProductions from './pages/kitchen/KitchenProductions';
import KitchenDeliveries from './pages/kitchen/KitchenDeliveries';
import OfficerDeliveries from './pages/officer/OfficerDeliveries';
import { SchoolDeliveryHistory, SchoolDistributions, SchoolReceipts, SchoolRequirements, SchoolStudents } from './pages/school/SchoolPages';
import { useAuth } from './lib/auth';

function NotFound() {
  return (
    <div className="mx-auto max-w-lg px-4 py-24 text-center">
      <h1 className="text-3xl font-extrabold text-navy">Halaman tidak ditemukan</h1>
      <Link to="/" className="btn-primary mt-6">Kembali ke beranda</Link>
    </div>
  );
}

function ScopedDashboard() {
  const { user } = useAuth();
  const title = user?.user_role === 'Kitchen' ? `Dashboard ${user.kitchen_name ?? 'Dapur'}` : `Dashboard ${user?.school_name ?? 'Sekolah'}`;
  return <SummaryDashboard title={title} />;
}

export default function App() {
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route index element={<Home />} />
        <Route path="menu-gizi" element={<MenuGizi />} />
        <Route path="laporan" element={<PublicReport />} />
        <Route path="masuk" element={<Login />} />
        <Route path="*" element={<NotFound />} />
      </Route>

      <Route path="admin" element={<DashboardLayout role="Admin" />}>
        <Route index element={<SummaryDashboard title="Dashboard Global" subtitle="Seluruh dapur dan sekolah, dari vw_distribution_report." />} />
        <Route path="dapur" element={<AdminKitchens />} />
        <Route path="sekolah" element={<AdminSchools />} />
        <Route path="user" element={<AdminUsers />} />
        <Route path="transaksi" element={<AdminTransactions />} />
        <Route path="laporan" element={<ReportPage />} />
      </Route>

      <Route path="dapur" element={<DashboardLayout role="Kitchen" />}>
        <Route index element={<ScopedDashboard />} />
        <Route path="kebutuhan" element={<KitchenRequirements />} />
        <Route path="produksi" element={<KitchenProductions />} />
        <Route path="pengiriman" element={<KitchenDeliveries />} />
        <Route path="menu" element={<KitchenMenus />} />
        <Route path="bahan" element={<KitchenIngredients />} />
        <Route path="laporan" element={<ReportPage />} />
      </Route>

      <Route path="petugas" element={<DashboardLayout role="Officer" />}>
        <Route index element={<OfficerDeliveries />} />
      </Route>

      <Route path="sekolah" element={<DashboardLayout role="School" />}>
        <Route index element={<ScopedDashboard />} />
        <Route path="kebutuhan" element={<SchoolRequirements />} />
        <Route path="penerimaan" element={<SchoolReceipts />} />
        <Route path="distribusi" element={<SchoolDistributions />} />
        <Route path="riwayat" element={<SchoolDeliveryHistory />} />
        <Route path="siswa" element={<SchoolStudents />} />
        <Route path="laporan" element={<ReportPage />} />
      </Route>
    </Routes>
  );
}
