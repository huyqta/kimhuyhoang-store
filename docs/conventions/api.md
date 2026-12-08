# Quy ước API v1

## Đường dẫn và định nghĩa

- Tất cả dưới `/api/v1`. Tên tài nguyên số nhiều, `kebab-case`: `/api/v1/inventory-docs`, `/api/v1/customers/{id}/debt-ledger`.
- Mỗi route khai báo bằng `createRoute` của `@hono/zod-openapi`, schema request/response lấy từ `packages/shared`.
- Mỗi route **bắt buộc** có metadata quyền, ví dụ:

```ts
export const createInvoiceRoute = defineRoute({
  method: 'post',
  path: '/invoices',
  auth: 'user',            // 'public' | 'user' | 'admin'
  scopes: ['sales:write'], // dùng cho API token (sau v1); có thể bỏ trống
  request: { body: { content: { 'application/json': { schema: CreateInvoiceInput } } } },
  responses: { 201: { content: { 'application/json': { schema: Invoice } }, description: 'Created' } },
})
```

`defineRoute` (trong `apps/worker/src/routes/define-route.ts`) đăng ký route vào **registry**; test ma trận quyền đọc registry này. Route không qua `defineRoute` bị lint chặn.

## Phương thức

| Hành động | Method | Mã thành công |
| --- | --- | --- |
| Danh sách | `GET /resources` | 200 |
| Chi tiết | `GET /resources/{id}` | 200 |
| Tạo | `POST /resources` | 201 (200 nếu R13 trả về bản đã có) |
| Sửa danh mục (hàng, khách…) | `PATCH /resources/{id}` | 200 |
| Hành động nghiệp vụ | `POST /resources/{id}/complete`, `/cancel` | 200 |
| Ngừng / xoá danh mục | `POST /resources/{id}/deactivate` (ưu tiên) hoặc `DELETE` nếu chưa có giao dịch | 200 / 204 |

Chứng từ (hoá đơn, phiếu) **không có** `PATCH` sau khi hoàn thành (R5).

## Định dạng lỗi (duy nhất)

```json
{ "error": { "code": "INSUFFICIENT_STOCK", "message": "Không đủ tồn kho", "details": { "productId": "..." } } }
```

| HTTP | Khi nào |
| --- | --- |
| 400 `VALIDATION_ERROR` | Zod không hợp lệ (details = issues) |
| 401 `UNAUTHENTICATED` | Không có / hết phiên |
| 403 `FORBIDDEN` | Sai vai trò hoặc khác cửa hàng |
| 404 `NOT_FOUND` | Không tồn tại **hoặc** không thuộc cửa hàng của actor (không tiết lộ tồn tại) |
| 409 mã nghiệp vụ | Vi phạm quy tắc: `INSUFFICIENT_STOCK`, `DEBT_LIMIT_EXCEEDED`, `DOCUMENT_COMPLETED`, `DUPLICATE_BARCODE`… |
| 500 `INTERNAL_ERROR` | Lỗi không lường trước; **không** trả stack, chỉ log |

Mã lỗi nghiệp vụ khai báo một lần trong `packages/shared/src/errors.ts`. Error handler toàn cục map `DomainError` → HTTP.

## Danh sách, lọc, phân trang

- Cursor: `?limit=50&cursor=<opaque>`; response `{ items: [...], nextCursor: string | null }`. `limit` tối đa 200.
- Lọc ngày: `?from=2026-12-01&to=2026-12-31` là **ngày theo giờ Việt Nam**, server chuyển thành khoảng Unix ms.
- Không có endpoint trả toàn bộ bảng không giới hạn, trừ danh mục bán hàng gọn (`GET /pos/catalog`) có hỗ trợ `?since=` theo `updated_at`.

## Idempotency (R13)

- Endpoint tạo chứng từ nhận `id` (UUID v7) trong body. Nếu `id` đã tồn tại và thuộc cùng actor/cửa hàng → trả 200 với chứng từ đã lưu.
- Không dùng header Idempotency-Key riêng.

## Tiền, số lượng, thời gian trong JSON

- Tiền: số nguyên VNĐ (`125000`). Số lượng: số nguyên × 1000 (`1500` = 1,5). Tên field có hậu tố rõ nghĩa khi cần (`quantityMilli`).
- Thời gian: Unix ms (`createdAt: 1765090000000`).
- JSON dùng `camelCase`; DB dùng `snake_case`; Drizzle map giữa hai bên.

## Tài liệu

- `/api/v1/openapi.json` sinh tự động; file `apps/worker/openapi.json` commit vào repo và CI kiểm tra không lệch.
- Client frontend sinh bằng `openapi-typescript` + `openapi-fetch` (`pnpm api:generate`).
