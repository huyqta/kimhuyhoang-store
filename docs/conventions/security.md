# Quy ước bảo mật

Nguyên tắc: **giao diện chỉ để dễ dùng, bảo mật nằm ở API.** File tĩnh của web ai cũng tải được; mọi dữ liệu và mọi thao tác phải được API kiểm tra.

## Xác thực

- Mật khẩu: PBKDF2-SHA256 qua WebCrypto, salt ngẫu nhiên 16 byte, số vòng lặp đặt trong một hằng số (đo để vừa giới hạn CPU), lưu dạng `pbkdf2$<iter>$<salt_b64>$<hash_b64>`. So sánh bằng hàm constant-time.
- Phiên: mã ngẫu nhiên 32 byte (`crypto.getRandomValues`), cookie `sid` với `HttpOnly; Secure; SameSite=Lax; Path=/`. DB lưu **hash** của mã phiên, không lưu mã gốc.
- Mỗi request kiểm tra: phiên tồn tại, chưa hết hạn, chưa thu hồi, user còn `is_active`. Gia hạn trượt.
- Khoá tài khoản / đổi mật khẩu → thu hồi mọi phiên của user đó.
- Giới hạn đăng nhập sai (theo username + IP), trả thông báo chung "Sai tên đăng nhập hoặc mật khẩu".
- API token (sau v1): lưu SHA-256 của token, hiện token **một lần**; kiểm tra scope và `revoked_at` mỗi request.

## Phân quyền

- Mọi route khai báo `auth` (xem api.md). Test ma trận quyền tự động chạy trên **toàn bộ** registry: chưa đăng nhập → 401; User gọi route admin → 403; User cửa hàng A truy cập dữ liệu cửa hàng B → 404.
- `store_id` luôn lấy từ phiên (`currentStoreId`) và kiểm tra thuộc `user_stores`; không nhận từ body/query cho User.
- Response cho User **không chứa** `costPrice`, `grossProfit`, giá trị tồn. Dùng schema response riêng cho User và Admin, không "xoá field" thủ công.
- Huỷ chứng từ, điều chỉnh nợ, quản lý tài khoản/token → `auth: 'admin'` + ghi `audit_logs`.

## Đầu vào và đầu ra

- Mọi input qua Zod (body, query, params). Chuỗi có giới hạn độ dài; số có giới hạn min/max; mảng có giới hạn số phần tử.
- Truy vấn chỉ qua Drizzle / prepared statement với tham số bind. **Cấm** nối chuỗi SQL với dữ liệu người dùng (kể cả trong FTS5 `MATCH` – phải escape/quote token).
- Frontend: không dùng `dangerouslySetInnerHTML`; dữ liệu từ API hiển thị như text.
- Lỗi 500 không trả stack/SQL ra ngoài; log nội bộ có request id.
- Upload ảnh: chỉ nhận `image/jpeg|png|webp`, tối đa 2 MB, đặt tên file bằng UUID v7 (không dùng tên người dùng gửi).

## Header và CSRF

- Response có `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, Content-Security-Policy chặt cho trang web (cấu hình ở issue #5).
- Cookie `SameSite=Lax` + API chỉ nhận `Content-Type: application/json` cho thao tác ghi + kiểm tra header `Origin` bằng tên miền của app → chống CSRF. Ngoại lệ duy nhất: route tải ảnh hàng hoá (`PUT /products/{id}/image`) nhận thẳng `image/jpeg|png|webp`; `PUT` và loại nội dung này vẫn buộc trình duyệt preflight khi gọi khác nguồn.
- Không bật CORS cho web (cùng origin). API token dùng cho tích hợp không dựa vào cookie.

## Bí mật

- Secret (pepper nếu có, token Telegram/Zalo, khoá Cloudflare) chỉ nằm trong Worker secrets / GitHub Secrets / `.dev.vars` (gitignored).
- Không log secret, mật khẩu, mã phiên, token. Không đưa secret vào frontend hay biến `NEXT_PUBLIC_*`.
- gitleaks chạy trong CI; hook chặn AI đọc/sửa `.dev.vars`, `.env*`.

## Webhook (sau v1)

- Telegram: so sánh `X-Telegram-Bot-Api-Secret-Token` constant-time; chỉ nhận chat ID trong danh sách cho phép.
- Zalo: xác thực chữ ký theo tài liệu Zalo OA.
- Trả `200` ngay, xử lý bằng `ctx.waitUntil()`; xử lý idempotent theo `update_id` / message id.

## Checklist bảo mật cho mỗi PR

- [ ] Route mới có `auth` đúng và nằm trong registry
- [ ] Dữ liệu được lọc theo cửa hàng của actor
- [ ] Response User không lộ giá vốn / lãi
- [ ] Input có giới hạn Zod
- [ ] Không SQL nối chuỗi, không `dangerouslySetInnerHTML`
- [ ] Thao tác nhạy cảm có `audit_logs`
- [ ] Không secret trong code / log
