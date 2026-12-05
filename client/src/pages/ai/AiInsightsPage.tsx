/**
 * pages/ai/AiInsightsPage.tsx
 * The GenAI feature:
 *   - Daily inventory summary (left): generated on first visit, cached, "Refresh" to re-generate.
 *   - Ask your inventory (right): a chat with example questions. Each answer shows the data it
 *     was based on, which assistant wrote it, and the "review before acting" label.
 * A permanent banner reminds users that AI output must be reviewed. All answers follow the
 * location chosen in the top bar (Managers: always their own store).
 */
import { AlertTriangle, Bot, RefreshCw, Send, ShieldAlert, Sparkles, Trash2, User } from 'lucide-react';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { useAIStatus, useAskInventory, useDailySummary } from '../../api/ai';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { ErrorState } from '../../components/ui/EmptyState';
import { PageHeader } from '../../components/ui/PageHeader';
import { Skeleton } from '../../components/ui/Skeleton';
import { ApiError } from '../../lib/api';
import { cn } from '../../lib/cn';
import { formatDateTime } from '../../lib/format';
import type { AIInsightResponse } from '../../lib/types';
import { useLocationScope } from '../../state/LocationScope';
import { AnswerText } from './AnswerText';
import { DataUsed } from './DataUsed';

export const EXAMPLE_QUESTIONS = [
  'Which items will run out this week?',
  'Where do we have excess stock in electronics?',
  'What is out of stock right now?',
  'What should we reorder?',
  'What is our stock worth by category?',
];

function providerLabel(response: Pick<AIInsightResponse, 'provider' | 'model'>): string {
  return response.provider === 'llm' ? `Claude (${response.model ?? 'LLM'})` : 'Offline assistant';
}

/** Footer under every AI output: who wrote it, when, and the review reminder. */
function AnswerMeta({ response }: { response: AIInsightResponse }) {
  return (
    <div className="space-y-2">
      {response.notice && (
        <p className="flex items-start gap-1.5 rounded-md bg-amber-50 px-2 py-1.5 text-xs text-amber-900">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {response.notice}
        </p>
      )}
      <DataUsed basedOn={response.basedOn} />
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
        <span className="inline-flex items-center gap-1 font-medium text-amber-800">
          <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
          AI-generated: review before acting
        </span>
        <span aria-hidden="true">·</span>
        <span>{providerLabel(response)}</span>
        <span aria-hidden="true">·</span>
        <time dateTime={response.generatedAt}>{formatDateTime(response.generatedAt)}</time>
      </p>
    </div>
  );
}

function SummaryCard({ locationId, scopeLabel }: { locationId?: number; scopeLabel: string }) {
  const summary = useDailySummary(locationId);
  return (
    <Card className="flex flex-col p-5">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-section text-slate-900">
            <Sparkles className="h-5 w-5 text-primary" aria-hidden="true" />
            Daily inventory summary
          </h2>
          <p className="mt-0.5 text-sm text-slate-600">{scopeLabel}</p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          icon={RefreshCw}
          loading={summary.isFetching}
          onClick={() => void summary.refetch()}
          aria-label="Refresh summary"
        >
          Refresh
        </Button>
      </div>
      <div aria-live="polite" aria-busy={summary.isFetching || undefined}>
        {summary.isPending ? (
          <div className="space-y-3">
            <span className="sr-only">Writing the summary…</span>
            <Skeleton className="h-4 w-11/12" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-4/5" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-3/5" />
          </div>
        ) : summary.isError ? (
          <ErrorState
            title="Couldn’t write the summary"
            message={summary.error instanceof ApiError ? summary.error.message : 'Please try again.'}
            onRetry={() => void summary.refetch()}
            compact
          />
        ) : (
          <div className="space-y-4">
            <AnswerText text={summary.data.answer} />
            <AnswerMeta response={summary.data} />
          </div>
        )}
      </div>
    </Card>
  );
}

interface ChatMessage {
  id: number;
  role: 'user' | 'assistant';
  text: string;
  response?: AIInsightResponse;
  error?: boolean;
}

