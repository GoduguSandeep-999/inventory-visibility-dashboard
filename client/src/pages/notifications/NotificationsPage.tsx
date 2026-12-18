/**
 * pages/notifications/NotificationsPage.tsx
 * Alert notifications (Planner / Ops Head).
 *   - Channels: whether email and the chat webhook are set up, who gets emails, and the
 *     minimum severity that triggers a message. With nothing set up, messages are kept in the
 *     in-app Outbox (status "Logged") so nothing is lost.
 *   - How to set up: the server/.env variables to fill in.
 *   - "Send test notification" sends one message on every configured channel (or the Outbox).
 *   - History: every message attempt, newest first, 20 per page; open a row to read the body.
 */
import { BellRing, CheckCircle2, ChevronDown, Mail, MessageSquare, Send, XCircle } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useNotifications, useNotificationSettings, useSendTestNotification, type NotificationItem } from '../../api/notifications';
import { useCurrentUser } from '../../auth/AuthContext';
import { SEVERITY_META } from '../../components/ui/AlertBadges';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState, ErrorState } from '../../components/ui/EmptyState';
import { PageHeader } from '../../components/ui/PageHeader';
import { Skeleton } from '../../components/ui/Skeleton';
import { useToast } from '../../components/ui/Toast';
import { cn } from '../../lib/cn';
import { formatDateTime, formatNumber } from '../../lib/format';
import { canAct, errorText, RoleRestricted } from '../reports/shared';

const STATUS_STYLE: Record<NotificationItem['status'], string> = {
  Sent: 'bg-green-50 text-green-800 ring-green-600/20',
  Logged: 'bg-slate-100 text-slate-700 ring-slate-500/20',
  Failed: 'bg-red-50 text-red-800 ring-red-600/20',
};

const CHANNEL_ICON = { Email: Mail, Webhook: MessageSquare, Outbox: BellRing } as const;

function ChannelStatus({ title, configured, children }: { title: string; configured: boolean; children?: ReactNode }) {
  const Icon = configured ? CheckCircle2 : XCircle;
  return (
    <Card className="p-4">
      <p className="text-sm font-medium text-slate-900">{title}</p>
      <p className={cn('mt-1 inline-flex items-center gap-1.5 text-sm font-medium', configured ? 'text-green-700' : 'text-slate-600')}>
        <Icon className="h-4 w-4" aria-hidden="true" />
        {configured ? 'Configured' : 'Not configured'}
      </p>
      {children && <div className="mt-2 text-sm text-slate-600">{children}</div>}
    </Card>
  );
}

function HistoryRow({ item }: { item: NotificationItem }) {
  const [open, setOpen] = useState(false);
  const Icon = CHANNEL_ICON[item.channel];
  const bodyId = `notification-body-${item.id}`;
  return (
    <li>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={bodyId}
        onClick={() => setOpen((v) => !v)}
        className="flex w-full flex-col gap-1 px-4 py-3 text-left hover:bg-slate-50 sm:flex-row sm:items-center sm:gap-4"
      >
        <span className="flex min-w-0 flex-1 items-start gap-3">
          <Icon className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
          <span className="min-w-0">
            <span className="block truncate font-medium text-slate-900">{item.subject}</span>
            <span className="block truncate text-xs text-slate-500">
              {item.channel} · {item.recipient}
            </span>
          </span>
        </span>
        <span className="flex items-center gap-3 pl-7 sm:pl-0">
          <span className={cn('inline-flex rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset', STATUS_STYLE[item.status])}>
            {item.status}
          </span>
          <time dateTime={item.createdAt} className="whitespace-nowrap text-xs tabular-nums text-slate-500">
            {formatDateTime(item.createdAt)}
          </time>
          <ChevronDown className={cn('h-4 w-4 text-slate-400 transition-transform', open && 'rotate-180')} aria-hidden="true" />
        </span>
      </button>
      <div id={bodyId} hidden={!open} className="border-t border-slate-100 bg-slate-50 px-4 py-3">
        {item.error && <p className="mb-2 text-sm text-red-700">Error: {item.error}</p>}
        <pre className="whitespace-pre-wrap break-words font-sans text-sm text-slate-700">{item.body}</pre>
      </div>
    </li>
  );
}

export function NotificationsPage() {
  const user = useCurrentUser();
  const allowed = canAct(user.role);
  const [page, setPage] = useState(1);
  if (!allowed) {
    return (
      <>
        <PageHeader title="Notifications" description="Email and chat messages sent when stock alerts are raised." />
        <RoleRestricted feature="Notification settings" />
      </>
    );
  }
  return <NotificationsContent page={page} setPage={setPage} />;
}

