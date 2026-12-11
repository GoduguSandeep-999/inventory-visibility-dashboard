/**
 * services/ai/types.ts
 * Shared types for the AI Insights feature.
 *
 * The key idea is GROUNDING: the AI never looks at the database itself. The server first
 * builds an InsightContext - a small, exact set of facts fetched from our own data for this
 * user's permitted locations - and the AI provider may only write about those facts.
 * The same context is returned to the browser as `basedOn`, so people can see exactly which
 * data an answer used.
 */
import type { StockStatus } from '../../domain/constants';

/** What the question is asking for. Decided by questionInterpreter.ts (rule-based, testable). */
export type InsightIntent =
  | 'runOutSoon'
  | 'outOfStock'
  | 'lowStock'
  | 'overstock'
  | 'reorder'
  | 'stockValue'
  | 'product'
  | 'topSellers'
  | 'slowMoving'
  | 'alerts'
  | 'locationBreakdown'
  | 'categoryBreakdown'
  | 'overview'
  | 'help'
  | 'offTopic';

/** One inventory row, trimmed to the fields the AI needs. */
export interface GroundingItem {
  /** For linking to the product page in the UI. */
  productId: number;
  sku: string;
  productName: string;
  category: string;
  locationName: string;
  status: StockStatus;
  onHand: number;
  available: number;
  reorderPoint: number;
  maxStock: number;
  avgDailySales: number;
  daysOfCover: number | null;
  suggestedReorderQty: number;
  stockValue: number;
  /** Selling price per unit, in INR. */
  unitPrice: number;
  /** Overstock only: units above max stock, and their value at cost. */
  excessUnits?: number;
  excessValue?: number;
  /** Alert questions only: the item's active alert. */
  alertSeverity?: 'High' | 'Medium' | 'Low';
  alertStatus?: 'Open' | 'Acknowledged' | 'Resolved';
}

/** A headline number, e.g. { label: 'Out-of-stock items', value: '14' }. */
export interface InsightMetric {
  label: string;
  value: string;
}

export interface InsightContext {
  kind: 'summary' | 'ask';
  intent: InsightIntent;
  /** "All locations" or a location name. */
  scope: string;
  /** Today's date, so "this week" etc. can be interpreted. */
  date: string;
  question?: string;
  /** One sentence describing the data, e.g. "Items with 7 days of cover or less". */
  description: string;
  /** How many rows matched before trimming to the top N. */
  totalMatching: number;
  metrics: InsightMetric[];
  items: GroundingItem[];
  /** Extra facts worth stating (e.g. "Managers can only see their own store"). */
  notes: string[];
  /** True when this question continued the previous one ("what about Pune?"). */
  followUp?: boolean;
  /** Short label for what the question was understood as, e.g. "Low stock · Grocery · Pune". */
  understoodAs?: string;
  /** Suggested next questions (ask only). */
  suggestions?: string[];
}

/** Every AI provider (mock or real LLM) implements this. */
export interface AIProvider {
  readonly name: 'mock' | 'llm';
  readonly model: string | null;
  writeSummary(context: InsightContext): Promise<string>;
  answerQuestion(context: InsightContext): Promise<string>;
}

/** What the API returns for /ai/summary and /ai/ask. */
export interface AIInsightResponse {
  answer: string;
  provider: 'mock' | 'llm';
  model: string | null;
  /** True when the LLM failed and the offline writer answered instead. */
  usedFallback: boolean;
  notice: string | null;
  basedOn: {
    description: string;
    scope: string;
    itemCount: number;
    totalMatching: number;
    metrics: InsightMetric[];
    items: GroundingItem[];
  };
  generatedAt: string;
  disclaimer: string;
  /** What the question was understood as (ask only), so people can see how it was read. */
  intent: InsightIntent;
  understoodAs: string | null;
  followUp: boolean;
  /** Next questions worth asking, built from the same data (always answerable). */
  suggestions: string[];
}

export const AI_DISCLAIMER =
  'AI-generated from your inventory data. Review the numbers before acting on them.';
