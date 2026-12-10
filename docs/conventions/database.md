# Quy ước database (D1 + Drizzle)

## Schema

- Mỗi feature một file trong `apps/worker/src/db/schema/`. Tên bảng/cột `snake_case` tiếng Anh; khoá chính `id TEXT` (UUID v7, ADR 0006).
- Kiểu: tiền `integer`, số lượng `integer` (× 1000), thời gian `integer` (Unix ms), boolean `integer` 0/1 (`mode: 'boolean'`).
- Ràng buộc ở DB, không chỉ ở code: `NOT NULL`, `UNIQUE`, `CHECK` (ví dụ `CHECK (amount <> 0)`), khoá ngoại.
- Bảng tham chiếu `docs/spec/04-mo-hinh-du-lieu.md`. Thêm/bớt cột khác spec → cập nhật spec trong cùng PR.

## Migration

- Sinh bằng `pnpm db:generate` (drizzle-kit). Trigger, FTS5, index đặc biệt viết tay trong file migration riêng có tên rõ nghĩa.
- **Không bao giờ sửa migration đã commit** (hook chặn). Sai thì tạo migration mới.
- Migration phải chạy được trên DB trống và trên DB đang có dữ liệu.
- CI kiểm tra schema Drizzle và migration không lệch (`drizzle-kit check` / generate ra rỗng).

## Ghi dữ liệu: luôn là một batch (R2)

```ts
// services/sales/create-invoice.ts (minh hoạ cấu trúc)
const { increment, docNo } = buildDocNumber(db, storeId, 'HD') // services/doc-numbers
const statements = [
  increment,                                       // R8: phải đứng TRƯỚC câu insert dùng docNo
  db.insert(invoices).values({ ...invoiceRow, invoiceNo: docNo }),
  db.insert(invoiceItems).values(itemRows),
  ...stockService.buildMovements(db, movements),   // upsert stock + insert stock_movements
  ...debtService.buildDebit(db, debitInput),       // ledger + debt_balance
]
await runBatch(db, statements) // map lỗi: INSUFFICIENT_STOCK, UNIQUE(id) → R13
```

- Hàm `buildXxx` **trả về câu lệnh**, không tự chạy. Chỉ service cấp cao nhất của thao tác gọi `runBatch` một lần.
- Giá trị phụ thuộc trạng thái hiện tại (tồn sau giao dịch, giá vốn mới, số chứng từ, dư nợ sau) tính **bằng SQL** trong câu lệnh (subquery, `RETURNING`, trigger), không đọc trước rồi tính bằng JS.
- Được phép đọc trước để **hiển thị lỗi thân thiện / validate sớm**, nhưng quyết định cuối cùng vẫn do ràng buộc SQL trong batch.
- Giới hạn D1: số câu lệnh mỗi batch và số dòng ghi mỗi ngày (100.000 trên gói Free). Nhập Excel lớn chia lô.

## Trigger bắt buộc

- `stock`: `AFTER UPDATE`/`INSERT` – chặn tồn âm khi kho không cho phép (R3), `RAISE(ABORT, 'INSUFFICIENT_STOCK')`. Không dùng `BEFORE`: `BEFORE INSERT` vẫn chạy khi upsert rơi vào nhánh `UPDATE`, nên chặn nhầm mọi lệnh trừ tồn.
- `products` → `products_fts`: đồng bộ FTS5 khi insert/update/delete.
- Lỗi trigger được `runBatch` map sang `DomainError` theo chuỗi thông báo; danh sách chuỗi khai báo trong `packages/shared/src/errors.ts`.

## Đọc dữ liệu

- Luôn lọc theo `store_id` của actor khi actor là User (R12) – dùng helper `scopeToActorStores(actor)`.
- Danh sách luôn có `LIMIT`; không `SELECT *` trên bảng lớn không điều kiện. Danh mục phân trang cursor, chứng từ phân trang theo trang (`LIMIT … OFFSET` + `COUNT(*)` trong một batch chỉ đọc) – xem ADR 0008 và api.md.
- Mọi truy vấn lọc/sắp xếp theo cột phải có index tương ứng. Test hiệu năng kiểm tra `meta.rows_read` cho truy vấn quan trọng (xem testing.md).
- Truy vấn báo cáo dùng aggregate trong SQL (`SUM`, `GROUP BY`), không kéo dữ liệu thô về rồi cộng bằng JS.

## Thời gian

- Lưu Unix ms UTC. Chuyển "ngày VN" → khoảng `[startMs, endMs)` bằng `vnDayRange()` trong `packages/shared/src/time.ts`. Không tự cộng 7 giờ rải rác.
