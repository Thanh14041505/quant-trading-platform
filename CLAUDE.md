@AGENT.md

# Quy trình riêng cho Claude Code

Phần dùng chung cho mọi agent nằm ở `AGENT.md` (đã nạp ở dòng trên). Đừng chép nội dung sang đây để khỏi lệch nhau.

## Mỗi phiên làm một mục

1. Đọc [nhu cầu, ví dụ và ưu tiên người dùng](docs/agent/nhu-cau.md), rồi đọc tài liệu trong `docs/agent/` đúng với mục đó (bảng ở mục 5 của `AGENT.md`), không quét cả repo.
2. Tìm code có sẵn để tái dùng.
3. Trình kế hoạch ngắn và **chờ chủ dự án đồng ý** rồi mới sửa code.
4. Làm trên nhánh riêng; viết test; chạy `npm test`, `npm run build`, `npm run check:size`.
5. Cập nhật tài liệu và backlog; mở một PR có tiêu đề, mô tả theo mẫu.
6. Báo rõ phần nào chưa kiểm chứng được.

## Tiết kiệm ngữ cảnh

- Không đọc trọn `src/App.tsx`, `src/execution.ts`, `src/recommend/engine.ts`, `package.json` (chứa changelog dài); tìm đúng hàm rồi đọc đoạn đó.
- `tests/` lớn; chỉ mở test của module đang sửa.
- `docs/RELEASE-*.md`, `docs/RESEARCH-*.md` là lịch sử, không mô tả hiện trạng.
