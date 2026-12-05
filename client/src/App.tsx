/**
 * App.tsx
 * The route map: which page shows for which URL.
 *   /login                 public
 *   everything else        requires login, rendered inside AppLayout (sidebar + top bar)
 *     /                    Dashboard
 *     /inventory           Inventory explorer
 *     /products/:productId Product detail
 *     /alerts              Alerts center
 *     /ai                  AI Insights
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
        <Route path="styleguide" element={<StyleguidePage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
