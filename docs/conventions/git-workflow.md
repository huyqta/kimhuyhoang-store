# Git, commit và PR

## Nhánh

- `main` luôn deploy được; không push trực tiếp.
- Nhánh làm việc: `feat/<issue>-<mo-ta>`, `fix/<issue>-<mo-ta>`, `chore/<mo-ta>`, `docs/<mo-ta>`.
- Một issue = một nhánh = một PR. PR nhỏ (lý tưởng < 400 dòng thay đổi không tính migration/test sinh tự động); lớn hơn thì tách issue.

## Commit (Conventional Commits, tiếng Anh)

```
feat(sales): create invoice with debt in a single D1 batch

Implements R2, R11, R13. Refs #31
```

- Loại: `feat`, `fix`, `refactor`, `test`, `docs`, `chore`, `ci`, `perf`, `build`.
- Phạm vi = feature hoặc tầng (`sales`, `stock`, `auth`, `db`, `web`, `ci`).
- Mỗi commit build được; không commit file sinh tạm, log, `.dev.vars`.

## Pull request

- **Mỗi PR đúng một commit.** Trước khi mở PR, gộp mọi commit của nhánh thành một commit duy nhất trên `main` mới nhất (`git fetch origin && git rebase origin/main`, rồi `git reset --soft origin/main && git commit`). Nội dung commit phải đầy đủ: mọi thay đổi, lý do, quy tắc R liên quan, `Refs #<số>`.
- Cần sửa sau khi đã push (CI đỏ, góp ý review): gộp phần sửa vào commit đó (`git commit --amend`) và cập nhật lại nội dung commit. **AI không force push** – dừng lại và đề nghị chủ dự án chạy `git push --force-with-lease` cho nhánh của PR.
- Dùng template `.github/pull_request_template.md`, điền đủ: issue, quy tắc R liên quan, kế hoạch, test đã thêm, checklist bảo mật, migration, ảnh chụp màn hình (nếu UI).
- `Closes #<số>` để tự đóng issue.
- Review độc lập theo `.agents/skills/code-review/SKILL.md` trước khi mở PR (Claude Code: agent `code-reviewer`; Antigravity: `/code-review` trong hội thoại mới). Nên **chéo công cụ**: code bằng Claude Code thì review bằng Antigravity và ngược lại. Dán tóm tắt kết quả vào PR.
- Không dùng `--no-verify`; git hooks phải bật (`git config core.hooksPath .githooks`).
- Merge kiểu **squash**; tiêu đề PR theo Conventional Commits.

## Definition of Done (mọi issue)

- [ ] Đáp ứng mọi "Tiêu chí hoàn thành" của issue
- [ ] Test cho mọi quy tắc R bị đụng; coverage đạt ngưỡng
- [ ] `pnpm verify` và E2E xanh trên CI
- [ ] Spec / ADR / tài liệu cập nhật nếu hành vi hoặc quyết định thay đổi
- [ ] Không còn TODO, code chết, `console.log`, file tạm
- [ ] Review độc lập theo skill `code-review` (chéo công cụ nếu được) và chủ dự án
