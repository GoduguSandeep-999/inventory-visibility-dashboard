/**
 * api/importStock.ts
 * Upload a stock file (CSV or Excel). First a preview (nothing saved), then apply.
 * The file is sent as base64 inside JSON, so no special upload handling is needed.
 */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiDownload, apiFetch } from '../lib/api';

export type ImportRowStatus = 'update' | 'new' | 'unchanged' | 'error';

export interface ImportRow {
  line: number;
  sku: string;
  location: string;
  productName: string | null;
  currentOnHand: number | null;
  newOnHand: number | null;
  change: number | null;
  status: ImportRowStatus;
  error: string | null;
}

export interface ImportResult {
  mode: 'preview' | 'apply';
  fileName: string;
  reference: string | null;
  summary: { rows: number; valid: number; errors: number; unchanged: number; unitsChange: number; newItems: number };
  rows: ImportRow[];
}

export interface ImportRequest {
  fileName: string;
  contentBase64: string;
  mode: 'preview' | 'apply';
}

/** Reads a File into base64 (without the "data:...;base64," prefix). */
export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).replace(/^data:[^,]*,/, ''));
    reader.onerror = () => reject(reader.error ?? new Error('Could not read the file'));
    reader.readAsDataURL(file);
  });
}

export function useImportStock() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: ImportRequest) => apiFetch<ImportResult>('/import/stock', { method: 'POST', body }),
    onSuccess: (result) => {
      if (result.mode === 'apply') void queryClient.invalidateQueries();
    },
  });
}

export function downloadImportTemplate(): Promise<void> {
  return apiDownload('/import/template.csv', {}, 'stock-import-template.csv');
}