function ChatPanel({ locationId, scopeLabel }: { locationId?: number; scopeLabel: string }) {
  const ask = useAskInventory();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const nextId = useRef(1);
  const logRef = useRef<HTMLDivElement>(null);
  const inputId = useId();

  // Keep the newest message in view.
  useEffect(() => {
    const log = logRef.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, [messages, ask.isPending]);

  const send = (question: string) => {
    const text = question.trim();
    if (text.length < 3 || ask.isPending) return;
    setMessages((m) => [...m, { id: nextId.current++, role: 'user', text }]);
    setDraft('');
    ask.mutate(
      { question: text, locationId },
      {
        onSuccess: (response) =>
          setMessages((m) => [...m, { id: nextId.current++, role: 'assistant', text: response.answer, response }]),
        onError: (error) =>
          setMessages((m) => [
            ...m,
            {
              id: nextId.current++,
              role: 'assistant',
              error: true,
              text: error instanceof ApiError ? error.message : 'Something went wrong. Please try again.',
            },
          ]),
      },
    );
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    send(draft);
  };

  return (
    <Card className="flex min-h-[32rem] flex-col">
      <div className="flex items-start justify-between gap-3 border-b border-slate-200 p-5 pb-4">
        <div>
          <h2 className="flex items-center gap-2 text-section text-slate-900">
            <Bot className="h-5 w-5 text-primary" aria-hidden="true" />
            Ask your inventory
          </h2>
          <p className="mt-0.5 text-sm text-slate-600">Answers use live data for {scopeLabel}.</p>
        </div>
        {messages.length > 0 && (
          <Button variant="ghost" size="sm" icon={Trash2} onClick={() => setMessages([])} disabled={ask.isPending}>
            Clear
          </Button>
        )}
      </div>

      <div
        ref={logRef}
        role="log"
        aria-live="polite"
        aria-label="Conversation with the inventory assistant"
        className="flex-1 space-y-4 overflow-y-auto p-5"
        style={{ maxHeight: '36rem' }}
      >
        {messages.length === 0 && (
          <div className="py-6 text-center">
            <p className="font-medium text-slate-900">Ask anything about your stock</p>
            <p className="mt-1 text-sm text-slate-600">Try one of these:</p>
          </div>
        )}

        {messages.map((m) =>
          m.role === 'user' ? (
            <div key={m.id} className="flex justify-end gap-2">
              <p className="max-w-[85%] rounded-2xl rounded-tr-sm bg-primary px-4 py-2 text-sm text-white">
                <span className="sr-only">You asked: </span>
                {m.text}
              </p>
              <span className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-200 text-slate-600">
                <User className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
          ) : (
            <div key={m.id} className="flex gap-2">
              <span className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary-50 text-primary">
                <Bot className="h-4 w-4" aria-hidden="true" />
              </span>
              <div
                className={cn(
                  'min-w-0 max-w-[92%] flex-1 space-y-3 rounded-2xl rounded-tl-sm border px-4 py-3',
                  m.error ? 'border-red-200 bg-red-50' : 'border-slate-200 bg-white',
                )}
              >
                <span className="sr-only">Assistant: </span>
                {m.error ? <p className="text-sm text-red-800">{m.text}</p> : <AnswerText text={m.text} />}
                {m.response && <AnswerMeta response={m.response} />}
              </div>
            </div>
          ),
        )}

        {ask.isPending && (
          <div className="flex gap-2" aria-busy="true">
            <span className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary-50 text-primary">
              <Bot className="h-4 w-4" aria-hidden="true" />
            </span>
            <p className="rounded-2xl rounded-tl-sm border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600">
              Looking at your inventory…
            </p>
          </div>
        )}
      </div>

      <div className="border-t border-slate-200 p-4">
        <div className="mb-3 flex flex-wrap gap-2" aria-label="Example questions">
          {EXAMPLE_QUESTIONS.map((q) => (
            <button
              key={q}
              type="button"
              disabled={ask.isPending}
              onClick={() => send(q)}
              className="rounded-full border border-slate-300 bg-white px-3 py-1 text-xs text-slate-700 hover:border-primary-200 hover:bg-primary-50 disabled:opacity-60"
            >
              {q}
            </button>
          ))}
        </div>
        <form onSubmit={onSubmit} className="flex gap-2">
          <label htmlFor={inputId} className="sr-only">
            Ask a question about your inventory
          </label>
          <input
            id={inputId}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={500}
            placeholder="e.g. What is low in the Pune store?"
            className="h-10 min-w-0 flex-1 rounded-lg border border-slate-300 px-3 text-sm placeholder:text-slate-400"
          />
          <Button type="submit" icon={Send} loading={ask.isPending} disabled={draft.trim().length < 3}>
            Ask
          </Button>
        </form>
      </div>
    </Card>
  );
}

export function AiInsightsPage() {
  const { locationId, currentLocation } = useLocationScope();
  const status = useAIStatus();
  const scopeLabel = currentLocation?.name ?? 'All locations';

  return (
    <>
      <PageHeader
        title="AI Insights"
        description="Plain-English summaries and answers, written from your own inventory data."
        actions={
          status.data && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700">
              <Sparkles className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              {providerLabel(status.data)}
            </span>
          )
        }
      />

      <div role="note" className="mb-6 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <p>
          <strong className="font-semibold">AI-generated content.</strong> Answers only use data from this dashboard, and each
          one shows the data it was based on. Always review the numbers before acting.
        </p>
      </div>

      {status.data?.warning && (
        <p className="mb-6 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700">{status.data.warning}</p>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="xl:col-span-5">
          <SummaryCard locationId={locationId} scopeLabel={scopeLabel} />
        </div>
        <div className="xl:col-span-7">
          <ChatPanel locationId={locationId} scopeLabel={scopeLabel} />
        </div>
      </div>
    </>
  );
}
