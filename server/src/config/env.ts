/**
 * config/env.ts
 * Loads environment variables from server/.env and validates them with Zod at startup.
 * If something required is missing or malformed, the server refuses to start and
 * prints a clear message, instead of failing later in a confusing way.
 * The rest of the code imports `env` from here and never reads process.env directly.
 */
import 'dotenv/config';
import { z } from 'zod';

/** An optional text setting where an empty value counts as "not set". */
const optionalText = z
  .string()
  .optional()
  .transform((v) => (v && v.trim() !== '' ? v.trim() : undefined));

const envSchema = z.object({
  // Named API_PORT (not the generic PORT) so a PORT set by another tool in the shell
  // can't move the API away from the port the Vite proxy expects.
  API_PORT: z.coerce.number().int().positive().default(4000),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DATABASE_URL: z.string().min(1).default('file:./dev.db'),
  JWT_SECRET: z.string().min(16, 'JWT_SECRET must be at least 16 characters'),
  JWT_EXPIRES_IN: z.string().default('8h'),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  AI_PROVIDER: z.enum(['mock', 'llm']).default('mock'),
  // Real LLM (only used when AI_PROVIDER=llm AND a key is set). Empty string counts as "not set".
  ANTHROPIC_API_KEY: z
    .string()
    .optional()
    .transform((v) => (v && v.trim() !== '' ? v.trim() : undefined)),
  LLM_MODEL: z.string().min(1).default('claude-opus-5-5'),
  // Per-user limit on AI requests, to protect cost and the LLM rate limit.
  AI_REQUESTS_PER_MINUTE: z.coerce.number().int().positive().default(20),
  // Alert notifications (all optional). With none set, digests go to the in-app outbox.
  SMTP_URL: optionalText,
  ALERT_EMAIL_FROM: optionalText,
  ALERT_EMAIL_TO: z
    .string()
    .optional()
    .transform((v) =>
      (v ?? '')
        .split(',')
        .map((s) => s.trim())
        .filter((s) => s !== ''),
    ),
  ALERT_WEBHOOK_URL: optionalText.refine((v) => v === undefined || URL.canParse(v), 'must be a full URL'),
  NOTIFY_MIN_SEVERITY: z.enum(['High', 'Medium', 'Low']).default('High'),
  // ERP/WMS data sync (Phase 2). Off by default, so the seeded demo figures never change.
  //   simulated = a built-in fake ERP feed (for demos and testing)
  //   http      = GET ERP_URL?since=<cursor>, which must answer { rows: [...], cursor }
  SYNC_SOURCE: z.enum(['off', 'simulated', 'http']).default('off'),
  SYNC_INTERVAL_MINUTES: z.coerce.number().int().min(1).max(1440).default(15),
  SYNC_STALE_AFTER_MINUTES: z.coerce.number().int().min(1).max(10_080).default(30),
  ERP_URL: optionalText.refine((v) => v === undefined || URL.canParse(v), 'must be a full URL'),
  ERP_API_KEY: optionalText,
}).refine((e) => e.SYNC_SOURCE !== 'http' || e.ERP_URL !== undefined, {
  message: 'ERP_URL is required when SYNC_SOURCE=http',
  path: ['ERP_URL'],
});

export type Env = z.infer<typeof envSchema>;

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  // List every problem at once so they can all be fixed in one go.
  const problems = parsed.error.issues
    .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
    .join('\n');
  throw new Error(`Invalid environment configuration:\n${problems}\nSee server/.env.example.`);
}

export const env: Env = parsed.data;
