/**
 * routes/import.ts
 *   GET  /api/import/template.csv  (any role)            -> CSV template with two example rows
 *   POST /api/import/stock         (Planner, OpsHead)    { fileName, contentBase64, mode } -> ImportResult
 *
 * mode "preview" only checks the file; mode "apply" saves it, and is refused with 400 (and the
 * preview in the body, next to the error) when any row has an error.
 * The JSON size limit for this route is raised to 3 MB in app.ts (files are sent as base64).
 */
import { Router } from 'express';
import { z } from 'zod';
import { getAuthUser, requireRole } from '../middleware/auth';
import { importStock, importTemplateCsv } from '../services/importService';
import { asyncHandler } from '../utils/asyncHandler';

const importSchema = z.object({
  fileName: z
    .string()
    .trim()
    .min(1, 'fileName is required')
    .max(200)
    .regex(/\.(csv|xlsx)$/i, 'Upload a .csv or .xlsx file'),
  contentBase64: z.string().min(1, 'The file is empty').max(3_000_000, 'The file is larger than 2 MB'),
  mode: z.enum(['preview', 'apply']),
});

export const importRouter = Router();

importRouter.get('/template.csv', (_req, res) => {
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="stock-import-template.csv"');
  res.send(`\uFEFF${importTemplateCsv()}`); // BOM so Excel reads UTF-8
});

importRouter.post(
  '/stock',
  requireRole('Planner', 'OpsHead'),
  asyncHandler(async (req, res) => {
    const input = importSchema.parse(req.body);
    const outcome = await importStock(input, getAuthUser(req));
    if (!outcome.ok) {
      const { errors } = outcome.result.summary;
      res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: `The file has ${errors} row${errors === 1 ? '' : 's'} with errors. Fix them and try again; nothing was saved.`,
        },
        ...outcome.result,
      });
      return;
    }
    res.json(outcome.result);
  }),
);
