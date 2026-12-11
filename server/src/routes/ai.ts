/**
 * routes/ai.ts  (all roles; answers only use data from the user's location scope)
 *   GET  /api/ai/status   -> which provider is active (mock / llm) and any config warning
 *   POST /api/ai/summary  { locationId? }            -> daily inventory summary
 *   POST /api/ai/ask      { question, locationId?, previousQuestion? } -> answer to a free-text question
 * Both POSTs return { answer, provider, basedOn: {...the exact data used...}, disclaimer, ... }
 * and are limited to AI_REQUESTS_PER_MINUTE per user.
 */
import { Router } from 'express';
import { z } from 'zod';
import { env } from '../config/env';
import { getAuthUser } from '../middleware/auth';
import { perUserRateLimit } from '../middleware/rateLimit';
import { resolveLocationScope } from '../services/accessScope';
import { askInventory, dailySummary, getAIStatus } from '../services/ai/aiService';
import { asyncHandler } from '../utils/asyncHandler';

const summaryBody = z.object({
  locationId: z.number().int().positive().optional(),
});

const askBody = summaryBody.extend({
  question: z
    .string()
    .trim()
    .min(3, 'Please type a question (at least 3 characters)')
    .max(500, 'Please keep questions under 500 characters'),
  /** The question asked just before, so follow-ups like "what about Pune?" keep their context. */
  previousQuestion: z.string().trim().max(500).optional(),
});

export const aiRouter = Router();
const limit = perUserRateLimit(env.AI_REQUESTS_PER_MINUTE);

aiRouter.get('/status', (_req, res) => {
  res.json(getAIStatus());
});

aiRouter.post(
  '/summary',
  limit,
  asyncHandler(async (req, res) => {
    const { locationId } = summaryBody.parse(req.body ?? {});
    res.json(await dailySummary(resolveLocationScope(getAuthUser(req), locationId)));
  }),
);

aiRouter.post(
  '/ask',
  limit,
  asyncHandler(async (req, res) => {
    const { question, locationId, previousQuestion } = askBody.parse(req.body);
    res.json(await askInventory(question, resolveLocationScope(getAuthUser(req), locationId), previousQuestion || undefined));
  }),
);
