/**
 * services/ai/suggestions.ts
 * Suggested next questions shown under each answer ("What should we reorder?", "What about Pune?").
 * They are built from the answer's own facts and are phrased so the question interpreter
 * understands them, so every suggestion can be answered. Pure function: unit-tested.
 */
import type { Interpretation, KnownLocation } from './questionInterpreter';
import type { InsightContext } from './types';

export const STARTER_QUESTIONS = [
  'Which items will run out this week?',
  'What is out of stock right now?',
  'Which location has the most problems?',
  'What are the best-selling items?',
  'What should we reorder?',
];

const MAX = 3;

export function suggestFollowUps(
  ctx: InsightContext,
  interp: Interpretation,
  known: { locations: KnownLocation[]; categories: string[] },
): string[] {
  const first = ctx.items[0]?.productName;
  const worst = (label: string) => ctx.metrics.find((m) => m.label === label)?.value.replace(/ \(.*\)$/, '');
  const out: string[] = [];
  const add = (...questions: (string | false | undefined)[]) => {
    for (const q of questions) if (q && !out.includes(q) && q.toLowerCase() !== ctx.question?.toLowerCase()) out.push(q);
  };

  // Keep the same question, but for a different place or category.
  if (interp.location && known.locations.length > 1) {
    const other = known.locations.find((l) => l.id !== interp.location?.id);
    if (other) add(`What about ${other.city}?`);
  }
  if (interp.category && known.categories.length > 1 && interp.intent !== 'product') {
    const other = known.categories.find((c) => c !== interp.category);
    if (other) add(`What about ${other}?`);
  }

  switch (ctx.intent) {
    case 'runOutSoon':
      add('What should we reorder?', first && `How is ${first} doing?`, 'Which location has the most problems?');
      break;
    case 'outOfStock':
      add('Which items will run out this week?', 'What alerts are open?', first && `How is ${first} doing?`);
      break;
    case 'lowStock':
      add('What should we reorder?', 'Which items will run out this week?', first && `How is ${first} doing?`);
      break;
    case 'overstock':
      add('Which items are slow-moving?', 'What is our stock worth by category?', first && `How is ${first} doing?`);
      break;
    case 'reorder':
      add('What is out of stock right now?', 'Which items will run out this week?', first && `How is ${first} doing?`);
      break;
    case 'stockValue':
      add('Which items are slow-moving?', 'Where do we have excess stock?', 'Which category has the most problems?');
      break;
    case 'product':
      add(first && `Is ${first} running out?`, 'What are the best-selling items?', 'What should we reorder?');
      break;
    case 'topSellers':
      add('Which items will run out this week?', first && `How is ${first} doing?`, 'Which items are slow-moving?');
      break;
    case 'slowMoving':
      add('Where do we have excess stock?', 'What is our stock worth by category?', first && `How is ${first} doing?`);
      break;
    case 'alerts':
      add('What is out of stock right now?', 'Which location has the most problems?', first && `How is ${first} doing?`);
      break;
    case 'locationBreakdown': {
      const place = worst('Location with most items needing attention');
      add(place && `What is out of stock at ${place}?`, 'Which category has the most problems?', 'What should we reorder?');
      break;
    }
    case 'categoryBreakdown': {
      const category = worst('Category with most items needing attention');
      add(category && `What is low in ${category}?`, 'Which location has the most problems?', 'What should we reorder?');
      break;
    }
    case 'help':
    case 'offTopic':
      add(...STARTER_QUESTIONS);
      break;
    default:
      add('Which items will run out this week?', 'What should we reorder?', 'Which location has the most problems?');
  }
  return out.slice(0, MAX);
}
