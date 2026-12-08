# Thư viện được phép (allowlist)

Chỉ dùng các gói dưới đây. Script `scripts/check-deps.mjs` (issue #1) so `package.json` của mọi workspace với danh sách này; gói lạ làm CI đỏ.

**Thêm gói mới:** viết ADR (`/new-adr`) nêu vấn đề, các lựa chọn, kích thước bundle, mức bảo trì, ảnh hưởng tới giới hạn CPU 10 ms; chủ dự án duyệt rồi mới thêm vào danh sách này. Ưu tiên Web API có sẵn hơn thư viện.

## apps/worker (runtime)

| Gói | Dùng cho |
| --- | --- |
| `hono` | Web framework |
| `@hono/zod-openapi` | Route có schema + OpenAPI |
| `@hono/swagger-ui` | Trang tài liệu API (chỉ Admin) |
| `zod` | Validate |
| `drizzle-orm` | Truy cập D1 |
| `ulidx` | Sinh ULID |

Không dùng: `bcrypt`/`argon2` (dùng WebCrypto PBKDF2), `jsonwebtoken` (dùng phiên), `lodash`, `moment`, `axios`, Prisma, Express, NestJS.

## apps/web (runtime)

| Gói | Dùng cho |
| --- | --- |
| `next`, `react`, `react-dom` | Giao diện (static export) |
| `@tanstack/react-query` | Server state |
| `react-hook-form`, `@hookform/resolvers`, `zod` | Form |
| `openapi-fetch` | Client API |
| `tailwindcss` và plugin chính thức | Style |
| `@radix-ui/*`, `class-variance-authority`, `clsx`, `tailwind-merge`, `lucide-react` | shadcn/ui |
| `date-fns`, `@date-fns/tz` | Hiển thị ngày giờ (múi giờ VN) |
| `ulidx` | ULID cho chứng từ (R13) |
| SheetJS (`xlsx`) | Xuất Excel – **cài từ nguồn chính thức của SheetJS** (cdn.sheetjs.com), không dùng bản cũ trên npm registry |

## packages/shared

Chỉ `zod`. Không phụ thuộc runtime nào khác.

## Dev dependencies (mọi workspace)

`typescript`, `wrangler`, `@cloudflare/workers-types`, `drizzle-kit`, `vitest`, `@vitest/coverage-istanbul`, `@cloudflare/vitest-plugin`, `@types/node`, `@types/react`, `@types/react-dom`, `@playwright/test`, `eslint`, `typescript-eslint`, `@eslint/js`, `eslint-plugin-react-hooks`, `eslint-plugin-jsx-a11y`, `@next/eslint-plugin-next`, `prettier`, `prettier-plugin-tailwindcss`, `dependency-cruiser`, `knip`, `jscpd`, `openapi-typescript`, `tsx`.

Không dùng `@opennextjs/*` (frontend là static export, xem ADR 0001).

## Quy tắc phiên bản

- Ghim phiên bản chính xác (`"hono": "4.x.y"`, không `^`), cập nhật qua Dependabot PR.
- Một gói chỉ một phiên bản trong toàn monorepo (pnpm `catalog:`).
- Không cài gói bị deprecated hoặc không cập nhật > 12 tháng.
