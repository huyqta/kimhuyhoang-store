# kimhuyhoang-store

Ứng dụng web quản lý kho & bán hàng cho gia đình: nhiều cửa hàng, nhiều kho, nhập – xuất – tồn, bán hàng, công nợ khách hàng, báo cáo. Chạy trên Cloudflare Workers (gói Free) tại `store.kimhuyhoang.com`.

## Tài liệu

| Nội dung | Vị trí |
| --- | --- |
| Đặc tả yêu cầu (F1–F8, R1–R14, dữ liệu, màn hình, kiến trúc) | [`docs/spec/`](docs/spec/) |
| Quyết định kiến trúc | [`docs/adr/`](docs/adr/) |
| Quy ước code, API, DB, bảo mật, test, CI | [`docs/conventions/`](docs/conventions/) |
| Luật cho AI (Claude Code) | [`CLAUDE.md`](CLAUDE.md), `apps/*/CLAUDE.md`, `packages/shared/CLAUDE.md` |

## Làm việc với AI agent (Claude Code và Google Antigravity)

Một bộ luật dùng chung cho cả hai công cụ:

| Thành phần | Nguồn duy nhất | Claude Code | Antigravity |
| --- | --- | --- | --- |
| Luật | `AGENTS.md` (gốc + `apps/*`, `packages/shared`) | `CLAUDE.md` nhập `@AGENTS.md` | Đọc trực tiếp `AGENTS.md` |
| Lệnh `/implement-issue`, `/new-adr`, `/code-review` | `.agents/skills/*/SKILL.md` | `.claude/skills/*` gọi lại bản gốc | Đọc trực tiếp `.agents/skills/` |
| Review độc lập | `.agents/skills/code-review/SKILL.md` | Agent `code-reviewer` | `/code-review` |
| Chặn thao tác nguy hiểm | `scripts/agent-guards/rules.mjs` | Hook `.claude/settings.json` + git hooks | Git hooks |

**Sau khi clone (bắt buộc, một lần):**

```bash
git config core.hooksPath .githooks
gh auth login
```

**Bắt đầu một issue:** gõ `/implement-issue 1` trong Claude Code hoặc Antigravity. Nên review chéo: code bằng công cụ này, `/code-review` bằng công cụ kia.

**Antigravity:** trong Settings, đặt chế độ chạy lệnh terminal ở mức cần duyệt.

Yêu cầu: Node.js 26 (xem `.nvmrc`), pnpm 9, Git, GitHub CLI.

**Bản checkout có từ trước khi repo có `.gitattributes` (Windows):** file đang CRLF không tự đổi sang LF, nên `format:check` và `api:check` vẫn đỏ. Làm mới một lần, sau khi đã pull `.gitattributes` về.

Lệnh `git reset --hard` bên dưới xoá mọi thay đổi chưa commit, nên commit hoặc `git stash` trước. Chỉ chạy tiếp khi `git status` báo `working tree clean`. Sau đó, ở thư mục gốc của repo:

```bash
git rm -r --cached --quiet .
git reset --hard
```

## Cài đặt và chạy

```bash
pnpm install   # cài đặt; tự bật git hooks
pnpm dev       # web: http://localhost:3000 – worker (API + file tĩnh): http://localhost:8787
```

`pnpm dev` chạy Next.js và `wrangler dev` song song. Worker phục vụ bản web đã build gần nhất; chạy `pnpm build` nếu muốn xem giao diện qua cổng 8787. Cổng 3000 không chuyển tiếp `/api`, nên phần giao diện gọi API phải xem qua cổng 8787.

## Dữ liệu đầu tiên

`pnpm db:seed` tạo tài khoản Admin, cửa hàng `CH01` và kho mặc định trên D1 đã áp migration. Bảng đã có dữ liệu thì giữ nguyên, nên chạy lại không đổi mật khẩu. Ghi vào D1 thật phải gõ tên môi trường để xác nhận.

```powershell
pnpm db:migrate:local
$env:SEED_ADMIN_PASSWORD = '<mật khẩu từ 8 ký tự>'   # tuỳ chọn: $env:SEED_ADMIN_USERNAME (mặc định admin)
pnpm db:seed             # D1 local
pnpm db:seed --staging   # D1 thật của staging (cần đăng nhập wrangler)
pnpm db:seed --production
```

## Đối soát tồn kho và công nợ

`pnpm db:reconcile` kiểm tra tồn mỗi (hàng, kho) bằng tổng sổ kho, và dư nợ mỗi khách bằng tổng sổ công nợ. Lệnh chỉ đọc; có dòng lệch thì in ra và thoát mã 1.

```bash
pnpm db:reconcile              # D1 local
pnpm db:reconcile --staging    # D1 thật của staging (cần đăng nhập wrangler)
pnpm db:reconcile --production
```

CI kiểm hai bất biến này sau chuỗi thao tác ngẫu nhiên trong `apps/worker/test/invariants.test.ts`.

## Deploy

Chỉ CI deploy (`.github/workflows/deploy.yml`): `pnpm verify` → áp migration D1 → `wrangler deploy` → smoke test.

