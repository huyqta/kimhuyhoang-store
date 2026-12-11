# 06 – Kiến trúc, API và yêu cầu phi chức năng

## Kiến trúc triển khai

Toàn bộ hệ thống chạy trên gói **Cloudflare Workers Free (0 đồng/tháng)** trong **một Worker duy nhất** tại `store.kimhuyhoang.com`: giao diện là file tĩnh (không tốn lượt request), API chạy bằng Hono ở `/api/v1/*`. Frontend và API cùng tên miền nên cookie đăng nhập dùng chung, không cần CORS cho web.

| Thành phần | Công nghệ | Ghi chú |
| --- | --- | --- |
| Frontend | Next.js `output: 'export'` (static export), React | Build ra file tĩnh, phục vụ bằng Workers Static Assets. Không dùng SSR, Server Actions, middleware, `next/image` |
| Backend API | Hono + `@hono/zod-openapi` | Cùng Worker; chỉ `/api/*` chạy code (`run_worker_first`) |
| Schema dùng chung | Zod trong `packages/shared` | Một schema cho form, kiểm tra đầu vào API và tài liệu OpenAPI |
| Cơ sở dữ liệu | Cloudflare D1 | Tạo với `--location apac`, tắt read replication |
| Truy cập DB | Drizzle ORM (driver D1) | Dùng `db.batch()`; **không** dùng Prisma |
| Tìm hàng hoá | FTS5 trong D1 + danh mục tải về trình duyệt | |
| Ảnh, file, sao lưu | Cloudflare R2 | Location hint `apac` |
| Xác thực web | Cookie httpOnly chứa mã phiên; bảng `sessions`; PBKDF2 (WebCrypto) | Không dùng JWT |
| Xác thực tích hợp | API token (`Authorization: Bearer`), webhook secret | Sau phiên bản 1 |
| Tác vụ định kỳ | Cron Trigger trên cùng Worker (`scheduled`) | Dọn dữ liệu `0 18 * * *`; mỗi giờ `0 * * * *` cho báo cáo Telegram; sao lưu `30 17 * * *` (00:30 giờ VN; cron theo UTC) |

## Khu vực (region)

- Worker: không chọn region; Cloudflare tự chạy gần người dùng.
- D1: `--location apac` cho cả staging và production (chỉ đặt được lúc tạo database).
- R2: location hint `apac`.

## Giới hạn gói Workers Free (bắt buộc tôn trọng khi code)

| Giới hạn | Mức | Cách giữ trong hạn mức |
| --- | --- | --- |
| Request chạy code Worker | 100.000 / ngày (reset 0h UTC = 7h sáng VN); vượt thì `/api/*` bị chặn, file tĩnh vẫn phục vụ | File tĩnh không tính; màn hình bán tìm trên danh mục đã tải |
| CPU mỗi request | 10 ms | Hono nhẹ; chờ D1 không tính CPU; việc nặng (xuất Excel) làm trên trình duyệt |
| Subrequest mỗi request | 50 | Đủ cho gửi tin Telegram / Zalo, đọc ghi R2 |
| D1 | 500 MB / database, 5 GB / tài khoản; 5 triệu dòng đọc, 100.000 dòng ghi / ngày (vượt thì mọi truy vấn báo lỗi) | Index đúng; không quét cả bảng |
| Truy vấn D1 mỗi request | 50 (một `db.batch()` tính là một) | Số truy vấn không tăng theo số dòng dữ liệu |
| D1 Time Travel | 7 ngày | Sao lưu hằng đêm ra R2, giữ 30 bản |
| Cron Trigger | 5 / tài khoản | Dùng 1–2 |

Vượt các mức này thì nâng gói Workers Paid (5 USD/tháng), không phải sửa code. Ngưỡng cần nâng và số đo thực tế: ADR 0001.

## Giao dịch trên D1

D1 không có `BEGIN/COMMIT` tương tác và không có `SELECT … FOR UPDATE`. `db.batch()` chạy các câu lệnh như một giao dịch. Mọi nghiệp vụ ghi phải là **một batch**, với kiểm tra đặt trong SQL (trigger, ràng buộc, subquery), không đặt trong JavaScript giữa hai lần ghi. Xem R2–R4, R6, R8, R11, R13 và ADR 0002.

## API v1 và tích hợp

- Đường dẫn `/api/v1/...`; tài liệu OpenAPI sinh tự động tại `/api/v1/openapi.json` từ schema Zod, xem bằng Swagger UI tại `/api/v1/docs`. Cả hai chỉ Admin truy cập được.
- Ba cách xác thực: cookie phiên (web); API token `Authorization: Bearer` có scope (`stock:read`, `sales:read`, `debt:write`…); webhook riêng `/api/v1/webhooks/telegram`, `/api/v1/webhooks/zalo`.
- API token gắn một cửa hàng và có quyền như nhân viên của cửa hàng đó (không thấy giá vốn, không gọi được route Admin); chỉ gọi được route có khai scope. Khác nhân viên ở một điểm: `sales:read` xem hoá đơn của mọi người bán trong cửa hàng. Chứng từ do token tạo đứng tên Admin đã tạo token; Admin đó bị khoá hoặc cửa hàng ngừng thì token ngừng theo.
- Webhook Telegram kiểm tra header `X-Telegram-Bot-Api-Secret-Token`; Zalo kiểm tra chữ ký. Secret trong Worker secrets.
- Webhook trả `200` ngay, xử lý nền bằng `ctx.waitUntil()`.
- Đăng nhập nhận tối đa 10 request trong 60 giây từ một địa chỉ (IPv6 theo /64), vượt thì trả `429` trước khi ghi D1 (ADR 0009).

### Bot Telegram

- Chỉ đọc. Bot vào qua webhook của API v1 và gọi cùng service với giao diện web, không dùng API token: mọi chat trong danh sách của gia đình xem được số liệu của **tất cả cửa hàng** và toàn bộ công nợ, không bao giờ thấy giá vốn hay lãi (R12). Tin từ chat khác bị bỏ qua.
- Lệnh: `/ton <mã hoặc tên>` (tối đa 5 mặt hàng, tồn từng kho), `/doanhthu` (hôm nay, theo cửa hàng đang hoạt động), `/no` (tổng nợ phải thu và 10 khách nợ nhiều nhất), `/help`.
- Báo cáo cuối ngày gửi vào nhóm gia đình: doanh thu từng cửa hàng và 10 mặt hàng sắp hết (tính mọi kho). Gửi vào đầu giờ Admin chọn trong Cài đặt (mặc định 21:00); hoá đơn lập sau đó không có trong báo cáo hôm ấy. Chỉ production gửi.

## Yêu cầu phi chức năng

- Lưu hoá đơn < 1 giây; tìm hàng < 300 ms với 10.000 mặt hàng.
- Bảo mật: xem `docs/conventions/security.md`.
- Thời gian lưu UTC; hiển thị `dd/mm/yyyy`, tiền `1.250.000đ`, múi giờ `Asia/Ho_Chi_Minh`.
- Sao lưu: Time Travel 7 ngày + bản xuất hằng đêm trên R2 (30 bản).

## Lộ trình

0. Nền tảng kỹ thuật (monorepo, Worker, D1/R2 `apac`, CI/CD, đo CPU).
1. Nền tảng nghiệp vụ (đăng nhập, phân quyền, cửa hàng, kho, hàng hoá – F1, F2).
2. Kho (F3, F4, thẻ kho).
3. Bán hàng và công nợ (F5, F6, F8).
4. Báo cáo & vận hành (F7, sao lưu).
5. Sau phiên bản 1: API token, bot Telegram, Zalo OA.
