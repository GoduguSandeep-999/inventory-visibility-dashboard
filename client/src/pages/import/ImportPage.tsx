/**
 * pages/import/ImportPage.tsx
 * Upload stock counts from a CSV or Excel file (Planner / Ops Head).
 *   1. Pick or drop a .csv / .xlsx file (max 2 MB). "Download template" gives the columns:
 *      SKU, Location, OnHand, Reserved, ReorderPoint, MaxStock.
 *   2. The server checks it and returns a PREVIEW: every row marked update / new / unchanged /
 *      error (with the reason). Nothing is saved yet.
 *   3. "Apply N changes" appears only when there are no errors. Applying records one stock
 *      adjustment per changed row under one IMP reference and refreshes every figure.
 * Store Managers see a "not available for your role" message (the server refuses them too).
 */
import { CheckCircle2, Download, FileUp, RotateCcw, UploadCloud } from 'lucide-react';
import { useId, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  downloadImportTemplate,
  fileToBase64,
  useImportStock,
  type ImportResult,
  type ImportRow,
  type ImportRowStatus,
} from '../../api/importStock';
import { useCurrentUser } from '../../auth/AuthContext';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { EmptyState } from '../../components/ui/EmptyState';
import { PageHeader } from '../../components/ui/PageHeader';
import { SegmentedControl } from '../../components/ui/SegmentedControl';
import { useToast } from '../../components/ui/Toast';
import { cn } from '../../lib/cn';
import { formatNumber, formatSignedNumber } from '../../lib/format';
import { canAct, errorText, RoleRestricted, StatTile } from '../reports/shared';

export const MAX_IMPORT_BYTES = 2 * 1024 * 1024;
const ACCEPTED = ['.csv', '.xlsx'];

/** Client-side check before uploading; returns an error message or null. */
export function checkImportFile(file: { name: string; size: number }): string | null {
  const name = file.name.toLowerCase();
  if (!ACCEPTED.some((ext) => name.endsWith(ext))) return 'Choose a .csv or .xlsx file.';
  if (file.size === 0) return 'This file is empty.';
  if (file.size > MAX_IMPORT_BYTES) return 'The file is larger than 2 MB. Split it into smaller files.';
  return null;
}

/** Rows that will change stock when applied. */
export function changeCount(rows: ImportRow[]): number {
  return rows.filter((r) => r.status === 'update' || r.status === 'new').length;
}

const STATUS_STYLE: Record<ImportRowStatus, { label: string; className: string }> = {
  update: { label: 'Update', className: 'bg-primary-50 text-primary-900 ring-primary-600/20' },
  new: { label: 'New item', className: 'bg-green-50 text-green-800 ring-green-600/20' },
  unchanged: { label: 'Unchanged', className: 'bg-slate-100 text-slate-700 ring-slate-500/20' },
  error: { label: 'Error', className: 'bg-red-50 text-red-800 ring-red-600/20' },
};

type RowFilter = 'all' | 'changes' | 'error' | 'unchanged';

const numOrDash = (n: number | null) => (n === null ? '—' : formatNumber(n));

const COLUMNS: Column<ImportRow>[] = [
  { id: 'line', header: 'Line', align: 'right', cell: (r) => <span className="tabular-nums text-slate-500">{r.line}</span> },
  {
    id: 'item',
    header: 'Item',
    cell: (r) => (
      <div className="min-w-[8rem]">
        <p className="font-medium text-slate-900">{r.productName ?? r.sku}</p>
        <p className="text-xs text-slate-500">
          <span className="font-mono">{r.sku}</span> · {r.location}
        </p>
      </div>
    ),
  },
  { id: 'current', header: 'Current', align: 'right', hideBelow: 'sm', cell: (r) => <span className="tabular-nums">{numOrDash(r.currentOnHand)}</span> },
  { id: 'new', header: 'New', align: 'right', hideBelow: 'sm', cell: (r) => <span className="tabular-nums">{numOrDash(r.newOnHand)}</span> },
  {
    id: 'change',
    header: 'Change',
    align: 'right',
    cell: (r) => <span className="font-medium tabular-nums">{r.change === null ? '—' : formatSignedNumber(r.change)}</span>,
  },
  {
    id: 'status',
    header: 'Result',
    cell: (r) => (
      <div className="min-w-[6rem]">
        <span
          className={cn(
            'inline-flex whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset',
            STATUS_STYLE[r.status].className,
          )}
        >
          {STATUS_STYLE[r.status].label}
        </span>
        {r.error && <p className="mt-1 max-w-xs text-xs text-red-700">{r.error}</p>}
      </div>
    ),
  },
];

