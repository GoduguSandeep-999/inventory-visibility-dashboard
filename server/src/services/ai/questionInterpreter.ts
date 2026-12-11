/**
 * services/ai/questionInterpreter.ts
 * Turns a free-text question into a structured request, using simple keyword rules.
 *   "Which items will run out this week?"          -> intent runOutSoon, horizon 7 days
 *   "Where do we have excess stock in electronics?" -> intent overstock, category Electronics
 *   "What's out of stock in Chennai?"              -> intent outOfStock, location Chennai store
 *   "How are almonds doing?"                       -> intent product, product "Almonds 500g"
 *   "Which store has the most problems?"           -> intent locationBreakdown
 *   "What about Pune?" (after a previous question) -> same intent as before, now for Pune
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
  /** Products the question is about (full or partial name matches). */
  productNames: string[];
  /** True when context (intent or filters) was carried over from the previous question. */
  followUp?: boolean;
}

export interface KnownValues {
  categories: string[];
  locations: KnownLocation[];
  productNames: string[];
}

// Checked in order; the first matching rule wins. More specific phrases come first.
const INTENT_RULES: { intent: InsightIntent; patterns: RegExp[] }[] = [
  { intent: 'help', patterns: [/\bwhat can (you|i) (do|ask)\b/, /\bwhat (questions|kind of questions) can\b/, /\bhow (do|can) i use (you|this)\b/, /^(hi|hello|hey|help)\b[!. ]*$/, /^help\b/] },
  { intent: 'slowMoving', patterns: [/\bslow[- ]?(moving|movers?|sellers?)\b/, /\bnot selling\b/, /\bno (recent )?sales\b/, /\bdead stock\b/, /\bleast (selling|popular|sold)\b/, /\bworst[- ]selling\b/] },
  { intent: 'topSellers', patterns: [/\b(best|top|fastest)[- ]?(selling|sellers?)\b/, /\bfast[- ]moving\b/, /\bmost popular\b/, /\bsell(s|ing)? the most\b/, /\bhighest (sales|demand)\b/, /\bmost (sold|in demand)\b/] },
  { intent: 'runOutSoon', patterns: [/run(ning|s)? out/, /\bstock ?out(s)?\b.*\b(soon|week|days?|month|tomorrow)\b/, /days? of cover/, /\blast\b.*\b(days?|week)\b/, /\brunning low\b/] },
  { intent: 'outOfStock', patterns: [/out of stock/, /\bstock ?outs?\b/, /\bzero stock\b/, /\bno stock\b/, /\bsold out\b/] },
  { intent: 'overstock', patterns: [/over ?stock/, /\bexcess\b/, /\bsurplus\b/, /\btoo much\b/, /\btied up\b/] },
  { intent: 'reorder', patterns: [/\bre-?order/, /\bwhat should (i|we) (order|buy)\b/, /\bpurchase order\b/, /\breplenish/, /\brestock/] },
  { intent: 'alerts', patterns: [/\balerts?\b/, /\bhigh[- ]severity\b/, /\bwhat needs (my |our )?attention\b/, /\burgent\b/] },
  { intent: 'locationBreakdown', patterns: [/\b(which|what) (location|store|warehouse|site)s?\b/, /\bby (location|store|warehouse|site)\b/, /\bper (location|store|warehouse|site)\b/, /\bcompare (the )?(locations|stores|warehouses|sites)\b/, /\b(best|worst)[- ](performing )?(location|store|warehouse)\b/] },
  { intent: 'stockValue', patterns: [/\bvalue\b/, /\bworth\b/, /\bhow much (money|cash)\b/, /\bmost expensive\b/] },
  { intent: 'categoryBreakdown', patterns: [/\b(which|what) categor(y|ies)\b/, /\bby categor(y|ies)\b/, /\bper categor(y|ies)\b/, /\bcompare (the )?categories\b/] },
  { intent: 'lowStock', patterns: [/\blow( stock)?\b/, /\bbelow (the )?reorder point\b/, /\bshortage/] },
  { intent: 'overview', patterns: [/\bsummar/, /\boverview\b/, /\bhow (are|is) (we|our|the) (doing|stock|inventory)\b/, /\bhealth\b/, /\bstatus\b/] },
];

/** Intents whose keywords are too general to prove a question is about inventory. */
const WEAK_INTENTS: InsightIntent[] = ['stockValue', 'overview'];

