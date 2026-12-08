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

Yêu cầu: Node.js 24 (xem `.nvmrc`), pnpm 9, Git, GitHub CLI.

## Cài đặt và chạy

```bash
pnpm install   # cài đặt; tự bật git hooks
pnpm dev       # web: http://localhost:3000 – worker (API + file tĩnh): http://localhost:8787
```

`pnpm dev` chạy Next.js và `wrangler dev` song song. Worker phục vụ bản web đã build gần nhất; chạy `pnpm build` nếu muốn xem giao diện qua cổng 8787. Cổng 3000 không chuyển tiếp `/api`, nên phần giao diện gọi API phải xem qua cổng 8787.

## Staging

Địa chỉ: `https://staging.store.kimhuyhoang.com` (Worker `kimhuyhoang-store-staging`, D1 riêng). Deploy tay cho tới khi có CI/CD (#6):

```bash
pnpm build
pnpm --filter @kimhuyhoang/worker exec wrangler d1 migrations apply DB --env staging --remote
pnpm --filter @kimhuyhoang/worker exec wrangler deploy --env staging
```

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