function NotificationsContent({ page, setPage }: { page: number; setPage: (page: number) => void }) {
  const settings = useNotificationSettings();
  const history = useNotifications(page);
  const sendTest = useSendTestNotification();
  const toast = useToast();

  const onTest = () =>
    sendTest.mutate(undefined, {
      onSuccess: ({ sent }) => {
        const failed = sent.filter((n) => n.status === 'Failed').length;
        if (failed > 0) toast.error(`Test sent with ${failed} failed ${failed === 1 ? 'channel' : 'channels'}: see the history below.`);
        else toast.success(`Test notification sent on ${sent.map((n) => n.channel).join(', ') || 'the Outbox'}`);
        setPage(1);
      },
      onError: (error) => toast.error(errorText(error, 'Could not send the test notification.')),
    });

  const s = settings.data;
  const data = history.data;

  return (
    <>
      <PageHeader
        title="Notifications"
        description="Email and chat messages sent when new stock alerts are raised."
        actions={
          <Button icon={Send} loading={sendTest.isPending} onClick={onTest}>
            Send test notification
          </Button>
        }
      />

      <section aria-labelledby="channels-heading">
        <h2 id="channels-heading" className="mb-3 text-section text-slate-900">
          Channels
        </h2>
        {settings.isPending ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3" aria-busy="true">
            {[0, 1, 2].map((i) => (
              <Card key={i} className="space-y-2 p-4">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-4 w-32" />
              </Card>
            ))}
          </div>
        ) : settings.isError ? (
          <Card>
            <ErrorState compact message={errorText(settings.error)} onRetry={() => void settings.refetch()} />
          </Card>
        ) : s ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <ChannelStatus title="Email" configured={s.email.configured}>
              {s.email.recipients.length > 0 ? (
                <p className="break-words">To: {s.email.recipients.join(', ')}</p>
              ) : (
                <p>No recipients set.</p>
              )}
            </ChannelStatus>
            <ChannelStatus title="Chat webhook (Slack / Teams)" configured={s.webhook.configured} />
            <Card className="p-4">
              <p className="text-sm font-medium text-slate-900">Minimum severity</p>
              <p className="mt-1 text-sm font-medium text-slate-900">{SEVERITY_META[s.minSeverity].label}</p>
              <p className="mt-2 text-sm text-slate-600">
                {s.minSeverity === 'Low' ? 'Every new alert' : `New alerts of ${s.minSeverity} severity${s.minSeverity === 'Medium' ? ' or higher' : ''}`} send one digest message.
              </p>
            </Card>
          </div>
        ) : null}
        {s && !s.email.configured && !s.webhook.configured && (
          <p className="mt-3 text-sm text-slate-600">
            No channel is set up, so messages are kept in the in-app <strong>Outbox</strong> below.
          </p>
        )}
      </section>

      <details className="mt-4 rounded-card border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600 shadow-card">
        <summary className="cursor-pointer select-none font-medium text-slate-900">How to set up email and chat messages</summary>
        <p className="mt-2">
          Add these to <code className="rounded bg-slate-100 px-1">server/.env</code> and restart the server. With Docker, add them to the{' '}
          <code className="rounded bg-slate-100 px-1">.env</code> file next to <code className="rounded bg-slate-100 px-1">docker-compose.yml</code> and run{' '}
          <code className="rounded bg-slate-100 px-1">docker compose up -d</code>:
        </p>
        <dl className="mt-2 space-y-1.5">
          {[
            ['SMTP_URL', 'Mail server, e.g. smtps://user:password@smtp.example.com:465'],
            ['ALERT_EMAIL_FROM', 'Sender address, e.g. alerts@example.com'],
            ['ALERT_EMAIL_TO', 'Recipients, comma-separated'],
            ['ALERT_WEBHOOK_URL', 'Incoming-webhook URL from Slack or Microsoft Teams'],
            ['NOTIFY_MIN_SEVERITY', 'High (default), Medium or Low'],
          ].map(([name, help]) => (
            <div key={name} className="flex flex-col sm:flex-row sm:gap-2">
              <dt>
                <code className="rounded bg-slate-100 px-1 font-mono text-xs text-slate-900">{name}</code>
              </dt>
              <dd>{help}</dd>
            </div>
          ))}
        </dl>
      </details>

      <section aria-labelledby="history-heading" className="mt-8">
        <h2 id="history-heading" className="mb-3 text-section text-slate-900">
          History {data && <span className="text-sm font-normal tabular-nums text-slate-500">({formatNumber(data.total)})</span>}
        </h2>
        <Card className="overflow-hidden">
          {history.isPending ? (
            <div aria-busy="true">
              {Array.from({ length: 5 }, (_, i) => (
                <div key={i} className="flex gap-3 border-b border-slate-100 p-4 last:border-0">
                  <Skeleton className="h-4 w-4" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-1/2" />
                    <Skeleton className="h-3 w-1/3" />
                  </div>
                </div>
              ))}
            </div>
          ) : history.isError ? (
            <ErrorState message={errorText(history.error)} onRetry={() => void history.refetch()} />
          ) : !data || data.items.length === 0 ? (
            <EmptyState
              icon={BellRing}
              title="No notifications yet"
              description="Messages appear here when new alerts are raised, or when you send a test."
            />
          ) : (
            <>
              <ul className="divide-y divide-slate-100" aria-label="Notification history">
                {data.items.map((item) => (
                  <HistoryRow key={item.id} item={item} />
                ))}
              </ul>
              {data.totalPages > 1 && (
                <nav aria-label="Pagination" className="flex items-center justify-between gap-2 border-t border-slate-200 px-4 py-3 text-sm text-slate-600">
                  <Button variant="secondary" size="sm" disabled={page <= 1 || history.isFetching} onClick={() => setPage(page - 1)}>
                    Previous
                  </Button>
                  <span className="tabular-nums" aria-live="polite">
                    Page {data.page} of {data.totalPages}
                  </span>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={page >= data.totalPages || history.isFetching}
                    onClick={() => setPage(page + 1)}
                  >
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
