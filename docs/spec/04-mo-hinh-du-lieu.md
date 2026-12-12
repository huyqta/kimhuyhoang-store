# 04 – Mô hình dữ liệu (Cloudflare D1 / SQLite)

19 bảng chính, một bảng ảo FTS5, hai bảng phụ. Hai bảng sổ là trung tâm: `stock_movements` (sổ biến động kho) và `customer_debt_ledger` (sổ công nợ); mọi chứng từ đều ghi vào đây.

**Quy ước chung**

- Khoá chính `TEXT` dạng UUID v7, sinh trước khi gửi batch (với chứng từ thì sinh trên trình duyệt – R13).
- Thời gian `INTEGER` (Unix ms, UTC). Hiển thị và chốt ngày theo `Asia/Ho_Chi_Minh`.
- Tiền `INTEGER` VNĐ; số lượng `INTEGER` × 1000 (R9).
- Cột boolean là `INTEGER` 0/1.
- Tên bảng, cột: `snake_case`, tiếng Anh.

| Bảng | Trường chính | Ghi chú |
| --- | --- | --- |
| `stores` | id, code, name, address, phone, receipt_footer, is_active | Cửa hàng |
| `users` | id, username, password_hash, full_name, role (`ADMIN`/`USER`), is_active | Tài khoản |
| `user_stores` | user_id, store_id | Gán User vào cửa hàng (Admin thấy tất cả, không cần gán) |
| `sessions` | id, user_id, current_store_id, expires_at, revoked_at, user_agent, created_at | Phiên đăng nhập web (`id` là hash của mã phiên); khoá tài khoản hoặc đăng xuất từ xa thì phiên mất hiệu lực ngay |
| `api_tokens` | id, name, token_hash, scopes, store_id, created_by, last_used_at, expires_at, revoked_at, created_at | Token cho tích hợp; chỉ hiện token một lần khi tạo (R14) |
| `warehouses` | id, store_id (NULL = kho tổng), name, address, is_default_for_store, allow_negative_stock, is_active | Kho |
| `categories` | id, name, parent_id, name_key | Nhóm hàng nhiều cấp; `name_key` = tên chữ thường (giữ dấu) để chặn trùng tên trong cùng nhóm cha |
| `products` | id, code, barcode, name, name_unaccent, category_id, unit, sale_price, cost_price, min_stock, image_key, note, is_active, created_at, updated_at | `name_unaccent` = tên bỏ dấu, chữ thường (đ → d); `image_key` là tên ảnh trên R2 (`products/<image_key>`), đổi mỗi lần tải ảnh mới |
| `products_fts` | code, barcode, name_unaccent | Bảng ảo FTS5 (external content trỏ về `products`), đồng bộ bằng trigger |
| `store_prices` | store_id, product_id, sale_price, updated_at | Giá riêng theo cửa hàng (tuỳ chọn) |
| `stock` | product_id, warehouse_id, quantity, updated_at | Tồn hiện tại; khoá (product_id, warehouse_id); trigger R3 |
| `inventory_docs` | id, doc_no, store_id, type (`IMPORT`/`EXPORT`/`TRANSFER`), reason, warehouse_id, to_warehouse_id, supplier_name, status (`DRAFT`/`DONE`/`CANCELLED`), note, created_by, created_at, cancelled_by, cancelled_at | Phiếu nhập, xuất, chuyển kho; `doc_no` unique toàn hệ thống (số đã mang mã cửa hàng); kho phải thuộc `store_id` của phiếu do service kiểm tra trong batch; `to_warehouse_id` bắt buộc (và khác `warehouse_id`) khi `TRANSFER`, để trống với loại khác; thông tin huỷ chỉ có khi `CANCELLED`; đã hoàn thành chỉ được chuyển sang `CANCELLED`, và lệnh huỷ chỉ đổi `status`, `cancelled_by`, `cancelled_at` (R5) |
| `inventory_doc_items` | id, doc_id, product_id, quantity, unit_price | Dòng hàng của phiếu; `quantity` > 0 (chiều do loại phiếu quyết định), `unit_price` mặc định 0 |
| `customers` | id, code, name, name_unaccent, phone (unique), address, group_name, debt_limit, debt_balance, note, created_at | Khách hàng dùng chung tất cả cửa hàng; `code` unique; `phone` không bắt buộc (NULL), nhưng phải có mới được ghi nợ; `name_unaccent` = tên bỏ dấu, chữ thường, để tìm và sắp xếp |
| `invoices` | id, invoice_no, store_id, warehouse_id, type (`SALE`/`RETURN`), original_invoice_id, customer_id, subtotal, discount, total, paid_cash, paid_transfer, debt_amount, status (`DONE`/`CANCELLED`), sold_at, created_by, created_at, cancelled_by, cancelled_at, api_token_id | Hoá đơn và phiếu trả; `sold_at` là thời điểm bán (người nhập chọn ngày), `created_at` là lúc nhập; id do trình duyệt sinh (R13); `total` = `subtotal` − `discount` = `paid_cash` + `paid_transfer` + `debt_amount` (ở phiếu trả là tiền hoàn và phần trừ nợ); có `debt_amount` thì phải có khách; `original_invoice_id` chỉ có ở phiếu trả; đã lưu chỉ được chuyển sang `CANCELLED` (R5); còn phiếu trả `DONE` trỏ tới thì trigger chặn huỷ; `api_token_id` là token đã tạo hoá đơn (NULL = tạo trên web, hoặc tạo trước khi có cột này), chỉ Admin xem được (R12, R14) |
| `invoice_items` | id, invoice_id, product_id, quantity, unit_price, discount, cost_price, line_total | Lưu giá vốn tại thời điểm bán |
| `debt_payments` | id, doc_no, customer_id, store_id, amount, method (`CASH`/`TRANSFER`), note, status (`DONE`/`CANCELLED`), created_by, created_at, cancelled_by, cancelled_at, api_token_id | Phiếu thu nợ; `amount` > 0; đã lưu chỉ được chuyển sang `CANCELLED` (R5); `api_token_id` như ở `invoices` (R14) |
| `debt_payment_allocations` | payment_id, invoice_id, amount | Tiền của phiếu thu trừ vào từng hoá đơn; khoá (payment_id, invoice_id); `amount` > 0; chỉ thêm. Phần còn nợ của hoá đơn = `debt_amount` − tổng phân bổ của các phiếu `DONE` − tổng `debt_amount` của các phiếu trả `DONE` − tổng `debt_adjustment_allocations.amount`; còn phiếu `DONE` trỏ tới thì trigger chặn huỷ hoá đơn |
| `debt_adjustments` | id, customer_id, store_id, amount (+ tăng nợ / − giảm nợ), reason, created_by, created_at | Phiếu điều chỉnh công nợ; `amount` ≠ 0, `reason` không rỗng; id do trình duyệt sinh (R13); chỉ thêm |
| `debt_adjustment_allocations` | adjustment_id, invoice_id, amount | Phần giảm nợ trừ vào từng hoá đơn; khoá (adjustment_id, invoice_id); `amount` > 0; chỉ thêm; đã có dòng trỏ tới thì trigger chặn huỷ hoá đơn |
| `customer_debt_ledger` | id, customer_id, store_id, amount (+ ghi nợ / − thu nợ), balance_after, ref_type (`INVOICE`/`PAYMENT`/`ADJUSTMENT`), ref_id, created_by, created_at | Sổ công nợ; chỉ thêm, không sửa, không xoá; index `customer_debt_ledger_by_customer` |
| `stock_movements` | id, product_id, warehouse_id, quantity_change (+/−), quantity_after, ref_type (`INVOICE`/`INVENTORY_DOC`), ref_id, created_by, created_at | Nguồn cho thẻ kho và báo cáo XNT; `ref_id` không có khoá ngoại vì trỏ tới hai bảng; chỉ thêm, trigger chặn sửa, xoá (R1); index `stock_movements_card`, `stock_movements_by_ref` |

