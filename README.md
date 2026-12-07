# kimhuyhoang-store

Ứng dụng web quản lý kho & bán hàng cho gia đình: nhiều cửa hàng, nhiều kho, nhập – xuất – tồn, bán hàng, công nợ khách hàng, báo cáo. Chạy trên Cloudflare Workers (gói Free) tại `store.kimhuyhoang.com`.

## Tài liệu

| Nội dung | Vị trí |
| --- | --- |
| Đặc tả yêu cầu (F1–F8, R1–R14, dữ liệu, màn hình, kiến trúc) | [`docs/spec/`](docs/spec/) |
| Quyết định kiến trúc | [`docs/adr/`](docs/adr/) |
| Quy ước code, API, DB, bảo mật, test, CI | [`docs/conventions/`](docs/conventions/) |
| Luật cho AI (Claude Code) | [`CLAUDE.md`](CLAUDE.md), `apps/*/CLAUDE.md`, `packages/shared/CLAUDE.md` |

## Làm việc với Claude Code (VS Code)

- Repo có sẵn `.claude/`: hook tự chặn thao tác nguy hiểm và tự kiểm tra code, skill `/implement-issue <số>`, `/new-adr`, agent `code-reviewer`.
- Bắt đầu một issue: mở Claude Code trong thư mục repo, gõ `/implement-issue 1`.
- Yêu cầu: Node.js LTS, pnpm, Git, GitHub CLI (`gh auth login`).

## Trạng thái

Đang ở Giai đoạn 0 (nền tảng kỹ thuật). Xem [issues](https://github.com/huyqta/kimhuyhoang-store/issues) và milestones.
