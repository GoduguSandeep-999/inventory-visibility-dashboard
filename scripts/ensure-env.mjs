/**
 * ensure-env.mjs
 * Runs automatically after `npm install` (root "postinstall" script).
 * If server/.env does not exist yet, it copies server/.env.example to it,
 * so a fresh clone works with zero manual setup. It never overwrites an existing .env.
 */
import { copyFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const example = join(root, 'server', '.env.example');
const target = join(root, 'server', '.env');

if (!existsSync(target) && existsSync(example)) {
  copyFileSync(example, target);
  console.log('[setup] Created server/.env from server/.env.example');
}