**Bảng phụ:** `doc_counters` (store_id, doc_type, last_no) cho R8; `code_counters` (prefix, last_no) giữ số lớn nhất từng dùng trong mã `KH`, `SP`, do trigger trên `customers` và `products` cập nhật; `audit_logs` (id, actor_id, action, entity, entity_id, reason, payload, created_at) cho huỷ / điều chỉnh / thay đổi quyền. `login_attempts` (username, ip, attempts, window_started_at) đếm đăng nhập sai: quá 5 lần trong 15 phút thì chặn đến hết cửa sổ. Cột `ip` gộp địa chỉ IPv6 về tiền tố /64 (IPv4 ánh xạ trong IPv6 tính như IPv4). Phiên web hết hạn sau 7 ngày không dùng; cron hằng ngày xoá phiên hết hạn và bộ đếm cũ. `settings` (id, default_debt_limit, daily_report_hour, updated_at) là cài đặt chung toàn chuỗi, đúng một dòng; chưa có dòng nào thì hạn mức mặc định là 0 và giờ gửi báo cáo Telegram là 21. `telegram_updates` (update_id, received_at) ghi tin Telegram đã xử lý để không trả lời hai lần; cron hằng ngày xoá dòng cũ hơn 7 ngày. `system_checks` (name, count, checked_at) là bảng kỹ thuật để kiểm tra đường đọc/ghi D1, không chứa dữ liệu nghiệp vụ.

**Index bắt buộc:** `invoices (store_id, created_at)`, `invoices (store_id, sold_at, id)` cho lịch sử bán hàng, `stock_movements (product_id, warehouse_id, created_at)`, `stock_movements (ref_id, product_id, warehouse_id)` cho huỷ chứng từ, `customer_debt_ledger (customer_id, created_at)`, `customer_debt_ledger (store_id, created_at)` cho báo cáo công nợ, `invoices (customer_id, sold_at, created_at, id)` chỉ cho dòng có ghi nợ, `debt_payment_allocations (invoice_id)`, `debt_adjustment_allocations (invoice_id)`, `invoices (original_invoice_id)` chỉ cho phiếu trả, `products (barcode)` unique, `customers (phone)` unique, `stock (warehouse_id)`, `sessions (user_id)`, `api_tokens (token_hash)` unique.

**Báo cáo XNT** kỳ A–B lấy từ `stock_movements`: tồn đầu kỳ = tổng `quantity_change` trước A; nhập = tổng phần dương trong kỳ; xuất = tổng phần âm trong kỳ; tồn cuối = tồn đầu + nhập − xuất. Với dữ liệu của gia đình, tính thẳng từ sổ là đủ nhanh; chỉ thêm bảng chốt tồn theo ngày khi đo thấy báo cáo chậm.
