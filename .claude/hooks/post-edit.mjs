// PostToolUse (Edit/Write): format + lint file vừa sửa; lỗi lint được gửi lại cho AI để sửa ngay.
import { existsSync } from 'node:fs'
import path from 'node:path'
import { runTool } from '../../scripts/agent-guards/tools.mjs'
import { feedback, projectDir, readInput, relPath } from './lib.mjs'

const rel = relPath(readInput().tool_input?.file_path)
if (!rel || rel.startsWith('..') || !existsSync(path.join(projectDir, rel))) process.exit(0)

// Prettier cho các định dạng hỗ trợ (bỏ qua nếu chưa cài – trước issue #1).
if (/\.(ts|tsx|js|mjs|cjs|json|md|css|yml|yaml)$/.test(rel)) {
  // Bỏ qua kết quả: Prettier lỗi cú pháp sẽ được ESLint/tsc báo ở dưới.
  runTool(projectDir, 'prettier', ['--write', '--log-level', 'warn', rel])
}

// ESLint cho mã nguồn.
if (/\.(ts|tsx|js|mjs|cjs)$/.test(rel)) {
  const failure = runTool(projectDir, 'eslint', ['--max-warnings', '0', '--no-warn-ignored', rel])
  if (failure) {
    const out = failure.output.split('\n').slice(0, 60).join('\n')
    const advice = failure.broken ? '' : ' Sửa theo luật, không tắt rule.'
    feedback(`${failure.message} File: ${rel}.${advice}\n${out}`)
  }
}

process.exit(0)
