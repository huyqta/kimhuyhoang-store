// Chạy wrangler trên D1 của worker, dùng chung cho các script seed.
import { execFileSync } from 'node:child_process'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const worker = fileURLToPath(new URL('../apps/worker/', import.meta.url))
// Đường dẫn tương đối để không phải bọc nháy khi chạy qua shell trên Windows.
const SQL_FILE = '.wrangler/seed.sql'

const shell = process.platform === 'win32'
const d1Args = (args: string[]) => ['--filter', '@kimhuyhoang/worker', 'exec', 'wrangler', 'd1', ...args]

export function wranglerD1(args: string[]): void {
  execFileSync('pnpm', d1Args(args), { cwd: worker, stdio: 'inherit', shell })
}

// Production là môi trường gốc trong wrangler.jsonc, tức tên rỗng.
export const REMOTE_TARGETS = {
  staging: ['--remote', '--env=staging'],
  production: ['--remote', '--env='],
}

/** Chạy một câu SQL và trả các dòng kết quả. */
export function queryD1(sql: string, target: string[]): unknown[] {
  // `--file` trên D1 thật không trả dòng kết quả, nên phải dùng `--command`.
  const oneLine = sql.replace(/\s+/g, ' ')
  const command = `--command=${oneLine}`
  const args = ['execute', 'DB', ...target, '--json', shell ? `"${command}"` : command]
  const output = execFileSync('pnpm', d1Args(args), {
    cwd: worker,
    stdio: ['inherit', 'pipe', 'inherit'],
    encoding: 'utf8',
    shell,
  })
  const [result] = JSON.parse(output) as [{ results: unknown[] }]
  return result.results
}

/** `target` là cờ chọn D1 của wrangler, ví dụ `['--local']`. */
export function executeSql(statements: string[], target: string[]): void {
  mkdirSync(`${worker}.wrangler`, { recursive: true })
  writeFileSync(`${worker}${SQL_FILE}`, `${statements.join(';\n')};\n`)
  try {
    wranglerD1(['execute', 'DB', ...target, `--file=${SQL_FILE}`])
  } finally {
    // File chứa hash mật khẩu.
    rmSync(`${worker}${SQL_FILE}`, { force: true })
  }
}
