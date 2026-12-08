// Chạy wrangler trên D1 của worker, dùng chung cho các script seed.
import { execFileSync } from 'node:child_process'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const worker = fileURLToPath(new URL('../apps/worker/', import.meta.url))
// Đường dẫn tương đối để không phải bọc nháy khi chạy qua shell trên Windows.
const SQL_FILE = '.wrangler/seed.sql'

export function wranglerD1(args: string[]): void {
  execFileSync('pnpm', ['--filter', '@kimhuyhoang/worker', 'exec', 'wrangler', 'd1', ...args], {
    cwd: worker,
    stdio: 'inherit',
    shell: process.platform === 'win32',
  })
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
