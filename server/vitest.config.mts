/**
 * vitest.config.mts
 * Test runner config for the server. Tests live in server/tests and run in plain Node.
 *
 * API tests need a real database, so:
 *   - DATABASE_URL points at a SEPARATE file (prisma/test.db). Your dev data is never touched.
 *   - globalSetup resets and seeds that file once before the run. The seed is deterministic,
 *     so tests can rely on known data (e.g. 360 inventory items).
 *   - fileParallelism: false runs test files one at a time, because some of them change
 *     data (alert updates) and SQLite allows only one writer at a time.
 *   - TEST_DATABASE_URL (optional) runs the same tests on another database, e.g. a PostgreSQL
 *     test database (see docs/DEPLOYMENT.md §9). It is reset, so never point it at real data.
 * The .mts extension makes this file an ES module even though the server compiles to CommonJS.
 */
import { defineConfig } from 'vitest/config';

const testDatabaseUrl = process.env.TEST_DATABASE_URL || 'file:./test.db';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    globalSetup: ['./tests/globalSetup.ts'],
    fileParallelism: false,
    testTimeout: 20_000,
    hookTimeout: 180_000,
    env: {
      NODE_ENV: 'test',
      JWT_SECRET: 'test-secret-at-least-16-chars',
      DATABASE_URL: testDatabaseUrl,
    },
  },
});
