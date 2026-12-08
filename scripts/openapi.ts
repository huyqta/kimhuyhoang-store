// Sinh apps/worker/openapi.json từ route; `--check` chỉ so, không ghi (pnpm api:check).
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { app } from '../apps/worker/src/app'
import { APP_VERSION } from '../apps/worker/src/lib/version'

const file = new URL('../apps/worker/openapi.json', import.meta.url)
const document = app.getOpenAPI31Document({
  openapi: '3.1.0',
  info: { title: 'Kim Huy Hoàng Store API', version: APP_VERSION },
})
const generated = `${JSON.stringify(document, null, 2)}\n`

if (!process.argv.includes('--check')) {
  writeFileSync(file, generated)
} else if (!existsSync(file) || readFileSync(file, 'utf8') !== generated) {
  process.stderr.write('apps/worker/openapi.json lệch với route. Chạy `pnpm api:generate` rồi commit.\n')
  process.exit(1)
}
