// pnpm db:reconcile [--staging | --production] – đối soát tồn kho và công nợ với sổ (R1, R11).
// Chỉ đọc. Mặc định đọc D1 local. Thoát mã 1 nếu có dòng lệch.
import { parseArgs } from 'node:util'
import { RECONCILE_CHECKS } from '../apps/worker/src/db/reconcile'
import { queryD1, REMOTE_TARGETS } from './d1'

const { values } = parseArgs({
  options: { staging: { type: 'boolean' }, production: { type: 'boolean' } },
})
if (values.staging && values.production) throw new Error('Chỉ chọn một môi trường.')

const remote = (['staging', 'production'] as const).find((name) => values[name])
const target = remote ? REMOTE_TARGETS[remote] : ['--local']

for (const { name, sql } of RECONCILE_CHECKS) {
  const rows = queryD1(sql, target)
  if (rows.length === 0) {
    process.stdout.write(`KHỚP  ${name}\n`)
    continue
  }
  process.stdout.write(`LỆCH  ${name}: ${String(rows.length)} dòng\n`)
  process.stdout.write(`${JSON.stringify(rows, null, 2)}\n`)
  process.exitCode = 1
}
