/**
 * services/ai/llmProvider.ts
 * The real LLM: Claude, through the official Anthropic SDK.
 *
 * Request settings, and why:
 *   - model: LLM_MODEL from .env (default claude-opus-5-5).
 *   - output_config.effort "medium": these are short, factual write-ups over a small data set,
 *     so a moderate amount of reasoning is plenty (set explicitly rather than relying on defaults).
 *   - max_tokens 16000: generous. Reasoning tokens count toward it too, and a cut-off answer
 *     is worse than a few spare tokens (we only pay for what's used).
 *   - fallbacks "default" (beta server-side-fallback-2026-07-01): if the model declines a request
 *     for safety reasons, the API re-runs it on a fallback model automatically.
 *   - Non-streaming: answers are short, and the UI shows a "thinking" state meanwhile.
 *
 * Any failure (bad key, rate limit, outage, refusal, empty answer) throws AIProviderError;
 * aiService then answers with the offline writer and tells the user it did so.
 */
import Anthropic from '@anthropic-ai/sdk';
import { buildQuestionMessage, buildSummaryMessage, SYSTEM_PROMPT } from './promptBuilder';
import type { AIProvider, InsightContext } from './types';

export class AIProviderError extends Error {
  constructor(message: string, readonly retryable: boolean) {
    super(message);
    this.name = 'AIProviderError';
  }
}

/** Map SDK errors (most specific first) to a short reason we can log. */
function describeError(error: unknown): AIProviderError {
  if (error instanceof Anthropic.AuthenticationError) return new AIProviderError('Invalid or missing Anthropic API key', false);
  if (error instanceof Anthropic.PermissionDeniedError) return new AIProviderError('API key lacks permission for this model', false);
  if (error instanceof Anthropic.NotFoundError) return new AIProviderError('Model not found - check LLM_MODEL', false);
  if (error instanceof Anthropic.RateLimitError) return new AIProviderError('Rate limited by the Anthropic API', true);
  if (error instanceof Anthropic.BadRequestError) return new AIProviderError(`Request rejected: ${error.message}`, false);
  if (error instanceof Anthropic.APIConnectionError) return new AIProviderError('Could not reach the Anthropic API', true);
  if (error instanceof Anthropic.APIError) return new AIProviderError(`Anthropic API error ${String(error.status)}`, true);
  if (error instanceof AIProviderError) return error;
  return new AIProviderError(error instanceof Error ? error.message : 'Unknown AI error', false);
}

export class LLMProvider implements AIProvider {
  readonly name = 'llm' as const;

  constructor(
    private readonly client: Anthropic,
    readonly model: string,
  ) {}

  private async complete(userMessage: string): Promise<string> {
    try {
      const response = await this.client.beta.messages.create({
        model: this.model,
        max_tokens: 16000,
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        output_config: { effort: 'medium' },
        system: SYSTEM_PROMPT,
        messages: [{ role: 'user', content: userMessage }],
      });

      if (response.stop_reason === 'refusal') {
        throw new AIProviderError('The model declined to answer this request', false);
      }
      const text = response.content
        .flatMap((block) => (block.type === 'text' ? [block.text] : []))
        .join('\n')
        .trim();
      if (!text) throw new AIProviderError('The model returned an empty answer', true);
      return text;
    } catch (error) {
      throw describeError(error);
    }
  }

  writeSummary(context: InsightContext): Promise<string> {
    return this.complete(buildSummaryMessage(context));
  }

  answerQuestion(context: InsightContext): Promise<string> {
    return this.complete(buildQuestionMessage(context));
  }
}
