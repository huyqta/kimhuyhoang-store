# ADR 0007: Bộ UI cho giao diện dashboard/ERP

- Trạng thái: Đã chấp nhận
- Ngày: 2026-12-10
- Người quyết định: chủ dự án

## Bối cảnh

Giao diện hiện có dùng component tự viết trong `src/components/ui/` (mới 2 gói Radix), danh sách dạng `<ul>` từng dòng và 3 màu. Các màn hình sắp làm (Bán hàng #32, Tổng quan #40, báo cáo #41–#45, sổ công nợ #38) cần bảng dữ liệu nhiều cột, bộ lọc, biểu đồ, chọn ngày, thông báo kết quả và thao tác nhanh bằng bàn phím – mức của một ứng dụng ERP. Ràng buộc: frontend là static export, JS ban đầu của trang Bán hàng có ngân sách (quality-gates.md), allowlist cấm thư viện UI khác và gói không cập nhật > 12 tháng.

## Các lựa chọn

1. **Ant Design / MUI / Mantine** – có sẵn bảng, form, biểu đồ kiểu ERP. Nhưng nặng (≥ 300 KB gzip cho bộ thường dùng), hệ style riêng (CSS-in-JS hoặc CSS module) xung đột Tailwind v4, khó tạo nhận diện riêng, trái quyết định "shadcn/ui" đang có.
2. **shadcn/ui đầy đủ + thư viện headless** – component nằm trong repo (Radix + Tailwind), toàn quyền tuỳ biến theo thương hiệu; thêm vài gói headless/nhỏ cho bảng, biểu đồ, toast, chọn ngày. Phải tự lắp nhiều hơn.
3. **Giữ component tự viết, không thêm gì** – nhẹ nhất, nhưng phải tự viết bảng sắp xếp/ẩn cột, ảo hoá, biểu đồ, lịch – tốn công và dễ lỗi trợ năng.

## Quyết định

Chọn (2). Thêm vào allowlist `apps/web`:

| Gói | Dùng cho | Kích thước (gzip, ước lượng) | Ghi chú |
| --- | --- | --- | --- |
| `@tanstack/react-table` | Lõi `DataTable`: cột, sắp xếp, ẩn/hiện cột, chọn dòng | ~15 KB | Headless, cùng hệ TanStack Query |
| `@tanstack/react-virtual` | Bảng/sổ dài (thẻ kho, lịch sử) | ~5 KB | Chỉ dùng khi danh sách > vài trăm dòng |
| `recharts` | Biểu đồ Tổng quan, báo cáo | ~100 KB | **Chỉ tải bằng `import()`**, không bao giờ vào bundle trang Bán hàng |
| `sonner` | Toast báo kết quả thao tác | ~9 KB | Tải bằng `import()` sau JS ban đầu |
| `react-day-picker` | Chọn ngày / khoảng ngày cho báo cáo | ~10 KB | Dùng `date-fns` đã có |

Mở rộng nhóm Radix (`@radix-ui/*` đã được phép) khi cần: dropdown, popover, checkbox… Tooltip dùng CSS thuần, không dùng `@radix-ui/react-tooltip`: gói này kéo thư viện định vị (~12 KB gzip) vào JS ban đầu của mọi trang vì khung ứng dụng nằm ở layout gốc.

Không thêm:

- `cmdk` (bảng lệnh Ctrl+K): không có bản mới từ 08/2025, trái luật "không cập nhật > 12 tháng". Bảng lệnh tự dựng trên Radix Dialog + danh sách có điều hướng phím (vài chục dòng).
- `class-variance-authority`: không có bản mới từ 11/2024. Bỏ khỏi allowlist; biến thể component khai báo bằng object map (như `Button` hiện tại).
- Font: dùng `next/font/google` (tải lúc build, tự host trong file tĩnh), không cần gói font.

Luật dùng các thành phần này nằm ở `docs/conventions/ui.md`.

## Hệ quả

- Mọi màn hình mới dùng chung bộ pattern (PageHeader, DataToolbar, DataTable, DetailSheet, DocumentEditor, StatCard, StatusBadge) – giao diện nhất quán, AI agent có khuôn để làm theo.
- Bundle: khung ứng dụng nằm ở layout gốc nên mọi thứ nó dùng vào JS ban đầu của **mọi** trang – chỉ đặt ở đó thứ nhẹ, còn lại tải bằng `import()` (`sonner`, `recharts`, `react-day-picker`). `check-size.mjs` áp ngân sách cho mọi trang.
- Component shadcn được chép vào repo nên cập nhật là việc thủ công; đổi lại không phụ thuộc phiên bản của một bộ UI lớn.
- Xem lại khi: `recharts` làm trang báo cáo chậm trên điện thoại yếu, hoặc `@tanstack/react-table` đổi API lớn.
