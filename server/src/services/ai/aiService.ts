/**
 * services/ai/aiService.ts
 * Orchestrates an AI request:
 *   1. build the grounded facts (insightContext.ts) for the user's location scope
 *   2. ask the active provider to write the summary/answer
 *   3. if the LLM fails, fall back to the offline writer for that request and say so
 *   4. return the text PLUS the facts it was based on, and the review-before-acting disclaimer
 *
 * Choosing the provider (once, at first use):
 *   AI_PROVIDER=llm and ANTHROPIC_API_KEY set -> LLMProvider (Claude)
 *   anything else                              -> mockProvider (with a warning if llm was asked for)
 */
import Anthropic from '@anthropic-ai/sdk';
import { env } from '../../config/env';
import { buildQuestionContext, buildSummaryContext } from './insightContext';
import { LLMProvider } from './llmProvider';
import { mockProvider } from './mockProvider';
import { AI_DISCLAIMER, type AIInsightResponse, type AIProvider, type InsightContext } from './types';

interface ProviderState {
  provider: AIProvider;
  /** Shown in the UI when the configuration didn't do what was asked. */
  warning: string | null;
}

let state: ProviderState | null = null;

export function createProvider(config: { provider: 'mock' | 'llm'; apiKey?: string; model: string }): ProviderState {
  if (config.provider !== 'llm') return { provider: mockProvider, warning: null };
  if (!config.apiKey) {
    return {
      provider: mockProvider,
      warning: 'AI_PROVIDER is "llm" but ANTHROPIC_API_KEY is not set, so the offline assistant is being used.',
    };
  }
  return { provider: new LLMProvider(new Anthropic({ apiKey: config.apiKey }), config.model), warning: null };
}

function getState(): ProviderState {
  if (!state) {
    state = createProvider({ provider: env.AI_PROVIDER, apiKey: env.ANTHROPIC_API_KEY, model: env.LLM_MODEL });
    if (state.warning) console.warn(`[ai] ${state.warning}`);
    else console.log(`[ai] Using ${state.provider.name} provider${state.provider.model ? ` (${state.provider.model})` : ''}`);
  }
  return state;
}

/** Tests can swap in their own provider (e.g. one that always fails). */
export function setProviderForTests(provider: AIProvider | null): void {
  state = provider ? { provider, warning: null } : null;
}

export function getAIStatus(): { provider: 'mock' | 'llm'; model: string | null; warning: string | null } {
  const s = getState();
  return { provider: s.provider.name, model: s.provider.model, warning: s.warning };
}

async function run(context: InsightContext, task: 'summary' | 'ask'): Promise<AIInsightResponse> {
  const { provider, warning } = getState();
  // Off-topic and help questions never reach the LLM: a fixed reply, no cost, no risk.
  const chosen = context.intent === 'offTopic' || context.intent === 'help' ? mockProvider : provider;

  let answer: string;
  let used: AIProvider = chosen;
  let notice = warning;
  try {
    answer = task === 'summary' ? await chosen.writeSummary(context) : await chosen.answerQuestion(context);
  } catch (error) {
    console.error('[ai] Provider failed, using offline assistant:', error instanceof Error ? error.message : error);
    used = mockProvider;
    answer = task === 'summary' ? await mockProvider.writeSummary(context) : await mockProvider.answerQuestion(context);
    notice = 'The AI service was unavailable, so the offline assistant wrote this answer from the same data.';
  }

  return {
    answer,
    provider: used.name,
    model: used.model,
    usedFallback: used !== chosen,
    notice,
    basedOn: {
      description: context.description,
      scope: context.scope,
      itemCount: context.items.length,
      totalMatching: context.totalMatching,
      metrics: context.metrics,
      items: context.items,
    },
    generatedAt: new Date().toISOString(),
    disclaimer: AI_DISCLAIMER,
    intent: context.intent,
    understoodAs: context.kind === 'ask' ? (context.understoodAs ?? null) : null,
    followUp: context.followUp ?? false,
    suggestions: context.suggestions ?? [],
  };
}

export async function dailySummary(scopeLocationId: number | undefined): Promise<AIInsightResponse> {
  return run(await buildSummaryContext(scopeLocationId), 'summary');
}

export async function askInventory(
  question: string,
  scopeLocationId: number | undefined,
  previousQuestion?: string,
): Promise<AIInsightResponse> {
  return run(await buildQuestionContext(question, scopeLocationId, previousQuestion), 'ask');
}
