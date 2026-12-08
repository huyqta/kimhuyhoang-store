// Sinh apps/worker/openapi.json từ route và kiểu cho client web; `--check` chỉ so, không ghi (pnpm api:check).
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import openapiTS, { astToString } from 'openapi-typescript'
import { app } from '../apps/worker/src/app'
import { APP_VERSION } from '../apps/worker/src/lib/version'

const document = app.getOpenAPI31Document({
  openapi: '3.1.0',
  info: { title: 'Kim Huy Hoàng Store API', version: APP_VERSION },
})
const json = `${JSON.stringify(document, null, 2)}\n`
// Truyền chuỗi JSON: kiểu document của zod-openapi và openapi-typescript không khớp nhau.
const types = `// Sinh bởi \`pnpm api:generate\`, không sửa tay.\n${astToString(await openapiTS(json))}`

const outputs = [
  ['apps/worker/openapi.json', json],
  ['apps/web/src/lib/api/schema.d.ts', types],
] as const

const check = process.argv.includes('--check')
for (const [path, content] of outputs) {
  const file = new URL(`../${path}`, import.meta.url)
  if (!check) {
    writeFileSync(file, content)
  } else if (!existsSync(file) || readFileSync(file, 'utf8') !== content) {
    process.stderr.write(`${path} lệch với route. Chạy \`pnpm api:generate\` rồi commit.\n`)
    process.exitCode = 1
  }
}
