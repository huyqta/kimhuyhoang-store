# ADR 0001: Một Worker trên gói Free – Next.js static export + Hono + D1

- Trạng thái: Đã chấp nhận
- Ngày: 2026-12-07; bổ sung số đo Giai đoạn 0 ngày 2026-12-08 (quyết định không đổi)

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

## Số đo Giai đoạn 0

Đo trên staging, từ Việt Nam (Worker ở HKG, D1 ở `apac`), ngày 2026-12-08. Production chưa deploy nên chưa đo.

| Hạng mục | Đo được | Giới hạn |
| --- | --- | --- |
| Worker bundle | 1116 KiB, gzip 191 KiB | Cloudflare: 64 MiB chưa nén; ngân sách repo: 1 MB gzip |
| Thời gian khởi động Worker (cold start) | 35 ms (wrangler báo khi deploy) | 1 giây |
| JS ban đầu của trang lớn nhất (gzip) | 151 KB | ngân sách repo: 250 KB |
| File tĩnh | 32 file | 20.000 file; request tới file tĩnh không tính hạn mức |

CPU tính bằng ms, thời gian tính cả mạng ở máy gọi; mỗi ô là trung vị / p95 / cao nhất.

| Đường dẫn / ca | Số request (số có số đo CPU) | CPU | Thời gian |
| --- | --- | --- | --- |
| `GET /health` ([#2](https://github.com/huyqta/kimhuyhoang-store/issues/2)) | 30 (30) | 0 / 2 / 2 | 163 / 253 / 293 |
| `GET /openapi.json` (#2) | 30 (21) | 0 / 0 / 1 | 136 / 181 / 304 |
| Bán thử 1 dòng | 80 (68) | 1 / 3 / 8 | 115 / 386 / 493 |
| Bán thử 20 dòng | 80 (65) | 1 / 2 / 3 | 114 / 129 / 138 |
| Bán thử thiếu tồn (409) | 20 (17) | 0 / 3 / 3 | 113 / 134 / 174 |
| 2 request đồng thời mua món còn 1 | 30 (12) | 0 / 1 / 1 | 109 / 122 / 127 |

Bốn ca bán thử đo lại ở [#7](https://github.com/huyqta/kimhuyhoang-store/issues/7), dùng lại kết nối nên thời gian không so thẳng được với #2.

- **CPU:** lần đo ở [#4](https://github.com/huyqta/kimhuyhoang-store/issues/4) có 1/122 request tốn 15 ms (outcome vẫn `ok`, chưa rõ nguyên nhân). Đo lại ở #7 không gặp: mọi số đo CPU thu được đều ≤ 8 ms (162/210 request của bốn ca bán thử, và 26 sự kiện của một lượt gửi dồn trước đó). `wrangler tail` không ghi đủ; riêng ca đồng thời, nơi từng có request 15 ms, chỉ thu được 14/60 qua hai lượt, nên chưa loại trừ được. Cloudflare cho phép thỉnh thoảng vượt 10 ms; vượt thường xuyên thì request bị ngắt (lỗi 1102).
- **Lưu hoá đơn:** mục tiêu < 1 giây đạt ở mọi request đo lại; ở #4 có một request 1071 ms.
- **Batch (R3, R4):** test `R3: một dòng vượt tồn thì hoàn tác cả hoá đơn, kể cả dòng đã đủ hàng` và `R4: hai request cùng mua món còn 1 cái thì chỉ một request thành công` xanh. Trên staging, 30 cặp đồng thời (gộp cả hai lượt đo) đều ra đúng một 201 và một 409, không tồn âm, tồn khớp sổ biến động.
- **Rút ra từ #4:** số câu lệnh trong batch không được tăng theo số dòng hoá đơn (2 câu mỗi dòng thì hoá đơn 20 dòng tốn p95 12 ms).

### Ước tính mức dùng mỗi ngày (chưa đo)

Giả định 100 hoá đơn/ngày; tính từ mô hình dữ liệu vì chức năng nghiệp vụ thật chưa có.

- **Request:** khoảng 20 request API mỗi hoá đơn, cộng 3.000 request tra cứu và báo cáo, là ~5.000/ngày (giới hạn 100.000).

| Hạng mục | 5 dòng / hoá đơn | 20 dòng / hoá đơn | Giới hạn |
| --- | --- | --- | --- |
| Dòng ghi D1 mỗi ngày (kể cả index, khoảng 7 × số dòng + 9 mỗi hoá đơn) | ~4.400 | ~15.000 | 100.000 |
| Dung lượng thêm mỗi năm | ~100 MB | ~350 MB | 500 MB / database |

- Chỉ tính hoá đơn bán, chưa tính nhập, trả, huỷ. Đợt nhập danh mục ban đầu (kèm FTS5) có thể ghi nhiều trong một ngày.
- **Dung lượng:** chạm ngưỡng nâng gói 350 MB sau khoảng 1 đến 3,5 năm.
- **Dòng đọc D1:** rủi ro ở báo cáo xuất nhập tồn, vì cộng sổ biến động từ đầu. Sau một năm sổ có khoảng 180.000 đến 730.000 dòng, nên 7 đến 27 lần chạy báo cáo toàn kho trong một ngày là chạm 5 triệu. Đo khi làm báo cáo; nếu cần thì thêm bảng chốt tồn theo ngày (spec 04).

### Chưa đo

- Băm mật khẩu PBKDF2: rủi ro lớn nhất với 10 ms CPU. Đo khi làm đăng nhập, trước khi chốt số vòng lặp.
- Route nghiệp vụ thật (đọc phiên, kiểm tra quyền, truy vấn danh sách, báo cáo).

## Khi nào nâng gói Workers Paid (từ 5 USD/tháng)

Xem số liệu trong Cloudflare dashboard (Workers và D1 → Metrics). Hạn mức ngày tính chung cả tài khoản (gồm staging). Nâng khi gặp **một** trong các trường hợp:

- Lỗi 1102 / outcome `exceededCpu` lặp lại ở thao tác bình thường mà tối ưu không hết.
- Một ngày dùng quá 70% hạn mức: 70.000 request, 70.000 dòng ghi hoặc 3,5 triệu dòng đọc D1.
- Database đạt 350 MB (Paid cho 10 GB).