/** Words that show a question is about inventory at all. */
const INVENTORY_WORDS =
  /\b(stock|stocks|inventory|item|items|product|products|sku|skus|order|orders|sell|selling|sales|sold|warehouse|warehouses|store|stores|location|locations|category|categories|units?|alert|alerts|supplier|suppliers|cover|shortage|demand)\b/;

/** Phrases that mark a question as a follow-up to the previous one. */
const FOLLOW_UP = /^(and|also|only|same|now|ok|okay|then|what about|how about|and what about|what if|in|at|for|just)\b/;

/** Extra words people use for each category (keys are lower-case category names). */
const CATEGORY_SYNONYMS: Record<string, string[]> = {
  electronics: ['electronic', 'gadget', 'gadgets', 'tech'],
  'home & kitchen': ['home', 'kitchen', 'kitchenware', 'household', 'homeware'],
  apparel: ['clothes', 'clothing', 'fashion', 'garments', 'apparels'],
  grocery: ['groceries', 'food', 'staples'],
  'personal care': ['personal', 'toiletries', 'beauty', 'grooming'],
  'beverages & snacks': ['beverage', 'beverages', 'snack', 'snacks', 'drinks', 'juices'],
};

/** Words that never identify a product on their own. */
const QUESTION_STOP = new Set(
  (
    'about above across again alert alerts also answer available below best between categories category check compare cost ' +
    'could cover current currently days demand doing each every excess find from give going have health help instead into ' +
    'inventory item items least left less level levels like list location locations look many more most moving much need ' +
    'needs next only order orders other over overall overview performing please price product products question questions ' +
    'reorder right running same sales sell selling should show shortage shortages slow sold soon status still stock stocks ' +
    'store stores summary supplier suppliers surplus tell than thank thanks that their them then there these they this ' +
    'those today tomorrow total under unit units urgent value warehouse warehouses week weeks what when where which will ' +
    'with worst worth would happening situation fast top seller sellers popular month fortnight need does'
  ).split(' '),
);

/** Lower-case words of a text, without size tokens ("500g", "1kg") or very short words. */
function words(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 4 && !/^\d/.test(w))
    .map((w) => (w.length > 4 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w));
}

