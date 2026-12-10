# ADR 0008: Phân trang theo trang (page/pageSize/total) cho danh sách chứng từ

- Trạng thái: Đã chấp nhận
- Ngày: 2026-12-10
- Người quyết định: chủ dự án

## Bối cảnh

`docs/conventions/api.md` chỉ có phân trang cursor (`limit` + `nextCursor`). Vì vậy giao diện chỉ có nút "Tải thêm", không hiện được số trang hay tổng số dòng.

Quy mô dự kiến:

- Hoá đơn: khoảng 2.000 mỗi năm.
- Phiếu kho (nhập, xuất, chuyển): khoảng 2.000–3.000 mỗi năm.
- Sau 10 năm: vài chục nghìn dòng mỗi bảng.

Người dùng quen bảng kiểu ERP ("1–50 / 2.134 · ‹ 1 2 3 … ›"): nhảy tới trang bất kỳ, biết tổng số dòng, đổi cỡ trang.

Ràng buộc của gói Workers Free:

- CPU 10 ms mỗi request.
- D1 tính theo số dòng đọc, 5 triệu dòng mỗi ngày, **dùng chung cả tài khoản** (gồm staging, xem ADR 0001).
- `COUNT(*)` và `OFFSET` đều tính `rows_read` cho mọi dòng chúng duyệt qua.

Danh mục (hàng hoá khoảng 300, khách, nhóm hàng) đủ nhỏ để tải hết rồi phân trang trên trình duyệt; #110 đã làm vậy.

## Các lựa chọn

1. **Giữ cursor, thêm `total`.** Không bị trùng hay sót dòng khi có dòng mới. Nhưng vẫn không nhảy được tới trang N, nên không đáp ứng yêu cầu.
2. **Phân trang theo trang: `page`/`pageSize` + `total`, dùng `LIMIT … OFFSET …`.** Đúng yêu cầu, client đơn giản.
   - Nhược: mỗi request đọc thêm mọi dòng khớp bộ lọc (để đếm) và các dòng đứng trước trang (OFFSET).
   - Nhược: dữ liệu đổi giữa hai lần chuyển trang thì có thể lặp hoặc sót một dòng.
3. **Tải hết chứng từ rồi phân trang trên trình duyệt (như danh mục).** Không phải đổi API. Nhưng số dòng tăng theo năm: tải lần đầu chậm dần, và mỗi lần mở trang lại đọc cả bảng.

### Chi phí của lựa chọn 2 trên D1

Một request gồm hai câu, chạy trong một `db.batch()` **chỉ đọc** (một lượt gọi, số liệu nhất quán). Đây không phải thao tác ghi nên không áp R2/`runBatch`.

| Câu | Số dòng đọc |
| --- | --- |
| `COUNT(*)` | Mọi dòng khớp phần đầu index của bộ lọc |
| Lấy trang | `OFFSET + pageSize` dòng |
| Subquery đếm dòng hàng (`itemCount`) | Thêm khoảng `pageSize × số dòng hàng mỗi phiếu` |

- **Tệ nhất:** 30.000 phiếu, không lọc ngày, mở trang cuối. Khoảng 60.000 dòng, cộng vài trăm dòng hàng.
- **Thường gặp:** trang đầu hoặc lọc một tháng. Vài trăm dòng.

Hạn mức chung còn phải chia cho báo cáo xuất nhập tồn, là việc tốn nhất theo ADR 0001. Vì vậy ngân sách cho danh sách cần được đo, không chỉ ước lượng (xem mục Test).

CPU không đáng kể, vì việc đếm nằm trong SQLite chứ không trong Worker.

## Quyết định

Chọn (2) cho **danh sách chứng từ**: hoá đơn, phiếu nhập/xuất/chuyển, lịch sử phiếu kho, phiếu thu nợ.

Danh mục giữ cursor: client tải hết rồi phân trang trên trình duyệt.

### Query

| Tham số | Ràng buộc | Mặc định |
| --- | --- | --- |
| `page` | Số nguyên 1–10.000 | 1 |
| `pageSize` | Số nguyên 1–100 (`PAGE_SIZE_MAX = 100`, khác `PAGE_LIMIT_MAX = 200` của cursor). Giao diện cho chọn 20/50/100. | 50 |
| `sort` | `z.enum` riêng của endpoint. Giá trị lạ trả 400 `VALIDATION_ERROR`. | `createdAt` |
| `order` | `asc` \| `desc` | `desc` |
| `from`/`to` | Ngày nghiệp vụ `YYYY-MM-DD` theo `Asia/Ho_Chi_Minh`, tính cả hai đầu, `from ≤ to`. Đổi ra Unix ms bằng `vnDayRange`. | – |