interface Upload {
  fileName: string;
  contentBase64: string;
}

export function ImportPage() {
  const user = useCurrentUser();
  const mayImport = canAct(user.role);
  const importStock = useImportStock();
  const toast = useToast();
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);

  const [upload, setUpload] = useState<Upload | null>(null);
  const [preview, setPreview] = useState<ImportResult | null>(null);
  const [applied, setApplied] = useState<ImportResult | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [rowFilter, setRowFilter] = useState<RowFilter>('all');
  const [templateBusy, setTemplateBusy] = useState(false);

  const reset = () => {
    setUpload(null);
    setPreview(null);
    setFileError(null);
    setRowFilter('all');
    if (inputRef.current) inputRef.current.value = '';
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setApplied(null);
    setPreview(null);
    const problem = checkImportFile(file);
    setFileError(problem);
    if (problem) return;
    try {
      const contentBase64 = await fileToBase64(file);
      const next = { fileName: file.name, contentBase64 };
      setUpload(next);
      importStock.mutate(
        { ...next, mode: 'preview' },
        {
          onSuccess: (result) => {
            setPreview(result);
            setRowFilter(result.summary.errors > 0 ? 'error' : 'all');
          },
          onError: (error) => setFileError(errorText(error, 'The file could not be checked. Please try again.')),
        },
      );
    } catch {
      setFileError('The file could not be read.');
    }
  };

  const apply = () => {
    if (!upload) return;
    importStock.mutate(
      { ...upload, mode: 'apply' },
      {
        onSuccess: (result) => {
          setApplied(result);
          reset();
          toast.success(`Import ${result.reference ?? ''} applied: ${formatNumber(changeCount(result.rows))} items updated`);
        },
        onError: (error) => toast.error(errorText(error, 'The import failed. Nothing was changed.')),
      },
    );
  };

  const downloadTemplate = async () => {
    setTemplateBusy(true);
    try {
      await downloadImportTemplate();
    } catch (error) {
      toast.error(errorText(error, 'Could not download the template.'));
    } finally {
      setTemplateBusy(false);
    }
  };

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    void handleFile(event.dataTransfer.files[0]);
  };

  if (!mayImport) {
    return (
      <>
        <PageHeader title="Import stock" description="Upload stock counts from a CSV or Excel file." />
        <RoleRestricted feature="Importing stock" />
      </>
    );
  }

  const changes = preview ? changeCount(preview.rows) : 0;
  const rows = (preview?.rows ?? []).filter((r) =>
    rowFilter === 'all' ? true : rowFilter === 'changes' ? r.status === 'update' || r.status === 'new' : r.status === rowFilter,
  );
  const checking = importStock.isPending && importStock.variables?.mode === 'preview';
  const applying = importStock.isPending && importStock.variables?.mode === 'apply';

  return (
    <>
      <PageHeader
        title="Import stock"
        description="Upload stock counts from a CSV or Excel file. You'll see a preview before anything changes."
        actions={
          <Button variant="secondary" icon={Download} loading={templateBusy} onClick={() => void downloadTemplate()}>
            Download template
          </Button>
        }
      />

      {applied && (
        <div role="status" className="mb-4 flex items-start gap-2 rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-900">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>
            Import <span className="font-semibold">{applied.reference}</span> applied from {applied.fileName}:{' '}
            {formatNumber(changeCount(applied.rows))} items changed ({formatSignedNumber(applied.summary.unitsChange)} units,{' '}
            {formatNumber(applied.summary.newItems)} new). Stock levels and alerts are updated.
          </p>
        </div>
      )}

      <Card className="p-4">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={cn(
            'flex flex-col items-center gap-3 rounded-lg border-2 border-dashed px-4 py-8 text-center transition-colors',
            dragging ? 'border-primary bg-primary-50' : 'border-slate-300 bg-slate-50',
          )}
        >
          <UploadCloud className="h-8 w-8 text-slate-500" aria-hidden="true" />
          <p className="text-sm text-slate-700">
            Drag a file here, or{' '}
            <label className="cursor-pointer rounded font-medium text-primary underline hover:text-primary-800 focus-within:ring-2 focus-within:ring-primary focus-within:ring-offset-2">
              choose a file
              <input
                ref={inputRef}
                id={inputId}
                type="file"
                accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                className="sr-only"
                aria-describedby={`${inputId}-hint`}
                onChange={(e: ChangeEvent<HTMLInputElement>) => void handleFile(e.target.files?.[0])}
              />
            </label>
          </p>
          <p id={`${inputId}-hint`} className="text-xs text-slate-500">
            .csv or .xlsx, up to 2 MB. Columns: SKU, Location, OnHand, Reserved, ReorderPoint, MaxStock.
          </p>
          {upload && (
            <p className="inline-flex items-center gap-1.5 text-sm text-slate-700">
              <FileUp className="h-4 w-4" aria-hidden="true" />
              {upload.fileName}
              {checking && <span className="text-slate-500"> · checking…</span>}
            </p>
          )}
        </div>
        {fileError && (
          <p role="alert" className="mt-3 text-sm text-red-700">
            {fileError}
          </p>
        )}
      </Card>

      {preview && (
        <>
          <section aria-label="Preview summary" className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-5">
            <StatTile label="Rows" value={formatNumber(preview.summary.rows)} />
            <StatTile label="Changes" value={formatNumber(changes)} hint={`${formatSignedNumber(preview.summary.unitsChange)} units`} />
            <StatTile label="New items" value={formatNumber(preview.summary.newItems)} />
            <StatTile label="Unchanged" value={formatNumber(preview.summary.unchanged)} />
            <StatTile
              label="Errors"
              value={formatNumber(preview.summary.errors)}
              tone={preview.summary.errors > 0 ? 'text-red-700' : undefined}
            />
          </section>

          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="overflow-x-auto">
              <SegmentedControl<RowFilter>
                label="Show rows"
                value={rowFilter}
                onChange={setRowFilter}
                options={[
                  { value: 'all', label: `All (${preview.rows.length})` },
                  { value: 'changes', label: `Changes (${changes})` },
                  { value: 'error', label: `Errors (${preview.summary.errors})` },
                  { value: 'unchanged', label: `Unchanged (${preview.summary.unchanged})` },
                ]}
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="ghost" icon={RotateCcw} onClick={reset} disabled={applying}>
                Start over
              </Button>
              {preview.summary.errors === 0 && changes > 0 && (
                <Button icon={CheckCircle2} loading={applying} onClick={apply}>
                  Apply {formatNumber(changes)} {changes === 1 ? 'change' : 'changes'}
                </Button>
              )}
            </div>
          </div>
          <p className="mt-2 text-sm text-slate-600" aria-live="polite">
            {preview.summary.errors > 0
              ? `Fix the ${formatNumber(preview.summary.errors)} ${preview.summary.errors === 1 ? 'error' : 'errors'} in the file and upload it again. Nothing has been changed.`
              : changes === 0
                ? 'Every row matches current stock: there is nothing to apply.'
                : 'Preview only: nothing has been changed yet.'}
          </p>

          <DataTable
            className="mt-4"
            caption={`Import preview for ${preview.fileName}`}
            columns={COLUMNS}
            rows={rows}
            getRowId={(r) => r.line}
            empty={<EmptyState compact title="No rows in this view" />}
          />
        </>
      )}
    </>
  );
}
