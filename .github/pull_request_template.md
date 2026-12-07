## Issue

Closes #

## Tóm tắt

<!-- Thay đổi gì, vì sao. 2–5 dòng. -->

## Quy tắc nghiệp vụ liên quan

<!-- Ví dụ: R2, R3, R13 – kèm tên test chứng minh -->

| Quy tắc | Test |
| --- | --- |
|  |  |

## Thay đổi theo tầng

- [ ] `packages/shared` (schema, helper):
- [ ] DB (schema, migration, trigger):
- [ ] Service:
- [ ] Route (auth = public / user / admin):
- [ ] Web:
- [ ] E2E:

## Checklist

**Nghiệp vụ & dữ liệu**
- [ ] Mọi thao tác ghi là một `runBatch` (R2), ràng buộc đặt trong SQL
- [ ] Tiền / số lượng là số nguyên (R9)
- [ ] Không sửa migration cũ; `pnpm db:check` xanh

**Bảo mật**
- [ ] Route mới khai báo `auth`, nằm trong registry (ma trận quyền tự kiểm tra)
- [ ] Dữ liệu lọc theo cửa hàng từ phiên (R12); response User không lộ giá vốn / lãi
- [ ] Input giới hạn bằng Zod; không SQL nối chuỗi; không secret trong code / log

**Chất lượng**
- [ ] `pnpm verify` xanh, coverage đạt ngưỡng
- [ ] Không thư viện ngoài allowlist (hoặc có ADR đã duyệt)
- [ ] Không TODO / code chết / `console.log` / `any` / `@ts-ignore` / test skip
- [ ] Spec / ADR / `openapi.json` cập nhật nếu cần

**Review**
- [ ] Đã review theo skill `code-review` bằng: <!-- Claude Code / Antigravity --> – kết quả: <!-- ĐẠT / đã sửa các mục CHẶN -->
- [ ] Code được viết bằng: <!-- Claude Code / Antigravity / tay -->

## Ảnh chụp màn hình (nếu có UI)

## Rủi ro / việc còn lại
