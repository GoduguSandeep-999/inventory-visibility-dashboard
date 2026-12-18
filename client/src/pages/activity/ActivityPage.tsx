/**
 * pages/activity/ActivityPage.tsx
 * The activity log (audit trail): who did what, and when. Planner / Ops Head only.
 * Every sign-in, alert acknowledgement / resolution, stock transfer, stock import, export and
 * notification send is recorded by the server. Newest first, 25 per page, filter by action.
 */
import { History } from 'lucide-react';
import { useState } from 'react';
import { useAuditLog, type AuditEntry } from '../../api/audit';
import { ROLE_LABELS, useCurrentUser } from '../../auth/AuthContext';
import { Card } from '../../components/ui/Card';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { EmptyState, ErrorState } from '../../components/ui/EmptyState';
import { SelectField } from '../../components/ui/Fields';
import { PageHeader } from '../../components/ui/PageHeader';
import { formatDateTime, formatNumber } from '../../lib/format';
import type { Role } from '../../lib/types';
import { canAct, errorText, RoleRestricted } from '../reports/shared';

/** Readable labels for the server's action codes (see server AUDIT_ACTIONS). */
export const ACTION_LABELS: Record<string, string> = {
  'auth.login': 'Signed in',
  'alert.acknowledge': 'Acknowledged alert',
  'alert.resolve': 'Resolved alert',
  'transfer.create': 'Transferred stock',
  'purchaseOrder.export': 'Exported purchase order',
  'import.stock': 'Imported stock',
  'export.inventory': 'Exported inventory',
  'notification.send': 'Sent notification',
  'sync.run': 'Ran data sync',
  'backorder.fulfil': 'Fulfilled backorder',
  'inventory.applyForecast': 'Applied forecast levels',
};

/** "transfer.create" -> "Transferred stock"; unknown codes become "Some thing". */
export function actionLabel(action: string): string {
  const known = ACTION_LABELS[action];
  if (known) return known;
  const words = action.replace(/[._]/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function roleLabel(role: string): string {
  return role in ROLE_LABELS ? ROLE_LABELS[role as Role] : role;
}

const COLUMNS: Column<AuditEntry>[] = [
  {
    id: 'at',
    header: 'Time',
    cell: (e) => (
      <time dateTime={e.at} className="whitespace-nowrap tabular-nums">
        {formatDateTime(e.at)}
      </time>
    ),
  },
  {
    id: 'user',
    header: 'User',
    cell: (e) => (
      <div className="min-w-[7rem]">
        <p className="font-medium text-slate-900">{e.userName}</p>
        <p className="text-xs text-slate-500 md:hidden">{roleLabel(e.role)}</p>
      </div>
    ),
  },
  { id: 'role', header: 'Role', hideBelow: 'md', cell: (e) => <span className="whitespace-nowrap">{roleLabel(e.role)}</span> },
  {
    id: 'action',
    header: 'Action',
    cell: (e) => (
      <span className="inline-flex whitespace-nowrap rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
        {actionLabel(e.action)}
      </span>
    ),
  },
  { id: 'summary', header: 'Details', hideBelow: 'sm', cell: (e) => <p className="min-w-[14rem] text-slate-700">{e.summary}</p> },
];

export function ActivityPage() {
  const user = useCurrentUser();
  if (!canAct(user.role)) {
    return (
      <>
        <PageHeader title="Activity log" description="Who did what, and when." />
        <RoleRestricted feature="The activity log" />
      </>
    );
  }
  return <ActivityContent />;
}

function ActivityContent() {
  const [action, setAction] = useState('');
  const [page, setPage] = useState(1);
  const log = useAuditLog({ action: action || undefined, page });
  const data = log.data;

  return (
    <>
      <PageHeader title="Activity log" description="Who did what, and when: sign-ins, alert actions, transfers, imports, exports and notifications." />

      <Card className="mb-4 p-4">
        <SelectField
          label="Action"
          value={action}
          onChange={(e) => {
            setAction(e.target.value);
            setPage(1);
          }}
          containerClassName="w-full sm:w-72"
        >
          <option value="">All actions</option>
          {Object.entries(ACTION_LABELS).map(([code, label]) => (
            <option key={code} value={code}>
              {label}
            </option>
          ))}
        </SelectField>
      </Card>

      <p className="mb-3 text-sm text-slate-600" aria-live="polite">
        {data ? `${formatNumber(data.total)} ${data.total === 1 ? 'entry' : 'entries'}, newest first` : log.isPending ? 'Loading activity…' : ''}
      </p>

      <DataTable
        caption="Activity log"
        columns={COLUMNS}
        rows={data?.items ?? []}
        getRowId={(e) => e.id}
        loading={log.isPending}
        skeletonRows={8}
        error={log.isError ? <ErrorState message={errorText(log.error)} onRetry={() => void log.refetch()} /> : undefined}
        empty={
          <EmptyState
            icon={History}
            title={action ? 'No activity of this kind yet' : 'No activity yet'}
            description={action ? 'Try “All actions”.' : 'Actions people take in the app will appear here.'}
          />
        }
        pagination={
          data
            ? { page: data.page, pageSize: data.pageSize, total: data.total, totalPages: data.totalPages, onPageChange: setPage }
            : undefined
        }
      />
    </>
  );
}
