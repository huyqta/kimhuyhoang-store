# Quy ước kiểm thử

## Công cụ

- **Vitest** + **`@cloudflare/vitest-plugin`** (ADR 0005): test chạy trong runtime Workers với D1 cục bộ thật (miniflare), mỗi test file một DB sạch có migration.
- **Playwright**: E2E trên `wrangler dev` với D1 local đã seed.
- Không mock D1 cho test service/route – dùng DB thật cục bộ. Chỉ mock thứ bên ngoài (Telegram API, thời gian `now()`).

## Các loại test và vị trí

| Loại | Vị trí | Bắt buộc cho |
| --- | --- | --- |
| Unit thuần | cạnh file: `*.test.ts` trong `packages/shared`, `lib/` | Helper tiền, số lượng, thời gian, UUID, hash |
| Service (tích hợp D1) | `apps/worker/src/services/**/*.test.ts` | Mọi hàm service; mọi quy tắc R bị đụng |
| Route | `apps/worker/test/routes/*.test.ts` | Status code, validate, định dạng lỗi, R13 |
| Ma trận quyền | `apps/worker/test/authz-matrix.test.ts` | Tự động cho **mọi** route trong registry |
| Bất biến | `apps/worker/test/invariants.test.ts` | Tồn = tổng sổ kho; dư nợ = tổng sổ nợ (chạy sau kịch bản ngẫu nhiên) |
| Đồng thời / trùng | `apps/worker/test/concurrency.test.ts` | R4 (2 request bán món cuối), R13 (gửi lại cùng id), R8 (số chứng từ không trùng) |
| Hiệu năng truy vấn | `apps/worker/test/perf/*.test.ts` | Truy vấn danh sách / tìm kiếm / báo cáo: kiểm tra `meta.rows_read` ≤ ngưỡng với dữ liệu mẫu 10.000 hàng |
| E2E | `apps/web/e2e/*.spec.ts` | Đăng nhập, nhập kho, bán hàng (cả ghi nợ), thu nợ, huỷ hoá đơn, in hoá đơn |

## Quy tắc viết test

- Tên test nói hành vi bằng tiếng Việt và kèm mã quy tắc nếu có: `it('R6: nhập 100 cây giá 3.600đ sau khi có 50 cây giá 3.000đ → giá vốn 3.400đ')`.
- Mẫu Arrange – Act – Assert; dữ liệu tạo bằng factory trong `apps/worker/test/factories/` (không copy object dài giữa các test).
- Mỗi test độc lập, không phụ thuộc thứ tự; thời gian cố định bằng `deps.now`.
- Test lỗi quan trọng ngang test thành công: mỗi service có ít nhất một test cho từng mã lỗi nó có thể ném.
- Không `test.skip`, `test.only`, `it.todo` trong code merge (lint chặn).
- Không sửa test cho khớp code sai. Nếu spec thay đổi → cập nhật spec trước, rồi test, rồi code.

## Ngưỡng coverage (CI chặn nếu thấp hơn)

| Phạm vi | Lines / Branches |
| --- | --- |
| `apps/worker/src/services/**` | 90% / 85% |
| `packages/shared/src/**` | 95% / 90% |
| Toàn bộ worker | 80% / 75% |

Coverage là điều kiện cần, không đủ: reviewer kiểm tra test có assert đúng hành vi chứ không chỉ chạy qua code.

## Ma trận quyền tự động

Test đọc registry của `defineRoute` và với mỗi route tạo request hợp lệ tối thiểu:

- không cookie → kỳ vọng 401 (trừ `auth: 'public'`)
- User gọi route `admin` → 403
- User cửa hàng A với tài nguyên của cửa hàng B → 404

Route mới tự động được kiểm tra; nếu cần dữ liệu mẫu đặc biệt, khai báo `testFixture` trong `defineRoute`.
