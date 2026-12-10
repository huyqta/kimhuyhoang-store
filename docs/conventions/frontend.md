# Quy ước giao diện (apps/web)

## Nền tảng

- Next.js App Router với `output: 'export'`. Toàn bộ dữ liệu lấy từ `/api/v1` trên trình duyệt.
- Không SSR, Server Actions, Route Handlers của Next, middleware, `next/image` optimizer (`images.unoptimized: true`).
- Trang chi tiết dùng query string: `/inventory-docs/detail?id=...`, không dùng `[id]` cần build-time params.
- TypeScript strict; component là function component; không class component.

## Dữ liệu

- Gọi API **chỉ** qua client sinh từ OpenAPI (`src/lib/api/client.ts`, openapi-fetch). Không `fetch` tay rải rác.
- Server state dùng TanStack Query: mỗi feature có file `features/<feature>/queries.ts` khai báo query key và hook. Không lưu dữ liệu API vào state cục bộ để "đồng bộ".
- Form dùng react-hook-form + `zodResolver` với **schema Zod từ `packages/shared`** – không viết lại luật validate.
- Tiền và số lượng: hiển thị bằng `formatMoney`, `formatQuantity` từ `packages/shared`; nhập bằng component `MoneyInput`, `QuantityInput` (chuyển sang số nguyên). Không tính tiền bằng số thực.
- Ngày giờ: `formatVnDate`, `formatVnDateTime` từ `packages/shared/src/time.ts`.

## UI

- Hệ thiết kế (màu thương hiệu, chữ, mật độ, pattern trang): **`ui.md`** – bắt buộc cho mọi màn hình.
- Thành phần dùng chung trong `src/components/ui/` và `src/components/layout/` (shadcn/ui trên Radix + Tailwind, ADR 0007). Không thêm thư viện UI khác.
- Toàn bộ chuỗi hiển thị trong `src/i18n/vi.ts`; component gọi `t.xxx`. Không hardcode chuỗi tiếng Việt trong JSX (lint kiểm tra).
- Mỗi màn hình có đủ trạng thái: đang tải (skeleton), rỗng, lỗi (hiện `error.message` từ API), thành công.
- Ẩn/hiện nút theo vai trò chỉ để dễ dùng; không coi là bảo mật.
- Bàn phím: màn hình Bán hàng dùng được không cần chuột (focus ô tìm, Enter thêm hàng, F9 thanh toán).
- Khả năng truy cập: mọi input có label, nút có tên, tương phản đủ.

## Màn hình bán hàng

- Tải `GET /api/v1/pos/catalog` khi mở và làm mới theo `?since=`; tìm/quét chạy trên dữ liệu trong bộ nhớ (chuẩn hoá bỏ dấu bằng hàm trong `packages/shared`).
- Sinh UUID v7 cho hoá đơn khi tạo giỏ mới; giữ nguyên khi gửi lại; khoá nút Thanh toán khi đang gửi (R13).

## In ấn và Excel

- Trang in riêng (`/print/invoice?id=`, `/print/inventory-doc?id=`), CSS `@media print`, khổ K80 / A5 / A4, gọi `window.print()`.
- Xuất Excel tạo trên trình duyệt (SheetJS) từ dữ liệu API.

## Cấu trúc một feature

```
features/<feature>/
  queries.ts           # hook TanStack Query
  components/          # component riêng của feature
  <Feature>Form.tsx
  <Feature>List.tsx
```
