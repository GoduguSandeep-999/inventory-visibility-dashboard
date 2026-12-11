/**
 * api/ai.ts
 * Data hooks for AI Insights.
 *   - useAIStatus: which provider is active (offline assistant or Claude), for the header badge.
 *   - useDailySummary: the summary for the current location. Cached for 15 minutes so moving
 *     between pages doesn't re-generate it (with a real LLM, every generation costs money);
 *     the Refresh button re-generates on demand.
 *   - useAskInventory: sends one question (plus the previous one, so follow-ups like "what about
 *     Pune?" keep their context); the page keeps the conversation history.
 */
import { useMutation, useQuery } from '@tanstack/react-query';
import { apiFetch } from '../lib/api';
import type { AIInsightResponse, AIStatus } from '../lib/types';

export function useAIStatus() {
  return useQuery({
    queryKey: ['ai', 'status'],
    queryFn: ({ signal }) => apiFetch<AIStatus>('/ai/status', { signal }),
    staleTime: 10 * 60_000,
  });
}

export function useDailySummary(locationId?: number) {
  return useQuery({
    queryKey: ['ai', 'summary', locationId ?? 'all'],
    queryFn: ({ signal }) =>
      apiFetch<AIInsightResponse>('/ai/summary', { method: 'POST', body: { locationId }, signal }),
    staleTime: 15 * 60_000,
  });
}

export function useAskInventory() {
  return useMutation({
    mutationFn: ({ question, locationId, previousQuestion }: { question: string; locationId?: number; previousQuestion?: string }) =>
      apiFetch<AIInsightResponse>('/ai/ask', { method: 'POST', body: { question, locationId, previousQuestion } }),
  });
}
