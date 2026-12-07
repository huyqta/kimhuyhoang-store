# ADR 0001: Một Worker trên gói Free – Next.js static export + Hono + D1

- Trạng thái: Đã chấp nhận
- Ngày: 2026-12-07

## Bối cảnh

Dự án cá nhân cho gia đình, vài cửa hàng, khoảng 100 hoá đơn/ngày. Ưu tiên chi phí 0 đồng, vẫn cần API cho tích hợp Telegram/Zalo sau này. Gói Workers Free giới hạn 10 ms CPU mỗi request và 100.000 request/ngày; request tới file tĩnh miễn phí, không giới hạn.

## Các lựa chọn

1. Next.js (OpenNext) + NestJS trên gói Paid 5 USD/tháng – quen thuộc nhưng NestJS nặng, rủi ro chạy trên Workers, tốn phí.
2. Next.js static export + Hono, một Worker, gói Free – nhẹ, 0 đồng, Hono sinh ra cho Workers.
3. Tự host trên máy ở nhà / VPS – giữ được NestJS nhưng phải tự vận hành, kém ổn định.

## Quyết định

Chọn (2): giao diện là file tĩnh phục vụ bằng Workers Static Assets; API Hono ở `/api/v1` trong cùng Worker; D1 + R2 đặt ở `apac`.

## Hệ quả

- Không SSR, Server Actions, `next/image` optimizer; mọi dữ liệu qua API.
- Mọi request API phải giữ CPU < 10 ms: không thư viện nặng, việc nặng làm trên trình duyệt.
- Cần sao lưu riêng vì Time Travel chỉ 7 ngày.
- Khi vượt hạn mức: nâng gói Workers Paid, không phải sửa code.
