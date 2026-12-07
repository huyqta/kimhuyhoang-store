---
name: implement-issue
description: Triển khai một GitHub issue của repo theo đúng luật dự án – đọc spec, lập kế hoạch, viết test trước, code, verify, review, mở PR.
argument-hint: '[issue-number]'
disable-model-invocation: true
---

Triển khai issue #$ARGUMENTS của repo `huyqta/kimhuyhoang-store`. Làm **đúng thứ tự**, không bỏ bước.

## 1. Hiểu yêu cầu

1. `gh issue view $ARGUMENTS --comments` – đọc mô tả, việc cần làm, tiêu chí hoàn thành, phụ thuộc, tham chiếu spec.
2. Kiểm tra các issue phụ thuộc đã đóng chưa (`gh issue view <số> --json state`). Chưa xong → dừng và báo chủ dự án.
3. Đọc phần spec được tham chiếu trong `docs/spec/` và các file `docs/conventions/` liên quan (bảng trong `CLAUDE.md`).
4. Nếu đã có feature mẫu (`categories`), đọc nó để làm theo cùng cấu trúc.
5. Có điểm mơ hồ, mâu thuẫn spec, hoặc cần thư viện ngoài allowlist → **dừng, hỏi** chủ dự án. Không đoán.

## 2. Lập kế hoạch (trình bày cho chủ dự án trước khi code)

- File sẽ tạo/sửa theo từng tầng (shared schema → db/migration → service → route → web → e2e).
- Quy tắc R áp dụng và test tương ứng cho từng quy tắc.
- Thay đổi schema/migration, route mới (kèm `auth`), màn hình mới.
- Những gì **không** làm trong issue này.

## 3. Làm

1. `git switch main && git pull && git switch -c feat/$ARGUMENTS-<mo-ta-ngan>`
2. Viết test trước cho service (tên test kèm mã R), chạy thấy đỏ.
3. Code tối thiểu để test xanh, theo đúng tầng trong `docs/conventions/architecture.md`.
4. Route + test route; đảm bảo route nằm trong registry để ma trận quyền tự kiểm tra.
5. Giao diện (nếu có) + E2E cho luồng chính.
6. Cập nhật `docs/spec/` nếu hành vi khác spec (đã được chủ dự án đồng ý).

## 4. Kiểm tra

1. `pnpm verify` phải xanh. Lỗi → sửa nguyên nhân gốc; **không** tắt rule, không `@ts-ignore`, không skip/nới test, không hạ ngưỡng coverage.
2. `pnpm test:e2e` nếu đụng giao diện.
3. Gọi agent `code-reviewer` với phạm vi `git diff main...HEAD`; sửa mọi vấn đề mức "Chặn" và "Nên sửa".
4. Tự đối chiếu từng mục "Tiêu chí hoàn thành" của issue – ghi bằng chứng (tên test, ảnh chụp).

## 5. Bàn giao

1. Commit theo Conventional Commits (tiếng Anh), mỗi commit build được.
2. `git push -u origin <nhánh>`; `gh pr create` dùng `.github/pull_request_template.md`, điền đủ các mục, có `Closes #$ARGUMENTS`.
3. Báo lại cho chủ dự án: link PR, tóm tắt thay đổi, rủi ro còn lại, việc phát sinh đề xuất thành issue mới.
