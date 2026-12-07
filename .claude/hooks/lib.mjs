// Tiện ích dùng chung cho các hook của Claude Code. Chỉ dùng thư viện có sẵn của Node.
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'

export const projectDir = process.env.CLAUDE_PROJECT_DIR || process.cwd()

/** Đọc JSON sự kiện mà Claude Code gửi qua stdin. */
export function readInput() {
  try {
    const raw = readFileSync(0, 'utf8')
    return raw ? JSON.parse(raw) : {}
  } catch {
    return {}
  }
}

/** Đường dẫn tương đối so với gốc repo, luôn dùng dấu "/". */
export function relPath(filePath) {
  if (!filePath) return ''
  const abs = path.isAbsolute(filePath) ? filePath : path.join(projectDir, filePath)
  return path.relative(projectDir, abs).split(path.sep).join('/')
}

/** File đã có trong commit HEAD hay chưa (file mới thì trả false). */
export function existsInHead(rel) {
  try {
    execFileSync('git', ['cat-file', '-e', `HEAD:${rel}`], { cwd: projectDir, stdio: 'ignore' })
    return true
  } catch {
    return false
  }
}

/** Trả quyết định cho PreToolUse: 'deny' chặn hẳn, 'ask' hỏi chủ dự án. */
export function decide(decision, reason) {
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: decision,
        permissionDecisionReason: reason,
      },
    }),
  )
  process.exit(0)
}

/** Có script trong package.json gốc không (trước issue #1 thì chưa có). */
export function hasScript(name) {
  const pkg = path.join(projectDir, 'package.json')
  if (!existsSync(pkg)) return false
  try {
    return Boolean(JSON.parse(readFileSync(pkg, 'utf8')).scripts?.[name])
  } catch {
    return false
  }
}

export function hasLocalBin(name) {
  const bin = path.join(projectDir, 'node_modules', '.bin', name)
  return existsSync(bin) || existsSync(`${bin}.cmd`)
}

/** Báo lỗi cho Claude (exit 2: stderr được gửi lại cho AI). */
export function feedback(message) {
  process.stderr.write(`${message}\n`)
  process.exit(2)
}
