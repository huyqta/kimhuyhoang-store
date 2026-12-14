# 05 – Màn hình và luồng thao tác

Phiên bản 1 có 10 màn hình; màn hình Bán hàng là nơi dùng nhiều nhất nên cần nhanh và dùng được hoàn toàn bằng bàn phím. Giao diện tiếng Việt, responsive (máy tính, máy tính bảng, điện thoại).

| Màn hình | Nội dung chính | Vai trò |
| --- | --- | --- |
| Đăng nhập | Tên đăng nhập, mật khẩu; sau đó chọn cửa hàng nếu được gán nhiều cửa hàng | Tất cả |
| Tổng quan | Doanh thu hôm nay, số hoá đơn, tổng nợ phải thu, hàng sắp hết; Admin xem so sánh giữa các cửa hàng | Tất cả |
| Hàng hoá | Danh sách, tìm kiếm, form thêm/sửa, giá theo cửa hàng, nhập Excel, nút xem thẻ kho | Admin (User chỉ xem) |
| Cửa hàng & kho | Danh sách cửa hàng, kho của từng cửa hàng, kho tổng, gán nhân viên | Admin |
| Nhập / Xuất / Chuyển kho | Danh sách phiếu + form tạo phiếu (chọn loại, kho, thêm dòng hàng) | Admin |
| Bán hàng | Ô tìm/quét mã ở trên, giỏ hàng ở giữa, khách hàng + dư nợ, tổng tiền và thanh toán bên phải | Tất cả |
| Lịch sử bán hàng | Danh sách hoá đơn, bộ lọc, chi tiết, in lại, trả hàng, huỷ hoá đơn và phiếu trả | Tất cả (huỷ: Admin) |
| Khách hàng & công nợ | Danh sách khách, dư nợ, sổ công nợ từng khách, tạo phiếu thu nợ, tuổi nợ | Tất cả (điều chỉnh nợ: Admin) |
| Tồn kho & báo cáo | Tồn hiện tại theo kho, XNT theo kỳ, báo cáo bán hàng, công nợ; xuất Excel | Admin (User chỉ xem tồn kho của cửa hàng mình) |
| Cài đặt | Tài khoản, API token, cấu hình tồn âm theo kho, hạn mức nợ mặc định, giờ gửi báo cáo Telegram, trang Hướng dẫn (cách hệ thống tính toán; quy tắc đổi thì cập nhật trang này) | Admin |

Ngoài 10 màn hình trên có trang **Tài khoản của tôi** (đổi mật khẩu), mọi vai trò mở được bằng cách bấm vào tên ở góc trên.

Trang **Hướng dẫn sử dụng** (menu, mọi vai trò) liệt kê các bước cho người mới theo thứ tự làm việc: Admin từ thiết lập cửa hàng, hàng hoá, tồn đầu kỳ đến bán hàng và báo cáo; User chỉ thấy phần việc của mình. Tổng quan mời xem trang này cho tới khi bấm ẩn (trình duyệt nhớ theo từng tài khoản). Luồng màn hình đổi thì cập nhật trang này.

## Luồng bán hàng

1. Nhân viên mở màn hình Bán hàng; con trỏ nằm sẵn ở ô tìm.
2. Quét mã vạch hoặc gõ tên → chọn hàng; quét lại cùng mã thì tăng số lượng.
3. Sửa số lượng, giảm giá nếu cần; hệ thống hiện tồn và cảnh báo nếu vượt tồn.
4. Nhập tiền khách đưa / chọn chuyển khoản → bấm Thanh toán (phím F9). Nút bị khoá trong lúc chờ.
5. Hệ thống lưu hoá đơn, trừ tồn (R2), in hoá đơn, xoá giỏ để bán đơn tiếp.

## Luồng nhập kho

1. Admin tạo phiếu nhập, chọn kho và nhà cung cấp.
2. Thêm các dòng hàng với số lượng và giá nhập; có thể lưu Nháp để làm tiếp sau.
3. Bấm Hoàn thành → cộng tồn, cập nhật giá vốn bình quân (R6), ghi sổ biến động.

## In ấn

Trang in riêng cho hoá đơn (K80, A5) và phiếu kho (A5/A4), dùng CSS `@media print` và `window.print()`; không phụ thuộc thư viện in.
