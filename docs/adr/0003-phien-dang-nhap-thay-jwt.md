# ADR 0003: Phiên đăng nhập lưu trong D1, không dùng JWT

- Trạng thái: Đã chấp nhận
- Ngày: 2026-12-07

## Bối cảnh

Cần khoá tài khoản nhân viên nghỉ việc và đăng xuất từ xa ngay lập tức. JWT không thu hồi được trước khi hết hạn.

## Quyết định

Cookie `sid` (httpOnly, Secure, SameSite=Lax) chứa mã phiên ngẫu nhiên; bảng `sessions` lưu hash của mã. Mỗi request kiểm tra phiên còn hiệu lực. Hai vai trò `ADMIN` / `USER`. Mật khẩu hash bằng PBKDF2 qua WebCrypto (bcrypt/argon2 vượt giới hạn CPU của gói Free).

## Hệ quả

- Mỗi request API tốn thêm một truy vấn đọc `sessions` (chấp nhận được ở quy mô gia đình).
- Cron dọn phiên hết hạn.
- Tích hợp ngoài dùng API token riêng (R14), không dùng cookie.
