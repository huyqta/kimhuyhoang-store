// Chạy Prettier/ESLint cho git hooks và hook của Claude Code.
// Gọi thẳng file JS bằng node, không qua shell: cmd.exe hiểu sai đường dẫn có ( ) & hay khoảng trắng.
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import path from 'node:path'

const TOOLS = {
  prettier: { label: 'Prettier', script: 'bin/prettier.cjs' },
  eslint: { label: 'ESLint', script: 'bin/eslint.js' },
}

/**
 * Trả null nếu công cụ chưa cài hoặc chạy đạt. Ngược lại trả { broken, message, output };
 * `broken` = công cụ không chạy được, khác với trường hợp code chưa đạt.
 */
export function runTool(root, tool, args) {
  const { label, script } = TOOLS[tool]
  const home = path.join(root, 'node_modules', tool)
  if (!existsSync(path.join(home, 'package.json'))) return null

  const node = (argv) =>
    spawnSync(process.execPath, [path.join(home, script), ...argv], {
      cwd: root,
      encoding: 'utf8',
      maxBuffer: 10 * 1024 * 1024,
    })
  const { status, stdout, stderr, error } = node(args)
  if (status === 0) return null

  // Mã 1 là code chưa đạt, nhưng node cũng thoát mã 1 khi cài đặt hỏng: thử --version để phân biệt.
  const broken = status !== 1 || node(['--version']).status !== 0
  return {
    broken,
    message: broken
      ? `${label} không chạy được (${error?.message ?? `mã thoát ${status}`}): kiểm tra cài đặt, cấu hình hoặc cú pháp file.`
      : `${label} báo code chưa đạt.`,
    output: `${stdout ?? ''}${stderr ?? ''}`.trim(),
  }
}
