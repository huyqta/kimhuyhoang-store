// Ngân sách kích thước (docs/conventions/quality-gates.md). Chạy sau `pnpm build`.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'

const KB = 1024
const WORKER_MAX = 1024 * KB
const WORKER_WARN = 700 * KB
// Trang Bán hàng dùng trên máy yếu ở quầy nên giữ chặt; trang quản trị có bảng dữ liệu (ADR 0007) được rộng hơn.
const POS_PAGE = path.join('pos', 'index.html')
const POS_JS_MAX = 260 * KB
const PAGE_JS_MAX = 300 * KB

const root = fileURLToPath(new URL('..', import.meta.url))
const workerDir = path.join(root, 'apps/worker/dist')
const webDir = path.join(root, 'apps/web/out')

const gzipSize = (file) => gzipSync(readFileSync(file)).length
const listFiles = (dir, extension) =>
  readdirSync(dir, { recursive: true })
    .filter((name) => name.endsWith(extension))
    .map((name) => path.join(dir, name))
const kb = (bytes) => `${(bytes / KB).toFixed(1)} KB`

const errors = []

const workerFiles = existsSync(workerDir) ? listFiles(workerDir, '.js') : []
const pages = existsSync(webDir) ? listFiles(webDir, '.html') : []
if (!workerFiles.length || !pages.length) {
  console.error('check-size: chưa có bản build. Chạy `pnpm build` trước.')
  process.exit(1)
}

const workerSize = workerFiles.reduce((sum, file) => sum + gzipSize(file), 0)
console.log(`worker (gzip): ${kb(workerSize)}`)
if (workerSize > WORKER_MAX) errors.push(`worker ${kb(workerSize)} vượt ${kb(WORKER_MAX)}`)
else if (workerSize > WORKER_WARN) console.warn(`CẢNH BÁO: worker vượt ${kb(WORKER_WARN)}`)

let largest = 0
for (const page of pages) {
  const html = readFileSync(page, 'utf8')
  // Bỏ script `nomodule`: trình duyệt hiện đại không tải.
  const scripts = [...html.matchAll(/<script\b[^>]*\bsrc="(\/[^"?]+\.js)[^"]*"[^>]*>/g)].filter(
    ([tag]) => !/\bnomodule\b/i.test(tag),
  )
  const size = [...new Set(scripts.map((m) => m[1]))].reduce(
    (sum, src) => sum + gzipSize(path.join(webDir, decodeURIComponent(src))),
    0,
  )
  largest = Math.max(largest, size)
  const name = path.relative(webDir, page)
  const max = name === POS_PAGE ? POS_JS_MAX : PAGE_JS_MAX
  if (size > max) errors.push(`${name}: JS ban đầu ${kb(size)} vượt ${kb(max)}`)
}
// Đo được 0 nghĩa là không nhận ra thẻ script nào, không phải trang không có JS.
if (largest === 0) errors.push('không đo được JS của trang nào')
console.log(`web, JS ban đầu của trang lớn nhất (gzip): ${kb(largest)}`)

if (errors.length) {
  console.error(`check-size thất bại:\n- ${errors.join('\n- ')}`)
  process.exit(1)
}
