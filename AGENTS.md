# AGENTS.md – Luật bắt buộc cho mọi AI agent trong repo này

> Nguồn luật duy nhất, dùng chung cho **Claude Code** (qua `CLAUDE.md` nhập file này) và **Google Antigravity** (đọc trực tiếp `AGENTS.md`).
> Luật riêng từng phần: `apps/worker/AGENTS.md`, `apps/web/AGENTS.md`, `packages/shared/AGENTS.md`.

Ứng dụng web quản lý kho & bán hàng cho gia đình (nhiều cửa hàng, nhiều kho, công nợ khách).
Chạy **một Cloudflare Worker trên gói Free**: Next.js static export (giao diện) + Hono (API `/api/v1`) + D1 + R2.

Luật trong file này và các file nó trỏ tới là **bắt buộc**. Khi một yêu cầu mâu thuẫn với luật, dừng lại và hỏi; không tự phá luật cho "nhanh".

## 1. Đọc trước khi làm

| Khi làm việc với | Đọc |
| --- | --- |
| Bất kỳ issue nào | `docs/spec/` (chỉ phần liên quan) + issue trên GitHub (`gh issue view <số>`) |
| Kiến trúc, tầng, cấu trúc thư mục | `docs/conventions/architecture.md` |
| API, route, lỗi, phân trang | `docs/conventions/api.md` |
| Schema, migration, truy vấn, batch D1 | `docs/conventions/database.md` |
| Đăng nhập, quyền, dữ liệu nhạy cảm | `docs/conventions/security.md` |
| Viết test | `docs/conventions/testing.md` |
| Giao diện | `docs/conventions/frontend.md` + `docs/conventions/ui.md` (hệ thiết kế) |
| Thêm thư viện | `docs/conventions/dependencies.md` (allowlist) |
| Lint, CI, lệnh kiểm tra | `docs/conventions/quality-gates.md` |
| Git, commit, PR | `docs/conventions/git-workflow.md` |
| Quyết định đã chốt | `docs/adr/` – **không** tự đảo ngược ADR; muốn đổi thì viết ADR mới và hỏi chủ dự án |

Khi đã có tính năng mẫu (feature `categories`), **làm theo đúng cấu trúc của nó**. Không phát minh pattern mới.

## 2. Mười luật không được vi phạm

1. **Mọi thao tác ghi nghiệp vụ là một `db.batch()`** (R2). Không ghi nhiều lần rời rạc, không kiểm tra điều kiện bằng một lệnh đọc riêng rồi mới ghi (R4). Ràng buộc đặt trong SQL (trigger, `CHECK`, `UNIQUE`, subquery).
2. **Tiền và số lượng là số nguyên** (R9): tiền VNĐ `INTEGER`, số lượng × 1000. Cấm `number` thực, cấm `parseFloat`, cấm `toFixed` cho tính toán. Dùng helper trong `packages/shared/src/money.ts` và `quantity.ts`.
3. **Tồn kho và công nợ chỉ đổi qua chứng từ + sổ** (R1, R11). Không bao giờ `UPDATE stock SET quantity = <số tuỳ ý>`.
4. **Chứng từ hoàn thành không sửa được**; sửa sai bằng huỷ + bút toán đảo (R5).
5. **Mọi route API khai báo quyền** (`auth: 'public' | 'user' | 'admin'`) và `store_id` lấy từ phiên, không từ client (R12). Dữ liệu User không được xem (giá vốn, lãi) không được có trong response của User.
6. **Một nguồn duy nhất cho kiểu dữ liệu**: schema Zod trong `packages/shared`. Không khai báo lại type/interface trùng ở `apps/*`. Frontend dùng client sinh từ OpenAPI.
7. **Route mỏng, service dày**: route chỉ parse đầu vào → kiểm tra quyền → gọi service → trả kết quả. Logic nghiệp vụ chỉ nằm trong `services/`. Không import ngược tầng (xem architecture.md).
8. **Chỉ dùng thư viện trong allowlist.** Thêm thư viện mới = viết ADR + hỏi chủ dự án trước.
9. **Mỗi quy tắc nghiệp vụ R1–R14 bị đụng tới phải có test** mang mã quy tắc trong tên test. Không xoá, không `skip`, không nới test để cho qua.
10. **Không bí mật trong code và không đọc file bí mật** (`.dev.vars`, `.env*`). Không đặt secret trong frontend.

## 3. Ràng buộc nền tảng (Workers Free)

