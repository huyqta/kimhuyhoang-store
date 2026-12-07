# 01 – Tổng quan

> Nguồn sự thật về yêu cầu. Code, test và PR trích dẫn theo mã: F1–F8 (chức năng), R1–R14 (quy tắc nghiệp vụ).
> Bản gốc soạn trên Claude Docs; khi hai bản lệch nhau, **bản trong repo này thắng** và phải được cập nhật qua PR.

## Mục tiêu

Ứng dụng web cho gia đình dùng, giúp các cửa hàng (nhiều cửa hàng, nhiều kho) quản lý danh mục hàng hoá, nhập – xuất kho, bán hàng và luôn biết chính xác tồn kho hiện tại. Mỗi hoá đơn bán tự trừ tồn kho ngay khi được lưu.

- Biết tồn kho thực tế của từng mặt hàng ở từng kho tại mọi thời điểm.
- Ghi lại đầy đủ lịch sử: ai nhập, ai xuất, ai bán, khi nào, bao nhiêu.
- Bán hàng nhanh: tìm hàng, thêm vào hoá đơn, thanh toán trong dưới 30 giây.

## Trong phạm vi (phiên bản 1)

- Nhiều cửa hàng; mỗi cửa hàng có một hoặc nhiều kho riêng; có thể có kho tổng không thuộc cửa hàng nào.
- Danh mục hàng hoá, nhóm hàng, đơn vị tính dùng chung cho tất cả cửa hàng; giá bán có thể khác theo cửa hàng.
- Phiếu nhập kho, phiếu xuất kho (huỷ hàng, chuyển kho giữa các kho / cửa hàng, xuất dùng nội bộ).
- Hoá đơn bán hàng, tự động trừ tồn kho của cửa hàng bán.
- Khách hàng và công nợ khách hàng: bán ghi nợ, thu nợ, sổ công nợ.
- Thẻ kho, báo cáo xuất – nhập – tồn theo kỳ, lịch sử bán hàng; xem theo từng cửa hàng hoặc tất cả.
- Đăng nhập với 2 vai trò: Admin (chủ cửa hàng) và User (nhân viên).
- API v1 có tài liệu OpenAPI, sẵn sàng cho tích hợp Telegram, Zalo sau này.

## Ngoài phạm vi (để sau)

Khuyến mãi phức tạp, tích điểm khách hàng, công nợ nhà cung cấp chi tiết, kết nối sàn TMĐT, hoá đơn điện tử, kế toán thuế, in mã vạch hàng loạt, bán khi mất mạng (offline). Bot Telegram / Zalo làm sau phiên bản 1, dựa trên API v1.

## Vai trò

| Vai trò | Phạm vi | Được làm |
| --- | --- | --- |
| `ADMIN` (chủ cửa hàng) | Tất cả cửa hàng, kho | Toàn quyền: cửa hàng, kho, hàng hoá, giá, nhập / xuất / chuyển kho, tài khoản, API token, huỷ chứng từ, điều chỉnh công nợ, xem mọi báo cáo và giá vốn |
| `USER` (nhân viên) | Cửa hàng được gán | Tạo hoá đơn (kể cả ghi nợ trong hạn mức), trả hàng, thu nợ, xem tồn kho, xem lịch sử bán của mình. **Không** thấy giá vốn, **không** huỷ chứng từ |

## Quyết định đã chốt

- Dự án cá nhân cho gia đình; ưu tiên chi phí 0 đồng (gói Cloudflare Workers Free).
- Ứng dụng web (không phải app máy bán hàng), cần Internet khi dùng.
- Tên miền: `store.kimhuyhoang.com`.
- Kiến trúc: xem [06-kien-truc.md](06-kien-truc.md) và các ADR trong `docs/adr/`.

## Câu hỏi còn mở

Các giả định dưới đây đang được dùng; nếu chủ dự án trả lời khác, cập nhật spec trước rồi mới sửa code.

- Khách hàng và công nợ dùng chung tất cả cửa hàng (giả định theo R11).
- Chuyển kho trừ / cộng ngay, không có bước "đang vận chuyển" (giả định theo R7).
- Giá vốn tính chung tất cả cửa hàng (giả định theo R6).
- Chưa hỗ trợ nhiều đơn vị tính quy đổi (thùng / hộp / cái).
- Chưa quản lý lô và hạn sử dụng.
