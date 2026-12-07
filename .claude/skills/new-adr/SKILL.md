---
name: new-adr
description: Viết một ADR (Architecture Decision Record) mới khi cần thêm thư viện, đổi kiến trúc hoặc đổi một quyết định đã chốt.
argument-hint: '[tiêu đề ngắn]'
disable-model-invocation: true
---

Tạo ADR mới cho: $ARGUMENTS

1. Tìm số lớn nhất trong `docs/adr/` và dùng số tiếp theo (4 chữ số). Tên file: `docs/adr/NNNN-<slug-khong-dau>.md`.
2. Sao chép cấu trúc từ `docs/adr/0000-template.md`. Trạng thái: **Đề xuất**.
3. Điền đủ: bối cảnh (kèm ràng buộc gói Workers Free: 10 ms CPU, 100.000 request/ngày), ít nhất 2 lựa chọn với ưu/nhược, quyết định đề xuất, hệ quả.
4. Nếu là thư viện mới: nêu kích thước bundle, mức bảo trì (lần phát hành gần nhất), giấy phép, lý do Web API có sẵn không đủ.
5. Nếu thay thế ADR cũ: ghi "Thay thế ADR NNNN" và **không** sửa ADR cũ (chủ dự án sẽ cập nhật trạng thái).
6. Dừng lại và đề nghị chủ dự án duyệt. Chỉ khi được duyệt mới cập nhật `docs/conventions/dependencies.md` hoặc file luật liên quan.
