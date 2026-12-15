/**
 * scripts/screenshots.mjs
 * Takes the README screenshots of the running app (run `npm run dev` first, then
 * `npm run screenshots`). It drives the Microsoft Edge (or Chrome) already installed on the
 * computer through playwright-core, so no separate browser download is needed.
 *
 * It signs in with the seeded demo accounts and saves PNGs into docs/screenshots/.
 * Set BROWSER_CHANNEL=chrome to use Chrome instead of Edge.
 */
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const BASE = process.env.APP_URL ?? 'http://localhost:5173';
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'screenshots');
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL ?? 'msedge' });

async function signIn(page, email, password) {
  await page.goto(`${BASE}/login`);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL(`${BASE}/`);
}

/** Wait until the page has data (no loading skeletons) and charts have finished animating. */
async function settle(page) {
  await page.waitForLoadState('networkidle');
  await page.waitForFunction(() => !document.querySelector('[aria-busy="true"]'), null, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(1800);
}

async function shot(page, name, path, { fullPage = false } = {}) {
  await page.goto(`${BASE}${path}`);
  await settle(page);
  const original = page.viewportSize();
  if (fullPage && original) {
    // Grow the window to the page's height instead of using Playwright's fullPage mode:
    // the sidebar is position:fixed, so a stitched full-page capture would cut it off.
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    await page.setViewportSize({ width: original.width, height });
    await page.waitForTimeout(600);
  }
  await page.screenshot({ path: join(OUT, `${name}.png`) });
  if (fullPage && original) await page.setViewportSize(original);
  console.log(`saved docs/screenshots/${name}.png`);
}

// Desktop, as the Inventory Planner (all locations)
const desktop = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
const page = await desktop.newPage();

await page.goto(`${BASE}/login`);
await settle(page);
await page.screenshot({ path: join(OUT, 'login.png') });
console.log('saved docs/screenshots/login.png');

await signIn(page, 'sandeep@demo.local', 'Sandeep@123');
await shot(page, 'dashboard', '/', { fullPage: true });
await shot(page, 'inventory', '/inventory?status=Low&sort=daysOfCover');
await shot(page, 'product', '/products/67', { fullPage: true });
await shot(page, 'alerts', '/alerts');
await shot(page, 'transfers', '/transfers');
await shot(page, 'purchase-orders', '/purchase-orders');
await shot(page, 'reports', '/reports', { fullPage: true });

await page.goto(`${BASE}/ai`);
await settle(page);
await page.getByRole('button', { name: 'Which items will run out this week?' }).click();
await page.getByText(/could run out within/).waitFor();
await page.waitForTimeout(500);
await page.screenshot({ path: join(OUT, 'ai-insights.png') });
console.log('saved docs/screenshots/ai-insights.png');
await desktop.close();

// Mobile, as the Store Manager (locked to one store)
const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
const phone = await mobile.newPage();
await signIn(phone, 'naruto@demo.local', 'Naruto@123');
await shot(phone, 'mobile-dashboard', '/');
await phone.getByRole('button', { name: 'Open navigation' }).click();
await phone.waitForTimeout(400);
await phone.screenshot({ path: join(OUT, 'mobile-menu.png') });
console.log('saved docs/screenshots/mobile-menu.png');
await mobile.close();

await browser.close();
