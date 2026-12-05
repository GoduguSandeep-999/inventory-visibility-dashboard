/**
 * services/ai/questionInterpreter.ts
 * Turns a free-text question into a structured request, using simple keyword rules.
 *   "Which items will run out this week?"         -> intent runOutSoon, horizon 7 days
 *   "Where do we have excess stock in electronics?" -> intent overstock, category Electronics
 *   "What's out of stock in Chennai?"             -> intent outOfStock, location Chennai store
 *
 * Why rules and not the LLM? This step decides WHICH data is fetched, so it must be predictable,
 * testable, and free, and it works offline. The LLM (when enabled) only writes the answer.
 * Unrecognised questions fall back to an "overview"; questions with no inventory words at all
 * are marked offTopic and get a polite refusal instead of an invented answer.
 */
import type { LocationType } from '../../domain/constants';
import type { InsightIntent } from './types';

export interface KnownLocation {
  id: number;
  name: string;
  city: string;
  type: LocationType;
}

export interface Interpretation {
  intent: InsightIntent;
  /** Look-ahead window in days for "run out" questions. */
  horizonDays: number;
  category?: string;
  location?: KnownLocation;
  locationType?: LocationType;
  /** Product names mentioned in the question (exact name matches). */
  productNames: string[];
}

// Checked in order; the first matching rule wins. More specific phrases come first.
const INTENT_RULES: { intent: InsightIntent; patterns: RegExp[] }[] = [
  { intent: 'runOutSoon', patterns: [/run(ning)? out/, /\bstock ?out(s)?\b.*\b(soon|week|days?|month|tomorrow)\b/, /days? of cover/, /\blast\b.*\b(days?|week)\b/, /\brunning low\b/] },
  { intent: 'outOfStock', patterns: [/out of stock/, /\bstock ?outs?\b/, /\bzero stock\b/, /\bno stock\b/, /\bsold out\b/] },
  { intent: 'overstock', patterns: [/over ?stock/, /\bexcess\b/, /\bsurplus\b/, /\btoo much\b/, /\bslow[- ]moving\b/, /\btied up\b/] },
  { intent: 'reorder', patterns: [/\bre-?order/, /\bwhat should (i|we) (order|buy)\b/, /\bpurchase order\b/, /\breplenish/] },
  { intent: 'lowStock', patterns: [/\blow( stock)?\b/, /\bbelow (the )?reorder point\b/, /\bshortage/] },
  { intent: 'stockValue', patterns: [/\bvalue\b/, /\bworth\b/, /\bhow much (money|cash)\b/, /\bmost expensive\b/] },
  { intent: 'overview', patterns: [/\bsummar/, /\boverview\b/, /\bhow (are|is) (we|our|the) (doing|stock|inventory)\b/, /\bhealth\b/, /\bstatus\b/] },
];

/** Intents whose keywords are too general to prove a question is about inventory. */
const WEAK_INTENTS: InsightIntent[] = ['stockValue', 'overview'];

/** Words that show a question is about inventory at all. */
const INVENTORY_WORDS =
  /\b(stock|stocks|inventory|item|items|product|products|sku|skus|order|orders|sell|selling|sales|sold|warehouse|warehouses|store|stores|location|locations|category|categories|units?|alert|alerts|supplier|suppliers|cover|shortage|demand)\b/;

function parseHorizon(q: string): number {
  const days = /(\d{1,3})\s*days?/.exec(q);
  if (days) return Math.min(90, Math.max(1, Number(days[1])));
  if (/\btoday\b/.test(q)) return 1;
  if (/\btomorrow\b/.test(q)) return 2;
  if (/\b(two weeks|fortnight|2 weeks)\b/.test(q)) return 14;
  if (/\b(month|30 days)\b/.test(q)) return 30;
  return 7; // "this week", "soon", or nothing said
}

export function interpretQuestion(
  question: string,
  known: { categories: string[]; locations: KnownLocation[]; productNames: string[] },
): Interpretation {
  const q = question.toLowerCase();

  const category = known.categories.find((c) => {
    const name = c.toLowerCase();
    // "electronics", "home & kitchen", "home and kitchen", "grocery"/"groceries"
    return q.includes(name) || q.includes(name.replace('&', 'and')) || q.includes(name.replace(/y$/, 'ies'));
  });

  const location = known.locations.find(
    (l) => q.includes(l.city.toLowerCase()) || q.includes(l.name.toLowerCase()),
  );
  const locationType: LocationType | undefined = location
    ? undefined
    : /\bwarehouses?\b/.test(q)
      ? 'Warehouse'
      : /\bstores?\b/.test(q)
        ? 'Store'
        : undefined;

  const productNames = known.productNames.filter((p) => q.includes(p.toLowerCase()));

  const matched = INTENT_RULES.find((rule) => rule.patterns.some((p) => p.test(q)))?.intent;
  // "run out", "overstock", "reorder"... only make sense about inventory. Generic words like
  // "value", "worth", "status" or "summary" do not ("what is the value of pi?"), so those need
  // an inventory word, category, location or product alongside them.
  const strongIntent = matched !== undefined && !WEAK_INTENTS.includes(matched);
  const aboutInventory =
    INVENTORY_WORDS.test(q) || strongIntent || Boolean(category) || Boolean(location) || productNames.length > 0;

  return {
    intent: aboutInventory ? (matched ?? 'overview') : 'offTopic',
    horizonDays: parseHorizon(q),
    category,
    location,
    locationType,
    productNames,
  };
}
