# packages/shared – luật riêng

Gói `@kimhuyhoang/shared` dùng chung cho web và worker. Đây là **nguồn duy nhất** của kiểu dữ liệu và helper nghiệp vụ thuần.

- Chỉ phụ thuộc `zod`. Không dùng API của Workers, Node hay DOM; không I/O.
- `src/schemas/<feature>.ts`: schema Zod cho input/output API và form. Kiểu TypeScript lấy bằng `z.infer`, không khai báo interface trùng.
- Tách schema response theo vai trò khi dữ liệu khác nhau (ví dụ `ProductForUser` không có `costPrice`, `ProductForAdmin` có) – R12.
- `src/money.ts`: tiền là số nguyên VNĐ; cộng/nhân/chia/làm tròn half-up; `formatMoney(125000) → "125.000đ"`.
- `src/quantity.ts`: số lượng × 1000; parse từ chuỗi người dùng nhập (`"1,5"` → `1500`), format ngược lại; nhân tiền × số lượng trả về số nguyên.
- `src/time.ts`: `vnDayRange(date)`, `formatVnDate`, `formatVnDateTime`, `toVnDateString` – múi giờ `Asia/Ho_Chi_Minh` (UTC+7, không có giờ mùa hè).
- `src/text.ts`: `normalizeVietnamese()` bỏ dấu, chữ thường, `đ → d` – dùng chung cho FTS5 và tìm kiếm trên trình duyệt.
- `src/errors.ts`: enum mã lỗi nghiệp vụ + chuỗi trigger SQL tương ứng.
- Coverage ≥ 95% lines; mọi hàm có test biên (0, âm, số lớn, làm tròn).
