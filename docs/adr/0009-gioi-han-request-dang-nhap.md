# ADR 0009: Giới hạn request đăng nhập bằng Rate Limiting binding của Workers

- Trạng thái: Đã chấp nhận
- Ngày: 2026-12-11
- Người quyết định: chủ dự án

## Bối cảnh

Mỗi lần đăng nhập, kể cả lần bị trả 429 vì sai quá nhiều, đều ghi D1 (`login_attempts`). `POST /api/v1/auth/login` là endpoint công khai, nên bị gửi dồn thì có thể dùng hết 100.000 dòng ghi mỗi ngày của gói Free, khi đó cả cửa hàng không lưu được dữ liệu (#69). Cần chặn **trước khi tới D1**.

Quy mô gia đình: phiên đăng nhập kéo dài 7 ngày nên đăng nhập thật rất thưa, nhưng nhiều máy trong một cửa hàng dùng chung một địa chỉ IP.

## Các lựa chọn

1. **Rate Limiting binding của Workers**, gọi trong middleware.
   - Ưu: cấu hình nằm trong `wrangler.jsonc`, riêng cho từng môi trường, có test. Cửa sổ 60 giây. Tự chọn được khoá đếm (IPv6 theo /64).
   - Nhược: request bị chặn vẫn tính vào 100.000 request/ngày. Bộ đếm là xấp xỉ và riêng ở từng location của Cloudflare. Tài liệu Cloudflare không khuyên dùng IP làm khoá vì nhiều người có thể chung IP.
2. **Rate limiting rule của WAF**, cấu hình trên dashboard.
   - Ưu: chặn trước Worker nên không tốn request. Không phải viết code.
   - Nhược: gói Free chỉ có 1 rule, đếm trong 10 giây và chặn 10 giây, lọc theo đường dẫn. Cấu hình tay, nằm ngoài repo, không test được. Cửa sổ ngắn nên để lọt nhiều hơn: ngưỡng 10 request thì một IP vẫn gửi được vài chục nghìn lần mỗi ngày.

## Quyết định

Chọn (1): tối đa **10 request trong 60 giây** cho mỗi địa chỉ, tính mọi request `POST` tới `/api/v1/auth/login`. Chưa đăng nhập thì không có định danh nào đáng tin hơn địa chỉ IP, nên đặt ngưỡng rộng hơn nhiều so với nhu cầu thật của một cửa hàng.

Giới hạn "5 lần sai trong 15 phút theo username + địa chỉ" trong service giữ nguyên: nó chống đoán mật khẩu, còn binding này chỉ bảo vệ hạn mức ghi.

### Cấu hình

Khai trong `apps/worker/wrangler.jsonc`, không phải bấm gì trên dashboard:

| Môi trường | `name` | `namespace_id` | `limit` / `period` |
| --- | --- | --- | --- |
| production (gốc) | `LOGIN_RATE_LIMITER` | `1001` | 10 / 60 |
| `env.staging` | `LOGIN_RATE_LIMITER` | `1002` | 10 / 60 |

- Binding không được env kế thừa, nên phải khai ở cả hai chỗ.
- `namespace_id` dùng chung trong cả tài khoản Cloudflare: hai Worker trùng số sẽ chung bộ đếm.
- `period` chỉ nhận 10 hoặc 60.
- Middleware: `apps/worker/src/middleware/login-rate-limit.ts`.

### Kiểm tra trên staging

Gửi 30 lần đăng nhập sai bằng một tài khoản không tồn tại:

```bash
for i in $(seq 1 30); do
  curl -s -w ' %{http_code}\n' -A rate-limit-check \
    -H 'origin: https://staging.store.kimhuyhoang.com' -H 'content-type: application/json' \
    -d '{"username":"rate-limit-check","password":"sai-mat-khau"}' \
    https://staging.store.kimhuyhoang.com/api/v1/auth/login
done
```

Từ khoảng request thứ 11 phải thấy thông báo "Đăng nhập quá nhiều lần" của middleware (từ request thứ 6, service cũng trả 429 nhưng với thông báo "Nhập sai mật khẩu quá nhiều lần"). Sau đó đếm số request đã tới được D1:

```bash
pnpm --filter @kimhuyhoang/worker exec wrangler d1 execute DB --remote --env staging \
  --command "SELECT attempts FROM login_attempts WHERE username = 'rate-limit-check'"
```

`attempts` phải xấp xỉ 10, không phải 30 (bộ đếm của binding là xấp xỉ nên có thể lệch vài đơn vị).

## Hệ quả

- Một địa chỉ gửi tối đa khoảng 14.400 lần đăng nhập mỗi ngày tới D1 ở một location. Tính theo **dòng ghi** (ước tính từ schema, chưa đo): nếu kẻ gửi đổi username mỗi lần thì mỗi request tạo khoảng 3 dòng ghi (bảng và hai index), cron dọn dẹp xoá lại tốn thêm chừng đó, tổng khoảng 86.000 dòng. Tức là một địa chỉ gửi liên tục cả ngày vẫn dùng gần hết hạn mức 100.000, hai địa chỉ thì vượt. Giới hạn này chặn được gửi dồn trong thời gian ngắn, không chặn được tấn công kéo dài. Muốn chặt hơn: hạ `limit` hoặc bật thêm rule WAF.
- Không chặn được tấn công từ rất nhiều địa chỉ. Nếu gặp, bật thêm rule WAF hoặc Turnstile.
- Request bị chặn vẫn tính vào hạn mức request. Nếu hạn mức này thành vấn đề thì thêm rule WAF ở trước.
- Test và E2E phải gửi `cf-connecting-ip` khác nhau để không tự chạm giới hạn. Trên Cloudflare, header này do Cloudflare đặt nên client không giả được.
