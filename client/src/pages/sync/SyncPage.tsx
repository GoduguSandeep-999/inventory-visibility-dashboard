/**
 * pages/sync/SyncPage.tsx
 * Data sync (Phase 2, Planner / Ops Head): is the ERP/WMS sync on, how fresh is the data, what
 * did each run load, and which source rows were refused and why.
 *   - Status tiles: source, schedule, last success (amber when stale).
 *   - "Sync now" runs one sync straight away (disabled while the sync is switched off).
 *   - Run history: newest first, with rows read / loaded / skipped (already loaded) / rejected.
 *   - Rejected rows: the reason and the row exactly as the source sent it, to fix at the source.
 */
import { AlertTriangle, CheckCircle2, ChevronDown, Clock, PlugZap, RefreshCcw, XCircle } from 'lucide-react';
import { useState } from 'react';
import { useRunSync, useSyncRejections, useSyncRuns, useSyncStatus, type SyncRejection, type SyncRun } from '../../api/sync';
import { useDataFreshness } from '../../api/status';
import { useCurrentUser } from '../../auth/AuthContext';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { EmptyState, ErrorState } from '../../components/ui/EmptyState';
import { PageHeader } from '../../components/ui/PageHeader';
import { useToast } from '../../components/ui/Toast';
import { cn } from '../../lib/cn';
import { formatDateTime, formatNumber, formatRelativeTime } from '../../lib/format';
import { canAct, errorText, RoleRestricted, StatTile } from '../reports/shared';

const SOURCE_LABEL = { off: 'Switched off', simulated: 'Simulated ERP feed', http: 'ERP over HTTPS' } as const;

const RUN_STYLE: Record<SyncRun['status'], string> = {
  Succeeded: 'bg-green-50 text-green-800 ring-green-600/20',
  Running: 'bg-primary-50 text-primary-900 ring-primary-600/20',
  Failed: 'bg-red-50 text-red-800 ring-red-600/20',
};

export function SyncPage() {
  const user = useCurrentUser();
  if (!canAct(user.role)) {
    return (
      <>
        <PageHeader title="Data sync" description="Loading stock movements from the ERP / warehouse system." />
        <RoleRestricted feature="The data sync" />
      </>
    );
  }
  return <SyncContent />;
}

