# ADR 0005: Thêm gói khai báo kiểu và đổi sang `@cloudflare/vitest-plugin`

- Trạng thái: Đã chấp nhận
- Ngày: 2026-12-08
- Người quyết định: chủ dự án

## Bối cảnh

Khi dựng monorepo (issue #1), allowlist trong `docs/conventions/dependencies.md` thiếu hai thứ:

- Next.js với TypeScript bắt buộc có `@types/react` và `@types/node` mới build được; JSX cần `@types/react-dom`.
- `@cloudflare/vitest-pool-workers` đã được Cloudflare đổi tên thành `@cloudflare/vitest-plugin`. Bản cũ bị đánh dấu deprecated và không được cập nhật nữa, trong khi dự án cấm cài gói deprecated.

## Các lựa chọn

1. Thêm ba gói `@types/*` và dùng `@cloudflare/vitest-plugin` – gói chính thức, còn được bảo trì.
2. Giữ `@cloudflare/vitest-pool-workers` – đúng allowlist cũ, nhưng deprecated.
3. Tự viết khai báo kiểu thay `@types/*` – tốn công, dễ sai, Next.js vẫn đòi đúng tên gói.

## Quyết định

Chọn (1).

| Gói | Giấy phép | Vào bundle |
| --- | --- | --- |
| `@types/react`, `@types/react-dom`, `@types/node` | MIT | Không (chỉ là kiểu) |
| `@cloudflare/vitest-plugin` | MIT | Không (chỉ dùng khi test) |

Không ảnh hưởng giới hạn 10 ms CPU. Web API không thay được vì đây là công cụ lúc phát triển.

## Hệ quả

- `dependencies.md` và `testing.md` cập nhật theo tên mới.
- `@types/node` giữ cùng số major với Node trong `.nvmrc`.
- Có kiểu Node không có nghĩa worker được dùng API Node: `apps/worker` không nạp `@types/node` và ESLint cấm import `node:*`.
