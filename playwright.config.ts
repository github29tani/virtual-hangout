import { defineConfig } from '@playwright/test';

// Optional smoke suite — requires dev servers running (`npm run dev`) and
// browsers installed (`npx playwright install`). Not part of `npm run test`.
export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  retries: 0,
  workers: 1,
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'retain-on-failure',
  },
  webServer: [
    { command: 'npm run dev --workspace apps/server', port: 4000, reuseExistingServer: true, timeout: 60_000 },
    { command: 'npm run dev --workspace apps/web', port: 5173, reuseExistingServer: true, timeout: 60_000 },
  ],
});
