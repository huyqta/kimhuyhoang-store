// Stop: trước khi AI kết thúc lượt, nếu có thay đổi code thì chạy `pnpm verify:quick`.
// Đỏ → exit 2 để AI tiếp tục sửa. Có chống lặp vô hạn bằng stop_hook_active.
import { execFileSync } from 'node:child_process'
import { feedback, hasScript, projectDir, readInput } from './lib.mjs'

const input = readInput()
if (input.stop_hook_active) process.exit(0)
if (!hasScript('verify:quick')) process.exit(0) // trước issue #1 chưa có harness

let changed = ''
try {
  changed = execFileSync('git', ['status', '--porcelain'], { cwd: projectDir, encoding: 'utf8' })
} catch {
  process.exit(0)
}
const codeChanged = changed
  .split('\n')
  .some((line) => /\.(ts|tsx|js|mjs|cjs|sql|json)$/.test(line.trim()))
if (!codeChanged) process.exit(0)

try {
  execFileSync('pnpm', ['-s', 'verify:quick'], {
    cwd: projectDir,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    shell: process.platform === 'win32',
  })
} catch (err) {
  const out = `${err.stdout ?? ''}${err.stderr ?? ''}`.trim().split('\n').slice(-80).join('\n')
  feedback(
    `pnpm verify:quick chưa xanh. Sửa lỗi gốc (không tắt kiểm tra, không skip test) rồi mới kết thúc:\n${out}`,
  )
}
process.exit(0)