Bộ lọc riêng của endpoint (`type`, `status`, `warehouseId`…) giữ như cũ.

Luật cho `sort`:

- Chỉ gồm cột có index (xem mục Index).
- Không chứa cột mà vai trò của actor không được xem (giá vốn, lãi – luật 5). Sắp theo cột ẩn vẫn làm lộ thứ tự của nó.
- Câu SQL luôn thêm `id` làm khoá phụ để thứ tự ổn định.

`store_id` lấy từ phiên (`workingStore(actor)`), không bao giờ từ query (R12).

### Response

`{ items, total, page, pageSize }`, với `total` là số dòng khớp bộ lọc, tính trước khi phân trang.

Khi `page` vượt trang cuối, server trả `items: []` kèm `total` đúng, không trả lỗi. Client xử lý như sau:

- `total > 0`: lùi về trang `ceil(total / pageSize)`.
- `total = 0`: ở trang 1.

### Schema dùng chung

Đặt trong `packages/shared/src/schemas/pagination.ts`. Tên khác với `PageQuery`/`pageOf` (cursor) để không lẫn hai kiểu.

- `PageNumberQuery`: `page`, `pageSize`, `order` cùng giới hạn và mặc định ở trên.
  - Endpoint gộp nó với `dateRangeFields` + `dateRangeOrder`, và với enum `sort` của mình.
  - Không khai báo lại các field này ở từng endpoint.
- `pagedOf(item)`: schema response.

### Index

Index cho danh sách theo dạng `(store_id, <cột lọc = có trong mọi request>, <cột sắp xếp>, id)`:

- Bộ lọc tuỳ chọn (`status`, `warehouseId`, `type` của lịch sử phiếu kho) được lọc ngoài index. Khi đó `rows_read` tính theo số dòng khớp phần đầu index.
- `id` phải nằm cuối index. Cột `id` là khoá chính kiểu `TEXT` nên index phụ chỉ ngầm chứa `rowid`, không chứa `id`. Thiếu nó thì `ORDER BY …, id` phải sắp thêm. Mẫu có sẵn: `sessions_user_id_created_at` (migration 0006).

| Bảng | Index cần có | Phục vụ | Hiện trạng |
| --- | --- | --- | --- |
| `inventory_docs` | `(store_id, type, created_at, id)` | Danh sách phiếu nhập/xuất/chuyển (luôn có `type`) | Thêm mới |
| `inventory_docs` | `(store_id, created_at, id)` | Lịch sử phiếu kho (`type` tuỳ chọn) | Thay `inventory_docs_by_store (store_id, created_at)`; **giữ**, không xoá |
| `invoices` | `(store_id, created_at, id)` | Danh sách hoá đơn | Thay `invoices_by_store (store_id, created_at)` |
| `debt_payments` | `(store_id, created_at, id)` | Danh sách phiếu thu nợ | Thêm mới; hiện chỉ có index `doc_no` |
| `debt_payments` | `(customer_id, created_at, id)` | Danh sách phiếu thu nợ theo khách | Thêm mới, chỉ khi có danh sách này |

Cột `sort` khác `createdAt` (ví dụ `docNo`) chỉ được thêm vào enum khi có index tương ứng.

### Test

Mỗi endpoint chuyển sang kiểu này có test `meta.rows_read` (theo `docs/conventions/testing.md`):

- Dữ liệu mẫu cỡ mục tiêu: khoảng 30.000 phiếu ở bảng lớn nhất.
- Đo trang đầu và trang cuối.
- Ngưỡng khoảng `2 × total + pageSize × dòng hàng mỗi phiếu`.

## Hệ quả

- Giao diện hiện được "1–50 / 2.134", nhảy trang, đổi cỡ trang. `DataTable` có chế độ phân trang phía server (#111).
- Hai kiểu phân trang cùng tồn tại; `api.md` ghi rõ loại danh sách nào dùng kiểu nào.
- Nếu dữ liệu đổi giữa hai lần chuyển trang, một dòng có thể lặp hoặc bị sót. Ví dụ: có phiếu mới, hoặc một phiếu nháp hoàn thành khi đang lọc `status=DRAFT`. Ở quy mô gia đình thì chấp nhận được; tải lại trang là hết.
- Migration index mới cho `inventory_docs`, `invoices`, `debt_payments`: làm trong #111, không sửa migration cũ.
- `docs/conventions/database.md` sửa cùng ADR này: danh sách chứng từ phân trang theo trang, danh mục phân trang cursor.
- Xem lại khi một bảng chứng từ vượt khoảng 200.000 dòng, hoặc `rows_read` mỗi ngày tiến gần hạn mức. Hướng xử lý khi đó: bắt buộc `from`/`to`, hoặc đếm gần đúng.
