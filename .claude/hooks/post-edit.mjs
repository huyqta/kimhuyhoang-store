// PostToolUse (Edit/Write): format + lint file vừa sửa; lỗi lint được gửi lại cho AI để sửa ngay.
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { feedback, hasLocalBin, projectDir, readInput, relPath } from './lib.mjs'

const rel = relPath(readInput().tool_input?.file_path)
if (!rel || rel.startsWith('..') || !existsSync(path.join(projectDir, rel))) process.exit(0)

const run = (bin, args) =>
  execFileSync(path.join(projectDir, 'node_modules', '.bin', bin), args, {
    cwd: projectDir,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    shell: process.platform === 'win32',
  })

// Prettier cho các định dạng hỗ trợ (bỏ qua nếu chưa cài – trước issue #1).
if (/\.(ts|tsx|js|mjs|cjs|json|md|css|yml|yaml)$/.test(rel) && hasLocalBin('prettier')) {
  try {
    run('prettier', ['--write', '--log-level', 'warn', rel])
  } catch {
    // Prettier lỗi cú pháp sẽ được ESLint/tsc báo ở dưới.
  }
}

// ESLint cho mã nguồn.
if (/\.(ts|tsx|js|mjs|cjs)$/.test(rel) && hasLocalBin('eslint')) {
  try {
    run('eslint', ['--max-warnings', '0', '--no-warn-ignored', rel])
  } catch (err) {
    const out = `${err.stdout ?? ''}${err.stderr ?? ''}`.trim().split('\n').slice(0, 60).join('\n')
    feedback(`ESLint báo lỗi ở ${rel}. Sửa theo luật, không tắt rule:\n${out}`)
  }
}

process.exit(0)