| Môi trường | Khi nào | Địa chỉ | Worker / D1 |
| --- | --- | --- | --- |
| Staging | Merge vào `main` | `https://staging.store.kimhuyhoang.com` | `kimhuyhoang-store-staging` |
| Production | Đẩy tag `v*` trỏ vào commit trên `main`, rồi duyệt trong tab Actions | `https://store.kimhuyhoang.com` | `kimhuyhoang-store` |

Phát hành production:

```bash
git switch main && git pull
git tag v0.1.0
git push origin v0.1.0
```

Migration chạy trước khi code mới được deploy và không tự hoàn tác, nên migration phải tương thích với code đang chạy.

### Bucket R2 (một lần, trước khi merge code dùng tới)

Merge vào `main` là deploy staging ngay. Tạo bucket trước: vị trí của bucket không đổi được sau khi tạo.

Bật R2 trong dashboard Cloudflare rồi tạo hai bucket, không bật truy cập công khai:

```bash
pnpm --filter @kimhuyhoang/worker exec wrangler r2 bucket create kimhuyhoang-store --location apac
pnpm --filter @kimhuyhoang/worker exec wrangler r2 bucket create kimhuyhoang-store-staging --location apac
```

### Bot Telegram (một lần, tuỳ chọn)

Chưa cấu hình thì bot tắt: webhook trả 403 và không có báo cáo nào được gửi.

1. Chat với [@BotFather](https://t.me/BotFather), tạo bot bằng `/newbot`, giữ lại token.
2. Thêm bot vào nhóm gia đình, gửi `/help` trong nhóm, rồi mở `https://api.telegram.org/bot<TOKEN>/getUpdates` để lấy `chat.id` (nhóm là số âm). Ai muốn hỏi riêng bot thì nhắn bot trước và lấy thêm ID theo cách đó. Làm bước này trước khi đăng ký webhook.
3. Nghĩ một chuỗi ngẫu nhiên dài (chỉ gồm chữ, số, `_`, `-`) làm secret của webhook.
4. Trong dashboard Cloudflare, mở Worker `kimhuyhoang-store` → Settings → Variables and Secrets, thêm bốn mục kiểu **Secret**:

| Tên | Giá trị |
| --- | --- |
| `TELEGRAM_BOT_TOKEN` | Token ở bước 1 |
| `TELEGRAM_WEBHOOK_SECRET` | Chuỗi ở bước 3 |
| `TELEGRAM_CHAT_IDS` | Các ID được hỏi bot, cách nhau bằng dấu phẩy |
| `TELEGRAM_REPORT_CHAT_ID` | ID nhóm nhận báo cáo |

5. Đăng ký webhook (PowerShell):

```powershell
$token = Read-Host 'Token của bot'
$secret = Read-Host 'Chuỗi ở bước 3'
Invoke-RestMethod "https://api.telegram.org/bot$token/setWebhook" -Method Post -Body @{
  url = 'https://store.kimhuyhoang.com/api/v1/webhooks/telegram'
  secret_token = $secret
  allowed_updates = '["message"]'
}
```

Giờ gửi báo cáo cuối ngày đổi trong ứng dụng, ở trang Cài đặt.

### Cài đặt GitHub (một lần)

- Hai environment: `staging` (chỉ nhánh `main`) và `production` (chỉ tag `v*`, chủ dự án duyệt).
- Mỗi environment có secret `CLOUDFLARE_ACCOUNT_ID` và `CLOUDFLARE_API_TOKEN`. Quyền của token: Account → Workers Scripts: Edit, D1: Edit, Workers R2 Storage: Edit; Zone `kimhuyhoang.com` → Workers Routes: Edit.
- Branch protection cho `main`: bắt buộc PR, cần 1 review của chủ dự án, cấm force push, bắt buộc các check `verify`, `e2e`, `codeql`, `gitleaks`, `audit`.

## Kiểm tra

| Lệnh | Làm gì |
| --- | --- |
| `pnpm verify` | Toàn bộ quality gate, giống CI |
| `pnpm verify:quick` | Format, lint, kiểu, test của file thay đổi |
| `pnpm test` | Test (shared và worker trong runtime Workers) |
| `pnpm test:e2e` | Playwright trên `wrangler dev`; lần đầu chạy `pnpm --filter @kimhuyhoang/web exec playwright install chromium` |

## Cấu trúc thư mục

| Thư mục | Nội dung |
| --- | --- |
| `apps/web` | Giao diện Next.js, build thành file tĩnh |
| `apps/worker` | Cloudflare Worker: Hono API và phục vụ file tĩnh |
| `packages/shared` | Kiểu, schema và helper dùng chung |
| `scripts` | Script cho quality gate và hook |

Chi tiết các tầng: [`docs/conventions/architecture.md`](docs/conventions/architecture.md).

## Trạng thái

Đang ở Giai đoạn 0 (nền tảng kỹ thuật). Xem [issues](https://github.com/huyqta/kimhuyhoang-store/issues) và milestones.
