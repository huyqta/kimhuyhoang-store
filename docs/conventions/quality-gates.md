# Quality gates – harness bắt buộc

Luật bằng chữ có thể bị quên; các kiểm tra dưới đây **chặn bằng máy**. Issue #1 (monorepo) và #6 (CI/CD) phải dựng đúng các thành phần này. Sau đó, không PR nào được tắt hay nới chúng nếu không có ADR.

## Lệnh `pnpm verify`

Chạy tuần tự, dừng ở lỗi đầu tiên, giống hệt CI:

| Bước | Lệnh | Chặn gì |
| --- | --- | --- |
| 1 | `prettier --check .` | Định dạng |
| 2 | `eslint . --max-warnings 0` | Lỗi code, a11y, hooks, cấm `any`, cấm `@ts-ignore`, cấm `.only/.skip`, cấm chuỗi tiếng Việt trong JSX ngoài `i18n` |
| 3 | `tsc -b` (mọi workspace, `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`) | Kiểu |
| 4 | `depcruise` với `.dependency-cruiser.cjs` | Import sai tầng (architecture.md) |
| 5 | `knip` | File, export, dependency không dùng |
| 6 | `jscpd` (ngưỡng 1%, min 50 tokens, bỏ test và migration) | Code lặp |
| 7 | `node scripts/check-deps.mjs` | Thư viện ngoài allowlist |
| 8 | `pnpm db:check` | Schema Drizzle lệch migration |
| 9 | `pnpm api:check` | `openapi.json` commit lệch bản sinh lại; client web lệch |
| 10 | `vitest run --coverage` | Test + ngưỡng coverage (testing.md) |
| 11 | `pnpm build` + `node scripts/check-size.mjs` | Build được; bundle worker và web không vượt ngân sách |

`pnpm verify:quick` = bước 1–3 + test của các file thay đổi (dùng trong hook).

## ESLint – luật bắt buộc (ngoài preset strict)

- `@typescript-eslint/no-explicit-any`, `no-non-null-assertion`, `consistent-type-imports`, `switch-exhaustiveness-check`, `no-floating-promises`
- `no-restricted-syntax`: cấm `parseFloat`, `toFixed`, `Number(x) * 1.0` trong `services/` và `packages/shared/src/money.ts` ngoại trừ helper được phép; cấm `new Date()` trong `services/` (dùng `deps.now`)
- `no-restricted-imports`: cấm `hono` trong `services/`; cấm `apps/worker` trong `apps/web`; cấm `node:*` trong worker trừ danh sách cho phép
- Cấm `console.log` (dùng logger); cấm `eslint-disable` toàn file

## Ngân sách kích thước

- Worker bundle (sau nén) ≤ 1 MB – cảnh báo ở 700 KB.
- JS ban đầu của trang Bán hàng ≤ 250 KB gzip.

## GitHub Actions

| Workflow | Khi chạy | Job |
| --- | --- | --- |
| `ci.yml` | Mọi PR và push `main` | `verify` (như trên), `e2e` (Playwright trên `wrangler dev`), upload report |
| `security.yml` | PR + hằng tuần | CodeQL (javascript-typescript), gitleaks, `pnpm audit --audit-level high` |
| `deploy.yml` | Push `main` → staging; tag `v*` → production (GitHub Environment `production` cần chủ dự án duyệt) | Áp migration D1 → `wrangler deploy` → smoke test `/api/v1/health` |
| Dependabot | Hằng tuần | npm + github-actions |

- Action ghim theo commit SHA; `permissions:` tối thiểu cho từng job.
- Secret: `CLOUDFLARE_API_TOKEN` (quyền tối thiểu: Workers, D1, R2 của account), `CLOUDFLARE_ACCOUNT_ID`.
- Branch protection `main`: bắt buộc PR, bắt buộc `verify` + `e2e` + `security` xanh, cấm force push, cần 1 review (chủ dự án).

## Hook của Claude Code (`.claude/settings.json`)

- `PreToolUse` (Edit/Write): chặn sửa migration đã commit, file bí mật, workflow CI, ADR đã có.
- `PostToolUse` (Edit/Write): chạy Prettier + ESLint cho file vừa sửa, báo lỗi lại cho AI.
- `Stop`: nếu có thay đổi code chưa kiểm tra, chạy `pnpm verify:quick`; đỏ thì AI phải sửa tiếp.
