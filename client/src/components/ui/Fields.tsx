/**
 * components/ui/Fields.tsx
 * Form controls with built-in accessibility:
 *   - every input has a real <label> (visually hidden with `hideLabel`, but still read aloud)
 *   - errors and hints are linked with aria-describedby, and errors set aria-invalid
 * TextField wraps <input>; SelectField wraps a native <select> (best keyboard/screen-reader support).
 */
import type { LucideIcon } from 'lucide-react';
import {
  forwardRef,
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
} from 'react';
import { cn } from '../../lib/cn';

const controlClass =
  'block w-full rounded-lg border bg-white text-sm text-slate-900 placeholder:text-slate-400 ' +
  'shadow-sm transition-colors disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500';

interface FieldShellProps {
  id: string;
  label: string;
  hideLabel?: boolean;
  error?: string;
  hint?: string;
  className?: string;
  children: ReactNode;
}

function FieldShell({ id, label, hideLabel, error, hint, className, children }: FieldShellProps) {
  return (
    <div className={className}>
      <label
        htmlFor={id}
        className={cn('mb-1.5 block text-sm font-medium text-slate-700', hideLabel && 'sr-only')}
      >
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="mt-1.5 text-sm text-red-700">
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${id}-hint`} className="mt-1.5 text-sm text-slate-500">
            {hint}
          </p>
        )
      )}
    </div>
  );
}

const describedBy = (id: string, error?: string, hint?: string) =>
  error ? `${id}-error` : hint ? `${id}-hint` : undefined;

export interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  hideLabel?: boolean;
  error?: string;
  hint?: string;
  leadingIcon?: LucideIcon;
  /** Element inside the right edge of the input, e.g. a show-password button. */
  trailing?: ReactNode;
  containerClassName?: string;
}

export const TextField = forwardRef<HTMLInputElement, TextFieldProps>(function TextField(
  { label, hideLabel, error, hint, leadingIcon: Icon, trailing, containerClassName, className, id, ...rest },
  ref,
) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  return (
    <FieldShell
      id={inputId}
      label={label}
      hideLabel={hideLabel}
      error={error}
      hint={hint}
      className={containerClassName}
    >
      <div className="relative">
        {Icon && (
          <Icon
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
        )}
        <input
          ref={ref}
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(inputId, error, hint)}
          className={cn(
            controlClass,
            'h-10',
            Icon ? 'pl-9' : 'pl-3',
            trailing ? 'pr-10' : 'pr-3',
            error ? 'border-red-600' : 'border-slate-300',
            className,
          )}
          {...rest}
        />
        {trailing && <div className="absolute inset-y-0 right-0 flex items-center pr-1">{trailing}</div>}
      </div>
    </FieldShell>
  );
});

export interface SelectFieldProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  hideLabel?: boolean;
  error?: string;
  hint?: string;
  containerClassName?: string;
}

export const SelectField = forwardRef<HTMLSelectElement, SelectFieldProps>(function SelectField(
  { label, hideLabel, error, hint, containerClassName, className, id, children, ...rest },
  ref,
) {
  const generatedId = useId();
  const selectId = id ?? generatedId;
  return (
    <FieldShell
      id={selectId}
      label={label}
      hideLabel={hideLabel}
      error={error}
      hint={hint}
      className={containerClassName}
    >
      <select
        ref={ref}
        id={selectId}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(selectId, error, hint)}
        className={cn(
          controlClass,
          'h-10 cursor-pointer pl-3 pr-8',
          error ? 'border-red-600' : 'border-slate-300',
          className,
        )}
        {...rest}
      >
        {children}
      </select>
    </FieldShell>
  );
});
