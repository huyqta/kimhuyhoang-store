// PreToolUse (Edit/Write): chặn sửa file bí mật, migration đã commit; hỏi trước khi sửa file "luật".
import { decide, existsInHead, readInput, relPath } from './lib.mjs'

const input = readInput()
const rel = relPath(input.tool_input?.file_path ?? input.tool_input?.notebook_path)
if (!rel) process.exit(0)

// 1. File bí mật: không bao giờ đọc/sửa.
if (/(^|\/)\.dev\.vars(\..*)?$/.test(rel) || /(^|\/)\.env(\..*)?$/.test(rel)) {
  decide('deny', `Không được sửa file bí mật (${rel}). Secret chỉ do chủ dự án quản lý.`)
}

// 2. Migration đã commit: bất biến (docs/conventions/database.md).
if (/^apps\/worker\/migrations\/.+\.(sql|json)$/.test(rel) && existsInHead(rel)) {
  decide(
    'deny',
    `Migration ${rel} đã commit, không được sửa. Hãy tạo migration mới (pnpm db:generate hoặc file SQL mới).`,
  )
}

// 3. File luật / hạ tầng đã có: chỉ sửa khi issue yêu cầu → hỏi chủ dự án.
const protectedPatterns = [
  /^CLAUDE\.md$/,
  /(^|\/)CLAUDE\.md$/,
  /^\.claude\//,
  /^\.github\/workflows\//,
  /^docs\/adr\/\d{4}-.+\.md$/,
  /^docs\/conventions\//,
]
if (protectedPatterns.some((p) => p.test(rel)) && existsInHead(rel)) {
  decide(
    'ask',
    `${rel} là file luật/hạ tầng đã chốt. Chỉ sửa khi issue yêu cầu rõ; cần chủ dự án đồng ý.`,
  )
}

process.exit(0)
