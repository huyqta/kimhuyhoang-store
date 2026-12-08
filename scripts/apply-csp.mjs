// Chạy sau `next build`. Static export có script inline và không dùng nonce được, nên mỗi trang
// nhận một <meta> CSP liệt kê hash script của chính nó. Trình duyệt áp đồng thời với header trong
// _headers, kết quả là chỉ script có hash mới chạy.
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const webDir = fileURLToPath(new URL('../apps/web/out', import.meta.url))
// <meta> chỉ có hiệu lực với phần đứng sau nó; đặt sau charset để charset vẫn nằm đầu file.
const ANCHOR = '<meta charSet="utf-8"/>'

const sha256 = (text) => `'sha256-${createHash('sha256').update(text).digest('base64')}'`

const pages = readdirSync(webDir, { recursive: true }).filter((name) => name.endsWith('.html'))
for (const page of pages) {
  const file = path.join(webDir, page)
  const html = readFileSync(file, 'utf8')
  const hashes = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)]
    .filter(([, attributes]) => !/\ssrc=/.test(attributes))
    .map(([, , body]) => sha256(body))
  const sources = ["'self'", ...new Set(hashes)].join(' ')
  const meta = `<meta http-equiv="Content-Security-Policy" content="script-src ${sources}"/>`
  if (!html.includes(ANCHOR)) {
    console.error(`apply-csp: ${page} không có ${ANCHOR}`)
    process.exit(1)
  }
  writeFileSync(
    file,
    html.replace(ANCHOR, () => `${ANCHOR}${meta}`),
  )
}
console.log(`apply-csp: ${String(pages.length)} trang`)
