/**
 * pages/NotFoundPage.tsx
 * Shown for any URL that doesn't match a page, with a way back.
 */
import { Compass } from 'lucide-react';
import { Link } from 'react-router';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { usePageTitle } from '../hooks/usePageTitle';

export function NotFoundPage() {
  usePageTitle('Page not found');
  return (
    <Card>
      <EmptyState
        icon={Compass}
        title="Page not found"
        description="The page you’re looking for doesn’t exist or has moved."
        action={
          <Link
            to="/"
            className="inline-flex h-10 items-center rounded-lg bg-primary px-4 text-sm font-medium text-white hover:bg-primary-800"
          >
            Go to dashboard
          </Link>
        }
      />
    </Card>
  );
}
