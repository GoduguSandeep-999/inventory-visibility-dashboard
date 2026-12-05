/**
 * vite.config.ts
 * Dev server, build and test settings for the client.
 * - The proxy forwards every /api request to the Express server on port 4000, so the
 *   browser only ever talks to one origin (no CORS issues, no hard-coded API URLs).
 * - The "@" alias maps to src/ (keep in sync with "paths" in tsconfig.json).
 * - The `test` block configures Vitest to run component tests in a simulated browser (jsdom).
 */
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:4000',
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    css: false,
  },
});
