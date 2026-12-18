/**
 * components/layout/StaleDataBanner.tsx
 * Phase 2: an amber banner on every page when the ERP/WMS data sync is switched on but hasn't
 * succeeded for longer than the server's limit (30 minutes by default), so nobody acts on old
 * numbers without knowing. Hidden while the sync is off (the demo default) or up to date.
 * Planners and the Ops Head get a link to the Data sync page to see what went wrong.
 */
import { AlertTriangle } from 'lucide-react';
import { Link } from 'react-router';
import { useDataFreshness } from '../../api/status';
import { useCurrentUser } from '../../auth/AuthContext';
import { formatDateTime } from '../../lib/format';

function minutesText(minutes: number): string {
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `${hours} h ${minutes % 60} min ago`;
  return `${Math.floor(hours / 24)} days ago`;
}

export function StaleDataBanner() {
  const { data } = useDataFreshness();
  const user = useCurrentUser();
  if (!data?.syncEnabled || !data.syncStale) return null;
  const mayManage = user.role === 'Planner' || user.role === 'OpsHead';

  return (
    <div
      role="status"
      className="mb-6 flex flex-col gap-2 rounded-card border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between"
    >
      <p className="flex items-start gap-2">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
        <span>
          {data.lastSyncAt && data.minutesSinceSync !== null ? (
            <>
              <strong className="font-semibold">Data last synced {formatDateTime(data.lastSyncAt)}</strong> (
              {minutesText(data.minutesSinceSync)}). Numbers may be out of date.
            </>
          ) : (
            <>
              <strong className="font-semibold">The data sync hasn’t completed yet.</strong> Numbers may be out of date.
            </>
          )}
        </span>
      </p>
      {mayManage && (
        <Link to="/sync" className="shrink-0 rounded font-medium text-amber-900 underline hover:text-amber-950">
          Check the data sync
        </Link>
      )}
    </div>
  );
}