function duration(run: SyncRun): string {
  if (!run.finishedAt) return '—';
  const ms = new Date(run.finishedAt).getTime() - new Date(run.startedAt).getTime();
  return ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1)} s`;
}

function RejectionRow({ item }: { item: SyncRejection }) {
  const [open, setOpen] = useState(false);
  const id = `rejection-${item.id}`;
  return (
    <li>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((v) => !v)}
        className="flex w-full flex-col gap-1 px-4 py-3 text-left hover:bg-slate-50 sm:flex-row sm:items-center sm:gap-4"
      >
        <span className="flex min-w-0 flex-1 items-start gap-3">
          <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
          <span className="min-w-0">
            <span className="block font-medium text-slate-900">{item.reason}</span>
            <span className="block truncate font-mono text-xs text-slate-500">
              {item.reference} · run #{item.runId}
            </span>
          </span>
        </span>
        <span className="flex items-center gap-3 pl-7 sm:pl-0">
          <time dateTime={item.createdAt} className="whitespace-nowrap text-xs tabular-nums text-slate-500">
            {formatDateTime(item.createdAt)}
          </time>
          <ChevronDown className={cn('h-4 w-4 text-slate-400 transition-transform', open && 'rotate-180')} aria-hidden="true" />
        </span>
      </button>
      <div id={id} hidden={!open} className="border-t border-slate-100 bg-slate-50 px-4 py-3">
        <p className="mb-1 text-xs font-medium text-slate-600">Row as the source sent it</p>
        <pre className="whitespace-pre-wrap break-all font-mono text-xs text-slate-700">{prettyJson(item.row)}</pre>
      </div>
    </li>
  );
}

function prettyJson(text: string): string {
  try {
    return JSON.stringify(JSON.parse(text), null, 2);
  } catch {
    return text;
  }
}

function SyncContent() {
  const status = useSyncStatus();
  const freshness = useDataFreshness();
  const [runsPage, setRunsPage] = useState(1);
  const [rejPage, setRejPage] = useState(1);
  const runs = useSyncRuns(runsPage);
  const rejections = useSyncRejections(rejPage);
  const runSync = useRunSync();
  const toast = useToast();
  const s = status.data;
  const stale = freshness.data?.syncStale ?? false;

  const onRun = () =>
    runSync.mutate(undefined, {
      onSuccess: (r) => {
        if (r.status === 'Failed') toast.error(`Sync failed: ${r.error ?? 'unknown error'}`);
        else
          toast.success(
            `Sync done: ${formatNumber(r.rowsApplied)} loaded, ` +
              (r.rowsSkipped > 0 ? `${formatNumber(r.rowsSkipped)} already loaded, ` : '') +
              `${formatNumber(r.rowsRejected)} rejected` +
              (r.backordersFulfilled > 0 ? `, ${formatNumber(r.backordersFulfilled)} backorders fulfilled` : ''),
          );
        setRunsPage(1);
        setRejPage(1);
      },
      onError: (error) => toast.error(errorText(error, 'Could not run the sync.')),
    });

  const columns: Column<SyncRun>[] = [
    { id: 'id', header: 'Run', cell: (r) => <span className="tabular-nums text-slate-700">#{r.id}</span> },
    {
      id: 'started',
      header: 'Started',
      cell: (r) => (
        <time dateTime={r.startedAt} className="whitespace-nowrap">
          {formatDateTime(r.startedAt)}
        </time>
      ),
    },
    {
      id: 'status',
      header: 'Result',
      cell: (r) => (
        <div>
          <span className={cn('inline-flex rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset', RUN_STYLE[r.status])}>
            {r.status}
          </span>
          {r.error && <p className="mt-1 max-w-xs text-xs text-red-700">{r.error}</p>}
        </div>
      ),
    },
    { id: 'read', header: 'Read', align: 'right', hideBelow: 'md', cell: (r) => <span className="tabular-nums">{formatNumber(r.rowsRead)}</span> },
    { id: 'loaded', header: 'Loaded', align: 'right', cell: (r) => <span className="tabular-nums">{formatNumber(r.rowsApplied)}</span> },
    {
      id: 'skipped',
      header: 'Already loaded',
      align: 'right',
      hideBelow: 'lg',
      cell: (r) => <span className="tabular-nums text-slate-600">{formatNumber(r.rowsSkipped)}</span>,
    },
    {
      id: 'rejected',
      header: 'Rejected',
      align: 'right',
      cell: (r) => (
        <span className={cn('tabular-nums', r.rowsRejected > 0 && 'font-medium text-red-700')}>{formatNumber(r.rowsRejected)}</span>
      ),
    },
    { id: 'took', header: 'Took', align: 'right', hideBelow: 'md', cell: (r) => <span className="tabular-nums text-slate-600">{duration(r)}</span> },
  ];

  return (
    <>
      <PageHeader
        title="Data sync"
        description="Stock movements loaded from the ERP / warehouse system on a schedule. Every run is logged; bad rows are kept here for review."
        actions={
          <Button
            icon={RefreshCcw}
            loading={runSync.isPending}
            disabled={!s?.enabled || s.running}
            onClick={onRun}
            title={s && !s.enabled ? 'The sync is switched off (SYNC_SOURCE=off)' : undefined}
          >
            Sync now
          </Button>
        }
      />

      <section aria-label="Sync status" className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatTile
          label="Source"
          loading={status.isPending}
          value={
            <span className="inline-flex items-center gap-2">
              <PlugZap className={cn('h-5 w-5', s?.enabled ? 'text-green-600' : 'text-slate-400')} aria-hidden="true" />
              {s ? SOURCE_LABEL[s.source] : '—'}
            </span>
          }
          hint={s?.enabled ? `Runs every ${s.intervalMinutes} min` : 'Set SYNC_SOURCE in server/.env (or .env with Docker) to switch it on'}
        />
        <StatTile
          label="Last successful sync"
          loading={status.isPending}
          value={
            <span className={cn('inline-flex items-center gap-2', stale && 'text-amber-800')}>
              {stale ? (
                <AlertTriangle className="h-5 w-5 text-amber-600" aria-hidden="true" />
              ) : (
                <CheckCircle2 className={cn('h-5 w-5', s?.lastSuccessAt ? 'text-green-600' : 'text-slate-400')} aria-hidden="true" />
              )}
              {s?.lastSuccessAt ? formatRelativeTime(s.lastSuccessAt) : 'Never'}
            </span>
          }
          hint={s?.lastSuccessAt ? formatDateTime(s.lastSuccessAt) : undefined}
        />
        <StatTile
          label="Stale-data warning after"
          loading={status.isPending}
          value={
            <span className="inline-flex items-center gap-2">
              <Clock className="h-5 w-5 text-slate-400" aria-hidden="true" />
              {s ? `${s.staleAfterMinutes} min` : '—'}
            </span>
          }
          hint="Every page shows a banner when the last success is older"
        />
      </section>

      {status.isError && (
        <Card className="mt-4">
          <ErrorState compact message={errorText(status.error)} onRetry={() => void status.refetch()} />
        </Card>
      )}

      <details className="mt-4 rounded-card border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600 shadow-card">
        <summary className="cursor-pointer select-none font-medium text-slate-900">How to connect the ERP / WMS</summary>
        <p className="mt-2">
          Set these in <code className="rounded bg-slate-100 px-1">server/.env</code> and restart the server. With Docker, set them in the{' '}
          <code className="rounded bg-slate-100 px-1">.env</code> file next to <code className="rounded bg-slate-100 px-1">docker-compose.yml</code> and run{' '}
          <code className="rounded bg-slate-100 px-1">docker compose up -d</code>:
        </p>
        <dl className="mt-2 space-y-1.5">
          {[
            ['SYNC_SOURCE', 'off (default), simulated (a demo feed) or http (your ERP)'],
            ['ERP_URL', 'For http: the endpoint, called as ERP_URL?since=<cursor>'],
            ['ERP_API_KEY', 'Optional bearer token for the ERP endpoint'],
            ['SYNC_INTERVAL_MINUTES', 'How often to sync (default 15)'],
            ['SYNC_STALE_AFTER_MINUTES', 'When to warn that data is old (default 30)'],
          ].map(([name, help]) => (
            <div key={name} className="flex flex-col sm:flex-row sm:gap-2">
              <dt>
                <code className="rounded bg-slate-100 px-1 font-mono text-xs text-slate-900">{name}</code>
              </dt>
              <dd>{help}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-2">
          Each row needs <code className="rounded bg-slate-100 px-1">reference</code>, <code className="rounded bg-slate-100 px-1">sku</code>,{' '}
          <code className="rounded bg-slate-100 px-1">location</code>, <code className="rounded bg-slate-100 px-1">type</code>,{' '}
          <code className="rounded bg-slate-100 px-1">quantity</code> (signed) and <code className="rounded bg-slate-100 px-1">timestamp</code>. See the
          runbook for the full format.
        </p>
      </details>

      <section aria-labelledby="runs-heading" className="mt-8">
        <h2 id="runs-heading" className="mb-3 text-section text-slate-900">
          Run history {runs.data && <span className="text-sm font-normal tabular-nums text-slate-500">({formatNumber(runs.data.total)})</span>}
        </h2>
        <DataTable
          caption="Sync runs, newest first"
          columns={columns}
          rows={runs.data?.runs ?? []}
          getRowId={(r) => r.id}
          loading={runs.isPending}
          skeletonRows={4}
          error={runs.isError ? <ErrorState message={errorText(runs.error)} onRetry={() => void runs.refetch()} /> : undefined}
          empty={
            <EmptyState
              icon={RefreshCcw}
              title="No sync has run yet"
              description={s?.enabled ? 'The first run starts with the server.' : 'The sync is switched off. Runs appear here once it is on.'}
            />
          }
          pagination={
            runs.data && runs.data.totalPages > 1
              ? { ...runs.data, onPageChange: setRunsPage }
              : undefined
          }
        />
      </section>

      <section aria-labelledby="rejections-heading" className="mt-8">
        <h2 id="rejections-heading" className="mb-3 text-section text-slate-900">
          Rejected rows{' '}
          {rejections.data && <span className="text-sm font-normal tabular-nums text-slate-500">({formatNumber(rejections.data.total)})</span>}
        </h2>
        <Card className="overflow-hidden">
          {rejections.isPending ? (
            <p className="p-4 text-sm text-slate-500">Loading…</p>
          ) : rejections.isError ? (
            <ErrorState message={errorText(rejections.error)} onRetry={() => void rejections.refetch()} />
          ) : !rejections.data || rejections.data.rejections.length === 0 ? (
            <EmptyState icon={CheckCircle2} title="No rejected rows" description="Every row the source sent passed the checks." />
          ) : (
            <>
              <ul className="divide-y divide-slate-100" aria-label="Rejected rows">
                {rejections.data.rejections.map((r) => (
                  <RejectionRow key={r.id} item={r} />
                ))}
              </ul>
              {rejections.data.totalPages > 1 && (
                <nav aria-label="Rejected rows pages" className="flex items-center justify-between gap-2 border-t border-slate-200 px-4 py-3 text-sm text-slate-600">
                  <Button variant="secondary" size="sm" disabled={rejPage <= 1} onClick={() => setRejPage(rejPage - 1)}>
                    Previous
                  </Button>
                  <span className="tabular-nums" aria-live="polite">
                    Page {rejections.data.page} of {rejections.data.totalPages}
                  </span>
                  <Button variant="secondary" size="sm" disabled={rejPage >= rejections.data.totalPages} onClick={() => setRejPage(rejPage + 1)}>
                    Next
                  </Button>
                </nav>
              )}
            </>
          )}
        </Card>
      </section>
    </>
  );
}
