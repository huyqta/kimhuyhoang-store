// Chạy sau `next build`. Bản build trên Windows ghi file prefetch thành thư mục lồng nhau
// (`__next.pos/__PAGE__.txt`) vì Next chỉ đổi "/" thành "." trong đường dẫn, còn trình duyệt xin
// `__next.pos.__PAGE__.txt` và nhận 404. Bản build trên Linux đã đúng tên nên không có gì để làm.
import { readdirSync, renameSync, rmSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const webDir = fileURLToPath(new URL('../apps/web/out', import.meta.url))

const nested = new Set()
let moved = 0
for (const entry of readdirSync(webDir, { recursive: true, withFileTypes: true })) {
  if (!entry.isFile()) continue
  const parts = path.relative(webDir, path.join(entry.parentPath, entry.name)).split(path.sep)
  const start = parts.findIndex((part) => part.startsWith('__next.'))
  if (start === -1 || start === parts.length - 1) continue
  const parent = path.join(webDir, ...parts.slice(0, start))
  renameSync(path.join(webDir, ...parts), path.join(parent, parts.slice(start).join('.')))
  nested.add(path.join(parent, parts[start]))
  moved += 1
}
for (const directory of nested) rmSync(directory, { recursive: true })
console.log(`flatten-segments: ${String(moved)} file`)
