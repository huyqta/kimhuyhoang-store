---
name: implement-issue
description: Triển khai một GitHub issue theo luật dự án (bản gọi lại skill gốc trong .agents/skills).
argument-hint: '[issue-number]'
disable-model-invocation: true
---

Triển khai issue số $ARGUMENTS. Đọc và làm đúng từng bước trong `.agents/skills/implement-issue/SKILL.md` (nguồn duy nhất, dùng chung với Antigravity), với `<N>` = $ARGUMENTS. Ở bước review, dùng agent `code-reviewer`.
