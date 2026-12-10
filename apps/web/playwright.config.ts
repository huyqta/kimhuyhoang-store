import { defineConfig, devices } from '@playwright/test'

const PORT = 8787

export default defineConfig({
  testDir: './e2e',
  // Mọi spec dùng chung một D1 và có spec đòi danh sách trống hoặc đọc phiếu mới nhất: chạy tuần tự.
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  reporter: [['list'], ['html', { open: 'never' }]],
  use: { baseURL: `http://localhost:${String(PORT)}`, trace: 'retain-on-failure' },
  projects: [
    { name: 'chromium', testIgnore: 'product-import.spec.ts', use: { ...devices['Desktop Chrome'] } },
    // Tạo hàng và nhóm hàng loạt, trong khi spec khác đòi danh sách trống: chạy sau cùng.
    {
      name: 'import',
      testMatch: 'product-import.spec.ts',
      dependencies: ['chromium'],
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  // Chạy đúng như production: một Worker phục vụ cả file tĩnh lẫn API, trên D1 local đã seed riêng.
  // --local-upstream: không có nó, Worker thấy URL và Origin là tên miền trong `routes`.
  webServer: {
    command: `pnpm -w build && pnpm -w db:seed:e2e && pnpm --filter @kimhuyhoang/worker exec wrangler dev --port ${String(PORT)} --local-upstream localhost:${String(PORT)} --persist-to .wrangler/e2e`,
    url: `http://localhost:${String(PORT)}`,
    // Server đang chạy sẵn (pnpm dev) không có dữ liệu E2E, nên không dùng lại.
    reuseExistingServer: false,
    timeout: 180_000,
  },
})
