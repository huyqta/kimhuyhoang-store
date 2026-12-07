# ADR 0002: Ghi nghiệp vụ bằng một `db.batch()`, ràng buộc đặt trong SQL

- Trạng thái: Đã chấp nhận
- Ngày: 2026-12-07

## Bối cảnh

D1 không hỗ trợ giao dịch tương tác (`BEGIN`/`COMMIT`) hay `SELECT … FOR UPDATE`. `db.batch()` chạy nhiều câu lệnh như một giao dịch: một câu lỗi thì hoàn tác tất cả. D1 ghi tuần tự trên một bản chính.

## Quyết định

- Mỗi thao tác nghiệp vụ ghi (bán, nhập, xuất, chuyển, huỷ, thu nợ, điều chỉnh) là **đúng một** batch.
- Giá trị phụ thuộc trạng thái hiện tại tính trong SQL (subquery, trigger, `RETURNING`).
- Chặn tồn âm bằng trigger `RAISE(ABORT, 'INSUFFICIENT_STOCK')`; chống lưu trùng bằng khoá chính ULID do client sinh (R13).
- Dùng Drizzle ORM (hỗ trợ batch); không dùng Prisma vì adapter D1 của Prisma bỏ qua transaction.

## Hệ quả

- Không viết "đọc → tính bằng JS → ghi" cho các giá trị nghiệp vụ.
- Service tách thành các hàm `buildXxx` trả câu lệnh, ghép lại thành một batch.
- Test bắt buộc cho bán đồng thời và gửi trùng.
