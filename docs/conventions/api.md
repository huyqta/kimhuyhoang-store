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

Hai kiểu phân trang (ADR 0008), chọn theo loại danh sách:

| Loại danh sách | Kiểu | Ví dụ |
| --- | --- | --- |
| Danh mục nhỏ – client tải hết rồi tìm/lọc/phân trang trên trình duyệt | Cursor | hàng hoá, khách, nhóm hàng, kho, nhân viên |
| Chứng từ – tăng theo năm | Theo trang | hoá đơn, phiếu nhập/xuất/chuyển, lịch sử phiếu kho, phiếu thu nợ |

- **Cursor** (`PageQuery`, `pageOf`):
  - Query: `?limit=50&cursor=<opaque>`. `limit` tối đa 200 (`PAGE_LIMIT_MAX`).
  - Response: `{ items: [...], nextCursor: string | null }`.
- **Theo trang** (`PageNumberQuery` gộp với `dateRangeFields`, và `pagedOf`):
  - Query: `?page=1&pageSize=50&sort=createdAt&order=desc`.
    - `page` từ 1 đến 10.000, mặc định 1.
    - `pageSize` từ 1 đến 100 (`PAGE_SIZE_MAX`), mặc định 50.
    - `order` là `asc` | `desc`, mặc định `desc`.
    - `sort` là `z.enum` riêng của endpoint; giá trị lạ trả 400.
      - Chỉ gồm cột có index, và không gồm cột mà vai trò của actor không được xem (giá vốn, lãi).
      - Câu SQL luôn thêm `id` làm khoá phụ.
  - Response: `{ items: [...], total, page, pageSize }`. `total` là số dòng khớp bộ lọc.
  - `page` vượt trang cuối trả `items: []` kèm `total`, không trả lỗi.
  - Câu đếm và câu lấy trang chạy trong **một** `db.batch()` chỉ đọc.
  - Index có dạng `(store_id, <cột lọc = có trong mọi request>, <cột sắp xếp>, id)`. Bộ lọc tuỳ chọn được lọc ngoài index.
- `store_id` luôn lấy từ phiên, không nhận từ query (R12).
- Lọc ngày: `?from=2026-12-01&to=2026-12-31` là **ngày theo giờ Việt Nam**, tính cả hai đầu, `from ≤ to`. Server chuyển thành khoảng Unix ms.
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
