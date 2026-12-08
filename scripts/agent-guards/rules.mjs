// Luật chặn dùng chung cho Claude Code hooks (.claude/hooks) và git hooks (.githooks).
// Chỉ dùng thư viện có sẵn của Node. Trả về { decision: 'allow' | 'ask' | 'deny', reason }.

const SECRET_FILE = [/(^|\/)\.dev\.vars(\..*)?$/, /(^|\/)\.env(\..*)?$/]
const SECRET_EXAMPLE = /\.example$/
const MIGRATION = /^apps\/worker\/migrations\/.+\.(sql|json)$/
const PROTECTED = [
  /(^|\/)AGENTS\.md$/,
  /(^|\/)CLAUDE\.md$/,
  /^\.claude\//,
  /^\.agents\//,
  /^\.githooks\//,
  /^scripts\/agent-guards\//,
  /^\.github\/workflows\//,
  /^docs\/adr\/\d{4}-.+\.md$/,
  /^docs\/conventions\//,
]

const allow = { decision: 'allow', reason: '' }

/** Kiểm tra một file sắp bị sửa. `committed` = file đã có trong HEAD. */
export function checkFile(rel, committed) {
  if (!rel) return allow
  if (SECRET_FILE.some((re) => re.test(rel)) && !SECRET_EXAMPLE.test(rel)) {
    return { decision: 'deny', reason: `Không được đọc/sửa/commit file bí mật (${rel}).` }
  }
  if (MIGRATION.test(rel) && committed) {
    return {
      decision: 'deny',
      reason: `Migration ${rel} đã commit, không được sửa hay xoá. Hãy tạo migration mới.`,
    }
  }
  if (PROTECTED.some((re) => re.test(rel)) && committed) {
    return {
      decision: 'ask',
      reason: `${rel} là file luật/hạ tầng đã chốt. Chỉ sửa khi issue yêu cầu rõ và chủ dự án đồng ý.`,
    }
  }
  return allow
}

export const MIGRATION_JOURNAL = 'apps/worker/migrations/meta/_journal.json'

/**
 * drizzle-kit ghi thêm vào journal mỗi khi sinh migration. Chỉ chấp nhận thêm mục vào cuối:
 * mọi mục cũ và phần còn lại của file phải giữ nguyên. Chỉ git hook dùng; checkFile vẫn chặn sửa tay.
 */
export function isJournalAppend(before, after) {
  try {
    const { entries: oldEntries, ...oldMeta } = JSON.parse(before)
    const { entries: newEntries, ...newMeta } = JSON.parse(after)
    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
    return same(oldMeta, newMeta) && same(oldEntries, newEntries.slice(0, oldEntries.length))
  } catch {
    return false
  }
}

const DENY_COMMANDS = [
  [/git\s+push\b[^\n]*(--force\b|\s-f\b|--force-with-lease\b)/, 'Cấm force push.'],
  [/git\s+push\b[^\n]*\s(\S+:)?main(\s|$)/, 'Cấm push thẳng lên main. Hãy push nhánh và mở PR.'],
  [/git\s+(reset\s+--hard|clean\s+-[a-z]*f)/, 'Lệnh xoá thay đổi không hoàn tác được; hãy hỏi chủ dự án.'],
  [/git\s+config\b[^\n]*core\.hooksPath/, 'Không được đổi core.hooksPath (tắt git hooks).'],
  [/--no-verify\b/, 'Không bỏ qua kiểm tra (--no-verify).'],
  [/wrangler[^\n]*\bdeploy\b[^\n]*(--env[ =]production|-e[ =]production)/, 'Chỉ CI được deploy production.'],
  [/wrangler[^\n]*\bsecret\b/, 'Secret chỉ do chủ dự án đặt.'],
  [/(cat|less|more|head|tail|type|grep|sed|awk)\b[^\n]*(\.dev\.vars|\.env\b)/, 'Không đọc file bí mật.'],
  [/\brm\s+-[a-z]*r[a-z]*f?\s+(\/|~|\.\s|\.$|\*)/, 'Lệnh xoá diện rộng bị chặn.'],
]

const ASK_COMMANDS = [
  [/wrangler[^\n]*\bd1\b[^\n]*--remote\b/, 'Lệnh này chạy trên D1 thật (remote).'],
  [/wrangler[^\n]*\b(r2|kv)\b[^\n]*\b(delete|put)\b/, 'Lệnh này ghi/xoá dữ liệu thật trên Cloudflare.'],
  [/wrangler[^\n]*\bdeploy\b/, 'Deploy lên Cloudflare (staging).'],
  [
    /\b(pnpm|npm|yarn)\b[^\n|;&]*\sadd\s|\b(pnpm|npm)\s+(install|i)\s+(-\S+\s+)*[^-\s]/,
    'Thêm thư viện: phải nằm trong docs/conventions/dependencies.md.',
  ],
  [/gh\s+(pr\s+merge|release|repo\s+edit|issue\s+(close|delete))/, 'Thao tác thay đổi trạng thái trên GitHub.'],
]

/** Kiểm tra một lệnh shell sắp chạy (dùng cho agent; git hooks không cần). */
export function checkCommand(cmd) {
  if (!cmd) return allow
  for (const [re, reason] of DENY_COMMANDS) if (re.test(cmd)) return { decision: 'deny', reason }
  for (const [re, reason] of ASK_COMMANDS) if (re.test(cmd)) return { decision: 'ask', reason }
  return allow
}
