/**
 * main.tsx
 * Browser entry point. Mounts <App /> inside the app-wide providers. Order matters, because
 * each provider may use the ones outside it:
 *   QueryClientProvider  TanStack Query's cache for all server data
 *   BrowserRouter        URLs and navigation
 *   ToastProvider        pop-up notifications
 *   AuthProvider         the logged-in user (uses the router, query cache and toasts)
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import App from './App';
import { AuthProvider } from './auth/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ToastProvider } from './components/ui/Toast';
import { ApiError } from './lib/api';
import './index.css';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000, // data counts as fresh for 30s, so moving between pages doesn't refetch everything
      refetchOnWindowFocus: false,
      // Retry once for network hiccups, but never for 4xx answers (they won't change on retry).
      retry: (failureCount, error) =>
        !(error instanceof ApiError && error.status >= 400 && error.status < 500) && failureCount < 1,
    },
  },
});

const rootElement = document.getElementById('root');
if (!rootElement) throw new Error('Missing #root element in index.html');

createRoot(rootElement).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <ToastProvider>
          <AuthProvider>
            {/* Last-resort safety net (pages also have their own boundary inside AppLayout). */}
            <ErrorBoundary>
              <App />
            </ErrorBoundary>
          </AuthProvider>
        </ToastProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
