// Cấm tắt hay đổi luật ESLint cho cả file: ESLint không tự chặn được vì lệnh tắt cũng tắt luôn luật chặn.
// `eslint-disable-next-line` / `-line` vẫn được phép khi có lý do (AGENTS.md §4).
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'

// Khớp cả `eslint-disable` lẫn cấu hình inline dạng `eslint <luật>: off`.
const WHOLE_FILE_DISABLE = /\/\*\s*eslint(-disable)?(?![-\w])/

const files = execFileSync(
  'git',
  ['ls-files', '-z', '--cached', '--others', '--exclude-standard', '*.ts', '*.tsx', '*.js', '*.mjs', '*.cjs'],
  { encoding: 'utf8' },
)
  .split('\0')
  // File đã track nhưng vừa xoá vẫn được git liệt kê.
  .filter((file) => file && file !== 'scripts/check-lint-directives.mjs' && existsSync(file))

const offenders = files.filter((file) => WHOLE_FILE_DISABLE.test(readFileSync(file, 'utf8')))
if (offenders.length) {
  console.error(`Cấm tắt luật ESLint cho cả file:\n- ${offenders.join('\n- ')}`)
  process.exit(1)
}
