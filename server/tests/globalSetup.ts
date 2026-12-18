/**
 * tests/globalSetup.ts
 * Runs ONCE before all server tests: rebuilds prisma/test.db from the migrations and
 * loads the demo seed into it. Output is hidden unless something fails.
 * With TEST_DATABASE_URL set to a PostgreSQL URL, it resets that database instead, using the
 * generated PostgreSQL schema and migrations.
 */
import { execSync } from 'node:child_process';
import path from 'node:path';

export default function setup(): void {
  const url = process.env.TEST_DATABASE_URL || 'file:./test.db';
  const schema = /^postgres(ql)?:/i.test(url) ? ' --schema prisma/postgres/schema.prisma' : '';
  try {
    execSync(`npx prisma migrate reset --force --skip-generate${schema}`, {
      cwd: path.resolve(__dirname, '..'),
      env: { ...process.env, DATABASE_URL: url },
      stdio: 'pipe',
    });
  } catch (error) {
    const output =
      error instanceof Error && 'stdout' in error && 'stderr' in error
        ? String(error.stdout) + String(error.stderr)
        : String(error);
    throw new Error(`Could not prepare the test database:\n${output}`);
  }
}
