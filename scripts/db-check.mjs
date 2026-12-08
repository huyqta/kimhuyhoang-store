// pnpm db:check – schema Drizzle không được lệch migration đã commit (docs/conventions/database.md).
import { execFileSync } from 'node:child_process'
import { cpSync, readdirSync, rmSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const worker = fileURLToPath(new URL('../apps/worker/', import.meta.url))
// drizzle-kit chỉ nhận đường dẫn `out` tương đối.
const COPY = '.db-check'

const drizzleKit = (...args) =>
  execFileSync('pnpm', ['--silent', 'run', 'db:kit', ...args], {
    cwd: worker,
    encoding: 'utf8',
    shell: process.platform === 'win32',
  })

const files = (dir) => readdirSync(`${worker}${dir}`, { recursive: true }).sort().join('\n')

const fail = (message) => {
  console.error(`db:check thất bại: ${message}`)
  process.exitCode = 1
}

rmSync(`${worker}${COPY}`, { recursive: true, force: true })
try {
  drizzleKit('check')
  cpSync(`${worker}migrations`, `${worker}${COPY}`, { recursive: true })
  const output = drizzleKit('generate', '--dialect=sqlite', '--schema=./src/db/schema', `--out=./${COPY}`)
  // drizzle-kit có thể thoát mã 0 khi lỗi, nên đòi đúng thông báo "không có gì thay đổi".
  if (!output.includes('No schema changes') || files(COPY) !== files('migrations')) {
    fail(`schema lệch migration. Chạy \`pnpm db:generate\` rồi commit.\n${output}`)
  }
} catch (error) {
  fail(`${error.stdout ?? ''}${error.stderr ?? error.message}`)
} finally {
  rmSync(`${worker}${COPY}`, { recursive: true, force: true })
}
