# 03 – Quy tắc nghiệp vụ (R1–R14)

**Nguyên tắc gốc:** tồn kho và công nợ không bao giờ bị sửa tay. Chúng chỉ thay đổi qua chứng từ (phiếu nhập, phiếu xuất, hoá đơn, phiếu trả, phiếu thu nợ, phiếu điều chỉnh). Mỗi chứng từ hoàn thành sinh ra các dòng trong sổ, nên mọi con số đều truy ngược được.

Mỗi quy tắc dưới đây **phải có ít nhất một test** mang tên chứa mã quy tắc, ví dụ `it('R3: chặn bán vượt tồn khi kho không cho phép tồn âm')`.

| Mã | Quy tắc |
| --- | --- |
| R1 | Tồn hiện tại của (hàng, kho) = tổng nhập − tổng xuất trong sổ biến động `stock_movements`. Bảng `stock` lưu tồn hiện tại để đọc nhanh, cập nhật cùng lúc với sổ. |
| R2 | Mọi chứng từ (hoá đơn, phiếu kho, phiếu thu nợ, phiếu điều chỉnh, huỷ) ghi trong **một** lệnh `db.batch()` của D1: chứng từ + dòng hàng + sổ biến động + cập nhật `stock` + sổ công nợ. Batch chạy như một giao dịch: một câu lệnh lỗi thì toàn bộ được hoàn tác. |
| R3 | Bán / xuất vượt tồn: mặc định chặn, bằng trigger trên `stock` gọi `RAISE(ABORT, 'INSUFFICIENT_STOCK')` khi tồn mới < 0, thấp hơn tồn cũ (dòng mới tính từ 0) và kho không bật `allow_negative_stock`; nhờ vậy kho đang âm (vừa tắt cho phép tồn âm) vẫn nhập bù được. Trigger làm cả batch thất bại, nên không có chứng từ nào được lưu nửa vời. |
| R4 | Hai nhân viên (hai tab / hai thiết bị) cùng bán một món còn 1 cái: D1 ghi tuần tự trên một bản chính, nên batch thứ hai thấy tồn đã bị trừ và bị trigger ở R3 chặn. **Không** kiểm tra tồn bằng một lệnh đọc riêng trước rồi mới ghi. |
| R5 | Chứng từ đã hoàn thành không được sửa. Muốn sửa sai thì Huỷ (sinh bút toán đảo cho tồn và công nợ) rồi tạo chứng từ mới. Lưu người huỷ, thời điểm, lý do vào `audit_logs`. |
| R6 | Giá vốn bình quân gia quyền tính chung cho tất cả cửa hàng: sau mỗi lần nhập mua, giá vốn mới = (tổng tồn cũ × giá vốn cũ + SL nhập × giá nhập) ÷ (tổng tồn cũ + SL nhập). Câu `UPDATE` tính bằng subquery trong cùng batch. Hoá đơn lưu giá vốn tại thời điểm bán (`invoice_items.cost_price`). |
| R7 | Chuyển kho (kể cả giữa hai cửa hàng) trừ kho nguồn và cộng kho đích trong cùng batch, không đổi giá vốn, không tính là bán. |
| R8 | Số chứng từ theo cửa hàng và loại, không trùng: `HD-CH01-000123` (hoá đơn), `PN-` (nhập), `PX-` (xuất), `CK-` (chuyển kho), `TH-` (trả hàng), `PT-` (thu nợ). Sinh từ bảng `doc_counters`, tăng và dùng trong cùng batch. |
| R9 | Tiền lưu bằng số nguyên VNĐ (`INTEGER`). Số lượng lưu số nguyên theo đơn vị nhỏ nhất × 1000 (hàng cân ký, mét) để không bị sai số thập phân. **Cấm** dùng số thực cho tiền và số lượng ở mọi tầng. |
| R10 | Hàng ngừng kinh doanh không hiện ở màn hình bán nhưng vẫn có trong báo cáo và lịch sử. |
| R11 | Dư nợ khách = tổng `amount` trong `customer_debt_ledger` (ghi nợ dương, thu nợ âm). Cột `customers.debt_balance` là bản lưu nhanh, cập nhật cùng batch. Nợ gắn với khách, không gắn với cửa hàng: khách nợ ở cửa hàng A có thể trả ở cửa hàng B. |
| R12 | User chỉ đọc / ghi được dữ liệu của cửa hàng được gán; backend luôn thêm điều kiện `store_id` từ **phiên đăng nhập** vào truy vấn, không tin `store_id` gửi từ trình duyệt. Dữ liệu User không được xem (giá vốn, lãi gộp) **không được gửi về** cho User, không chỉ là ẩn trên giao diện. |
| R13 | Chống lưu trùng: trình duyệt sinh UUID v7 cho chứng từ (hoá đơn, phiếu kho, phiếu thu nợ) ngay khi mở form và gửi kèm khi lưu. Gửi lại cùng ID thì batch lỗi trùng khoá chính và bị hoàn tác; backend nhận ra lỗi này và trả về chứng từ đã lưu, không báo lỗi cho người dùng. |
| R14 | Tích hợp ngoài (bot Telegram / Zalo, script) chỉ đi qua API v1. Gọi vào bằng API token (lưu bản hash, có phạm vi quyền, gắn cửa hàng, thu hồi được); webhook xác thực bằng secret hoặc chữ ký của từng nền tảng. Mọi thao tác ghi gọi cùng service với giao diện web, nên R2–R13 vẫn áp dụng. |

## Ví dụ kiểm thử bắt buộc cho R6

Tồn bút bi 50 cây, giá vốn 3.000đ. Nhập thêm 100 cây giá 3.600đ → tồn 150, giá vốn mới (50×3.000 + 100×3.600) ÷ 150 = 3.400đ. Bán 20 cây → tồn 130, hoá đơn ghi giá vốn 3.400đ/cây.

Làm tròn giá vốn: làm tròn về số nguyên VNĐ gần nhất (half-up) **chỉ ở bước cuối** của phép tính.

## Tiêu chí nghiệm thu chính (bất biến)

Sau một loạt thao tác nhập – bán – trả – huỷ bất kỳ:

1. Với mọi (hàng, kho): `stock.quantity` = tổng `stock_movements.quantity_change`.
2. Với mọi khách: `customers.debt_balance` = tổng `customer_debt_ledger.amount`.

Hai bất biến này phải có test riêng chạy sau mỗi kịch bản tích hợp.
