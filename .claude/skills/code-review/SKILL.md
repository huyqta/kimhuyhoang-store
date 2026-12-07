---
name: code-review
description: Review độc lập nhánh hiện tại theo luật dự án (bản gọi lại skill gốc trong .agents/skills).
disable-model-invocation: true
---

Giao việc review cho agent `code-reviewer` (chạy trong ngữ cảnh riêng, chỉ đọc), phạm vi `git diff main...HEAD`. Agent làm theo `.agents/skills/code-review/SKILL.md`. Trình bày nguyên báo cáo của agent cho người dùng.
