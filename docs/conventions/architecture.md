# Kiến trúc và cấu trúc code

## Cấu trúc monorepo (pnpm workspaces)

```
apps/
  worker/                  # Cloudflare Worker: Hono API + phục vụ file tĩnh + cron
    src/
      index.ts             # entry: fetch (Hono), scheduled (cron)
      app.ts               # tạo OpenAPIHono, gắn middleware chung, mount routes
      middleware/          # auth (session, api-token), require-role, error-handler, db
      routes/<feature>/    # định nghĩa route (createRoute) + handler mỏng
      services/<feature>/  # nghiệp vụ; dựng câu lệnh batch; KHÔNG biết về HTTP
      db/
        schema/            # Drizzle schema, mỗi feature một file
        queries/           # hàm truy vấn đọc dùng lại (không chứa nghiệp vụ)
        batch.ts           # helper chạy batch, map lỗi trigger/unique → lỗi nghiệp vụ
      lib/                 # tiện ích kỹ thuật thuần (ulid, crypto, time) không phụ thuộc feature
      cron/                # handler cho scheduled
    migrations/            # SQL migration (sinh bởi drizzle-kit + trigger viết tay)
    test/                  # test tích hợp (route + D1 thật cục bộ)
  web/                     # Next.js static export
    src/
      app/                 # trang (App Router, chỉ client components khi cần state)
      features/<feature>/  # component, hook, form của từng feature
      components/ui/       # thành phần UI dùng chung (shadcn/ui)
      lib/api/             # client sinh từ OpenAPI + wrapper fetch
      i18n/vi.ts           # toàn bộ chuỗi hiển thị
    e2e/                   # Playwright
packages/
  shared/                  # dùng chung web + worker, KHÔNG phụ thuộc runtime
    src/
      schemas/<feature>.ts # schema Zod: input/output API, form
      money.ts quantity.ts time.ts  # helper số nguyên tiền/số lượng, ngày giờ VN
      errors.ts            # mã lỗi nghiệp vụ dùng chung
      constants.ts
docs/ spec/ conventions/ adr/
```

## Các tầng và chiều phụ thuộc (bị dependency-cruiser kiểm tra)

```
routes  →  services  →  db (schema, queries, batch)  →  drizzle / D1
   ↘           ↘
    packages/shared (schemas, money, time, errors)
```

- `routes/*` được import `services/*`, `middleware/*`, `packages/shared`. **Không** import `db/*` trực tiếp.
- `services/*` được import `db/*`, `lib/*`, `packages/shared`. **Không** import `routes/*`, `hono`, hay đọc `Request`.
- `services/<a>` gọi `services/<b>` chỉ qua hàm public của `<b>` (file `index.ts`), không vào file nội bộ.
- `db/*` không import `services/*`, `routes/*`.
- `packages/shared` không import gì từ `apps/*`, không dùng API của Workers hay DOM.
- `apps/web` không import `apps/worker`; chỉ dùng `packages/shared` và client OpenAPI sinh ra.

## Trách nhiệm từng tầng

**Route (handler)** – tối đa ~20 dòng logic:
1. Lấy input đã được Zod validate (`c.req.valid('json')`).
2. Lấy `actor` (user, role, storeIds, currentStoreId) từ context do middleware gắn.
3. Gọi đúng một hàm service.
4. Trả `c.json(result, status)`.

**Service** – nơi duy nhất chứa nghiệp vụ:
- Nhận `(deps, actor, input)`; `deps` gồm `db`, `now()`, `newId()` để test được.
- Kiểm tra quyền ở mức dữ liệu (cửa hàng của actor – R12).
- Dựng danh sách câu lệnh và chạy **một** `runBatch(db, statements)` cho mỗi thao tác ghi.
- Trả về object thuần (không phải Response).
- Ném `DomainError(code, message, details?)` cho lỗi nghiệp vụ; không ném lỗi HTTP.

**DB** – schema, truy vấn đọc dùng lại, helper batch. Không có `if` nghiệp vụ.

## Cách thêm một feature (theo đúng thứ tự)

1. Schema Zod trong `packages/shared/src/schemas/<feature>.ts`.
2. Drizzle schema + migration (`pnpm db:generate`), trigger viết tay nếu cần.
3. Service + test service (unit/integration với D1 local).
4. Route OpenAPI + test route (gồm ma trận quyền tự động).
5. Sinh lại client OpenAPI (`pnpm api:generate`), làm giao diện trong `apps/web/src/features/<feature>/`.
6. E2E nếu là luồng chính.
7. Cập nhật spec nếu hành vi khác spec (và hỏi trước).

## Chống trùng lặp

- Trước khi viết hàm mới, tìm hàm có sẵn (`grep` trong `packages/shared`, `lib/`, `db/queries`).
- Logic dùng ở ≥ 2 nơi → đưa vào tầng thấp nhất phù hợp, không copy.
- Không tạo "utils" chung chung; đặt tên theo việc nó làm.
- Không có hai cách làm cùng một việc (ví dụ hai helper format tiền, hai wrapper fetch).
