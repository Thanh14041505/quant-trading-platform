# Validation1.27.0

Kiểm tra ngày26/10/2026; môi trường Linux/Node24.22.1. Windows/PowerShell chưa được chạy trực tiếp.

- `npm run build`: đạt TypeScript + Vite production build. Còn cảnh báo bundle chính hơn500kB; không phải lỗi build. Chưa tách route thành lazy chunks trong đợt này.
- `npm test`: **264/264 đạt**, không skip; gồm16 test mới về nhật ký, ngày ghi so ngày tín hiệu, phí hai chiều, không ghép Demo/live, kỳ chưa đủ mẫu, cohort đầy đủ, chuyển trạng thái/cấu hình, độ rộng cùng phiên, vốn chung/SL/lô100, MFE/MAE/lý do thoát, lịch polling VN, ticket hết hiệu lực, nhập backup, SSR empty state, regime prefix và disk cache.
- Regime lịch sử: timeline từ toàn chuỗi phải bằng hàm phân loại trên prefix tại từng mốc kiểm tra, gồm mốc chưa đủ200 nến. Công thức detectRegime cũ không đổi; chỉ tách classifier chung. Thống kê regime thiếu đúng ngày benchmark dùng UNKNOWN.
- `npm run audit:desk`: dùng6 mã KDH/DXP/MWG/VGT/PVB/MML trong fixture có phiên tới23/10/2026, với timestamp tải thực25/10/2026 UTC.126 tổ hợp,871 lệnh test cộng giữa các tổ hợp. Không phải871 mẫu độc lập; không tối ưu ngưỡng sau khi thấy kết quả. Thời gian12.20 giây cho6 mã ×21 bộ, đo tại môi trường này. Đây là chạy trực tiếp engine trên fixture, không đo browser worker scheduling hoặc tải mạng. Chi tiết trong `experiment.json`.
- Tải compact mô phỏng352 mã:116.22 ms cho capture/validate/breadth/rank aggregation,122,906 bytes JSON cho một lượt. Các bản compact mô phỏng cùng dùng chuỗi MWG; không phải đo352 mã thật, không phải thời gian quét OHLCV, không đo IndexedDB/render. Số cohort đủ kỳ tương lai =0, không dựng return/score giả.
- Smoke local: server khởi động tại cổng8081; GET `/`, `/src/desk/Desk.tsx`, `/src/strategy-lab/worker.ts` trả200; input bars999 tại API trả400 trước gọi nguồn. Không tuyên bố latency hoặc availability của nguồn realtime dựa vào smoke này.
- Cache ổ đĩa: unit/integration test temp directory kiểm tra giữ timestamp/đơn vị, đọc/ghi, cache lỗi, đường dẫn không hợp lệ, TTL trong/ngoài phiên và hết hiệu lực9h. Không đưa dữ liệu cache riêng vào ZIP.
- UI: kiểm tra build, SSR empty state và route transform. **Chưa có browser visual/interaction QA** do môi trường thiếu executable Chromium. Cần kiểm tra trên máy người dùng: mở7 tab, tải/khôi phục trang, ghi/import/export IndexedDB, đổi danh sách khi polling đang tải, start/cancel, form vốn và layout điện thoại. Atomicity storage dựa trên transaction IndexedDB; chưa chạy integration IndexedDB bằng browser thật trong môi trường này.
- Vẫn giữ các kiểm tra cũ Scanner, Money Flow, range, chart, backtest, sector, Hold và Strategy Lab. Không thay quy tắc entry/exit để làm đẹp báo cáo.

## Những thứ chưa được kiểm chứng / chưa triển khai

- Chưa có mẫu prospective5/10/20/40 phiên sau khi cài bản1.27.0. Nhật ký chỉ ghi quan sát thực khi chạy app; không dùng backfill làm bằng chứng.
- Chưa có cải thiện win rate được chứng minh, chưa tối ưu chiến thuật theo regime. Mổ xẻ phân tổ là công cụ nghiên cứu.
- Chưa xác minh dữ liệu D1 của nguồn có đủ nhanh cho mua trong phiên; chưa có stream/tick, tick volume profile hay investor identity.
- Bảng vốn là planner dùng chung tiền dự kiến; chưa có portfolio simulator, thực hiện lệnh, settlement/correlation hoặc queue trần/sàn.
- Chưa có replay point-in-time, vintage dữ liệu đầy đủ, universe gồm mã hủy niêm yết hay push alert khi app đóng.
- Nhật ký nạp toàn bộ các lượt compact đang giữ vào RAM; chưa đo nhiều năm nhật ký. Cần sao lưu JSON định kỳ; không tự xóa dữ liệu âm hoặc lượt cũ. Trình duyệt có thể xóa dữ liệu theo quota/policy. Dùng cùng origin (host/port); đổi port phải export/import.
- Các form vốn/watch dùng localStorage, nhật ký dùng IndexedDB; lỗi lưu được hiển thị. Cache giá server không thay thế backup nhật ký. Không đồng bộ dữ liệu cá nhân lên Vercel.
