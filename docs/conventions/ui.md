# Luật giao diện (hệ thiết kế)

Áp dụng cho mọi màn hình trong `apps/web`. Mục tiêu: một ứng dụng quản lý kiểu dashboard/ERP – gọn, nhiều thông tin, thao tác nhanh, nhất quán. Bộ thư viện: ADR 0007. Luật nền tảng (static export, API, i18n, trạng thái tải/rỗng/lỗi): `frontend.md`.

## 1. Thương hiệu và màu

Lấy từ logo Kim Huy Hoàng (`apps/web/public/logo.png`).

| Token (Tailwind) | Giá trị | Dùng cho |
| --- | --- | --- |
| `brand` | navy `#14386A` – oklch(34% 0.097 258) | Màu chính: nút chính, mục menu đang chọn, liên kết, focus ring |
| `brand-accent` | đỏ cam `#DC3818` – oklch(59% 0.205 33) | Điểm nhấn thương hiệu: logo, vạch chỉ mục đang chọn, số liệu nổi bật. **Không** dùng cho chữ < 18px, **không** dùng làm màu lỗi |
| `canvas` | nền ứng dụng (xám xanh rất nhạt) | Nền sau nội dung |
| `surface` | trắng | Thẻ, bảng, hộp thoại |
| `ink`, `muted`, `subtle` | chữ chính / chữ phụ / chữ mờ | Phân cấp chữ |
| `on-brand` | trắng | Chữ/biểu tượng trên nền đậm (`brand`, `danger`, `ink`) |
| `line` | viền | Viền thẻ, bảng, ô nhập |
| `success`, `warning`, `danger`, `info` (+ `-soft`) | màu ngữ nghĩa | Trạng thái, cảnh báo, lỗi. Bản `-soft` làm nền badge/alert |

- Chỉ dùng token trên. **Cấm** màu thô của Tailwind (`bg-red-500`, `text-gray-600`…) và mã màu trong `className`/`style`.
- Màu mang nghĩa phải đi kèm chữ hoặc biểu tượng (không truyền thông tin chỉ bằng màu).
- Trạng thái cố định một màu ở mọi nơi:

| Trạng thái | Màu |
| --- | --- |
| Nháp | `info` |
| Hoàn thành / Đang hoạt động | `success` |
| Đã huỷ / Ngừng | trung tính (`muted`) |
| Quá hạn nợ, vượt tồn, lỗi | `danger` |
| Sắp hết hàng, sắp hạn | `warning` |

Chỉ làm giao diện sáng. Token đặt trong `globals.css` nên thêm chế độ tối sau này không phải sửa component.

## 2. Chữ và số

- Font: **Be Vietnam Pro** (thiết kế cho tiếng Việt), nạp bằng `next/font/google` trong `layout.tsx`. Không thêm font thứ hai.
- Thang chữ: tiêu đề trang `text-xl sm:text-2xl font-semibold` (chỉ trong `PageHeader`), tiêu đề khối `text-base font-semibold`, nội dung `text-sm`, chú thích `text-xs text-muted`. Không dùng cỡ chữ tuỳ ý (`text-[15px]`).
- Tiền, số lượng, mã: `tabular-nums`; cột số trong bảng **căn phải**. Luôn định dạng bằng helper của `packages/shared`.

## 3. Mật độ và khoảng cách

- Máy tính: giao diện gọn – dòng bảng cao ~40px, ô nhập/nút cao 36px (`h-9`).
- Màn hình cảm ứng (`pointer: coarse`): vùng chạm tối thiểu 44px – component trong `ui/` đã xử lý, feature không tự đặt chiều cao.
- Khoảng cách theo thang 4px của Tailwind (`gap-2`, `p-4`, `gap-6`), không dùng giá trị tuỳ ý.
- Bo góc: `rounded-md` cho ô nhập/nút, `rounded-lg` cho thẻ/bảng, `rounded-xl` cho hộp thoại. Bóng đổ chỉ cho lớp nổi (dropdown, hộp thoại, ngăn trượt).

## 4. Khung một trang

Mọi trang trong ứng dụng có cấu trúc:

```tsx
<PageHeader title={t.x.title} description={t.x.hint} actions={<Button>…</Button>} />
<DataToolbar …/>          {/* nếu là danh sách */}
<DataTable …/>            {/* hoặc nội dung chính trong <Card> */}
```

- `PageHeader` là nơi duy nhất có `<h1>` của trang; nút hành động chính (Thêm, Nhập Excel) nằm ở `actions`, bên phải.
- Nội dung đặt trên `canvas`, nhóm trong `Card` (nền `surface`, viền `line`).
- Trang danh sách dùng hết bề ngang; trang form giới hạn `max-w-2xl`. Ngoại lệ: màn lập và xem chứng từ dùng `DocumentEditor` giới hạn `max-w-5xl` (đặt sẵn trong component) để lưới dòng hàng đủ chỗ cho nhiều cột.

## 5. Pattern bắt buộc

| Cần | Dùng | Không dùng |
| --- | --- | --- |
| Danh sách nhiều thuộc tính | `DataTable` (+ `DataToolbar`) | `<ul>` tự dựng, `<table>` tay |
| Xem/sửa một bản ghi từ danh sách | `FormDialog` (form ngắn) hoặc `Sheet` bên phải (chi tiết dài) | Chuyển trang khi không cần |
| Lập chứng từ (phiếu kho, hoá đơn) | `DocumentEditor` | Bố cục tự nghĩ |
| Báo kết quả thao tác ghi | `toast` (`sonner`) | `alert()`, chữ tạm trên trang |
| Lỗi tải dữ liệu | `LoadError` | |
| Hỏi xác nhận thao tác nguy hiểm | `Confirm` trong `FormDialog` | `window.confirm` |
| Trạng thái chứng từ/bản ghi | `StatusBadge` | Chữ tô màu tay |
| Chỉ số tổng quan | `StatCard` | |
| Biểu đồ | `ChartCard` + `recharts` tải bằng `import()` | Biểu đồ ở trang Bán hàng |
| Hành động trên một dòng | Nút biểu tượng có `aria-label` + `Tooltip`; > 3 hành động thì gom vào `DropdownMenu` | |
| Gợi ý khi rê chuột | `Tooltip` (CSS thuần, chỉ nhắc lại tên đã có của phần tử – không đặt thông tin mới vào đó) | `title=`, thư viện định vị |

## 6. Tương tác và bàn phím

- `Ctrl/⌘ + K`: bảng lệnh mở mọi trang. Trang Bán hàng: phím tắt theo `frontend.md`.
- Mọi phần tử tương tác có trạng thái hover, focus (`focus-visible` ring màu `brand`), disabled rõ ràng – component trong `ui/` đã có, feature không ghi đè.
- Chuyển động chỉ dùng `transform`/`opacity`, 150–200ms, và tắt khi `prefers-reduced-motion`.

## 7. Responsive

- ≥ 1024px: thanh bên cố định (thu gọn được thành cột biểu tượng). < 1024px: menu trượt.
- Bảng trên điện thoại: `DataTable` hiển thị dạng thẻ (cột được đánh dấu `priority` hiện trên thẻ).
- Kiểm tra ở 375, 768, 1024, 1440px; không cuộn ngang toàn trang.

## 8. Nơi đặt code

- Component dùng chung: `src/components/ui/` (nguyên tố: button, input, badge…) và `src/components/layout/` (PageHeader, DataToolbar…). Feature **không** tự tạo nguyên tố UI; thiếu thì thêm vào `ui/` trong cùng PR.
- Component chỉ một feature dùng: `features/<feature>/components/`.
