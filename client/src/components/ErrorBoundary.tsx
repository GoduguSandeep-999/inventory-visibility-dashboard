/**
 * components/ErrorBoundary.tsx
 * If a page crashes while rendering (a bug, or a page's code failing to download after a new
 * deployment), React would otherwise unmount everything and leave a blank white screen.
 * This boundary catches the error and shows a friendly message with "Reload" and "Go to dashboard",
 * while the sidebar and top bar keep working.
 *
 * Error boundaries must be class components: React only offers this as a class lifecycle.
 * AppLayout gives it `key={pathname}`, so navigating to another page clears the error.
 */
import { AlertTriangle } from 'lucide-react';
import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Button } from './ui/Button';
import { Card } from './ui/Card';
import { EmptyState } from './ui/EmptyState';

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    // In production this is where you'd report to an error-tracking service.
    console.error('[ui] Page crashed:', error, info.componentStack);
  }

  render(): ReactNode {
    if (!this.state.error) return this.props.children;

    // A failed lazy import usually means a new version was deployed: a reload fixes it.
    const isChunkError = /Failed to fetch dynamically imported module|Loading chunk|Importing a module script failed/i.test(
      this.state.error.message,
    );

    return (
      <Card role="alert">
        <EmptyState
          icon={AlertTriangle}
          title={isChunkError ? 'A new version is available' : 'This page ran into a problem'}
          description={
            isChunkError
              ? 'Part of the app couldn’t be loaded, probably because it was just updated. Reloading will fix it.'
              : 'Something unexpected went wrong while showing this page. Reloading usually helps. The rest of the app still works.'
          }
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button onClick={() => window.location.reload()}>Reload page</Button>
              <Button variant="secondary" onClick={() => window.location.assign('/')}>
                Go to dashboard
              </Button>
            </div>
          }
        />
      </Card>
    );
  }
}
