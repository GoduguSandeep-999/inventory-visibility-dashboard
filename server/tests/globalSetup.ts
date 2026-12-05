/**
 * tests/globalSetup.ts
 * Runs ONCE before all server tests: rebuilds prisma/test.db from the migrations and
 * loads the demo seed into it. Output is hidden unless something fails.
 */
import { execSync } from 'node:child_process';
import path from 'node:path';

export default function setup(): void {
  try {
    execSync('npx prisma migrate reset --force --skip-generate', {
      cwd: path.resolve(__dirname, '..'),
      env: { ...process.env, DATABASE_URL: 'file:./test.db' },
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
