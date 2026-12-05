/**
 * vite.config.ts
 * Dev server, build and test settings for the client.
 * - The proxy forwards every /api request to the Express server on port 4000, so the
 *   browser only ever talks to one origin (no CORS issues, no hard-coded API URLs).
 * - `host: true` makes the dev server reachable from other devices on the same network.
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
    // Listen on the local network too (not just this computer), so phones and other
    // computers on the same Wi-Fi can open http://<this-computer's-IP>:5173.
    // The API (port 4000) stays private: other devices reach it through the proxy below.
    host: true,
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
