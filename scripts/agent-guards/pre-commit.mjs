// Git pre-commit: chạy với MỌI công cụ (Claude Code, Antigravity, commit tay).
// 1) Chặn commit file bí mật, sửa/xoá migration đã commit.
// 2) File luật/hạ tầng: chỉ cho commit khi người đặt ALLOW_PROTECTED_EDIT=1 (chủ dự án tự quyết).
// 3) Prettier + ESLint cho file mã nguồn đang stage (nếu harness đã cài – issue #1).
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { checkFile, isJournalAppend, MIGRATION_JOURNAL } from './rules.mjs'

const root = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim()
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' })

const hasHead = (() => {
  try {
    git('rev-parse', '--verify', 'HEAD')
    return true
  } catch {
    return false
  }
})()
const inHead = (rel) => {
  if (!hasHead) return false
  try {
    execFileSync('git', ['cat-file', '-e', `HEAD:${rel}`], { cwd: root, stdio: 'ignore' })
    return true
  } catch {
    return false
  }
}

// Dòng dạng "M\tpath" hoặc "R100\told\tnew".
const staged = git('diff', '--cached', '--name-status', '-z')
  .split('\0')
  .filter(Boolean)
const entries = []
for (let i = 0; i < staged.length; ) {
  const status = staged[i++]
  if (status.startsWith('R') || status.startsWith('C')) {
    entries.push({ status: 'D', file: staged[i++] })
    entries.push({ status: 'A', file: staged[i++] })
  } else {
    entries.push({ status, file: staged[i++] })
  }
}

const errors = []
const needApproval = []
// So bản trong HEAD với bản đang stage (không phải bản trên đĩa).
const appendsToJournal = ({ status, file }) =>
  status === 'M' &&
  file === MIGRATION_JOURNAL &&
  isJournalAppend(git('show', `HEAD:${file}`), git('show', `:${file}`))

for (const entry of entries) {
  if (appendsToJournal(entry)) continue
  const { file } = entry
  const { decision, reason } = checkFile(file, inHead(file))
  if (decision === 'deny') errors.push(reason)
  if (decision === 'ask') needApproval.push(reason)
}
if (needApproval.length && process.env.ALLOW_PROTECTED_EDIT !== '1') {
  errors.push(
    ...needApproval,
    'Nếu chủ dự án đã đồng ý: commit lại với ALLOW_PROTECTED_EDIT=1 (chỉ người, không phải AI, được đặt biến này).',
  )
}
if (errors.length) {
  console.error(`pre-commit bị chặn:\n- ${errors.join('\n- ')}`)
  process.exit(1)
}

// Format + lint file mã nguồn đang stage (bỏ qua nếu chưa cài công cụ).
const bin = (name) => {
  const p = path.join(root, 'node_modules', '.bin', name)
  return existsSync(p) || existsSync(`${p}.cmd`) ? p : null
}
const files = entries
  .filter((e) => e.status !== 'D' && existsSync(path.join(root, e.file)))
  .map((e) => e.file)
const run = (cmd, args) =>
  execFileSync(cmd, args, { cwd: root, stdio: 'inherit', shell: process.platform === 'win32' })
try {
  const fmt = files.filter((f) => /\.(ts|tsx|js|mjs|cjs|json|md|css|yml|yaml)$/.test(f))
  if (fmt.length && bin('prettier')) run(bin('prettier'), ['--check', ...fmt])
  const lint = files.filter((f) => /\.(ts|tsx|js|mjs|cjs)$/.test(f))
  if (lint.length && bin('eslint')) run(bin('eslint'), ['--max-warnings', '0', '--no-warn-ignored', ...lint])
} catch {
  console.error('pre-commit: Prettier/ESLint chưa đạt. Sửa lỗi rồi commit lại (không dùng --no-verify).')
  process.exit(1)
}
