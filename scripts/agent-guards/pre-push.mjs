// Git pre-push: chặn push lên main; chạy `pnpm verify:quick` trước khi đẩy code lên.
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'

const root = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim()

// stdin: "<local ref> <local sha> <remote ref> <remote sha>" mỗi dòng.
const lines = readFileSync(0, 'utf8').split('\n').filter(Boolean)
for (const line of lines) {
  const [, , remoteRef] = line.split(' ')
  if (remoteRef === 'refs/heads/main' && process.env.ALLOW_PUSH_MAIN !== '1') {
    console.error('pre-push bị chặn: không push thẳng lên main. Hãy push nhánh và mở PR.')
    process.exit(1)
  }
}

const pkg = path.join(root, 'package.json')
const hasQuick = existsSync(pkg) && Boolean(JSON.parse(readFileSync(pkg, 'utf8')).scripts?.['verify:quick'])
if (hasQuick) {
  try {
    execFileSync('pnpm', ['-s', 'verify:quick'], {
      cwd: root,
      stdio: 'inherit',
      shell: process.platform === 'win32',
    })
  } catch {
    console.error('pre-push bị chặn: pnpm verify:quick chưa xanh.')
    process.exit(1)
  }
}
