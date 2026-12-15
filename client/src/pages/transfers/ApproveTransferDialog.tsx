/**
 * pages/transfers/ApproveTransferDialog.tsx
 * Confirm step before moving stock. The quantity starts at the suggested amount and can be
 * lowered (1 … suggested, never more than the source has available).
 * Accessible modal: role="dialog" + aria-modal, labelled by its heading, focus moves to the
 * quantity field on open, Tab stays inside, Escape cancels, and focus returns to the button
 * that opened it.
 */
import { ArrowRight } from 'lucide-react';
import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import type { TransferSuggestion } from '../../api/transfers';
import { Button } from '../../components/ui/Button';
import { TextField } from '../../components/ui/Fields';
import { formatCurrency, formatNumber } from '../../lib/format';

/** The largest quantity that may be approved for a suggestion. */
export function maxTransferQuantity(s: Pick<TransferSuggestion, 'quantity' | 'fromAvailable'>): number {
  return Math.max(0, Math.min(s.quantity, s.fromAvailable));
}

/** Validates the typed quantity; returns an error message or null. */
export function validateTransferQuantity(raw: string, max: number): string | null {
  if (raw.trim() === '') return 'Enter a quantity';
  const n = Number(raw);
  if (!Number.isInteger(n)) return 'Enter a whole number';
  if (n < 1) return 'The quantity must be at least 1';
  if (n > max) return `The quantity can’t be more than ${formatNumber(max)}`;
  return null;
}

interface Props {
  suggestion: TransferSuggestion;
  pending: boolean;
  onCancel: () => void;
  onConfirm: (quantity: number) => void;
}

export function ApproveTransferDialog({ suggestion: s, pending, onCancel, onConfirm }: Props) {
  const max = maxTransferQuantity(s);
  const [value, setValue] = useState(String(max));
  const [touched, setTouched] = useState(false);
  const error = validateTransferQuantity(value, max);
  const titleId = useId();
  const descId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    inputRef.current?.focus();
    inputRef.current?.select();
    return () => opener?.focus();
  }, []);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape' && !pending) {
      event.stopPropagation();
      onCancel();
      return;
    }
    if (event.key !== 'Tab' || !dialogRef.current) return;
    const focusable = dialogRef.current.querySelectorAll<HTMLElement>('input, button:not([disabled])');
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setTouched(true);
    if (error) return;
    onConfirm(Number(value));
  };

  const quantity = error ? 0 : Number(value);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-4 sm:items-center print:hidden">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
        onKeyDown={onKeyDown}
        className="w-full max-w-md rounded-card bg-white p-5 shadow-xl"
      >
        <h2 id={titleId} className="text-section text-slate-900">
          Approve transfer
        </h2>
        <div id={descId} className="mt-2 text-sm text-slate-600">
          <p className="font-medium text-slate-900">
            {s.productName} <span className="font-mono text-xs font-normal text-slate-500">{s.sku}</span>
          </p>
          <p className="mt-1 flex flex-wrap items-center gap-1">
            {s.fromLocationName}
            <ArrowRight className="h-4 w-4" aria-label="to" />
            {s.toLocationName}
          </p>
          <p className="mt-1">
            Suggested {formatNumber(s.quantity)} · {formatNumber(s.fromAvailable)} available at the source.
          </p>
        </div>
        <form onSubmit={submit} className="mt-4 space-y-4" noValidate>
          <TextField
            ref={inputRef}
            label="Quantity to move"
            type="number"
            inputMode="numeric"
            min={1}
            max={max}
            step={1}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onBlur={() => setTouched(true)}
            error={touched ? (error ?? undefined) : undefined}
            hint={`Between 1 and ${formatNumber(max)}`}
          />
          <p className="text-sm text-slate-600">
            Value at cost: <span className="font-medium tabular-nums text-slate-900">{formatCurrency(quantity * s.unitCost)}</span>
          </p>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={onCancel} disabled={pending}>
              Cancel
            </Button>
            <Button type="submit" loading={pending}>
              {quantity > 0 ? `Move ${formatNumber(quantity)} units` : 'Move units'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
