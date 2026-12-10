# apps/web – luật riêng

Áp dụng thêm cho mọi file trong `apps/web/`. Luật gốc ở `/AGENTS.md` và `docs/conventions/frontend.md` vẫn có hiệu lực.

- Next.js `output: 'export'`, `images.unoptimized: true`, `trailingSlash: true`. Không dùng: Server Actions, Route Handlers (`app/**/route.ts`), `middleware.ts`, `getServerSideProps`, `next/headers`, `cookies()`.
- Trang dùng state/hook phải có `'use client'`. Layout gốc chỉ chứa provider (QueryClient, auth context) và khung.
- Gọi API chỉ qua `src/lib/api/client.ts` (openapi-fetch, kiểu sinh từ `apps/worker/openapi.json`). Không `fetch` tay.
- Form: react-hook-form + `zodResolver(schemaTừPackagesShared)`. Không viết lại luật validate.
- Tiền / số lượng / ngày: chỉ dùng helper từ `@kimhuyhoang/shared` (`formatMoney`, `formatQuantity`, `formatVnDate`…). Không `toLocaleString` rải rác.
- Chuỗi hiển thị: `src/i18n/vi.ts`. Không hardcode tiếng Việt trong JSX.
- Component UI chung: `src/components/ui/` và `src/components/layout/` (shadcn/ui, ADR 0007). Không thêm thư viện UI khác. Màu, chữ, mật độ, pattern trang theo `docs/conventions/ui.md`.
- Không lưu token, mật khẩu, dữ liệu nhạy cảm vào `localStorage`. Phiên nằm trong cookie httpOnly do server đặt.
- Mỗi màn hình có trạng thái tải / rỗng / lỗi. Màn hình Bán hàng dùng được hoàn toàn bằng bàn phím.
- E2E (Playwright) trong `e2e/`; selector dùng `getByRole` / `getByLabel`, không dùng class CSS.
