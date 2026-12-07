// PreToolUse (Bash): chặn lệnh nguy hiểm; hỏi trước lệnh đụng dữ liệu thật.
import { decide, readInput } from './lib.mjs'

const cmd = String(readInput().tool_input?.command ?? '')
if (!cmd) process.exit(0)

const deny = [
  [/git\s+push\b[^\n]*(--force\b|-f\b|--force-with-lease\b)/, 'Cấm force push.'],
  [/git\s+push\b[^\n]*\s(\S+:)?main(\s|$)/, 'Cấm push thẳng lên main. Hãy push nhánh feature và mở PR.'],
  [/git\s+(reset\s+--hard|clean\s+-[a-z]*f)/, 'Lệnh xoá thay đổi không hoàn tác được; hãy hỏi chủ dự án.'],
  [/wrangler[^\n]*\bdeploy\b[^\n]*(--env[ =]production|-e[ =]production)/, 'Chỉ CI được deploy production.'],
  [/wrangler[^\n]*\bsecret\b/, 'Secret chỉ do chủ dự án đặt.'],
  [/(cat|less|more|head|tail|type|grep)\b[^\n]*(\.dev\.vars|\.env\b)/, 'Không đọc file bí mật.'],
  [/\brm\s+-[a-z]*r[a-z]*f?\s+(\/|~|\.\s|\.$|\*)/, 'Lệnh xoá diện rộng bị chặn.'],
  [/--no-verify\b/, 'Không bỏ qua kiểm tra (--no-verify).'],
]
for (const [re, reason] of deny) if (re.test(cmd)) decide('deny', reason)

const ask = [
  [/wrangler[^\n]*\bd1\b[^\n]*--remote\b/, 'Lệnh này chạy trên D1 thật (remote).'],
  [/wrangler[^\n]*\b(r2|kv)\b[^\n]*\b(delete|put)\b/, 'Lệnh này ghi/xoá dữ liệu thật trên Cloudflare.'],
  [/wrangler[^\n]*\bdeploy\b/, 'Deploy lên Cloudflare (staging).'],
  [/\b(pnpm|npm|yarn)\b[^\n|;&]*\sadd\s|\b(pnpm|npm)\s+(install|i)\s+(-\S+\s+)*[^-\s]/, 'Thêm thư viện: phải nằm trong docs/conventions/dependencies.md.'],
  [/gh\s+(pr\s+merge|release|repo\s+edit|issue\s+(close|delete))/, 'Thao tác thay đổi trạng thái trên GitHub.'],
]
for (const [re, reason] of ask) if (re.test(cmd)) decide('ask', reason)

process.exit(0)
