/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import { Suspense, lazy, type ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from '@/lib/auth';
import { AppShell } from '@/components/AppShell';
import { PageSkeleton } from '@/components/PageSkeleton';

const Landing = lazy(() => import('@/pages/Landing'));
const Docs = lazy(() => import('@/pages/Docs'));
const Guides = lazy(() => import('@/pages/Guides'));
const Legal = lazy(() => import('@/pages/Legal'));
const NotFound = lazy(() => import('@/pages/NotFound'));
const ReceiptPage = lazy(() => import('@/pages/Receipt'));
const AuthPages = lazy(() => import('@/pages/Auth'));
const LivePage = lazy(() => import('@/pages/app/Live'));
const ApprovalsPage = lazy(() => import('@/pages/app/Approvals'));
const AgentsPage = lazy(() => import('@/pages/app/Agents'));
const MandatesPage = lazy(() => import('@/pages/app/Mandates'));
const DecisionsPage = lazy(() => import('@/pages/app/Decisions'));
const WalletsPage = lazy(() => import('@/pages/app/Wallets'));
const LedgerPage = lazy(() => import('@/pages/app/Ledger'));
const MerchantsPage = lazy(() => import('@/pages/app/Merchants'));
const AnomaliesPage = lazy(() => import('@/pages/app/Anomalies'));
const PlaygroundPage = lazy(() => import('@/pages/app/Playground'));
const ReportsPage = lazy(() => import('@/pages/app/Reports'));
const ActivityPage = lazy(() => import('@/pages/app/Activity'));
const DesignSystemPage = lazy(() => import('@/pages/app/DesignSystem'));
const AboutPage = lazy(() => import('@/pages/app/About'));
const SettingsPage = lazy(() => import('@/pages/app/Settings'));
const AdminPage = lazy(() => import('@/pages/app/Admin'));

function RequireAuth({ children }: { children: ReactNode }) {
  const { me, loading } = useAuth();
  const location = useLocation();
  if (loading) return <PageSkeleton />;
  if (!me) return <Navigate to={`/login?next=${encodeURIComponent(location.pathname)}`} replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/docs" element={<Docs />} />
        <Route path="/guides" element={<Guides />} />
        <Route path="/privacy" element={<Legal kind="privacy" />} />
        <Route path="/terms" element={<Legal kind="terms" />} />
        <Route path="/receipt/:token" element={<ReceiptPage />} />
        <Route path="/login" element={<AuthPages kind="login" />} />
        <Route path="/signup" element={<AuthPages kind="signup" />} />
        <Route path="/forgot-password" element={<AuthPages kind="forgot" />} />
        <Route path="/reset-password/:token" element={<AuthPages kind="reset" />} />
        <Route path="/invite/:token" element={<AuthPages kind="invite" />} />
        <Route path="/404" element={<NotFound />} />
        <Route
          path="/app"
          element={
            <RequireAuth>
              <AppShell />
            </RequireAuth>
          }
        >
          <Route index element={<LivePage />} />
          <Route path="approvals" element={<ApprovalsPage />} />
          <Route path="agents" element={<AgentsPage />} />
          <Route path="agents/:id" element={<AgentsPage detail />} />
          <Route path="mandates" element={<MandatesPage />} />
          <Route path="mandates/new" element={<MandatesPage editor />} />
          <Route path="mandates/:id" element={<MandatesPage detail />} />
          <Route path="decisions" element={<DecisionsPage />} />
          <Route path="decisions/:id" element={<DecisionsPage detail />} />
          <Route path="wallets" element={<WalletsPage />} />
          <Route path="ledger" element={<LedgerPage />} />
          <Route path="merchants" element={<MerchantsPage />} />
          <Route path="anomalies" element={<AnomaliesPage kind="anomalies" />} />
          <Route path="incidents" element={<AnomaliesPage kind="incidents" />} />
          <Route path="playground" element={<PlaygroundPage />} />
          <Route path="reports" element={<ReportsPage />} />
          <Route path="activity" element={<ActivityPage />} />
          <Route path="design-system" element={<DesignSystemPage />} />
          <Route path="about" element={<AboutPage />} />
          <Route path="settings/:section" element={<SettingsPage />} />
        </Route>
        <Route
          path="/admin/*"
          element={
            <RequireAuth>
              <AppShell />
            </RequireAuth>
          }
        >
          <Route path="*" element={<AdminPage />} />
        </Route>
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  );
}
