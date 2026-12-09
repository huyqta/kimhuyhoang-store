// So dependency của mọi workspace với allowlist trong docs/conventions/dependencies.md.
import { existsSync, readdirSync, readFileSync } from 'node:fs'

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

const codeSpans = (text) => [...text.matchAll(/`([^`]+)`/g)].map((m) => m[1])

/** Tên gói được phép của một mục `## ...`: cột đầu của bảng, hoặc đoạn văn liệt kê. */
function allowedIn(markdown, heading) {
  const section = markdown.split(/^## /m).find((part) => part.startsWith(heading))
  if (!section) throw new Error(`Không thấy mục "## ${heading}" trong dependencies.md`)
  const lines = section.split('\n').slice(1)
  const rows = lines.filter((line) => line.startsWith('|'))
  const sources = rows.length
    ? rows.map((row) => row.split('|')[1] ?? '')
    : lines.filter((line) => !line.startsWith('Không dùng'))
  const names = sources.flatMap(codeSpans)
  // Hai mục allowlist mô tả bằng chữ thay vì tên gói.
  if (sources.some((s) => s.includes('plugin chính thức'))) names.push('@tailwindcss/*')
  if (sources.some((s) => s.includes('SheetJS'))) names.push('xlsx')
  return names
}

const matches = (name, pattern) =>
  pattern.endsWith('/*') ? name.startsWith(pattern.slice(0, -1)) : name === pattern

const allowlist = read('docs/conventions/dependencies.md')
const dev = allowedIn(allowlist, 'Dev dependencies')
const runtime = {
  'apps/worker': allowedIn(allowlist, 'apps/worker'),
  'apps/web': allowedIn(allowlist, 'apps/web'),
  'packages/shared': allowedIn(allowlist, 'packages/shared'),
}

const catalog = new Map(
  [...read('pnpm-workspace.yaml').matchAll(/^ {2}'?([@\w./-]+)'?: (\S+)$/gm)].map((m) => [m[1], m[2]]),
)
const EXACT_VERSION = /^\d+\.\d+\.\d+(-[\w.]+)?$/
// Ngoại lệ duy nhất: SheetJS cài từ CDN chính thức; URL phải mang số phiên bản.
const SHEETJS_URL = /^https:\/\/cdn\.sheetjs\.com\/xlsx-(\d+\.\d+\.\d+)\/xlsx-\1\.tgz$/
const isPinned = (name, version) => (name === 'xlsx' ? SHEETJS_URL : EXACT_VERSION).test(version)

const workspaces = ['.']
for (const group of ['apps', 'packages']) {
  for (const entry of readdirSync(new URL(`../${group}`, import.meta.url))) {
    if (existsSync(new URL(`../${group}/${entry}/package.json`, import.meta.url))) {
      workspaces.push(`${group}/${entry}`)
    }
  }
}

const errors = []
for (const [name, version] of catalog) {
  if (!isPinned(name, version)) errors.push(`catalog: ${name} phải ghim phiên bản chính xác (${version})`)
}
for (const workspace of workspaces) {
  const pkg = JSON.parse(read(`${workspace}/package.json`))
  for (const field of ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies']) {
    for (const [name, version] of Object.entries(pkg[field] ?? {})) {
      if (name.startsWith('@kimhuyhoang/') && version.startsWith('workspace:')) continue
      const allowed = field === 'dependencies' ? (runtime[workspace] ?? []) : dev
      // Công cụ build của web (Tailwind) nằm ở devDependencies nhưng thuộc allowlist của web.
      const patterns = field === 'dependencies' ? allowed : [...allowed, ...(runtime[workspace] ?? [])]
      if (!patterns.some((p) => matches(name, p))) {
        errors.push(`${workspace}: ${name} (${field}) không có trong allowlist`)
      }
      if (version !== 'catalog:' || !catalog.has(name)) {
        errors.push(`${workspace}: ${name} phải dùng "catalog:" và có trong pnpm-workspace.yaml`)
      }
    }
  }
}

if (errors.length) {
  console.error(`check-deps thất bại:\n- ${errors.join('\n- ')}`)
  process.exit(1)
}
