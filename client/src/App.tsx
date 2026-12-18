/**
 * App.tsx
 * The route map: which page shows for which URL.
 *   /login                 public
 *   everything else        requires login, rendered inside AppLayout (sidebar + top bar)
 *     /                    Home (dashboard); the logo links here
 *     /inventory           Inventory explorer
 *     /products/:productId Product detail
 *     /alerts              Alerts center
 *     /ai                  AI Insights
 *     /transfers           Suggested transfers between locations
 *     /purchase-orders     Draft purchase orders by supplier (Excel / CSV)
 *     /reports             Printable reports (save as PDF)
 *     /import              Upload stock from CSV / Excel (Planner, Ops Head)
 *     /notifications       Alert notifications and outbox (Planner, Ops Head)
 *     /activity            Audit trail (Planner, Ops Head)
 *     /styleguide          Design system catalogue (not in the menu)
 *
 * CODE SPLITTING: each signed-in page is loaded with React.lazy, so its code (and heavy
 * libraries like the chart library) downloads only when the page is first opened. The login
 * page and the app shell stay in the main bundle, so the first screen appears fast.
 * AppLayout shows <PageLoading/> while a page's code is downloading.
 */
import { lazy } from 'react';
import { Route, Routes } from 'react-router';
import { RequireAuth } from './auth/RequireAuth';
import { AppLayout } from './components/layout/AppLayout';
import { LoginPage } from './pages/LoginPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { LocationScopeProvider } from './state/LocationScope';

// React.lazy needs a default export; our pages use named exports, so map them.
const DashboardPage = lazy(() => import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const InventoryPage = lazy(() => import('./pages/inventory/InventoryPage').then((m) => ({ default: m.InventoryPage })));
const ProductPage = lazy(() => import('./pages/ProductPage').then((m) => ({ default: m.ProductPage })));
const AlertsPage = lazy(() => import('./pages/alerts/AlertsPage').then((m) => ({ default: m.AlertsPage })));
const AiInsightsPage = lazy(() => import('./pages/ai/AiInsightsPage').then((m) => ({ default: m.AiInsightsPage })));
const TransfersPage = lazy(() => import('./pages/transfers/TransfersPage').then((m) => ({ default: m.TransfersPage })));
const PurchaseOrdersPage = lazy(() =>
  import('./pages/purchaseOrders/PurchaseOrdersPage').then((m) => ({ default: m.PurchaseOrdersPage })),
);
const ReportsPage = lazy(() => import('./pages/reports/ReportsPage').then((m) => ({ default: m.ReportsPage })));
const ImportPage = lazy(() => import('./pages/import/ImportPage').then((m) => ({ default: m.ImportPage })));
const NotificationsPage = lazy(() =>
  import('./pages/notifications/NotificationsPage').then((m) => ({ default: m.NotificationsPage })),
);
const BackordersPage = lazy(() => import('./pages/backorders/BackordersPage').then((m) => ({ default: m.BackordersPage })));
const SyncPage = lazy(() => import('./pages/sync/SyncPage').then((m) => ({ default: m.SyncPage })));
const ActivityPage = lazy(() => import('./pages/activity/ActivityPage').then((m) => ({ default: m.ActivityPage })));
const StyleguidePage = lazy(() => import('./pages/StyleguidePage').then((m) => ({ default: m.StyleguidePage })));

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        element={
          <RequireAuth>
            <LocationScopeProvider>
              <AppLayout />
            </LocationScopeProvider>
          </RequireAuth>
        }
      >
        <Route index element={<DashboardPage />} />
        <Route path="inventory" element={<InventoryPage />} />
        <Route path="products/:productId" element={<ProductPage />} />
        <Route path="alerts" element={<AlertsPage />} />
        <Route path="ai" element={<AiInsightsPage />} />
        <Route path="transfers" element={<TransfersPage />} />
        <Route path="purchase-orders" element={<PurchaseOrdersPage />} />
        <Route path="reports" element={<ReportsPage />} />
        <Route path="import" element={<ImportPage />} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="backorders" element={<BackordersPage />} />
        <Route path="sync" element={<SyncPage />} />
        <Route path="activity" element={<ActivityPage />} />
        <Route path="styleguide" element={<StyleguidePage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
