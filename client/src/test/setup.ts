/**
 * test/setup.ts
 * Runs before every client test file.
 * - Adds jest-dom matchers like `toBeInTheDocument()`.
 * - Unmounts rendered components after each test so tests don't leak into each other.
 */
import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

afterEach(() => {
  cleanup();
});

// jsdom has no ResizeObserver; Recharts' ResponsiveContainer needs one. A no-op stand-in is
// enough for tests (charts render at zero size, which is fine: we test data, not pixels).
class ResizeObserverStub {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}
globalThis.ResizeObserver ??= ResizeObserverStub;
