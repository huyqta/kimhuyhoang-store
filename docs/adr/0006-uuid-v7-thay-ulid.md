# ADR 0006: Khoá dữ liệu dùng UUID v7 thay ULID

- Trạng thái: Đã chấp nhận
- Ngày: 2026-12-08
- Người quyết định: chủ dự án

## Bối cảnh

Khoá chính là `TEXT` sinh trước khi gửi batch, với chứng từ thì sinh trên trình duyệt (R13). Trước đây spec chọn ULID và allowlist ghi `ulidx`, nhưng gói này không có bản mới từ 08/2024, trái quy định "không cập nhật > 12 tháng". Chưa có dữ liệu bán hàng thật nên đổi định dạng lúc này rẻ nhất.

## Các lựa chọn

1. UUID v7 (RFC 9562), tự viết – chuẩn chính thức, sắp được theo thời gian; chuỗi dài 36 ký tự. `crypto.randomUUID()` chỉ sinh v4 nên phải viết hàm (khoảng 15 dòng).
2. Giữ ULID, tự viết – ngắn hơn (26 ký tự), cùng tính chất, nhưng không phải chuẩn của IETF.
3. UUID v4 – có sẵn trong Web API, nhưng ngẫu nhiên hoàn toàn nên index ghi rải rác và không sắp được theo thời gian.
4. Thêm gói `uuid` – được bảo trì, nhưng thêm phụ thuộc cho một việc rất nhỏ.

## Quyết định

Chọn (1). Bỏ `ulidx` khỏi allowlist.

`z.uuidv7()` chỉ dùng cho ID **mới** do client sinh (chứng từ, R13). ID trỏ tới dòng đã có (`storeId`, `productId`…) validate là chuỗi có giới hạn độ dài, vì dữ liệu seed trước đây mang ID dạng cũ.

Quyết định này thay phần "khoá chính ULID do client sinh" trong ADR 0002; cách chống lưu trùng (R13) không đổi.

## Hệ quả

- Không cần migration: cột ID là `TEXT`. Dòng đã có giữ nguyên ID cũ.
- ID cũ và mới không sắp đúng thời gian với nhau, và hai ID trong cùng một mili giây có thứ tự ngẫu nhiên: sắp theo `created_at`, không theo `id`.
- Hàm sinh ID nằm ở `apps/worker/src/lib/uuid.ts`; khi web cần sinh ID chứng từ (R13) thì chuyển sang `packages/shared`, không viết hàm thứ hai.
- ID để lộ thời điểm tạo, nên không dùng làm mã bí mật (mã phiên vẫn là 32 byte ngẫu nhiên).
