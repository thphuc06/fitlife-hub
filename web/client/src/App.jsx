import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { RequireRole } from './routes/RequireRole.jsx';
import { LEGACY_PATHS, PATHS } from './routes/paths.js';
import { LoadingBlock } from './components/States.jsx';
import { InspectorDock } from './features/demo/InspectorDock.jsx';
import MemberLayout from './layouts/MemberLayout.jsx';
import TrainerLayout from './layouts/TrainerLayout.jsx';
import ManagementLayout from './layouts/ManagementLayout.jsx';

const LandingPage = lazy(() => import('./features/public/LandingPage.jsx'));
const AccessPage = lazy(() => import('./features/public/AccessPage.jsx'));
const NotFoundPage = lazy(() => import('./features/public/NotFoundPage.jsx'));
const TiersPage = lazy(() => import('./features/public/TiersPage.jsx'));
const GateSimulatorPage = lazy(() => import('./features/demo/GateSimulatorPage.jsx'));
const OverviewPage = lazy(() => import('./features/member/OverviewPage.jsx'));
const PackagesPage = lazy(() => import('./features/member/PackagesPage.jsx'));
const SchedulePage = lazy(() => import('./features/member/SchedulePage.jsx'));
const BookingPage = lazy(() => import('./features/member/BookingPage.jsx'));
const HistoryPage = lazy(() => import('./features/member/HistoryPage.jsx'));
const InvoicesPage = lazy(() => import('./features/member/InvoicesPage.jsx'));
const TrainerSchedulePage = lazy(() => import('./features/trainer/TrainerSchedulePage.jsx'));
const TrainerEarningsPage = lazy(() => import('./features/trainer/TrainerEarningsPage.jsx'));
const ManagementHome = lazy(() => import('./features/management/ManagementHome.jsx'));
const OperationsPage = lazy(() => import('./features/management/reports/OperationsPage.jsx'));
const RevenuePage = lazy(() => import('./features/management/reports/RevenuePage.jsx'));
const SalesPage = lazy(() => import('./features/management/reports/SalesPage.jsx'));
const MembersPage = lazy(() => import('./features/management/reports/MembersPage.jsx'));
const InventoryPage = lazy(() => import('./features/management/reports/InventoryPage.jsx'));
const PtServicePage = lazy(() => import('./features/management/reports/PtServicePage.jsx'));
const StaffPage = lazy(() => import('./features/management/reports/StaffPage.jsx'));

/** Đường dẫn của phiên bản trước: chuyển sang đường dẫn mới, giữ nguyên tham số. */
function LegacyRedirect({ to }) {
  const { search } = useLocation();
  return <Navigate to={`${to}${search}`} replace />;
}

const Fallback = () => <div className="route-fallback"><LoadingBlock label="Đang tải trang" lines={2} /></div>;

export default function App() {
  return (
    <>
      {/* Đặt trước nội dung: trên màn hình hẹp, nút Inspector là một dải ở đầu trang, không nổi đè lên nội dung. */}
      <InspectorDock />
      <Suspense fallback={<Fallback />}>
        <Routes>
          <Route path={PATHS.home} element={<LandingPage />} />
          <Route path={PATHS.access} element={<AccessPage />} />
          <Route path={PATHS.tiers} element={<TiersPage />} />
          <Route path={PATHS.gateSimulator} element={<RequireRole role={['trainer', 'manager']}><GateSimulatorPage /></RequireRole>} />
          {Object.entries(LEGACY_PATHS).map(([from, to]) => <Route key={from} path={from} element={<LegacyRedirect to={to} />} />)}

          <Route path={PATHS.member.root} element={<RequireRole role="member"><MemberLayout /></RequireRole>}>
            <Route index element={<OverviewPage />} />
            <Route path="goi-tap" element={<PackagesPage />} />
            <Route path="lich-pt" element={<SchedulePage />} />
            <Route path="lich-pt/dat-lich" element={<BookingPage />} />
            <Route path="lich-su" element={<HistoryPage />} />
            <Route path="hoa-don" element={<InvoicesPage />} />
            <Route path="*" element={<Navigate to={PATHS.member.root} replace />} />
          </Route>

          <Route path={PATHS.trainer.root} element={<RequireRole role="trainer"><TrainerLayout /></RequireRole>}>
            <Route index element={<TrainerSchedulePage />} />
            <Route path="thu-nhap" element={<TrainerEarningsPage />} />
            <Route path="*" element={<Navigate to={PATHS.trainer.root} replace />} />
          </Route>

          <Route path={PATHS.management.root} element={<RequireRole role="manager"><ManagementLayout /></RequireRole>}>
            <Route index element={<ManagementHome />} />
            <Route path="van-hanh" element={<OperationsPage />} />
            <Route path="doanh-thu" element={<RevenuePage />} />
            <Route path="ban-hang" element={<SalesPage />} />
            <Route path="hoi-vien" element={<MembersPage />} />
            <Route path="ton-kho" element={<InventoryPage />} />
            <Route path="dich-vu-pt" element={<PtServicePage />} />
            <Route path="nhan-su" element={<StaffPage />} />
            <Route path="*" element={<Navigate to={PATHS.management.root} replace />} />
          </Route>

          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </>
  );
}
