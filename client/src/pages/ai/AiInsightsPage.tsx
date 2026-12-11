/**
 * pages/ai/AiInsightsPage.tsx
 * The GenAI feature:
 *   - Daily inventory summary (left): generated on first visit, cached, "Refresh" to re-generate.
 *   - Ask your inventory (right): a chat with example questions. Each answer shows the data it
 *     was based on, which assistant wrote it, and the "review before acting" label.
 * A permanent banner reminds users that AI output must be reviewed. All answers follow the
 * location chosen in the top bar (Managers: always their own store).
 */
import {
  AlertTriangle,
  Bot,
  Check,
  Copy,
  CornerDownRight,
  MapPin,
  PackageX,
  RefreshCw,
  Send,
  ShieldAlert,
  ShoppingCart,
  Sparkles,
  Timer,
  Trash2,
  TrendingUp,
  User,
  Warehouse,
  type LucideIcon,
} from 'lucide-react';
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

/** Starter questions, each covering a different kind of question the assistant understands. */
export const EXAMPLE_QUESTIONS: { question: string; icon: LucideIcon; hint: string }[] = [
  { question: 'Which items will run out this week?', icon: Timer, hint: 'Shortages' },
  { question: 'What is out of stock right now?', icon: PackageX, hint: 'Stock-outs' },
  { question: 'What should we reorder?', icon: ShoppingCart, hint: 'Reorders' },
  { question: 'Where do we have excess stock in electronics?', icon: Warehouse, hint: 'Overstock' },
  { question: 'What are the best-selling items?', icon: TrendingUp, hint: 'Best sellers' },
  { question: 'Which location has the most problems?', icon: MapPin, hint: 'Compare locations' },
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

/** Copies an answer as plain text; shows "Copied" for a moment. */
function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = window.setTimeout(() => setCopied(false), 1500);
    return () => window.clearTimeout(t);
  }, [copied]);
  return (
    <button
      type="button"
      onClick={() => void navigator.clipboard?.writeText(text).then(() => setCopied(true), () => undefined)}
      className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-xs text-slate-500 hover:bg-slate-100 hover:text-slate-800"
      aria-label={copied ? 'Answer copied' : 'Copy answer'}
    >
      {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
      {copied ? 'Copied' : 'Copy'}
    </button>
  );
}

/** Three pulsing dots while the assistant is working. */
function TypingIndicator() {
  return (
    <div className="flex gap-3" aria-busy="true">
      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary to-primary-700 text-white shadow-sm">
        <Bot className="h-4 w-4" aria-hidden="true" />
      </span>
      <div className="flex items-center gap-3 rounded-2xl rounded-tl-sm border border-slate-200 bg-white px-4 py-3 shadow-sm">
        <span className="flex gap-1" aria-hidden="true">
          {[0, 150, 300].map((delay) => (
            <span key={delay} className="h-2 w-2 animate-bounce rounded-full bg-primary/60" style={{ animationDelay: `${delay}ms` }} />
          ))}
        </span>
        <span className="text-sm text-slate-600">Looking at your inventory…</span>
      </div>
    </div>
  );
}

