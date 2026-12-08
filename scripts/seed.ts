// pnpm db:seed [--staging | --production] – tạo Admin đầu tiên, cửa hàng và kho mặc định.
// Mặc định ghi vào D1 local. Mật khẩu lấy từ SEED_ADMIN_PASSWORD, tên từ SEED_ADMIN_USERNAME.
import { execFileSync } from 'node:child_process'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { createInterface } from 'node:readline/promises'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { buildSeedSql } from '../apps/worker/src/db/seed'
import { hashPassword } from '../apps/worker/src/lib/password'
import { PASSWORD_MAX_LENGTH } from '../packages/shared/src/schemas/auth'

const MIN_PASSWORD_LENGTH = 8
const worker = fileURLToPath(new URL('../apps/worker/', import.meta.url))
// Đường dẫn tương đối để không phải bọc nháy khi chạy qua shell trên Windows.
const SQL_FILE = '.wrangler/seed.sql'

const { values } = parseArgs({
  options: { staging: { type: 'boolean' }, production: { type: 'boolean' } },
})
if (values.staging && values.production) throw new Error('Chỉ chọn một môi trường.')

// Hook của agent không nhìn thấy lệnh wrangler bên trong script, nên D1 thật phải do người xác nhận.
const remote = (['staging', 'production'] as const).find((name) => values[name])
if (remote) {
  if (!process.stdin.isTTY) throw new Error('Ghi vào D1 thật phải chạy trong terminal tương tác.')
  const prompt = createInterface({ input: process.stdin, output: process.stdout })
  const answer = await prompt.question(`Ghi vào D1 ${remote}. Gõ "${remote}" để tiếp tục: `)
  prompt.close()
  if (answer !== remote) throw new Error('Đã huỷ.')
}

const password = process.env.SEED_ADMIN_PASSWORD ?? ''
// Dài hơn mức API đăng nhập nhận thì tạo ra Admin không đăng nhập được.
if (password.length < MIN_PASSWORD_LENGTH || password.length > PASSWORD_MAX_LENGTH) {
  const range = `${String(MIN_PASSWORD_LENGTH)}–${String(PASSWORD_MAX_LENGTH)}`
  throw new Error(`Đặt SEED_ADMIN_PASSWORD, dài ${range} ký tự.`)
}

const statements = buildSeedSql({
  username: process.env.SEED_ADMIN_USERNAME ?? 'admin',
  passwordHash: await hashPassword(password),
})

// Production là môi trường gốc trong wrangler.jsonc, tức tên rỗng.
const WRANGLER_TARGET = { staging: ['--remote', '--env=staging'], production: ['--remote', '--env='] }
const target = remote ? WRANGLER_TARGET[remote] : ['--local']

mkdirSync(`${worker}.wrangler`, { recursive: true })
writeFileSync(`${worker}${SQL_FILE}`, `${statements.join(';\n')};\n`)
try {
  const command = ['--filter', '@kimhuyhoang/worker', 'exec', 'wrangler', 'd1', 'execute', 'DB']
  execFileSync('pnpm', [...command, ...target, `--file=${SQL_FILE}`], {
    cwd: worker,
    stdio: 'inherit',
    shell: process.platform === 'win32',
  })
} finally {
  // File chứa hash mật khẩu.
  rmSync(`${worker}${SQL_FILE}`, { force: true })
}
process.stdout.write('Xong. Bảng đã có dữ liệu được giữ nguyên, kể cả mật khẩu cũ.\n')
