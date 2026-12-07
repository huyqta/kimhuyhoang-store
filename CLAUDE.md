@AGENTS.md

# Bổ sung riêng cho Claude Code

Toàn bộ luật nằm trong `AGENTS.md` (nhập ở trên) – nguồn duy nhất dùng chung với Google Antigravity. **Không** thêm luật nghiệp vụ hay quy ước code vào file này; sửa `AGENTS.md` hoặc `docs/conventions/` (qua PR, khi issue yêu cầu).

Phần dưới chỉ mô tả công cụ riêng của Claude Code:

- **Skill:** `/implement-issue <số>`, `/new-adr <tiêu đề>`, `/code-review` – là bản gọi lại skill gốc trong `.agents/skills/`.
- **Agent:** `code-reviewer` (chỉ đọc) – review độc lập theo `.agents/skills/code-review/SKILL.md`.
- **Hook** (`.claude/settings.json`), dùng chung logic với git hooks trong `scripts/agent-guards/`:
  - Trước khi sửa file / chạy lệnh: chặn file bí mật, migration đã commit, force push, push thẳng `main`, deploy production; hỏi trước khi sửa file luật, thêm thư viện, chạy lệnh trên D1 thật.
  - Sau khi sửa file: Prettier + ESLint cho file đó; lỗi được báo lại để sửa ngay.
  - Trước khi kết thúc lượt: `pnpm verify:quick` nếu có thay đổi code.
- Khi hook báo lỗi: sửa nguyên nhân gốc. Không tìm cách lách hook.
