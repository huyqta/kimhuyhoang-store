import { mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin'
import { defineConfig } from 'vitest/config'

// wrangler.jsonc trỏ assets vào bản build của web; test không cần build trước.
mkdirSync(new URL('./apps/web/out', import.meta.url), { recursive: true })

export default defineConfig({
  test: {
    projects: [
      { test: { name: 'shared', include: ['packages/shared/src/**/*.test.ts'] } },
      { test: { name: 'guards', include: ['scripts/agent-guards/**/*.test.mjs'] } },
      {
        plugins: [
          cloudflareTest(async () => ({
            wrangler: { configPath: './apps/worker/wrangler.jsonc' },
            miniflare: {
              bindings: {
                DB_CHECK_ENABLED: '1',
                TEST_MIGRATIONS: await readD1Migrations(
                  fileURLToPath(new URL('./apps/worker/migrations', import.meta.url)),
                ),
              },
            },
          })),
        ],
        test: {
          name: 'worker',
          include: ['apps/worker/{src,test}/**/*.test.ts'],
          setupFiles: ['./apps/worker/test/apply-migrations.ts'],
        },
      },
    ],
    coverage: {
      provider: 'istanbul',
      include: ['packages/shared/src/**/*.ts', 'apps/worker/src/**/*.ts'],
      exclude: ['**/*.test.ts'],
      reporter: ['text-summary', 'html'],
      // Ngưỡng theo docs/conventions/testing.md.
      thresholds: {
        'packages/shared/src/**': { lines: 95, branches: 90 },
        'apps/worker/src/**': { lines: 80, branches: 75 },
        'apps/worker/src/services/**': { lines: 90, branches: 85 },
      },
    },
  },
})