function hasWord(q: string, word: string): boolean {
  return new RegExp(`\\b${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(q);
}

function findCategory(q: string, categories: string[]): string | undefined {
  return categories.find((c) => {
    const name = c.toLowerCase();
    const options = [name, name.replace('&', 'and'), name.replace(/y$/, 'ies'), ...(CATEGORY_SYNONYMS[name] ?? [])];
    return options.some((o) => q.includes(o) && (o.includes(' ') || hasWord(q, o)));
  });
}

/**
 * Products the question is about:
 *   1. the full product name appears ("toor dal 1kg"), or every main word does ("basmati rice"), else
 *   2. a distinctive word matches between 1 and 6 products ("almonds", "coffee", "headphones").
 */
export function findProducts(q: string, productNames: string[], ignore: Set<string>): string[] {
  const asked = new Set(words(q).filter((w) => !QUESTION_STOP.has(w) && !ignore.has(w)));
  const core = productNames.map((name) => ({ name, words: words(name).filter((w) => !ignore.has(w)) }));

  const exact = core.filter(
    (p) => q.includes(p.name.toLowerCase()) || (p.words.length > 0 && p.words.every((w) => asked.has(w))),
  );
  if (exact.length > 0) return exact.map((p) => p.name);

  const partial = core.filter((p) => p.words.some((w) => asked.has(w)));
  return partial.length > 0 && partial.length <= 6 ? partial.map((p) => p.name) : [];
}

function parseHorizon(q: string): number | undefined {
  const days = /(\d{1,3})\s*days?/.exec(q);
  if (days) return Math.min(90, Math.max(1, Number(days[1])));
  if (/\btoday\b/.test(q)) return 1;
  if (/\btomorrow\b/.test(q)) return 2;
  if (/\b(two weeks|fortnight|2 weeks)\b/.test(q)) return 14;
  if (/\b(month|30 days)\b/.test(q)) return 30;
  if (/\bweek\b/.test(q)) return 7;
  return undefined;
}

interface Parsed extends Interpretation {
  matched?: InsightIntent;
  explicitHorizon: boolean;
  aboutInventory: boolean;
}

function parse(question: string, known: KnownValues): Parsed {
  const q = question.toLowerCase().trim();

  const category = findCategory(q, known.categories);
  const location = known.locations.find((l) => q.includes(l.city.toLowerCase()) || q.includes(l.name.toLowerCase()));
  const locationType: LocationType | undefined = location
    ? undefined
    : /\bwarehouses?\b/.test(q) && !/\b(which|what|by|per|compare)\b.*\bwarehouses?\b/.test(q)
      ? 'Warehouse'
      : /\bstores?\b/.test(q) && !/\b(which|what|by|per|compare)\b.*\bstores?\b/.test(q)
        ? 'Store'
        : undefined;

  // Category words and city names never count as product words ("drinks" is a category, not "Energy Drink").
  const ignore = new Set(
    [
      ...known.categories.flatMap((c) => words(c)),
      ...Object.values(CATEGORY_SYNONYMS).flat().flatMap((w) => words(w)),
      ...known.locations.flatMap((l) => words(`${l.city} ${l.name}`)),
    ],
  );
  const productNames = findProducts(q, known.productNames, ignore);

  const matched = INTENT_RULES.find((rule) => rule.patterns.some((p) => p.test(q)))?.intent;
  // "run out", "overstock", "reorder"... only make sense about inventory. Generic words like
  // "value", "worth", "status" or "summary" do not ("what is the value of pi?"), so those need
  // an inventory word, category, location or product alongside them.
  const strongIntent = matched !== undefined && !WEAK_INTENTS.includes(matched);
  const aboutInventory =
    INVENTORY_WORDS.test(q) || strongIntent || Boolean(category) || Boolean(location) || productNames.length > 0;

  const horizon = parseHorizon(q);
  let intent: InsightIntent;
  if (matched === 'help') intent = 'help';
  else if (!aboutInventory) intent = 'offTopic';
  else if (productNames.length > 0 && (!matched || matched === 'overview')) intent = 'product';
  else intent = matched ?? 'overview';

  return {
    intent,
    matched,
    horizonDays: horizon ?? 7,
    explicitHorizon: horizon !== undefined,
    category,
    location,
    locationType,
    productNames,
    aboutInventory,
  };
}

/**
 * Interpret a question. If `previousQuestion` is given and this one reads like a follow-up
 * ("what about Pune?", "and in electronics?", "only warehouses"), the intent and any filters the
 * new question doesn't mention are carried over from the previous question.
 */
export function interpretQuestion(question: string, known: KnownValues, previousQuestion?: string): Interpretation {
  const cur = parse(question, known);
  const strip = (p: Parsed): Interpretation => ({
    intent: p.intent,
    horizonDays: p.horizonDays,
    category: p.category,
    location: p.location,
    locationType: p.locationType,
    productNames: p.productNames,
    ...(p.followUp ? { followUp: true } : {}),
  });

  if (!previousQuestion || cur.intent === 'help') return strip(cur);
  const prev = parse(previousQuestion, known);
  if (prev.intent === 'offTopic' || prev.intent === 'help') return strip(cur);

  const q = question.toLowerCase().trim();
  const hasFilter = Boolean(cur.category || cur.location || cur.locationType || cur.productNames.length);
  const isFollowUp = FOLLOW_UP.test(q) || (!cur.matched && hasFilter && q.split(/\s+/).length <= 6);
  if (!isFollowUp) return strip(cur);

  const newPlace = Boolean(cur.location || cur.locationType);
  const merged: Parsed = {
    ...cur,
    followUp: true,
    // A product named without an intent gets the product view; otherwise keep the earlier intent.
    intent: cur.matched ?? (cur.productNames.length > 0 ? 'product' : prev.intent),
    horizonDays: cur.explicitHorizon ? cur.horizonDays : prev.horizonDays,
    category: cur.category ?? (cur.productNames.length > 0 ? undefined : prev.category),
    location: newPlace ? cur.location : prev.location,
    locationType: newPlace ? cur.locationType : prev.locationType,
    productNames: cur.productNames.length > 0 ? cur.productNames : cur.category ? [] : prev.productNames,
  };
  if (merged.intent === 'product' && merged.productNames.length === 0) merged.intent = 'overview';
  return strip(merged);
}
