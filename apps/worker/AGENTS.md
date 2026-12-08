# apps/worker – luật riêng

Áp dụng thêm cho mọi file trong `apps/worker/`. Luật gốc ở `/AGENTS.md` vẫn có hiệu lực.

- Runtime là **Cloudflare Workers** (gói Free: 10 ms CPU / request). Không dùng `node:*` trừ khi đã có trong ESLint allowlist; ưu tiên Web API (`crypto.subtle`, `TextEncoder`, `URL`).
- Entry `src/index.ts` chỉ xuất `{ fetch: app.fetch, scheduled }`. Không đặt logic ở đây.
- Route: dùng `defineRoute(...)` (không gọi `app.get/post` trực tiếp). Handler ≤ ~20 dòng: validate → actor → một lời gọi service → trả JSON.
- Service: chữ ký `(deps: ServiceDeps, actor: Actor, input: X) => Promise<Y>`; `deps = { db, now, newId }`. Không import `hono`, không đọc `c.env` trực tiếp.
- Ghi dữ liệu: dựng mảng câu lệnh rồi gọi `runBatch` **một lần** cho mỗi thao tác (R2). Các `buildXxx` của service khác trả về câu lệnh, không tự chạy.
- Lỗi nghiệp vụ: `throw new DomainError(ErrorCode.X, message, details)`; error handler toàn cục chuyển thành HTTP theo `docs/conventions/api.md`.
- Bindings khai báo kiểu trong `src/env.ts` (`DB: D1Database`, `BUCKET: R2Bucket`, `ASSETS: Fetcher`, secrets). Không truy cập binding ngoài middleware `db` và `lib/`.
- `wrangler.jsonc`: `assets.directory` trỏ tới bản build của `apps/web`; `run_worker_first` chỉ cho `/api/*`. D1 và R2 khai báo riêng cho `staging` và `production`.
- Migration nằm trong `migrations/`; đã commit thì không sửa.
- Test: `vitest` với `@cloudflare/vitest-plugin` (ADR 0005), D1 thật cục bộ. Factory dữ liệu trong `test/factories/`.
