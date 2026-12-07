# ADR 0004: Một bộ luật dùng chung cho Claude Code và Google Antigravity

- Trạng thái: Đã chấp nhận
- Ngày: 2026-12-07

## Bối cảnh

Dự án được code bằng hai công cụ AI: Claude Code (VS Code) và Google Antigravity. Mỗi công cụ đọc file luật ở chỗ khác nhau; nếu viết hai bộ luật riêng sẽ lệch nhau theo thời gian.

## Các lựa chọn

1. Hai bộ luật riêng (`CLAUDE.md` và `.agents/rules/`) – dễ lệch, sửa hai nơi.
2. Một nguồn chuẩn mở: `AGENTS.md` + `.agents/skills/`; Claude Code nhập lại bằng `@AGENTS.md` và skill gọi lại bản gốc.

## Quyết định

Chọn (2).

- Luật: `AGENTS.md` ở gốc và trong `apps/worker`, `apps/web`, `packages/shared`. Mỗi `CLAUDE.md` chỉ chứa `@AGENTS.md` (gốc có thêm phần mô tả công cụ riêng của Claude Code).
- Skill: bản gốc trong `.agents/skills/<tên>/SKILL.md`; `.claude/skills/<tên>/SKILL.md` chỉ gọi lại bản gốc.
- Chặn tự động: logic trong `scripts/agent-guards/rules.mjs`, dùng cho cả hook Claude Code và git hooks `.githooks/` (chạy với mọi công cụ).

## Hệ quả

- Sửa luật ở một nơi (`AGENTS.md`, `docs/conventions/`, `.agents/skills/`). Không thêm luật vào `CLAUDE.md`.
- Antigravity không có hook trước khi sửa file; lớp chặn cho nó là git hooks + CI + branch protection.
- Khuyến khích review chéo công cụ để giảm điểm mù của từng model.
