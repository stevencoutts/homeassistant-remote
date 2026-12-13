import { defineConfig, devices } from '@playwright/test';

// End-to-end tests run the built app against its offline demo ("Try demo"),
// so no Home Assistant or Emby is needed.
export default defineConfig({
  testDir: 'tests/e2e',
  // The service worker would bypass the request stubs.
  use: {
    baseURL: 'http://localhost:4173',
    serviceWorkers: 'block',
    ...devices['Desktop Chrome'],
    viewport: { width: 1024, height: 700 }
  },
  webServer: {
    command: 'npm run build && npm run preview -- --port 4173 --strictPort',
    url: 'http://localhost:4173',
    reuseExistingServer: false,
    timeout: 120_000
  }
});
