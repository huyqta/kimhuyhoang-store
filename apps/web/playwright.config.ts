import { defineConfig, devices } from '@playwright/test'

const PORT = 8787

export default defineConfig({
  testDir: './e2e',
  forbidOnly: Boolean(process.env.CI),
  reporter: [['list'], ['html', { open: 'never' }]],
  use: { baseURL: `http://localhost:${String(PORT)}`, trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  // Chạy đúng như production: một Worker phục vụ cả file tĩnh lẫn API.
  webServer: {
    command: `pnpm -w build && pnpm --filter @kimhuyhoang/worker exec wrangler dev --port ${String(PORT)}`,
    url: `http://localhost:${String(PORT)}`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
})