function ChatPanel({ locationId, scopeLabel }: { locationId?: number; scopeLabel: string }) {
  const ask = useAskInventory();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const nextId = useRef(1);
  const logRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();

  // Keep the newest message in view.
  useEffect(() => {
    const log = logRef.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, [messages, ask.isPending]);

  // A new location starts a new conversation: follow-ups shouldn't mix two scopes.
  useEffect(() => setMessages([]), [locationId]);

  // The last question that got a real answer, sent along so follow-ups keep their context.
  const previousQuestion = [...messages]
    .reverse()
    .find((m, i, arr) => m.role === 'user' && arr[i - 1]?.response !== undefined)?.text;
  const lastAnswer = [...messages].reverse().find((m) => m.role === 'assistant');

  const send = (question: string) => {
    const text = question.trim();
    if (text.length < 3 || ask.isPending) return;
    setMessages((m) => [...m, { id: nextId.current++, role: 'user', text }]);
    setDraft('');
    ask.mutate(
      { question: text, locationId, previousQuestion },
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
        onSettled: () => inputRef.current?.focus(),
      },
    );
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    send(draft);
  };

  const suggestions = lastAnswer?.response?.suggestions ?? [];

  return (
    <Card className="flex min-h-[36rem] flex-col overflow-hidden">
      <div className="flex items-start justify-between gap-3 border-b border-slate-200 bg-gradient-to-r from-primary-50/70 to-white p-5 pb-4">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-primary-700 text-white shadow-sm">
            <Bot className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-section text-slate-900">Ask your inventory</h2>
            <p className="mt-0.5 flex items-center gap-1.5 text-sm text-slate-600">
              <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
              Live data for {scopeLabel}
            </p>
          </div>
        </div>
        {messages.length > 0 && (
          <Button variant="ghost" size="sm" icon={Trash2} onClick={() => setMessages([])} disabled={ask.isPending}>
            New chat
          </Button>
        )}
      </div>

      <div
        ref={logRef}
        role="log"
        aria-live="polite"
        aria-label="Conversation with the inventory assistant"
        className="flex-1 space-y-5 overflow-y-auto bg-slate-50/50 p-5"
        style={{ maxHeight: '40rem' }}
      >
        {messages.length === 0 && (
          <div className="py-4">
            <div className="text-center">
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-50 text-primary">
                <Sparkles className="h-6 w-6" aria-hidden="true" />
              </span>
              <p className="mt-3 font-semibold text-slate-900">What would you like to know?</p>
              <p className="mx-auto mt-1 max-w-md text-sm text-slate-600">
                Ask about shortages, reorders, overstock, best sellers, alerts or any product, and follow up with
                “what about Pune?” or “only warehouses”.
              </p>
            </div>
            <ul className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-2" aria-label="Example questions">
              {EXAMPLE_QUESTIONS.map(({ question, icon: Icon, hint }) => (
                <li key={question}>
                  <button
                    type="button"
                    disabled={ask.isPending}
                    onClick={() => send(question)}
                    className="group flex w-full items-start gap-3 rounded-xl border border-slate-200 bg-white p-3 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-primary-200 hover:shadow-md disabled:opacity-60"
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-50 text-primary group-hover:bg-primary group-hover:text-white" aria-hidden="true">
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-medium text-slate-900">{question}</span>
                      <span className="block text-xs text-slate-500" aria-hidden="true">{hint}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {messages.map((m) =>
          m.role === 'user' ? (
            <div key={m.id} className="flex justify-end gap-3">
              <p className="max-w-[85%] rounded-2xl rounded-tr-sm bg-primary px-4 py-2.5 text-sm text-white shadow-sm">
                <span className="sr-only">You asked: </span>
                {m.text}
              </p>
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-200 text-slate-600">
                <User className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
          ) : (
            <div key={m.id} className="flex gap-3">
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary to-primary-700 text-white shadow-sm">
                <Bot className="h-4 w-4" aria-hidden="true" />
              </span>
              <div
                className={cn(
                  'min-w-0 max-w-[92%] flex-1 space-y-3 rounded-2xl rounded-tl-sm border px-4 py-3 shadow-sm',
                  m.error ? 'border-red-200 bg-red-50' : 'border-slate-200 bg-white',
                )}
              >
                <span className="sr-only">Assistant: </span>
                {m.response?.understoodAs && (
                  <p className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                    {m.response.followUp && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-violet-50 px-2 py-0.5 font-medium text-violet-800 ring-1 ring-inset ring-violet-600/20">
                        <CornerDownRight className="h-3 w-3" aria-hidden="true" />
                        Follow-up
                      </span>
                    )}
                    <span>
                      Understood as <span className="font-medium text-slate-700">{m.response.understoodAs}</span>
                    </span>
                  </p>
                )}
                {m.error ? <p className="text-sm text-red-800">{m.text}</p> : <AnswerText text={m.text} />}
                {m.response && (
                  <>
                    <AnswerMeta response={m.response} />
                    <div className="-mb-1 flex justify-end">
                      <CopyButton text={m.text} />
                    </div>
                  </>
                )}
              </div>
            </div>
          ),
        )}

        {ask.isPending && <TypingIndicator />}
      </div>

      <div className="border-t border-slate-200 bg-white p-4">
        {suggestions.length > 0 && !ask.isPending && (
          <div className="mb-3">
            <p className="mb-1.5 text-xs font-medium text-slate-500" id={`${inputId}-suggest`}>
              Suggested follow-ups
            </p>
            <div className="flex flex-wrap gap-2" role="group" aria-labelledby={`${inputId}-suggest`}>
              {suggestions.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => send(q)}
                  className="rounded-full border border-primary-200 bg-primary-50/60 px-3 py-1 text-xs font-medium text-primary-900 hover:bg-primary-50"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}
        <form onSubmit={onSubmit} className="flex gap-2">
          <label htmlFor={inputId} className="sr-only">
            Ask a question about your inventory
          </label>
          <input
            ref={inputRef}
            id={inputId}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={500}
            autoComplete="off"
            placeholder={messages.length > 0 ? 'Ask a follow-up, e.g. “What about Chennai?”' : 'e.g. How are almonds doing in Pune?'}
            className="h-11 min-w-0 flex-1 rounded-xl border border-slate-300 bg-slate-50 px-4 text-sm placeholder:text-slate-400 focus:bg-white"
          />
          <Button type="submit" icon={Send} loading={ask.isPending} disabled={draft.trim().length < 3} className="h-11">
            Ask
          </Button>
        </form>
        <p className="mt-2 text-[11px] text-slate-500">
          {draft.length > 400 ? `${500 - draft.length} characters left · ` : ''}Answers use only this dashboard’s data and can be checked under “Show data”.
        </p>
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