- CPU 10 ms / request: không vòng lặp nặng, không bcrypt/argon2 (dùng PBKDF2 WebCrypto), không tạo Excel/PDF trên Worker.
- Không dùng API riêng của Node (`fs`, `path`, `process`, `Buffer` khi có thay thế Web API). Runtime là Workers.
- Frontend là static export: không SSR, không Server Actions, không `next/image` optimizer, không middleware Next.js, không route động cần build-time params (dùng `?id=`).
- Thời gian lưu Unix ms UTC; ngày nghiệp vụ tính theo `Asia/Ho_Chi_Minh` bằng helper trong `packages/shared/src/time.ts`.

## 4. Quy trình mỗi issue (skill `/implement-issue <số>` – có trên cả Claude Code và Antigravity)

1. Đọc issue, phần spec liên quan, feature mẫu. Nếu yêu cầu mơ hồ hoặc mâu thuẫn spec → **hỏi**, không đoán.
2. Tạo nhánh `feat/<số>-<mô-tả-ngắn>` từ `main`.
3. Viết kế hoạch ngắn (file sẽ đụng, quy tắc R áp dụng, test sẽ viết) và cho chủ dự án xem trước khi code nếu issue lớn.
4. Viết test trước cho tầng service, sau đó code.
5. Chạy `pnpm verify` tới khi xanh. Không tắt lint rule, không `// @ts-ignore`, không `eslint-disable` (trừ khi có lý do ghi rõ ngay dòng đó và được chủ dự án đồng ý).
6. Chạy review độc lập theo skill `/code-review` (Claude Code: agent `code-reviewer`), sửa các vấn đề tìm ra. Tốt nhất dùng **công cụ/model khác** với công cụ đã viết code.
7. Gộp nhánh thành **một commit duy nhất** (Conventional Commits, nội dung đầy đủ), mở PR theo template, liên kết `Closes #<số>`. Không để nhiều commit trong một PR (`docs/conventions/git-workflow.md`).

Một issue = một PR. Không làm thêm việc ngoài phạm vi issue; thấy vấn đề khác thì ghi vào mô tả PR hoặc đề xuất issue mới.

## 5. Lệnh thường dùng

Sau khi clone, bật git hooks dùng chung (chặn file bí mật, migration cũ, push thẳng `main`, chạy kiểm tra trước commit/push):

```bash
git config core.hooksPath .githooks
```


```bash
pnpm install          # cài đặt
pnpm dev              # chạy web + worker cục bộ (wrangler dev, D1 local)
pnpm verify           # TẤT CẢ kiểm tra: format, lint, typecheck, test, kiến trúc, trùng lặp, allowlist
pnpm test             # unit + integration (Vitest trong runtime Workers)
pnpm test:e2e         # Playwright
pnpm db:generate      # sinh migration từ schema Drizzle
pnpm db:migrate:local # áp migration vào D1 local
```

(Các lệnh được tạo ở issue #1 và #6 theo `docs/conventions/quality-gates.md`.)

## 6. Ngôn ngữ

- Code, tên biến, tên bảng/cột, commit message: **tiếng Anh**.
- Chữ hiển thị cho người dùng: **tiếng Việt**, tập trung trong `apps/web/src/i18n/vi.ts` (không rải chuỗi khắp component).
- Comment và tài liệu: tiếng Việt hoặc tiếng Anh, ngắn, giải thích **vì sao** chứ không lặp lại code. Trích mã quy tắc khi có (`// R6: giá vốn bình quân`).

## 7. Những việc cấm làm

- Push trực tiếp lên `main`, `git push --force`, sửa lịch sử đã push. Ngoại lệ duy nhất: amend commit trên nhánh PR của mình để giữ một commit; việc force push nhánh đó do chủ dự án làm.
- Sửa migration đã commit (tạo migration mới).
- Deploy production (chỉ CI làm, sau khi chủ dự án duyệt).
- Tự ý thay đổi `docs/adr/*` đã có, `docs/conventions/*`, `.github/workflows/*`, `.claude/*`, `.agents/*`, `.githooks/*`, `scripts/agent-guards/*`, `AGENTS.md`, `CLAUDE.md` – chỉ khi issue yêu cầu.
- Bỏ qua git hooks (`--no-verify`, đổi `core.hooksPath`).
- Viết code "tạm", TODO không kèm issue, code chết, file thử nghiệm bỏ lại trong repo.
