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

// Option chung đứng giữa `git` và lệnh con (`-C <dir>`, `-c <key=value>`, `--no-pager`…).
const GIT_ARG = String.raw`(?:"[^"]*"|'[^']*'|[^\s"'])+`
// Các nhánh phải loại trừ nhau, nếu không regex backtracking theo cấp số nhân.
const GIT_VALUE_FLAG = String.raw`(?:-[Cc]|--(?:git-dir|work-tree|namespace|config-env))`
const GIT_OPTION = String.raw`(?:${GIT_VALUE_FLAG}\s+${GIT_ARG}|(?!${GIT_VALUE_FLAG}(?!\S))--?[A-Za-z][\w-]*(?:=${GIT_ARG})?)`
const GIT_OPTIONS = new RegExp(String.raw`\bgit(?:\s+${GIT_OPTION})+(?=\s)`, 'g')

const HOOKS_PATH_REASON = 'Không được đổi core.hooksPath (tắt git hooks).'

const DENY_COMMANDS = [
  [/git\s+push\b[^\n]*(--force\b|\s-f\b|--force-with-lease\b)/, 'Cấm force push.'],
  // Refspec bắt đầu bằng `+` cũng là force push.
  [/git\s+push\b[^\n]*\s["']?\+["']?[\w$*:@]/, 'Cấm force push.'],
  [
    // Đích có thể là `main`, `x:main`, `refs/heads/main`, nằm trong nháy hoặc sát `)`.
    /git\s+push\b[^\n]*[\s:]["']?\+?["']?(?:(?:refs\/)?heads\/)?main(?=[\s"'`)}<>|&;]|$)/,
    'Cấm push thẳng lên main. Hãy push nhánh và mở PR.',
  ],
  [/git\s+(reset\s+--hard|clean\s+-[a-z]*f)/, 'Lệnh xoá thay đổi không hoàn tác được; hãy hỏi chủ dự án.'],
  [
    // Chỉ cho đọc bằng --get / --get-all; mọi dạng khác có thể đổi giá trị.
    // Tên khoá git không phân biệt hoa thường.
    /git\s+config\b(?!(\s+--(local|global|system|worktree|show-origin|show-scope))*\s+--get(-all)?\s+core\.hooksPath\b)[^\n]*core\.hooksPath/i,
    HOOKS_PATH_REASON,
  ],
  [
    // Ghi đè cho một lệnh. Chỉ xét ở vị trí option chung, không xét trong tham số của lệnh con.
    new RegExp(
      String.raw`\bgit(?:\s+${GIT_OPTION})*?\s+(?:-c\s+|--config-env(?:=|\s+))["']?core\.hookspath\b`,
      'i',
    ),
    HOOKS_PATH_REASON,
  ],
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

// Ký tự thoát, cú pháp khó phân tích, dấu nháy, ngoặc và dấu ngăn lệnh.
// `>|` là chuyển hướng, không phải pipe.
const SHELL_TOKEN =
  /\\.|\$[{(]|\$(?=')|<<|(?<![^\s;&|()])(?:#|case(?=\s))|["'`()]|&&|(?<!>)\||;|\n/gs
// Sau các ký hiệu này không còn biết chắc đâu là nháy, đâu là dấu ngăn lệnh.
const OPAQUE_BARE = new Set(['$', '${', '<<', '#', 'case'])
const OPAQUE_IN_DOUBLE_QUOTES = new Set(['$(', '${', '`'])

/**
 * Tách chuỗi lệnh tại && || ; | và xuống dòng để mỗi luật chỉ xét trong một lệnh.
 * Không tách bên trong nháy hay ngoặc: tách nhầm sẽ để lọt, vd. `git push $(a | b) main`.
 * Gặp cú pháp không hiểu thì ngừng tách, phần còn lại được xét như một lệnh (thà chặn nhầm).
 */
function splitCommands(cmd) {
  // Nối dòng của sh (`\`) và PowerShell (backtick, giữ lại vì sh có thể dùng nó để đóng lệnh con).
  const text = cmd.replace(/\\\r?\n/g, ' ').replace(/(\s`)\r?\n/g, '$1 ')
  const parts = []
  let start = 0
  let quote = ''
  let depth = 0
  for (const { 0: token, index } of text.matchAll(SHELL_TOKEN)) {
    if (quote === '"' && OPAQUE_IN_DOUBLE_QUOTES.has(token)) break
    if (quote) {
      // Trong nháy đơn, `\` là ký tự thường nên `\'` vẫn đóng nháy.
      if (token === quote || (quote === "'" && token === "\\'")) quote = ''
    } else if (OPAQUE_BARE.has(token)) break
    else if (token === '"' || token === "'" || token === '`') quote = token
    else if (token === '(' || token === '$(') depth++
    else if (token === ')') depth = Math.max(0, depth - 1)
    else if (!token.startsWith('\\') && depth === 0) {
      parts.push(text.slice(start, index))
      start = index + token.length
    }
  }
  parts.push(text.slice(start))
  return parts
}

/** Kiểm tra một lệnh shell sắp chạy (dùng cho agent; git hooks không cần). */
export function checkCommand(cmd) {
  if (!cmd) return allow
  // Xét cả bản gốc lẫn bản đã bỏ option chung của git, để `git -C . push` cũng khớp `git push`.
  const parts = splitCommands(cmd).flatMap((part) => [part, part.replace(GIT_OPTIONS, 'git')])
  const find = (rules) => rules.find(([re]) => parts.some((part) => re.test(part)))
  const denied = find(DENY_COMMANDS)
  if (denied) return { decision: 'deny', reason: denied[1] }
  const asked = find(ASK_COMMANDS)
  if (asked) return { decision: 'ask', reason: asked[1] }
  return allow
}
