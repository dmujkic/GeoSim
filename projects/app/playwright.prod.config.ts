import { defineConfig, devices } from '@playwright/test';

/** Smoke test of the exact bundle GitHub Pages serves: production content, base href /GeoSim/. */
export default defineConfig({
  testDir: './e2e-prod',
  outputDir: './test-results-prod',
  forbidOnly: !!process.env['CI'],
  retries: process.env['CI'] ? 1 : 0,
  use: { baseURL: 'http://localhost:4310/GeoSim/', trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'node e2e-prod/serve.mjs dist/app/browser /GeoSim/ 4310',
    url: 'http://localhost:4310/GeoSim/',
    reuseExistingServer: false,
    timeout: 30_000,
  },
});
