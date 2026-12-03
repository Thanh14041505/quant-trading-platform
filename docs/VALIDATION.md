> **v1.2:** 44 tests offline + TypeScript/Vite build pass; audit VNDirect thật đã tái hiện OCB 23/10/2026: EXTENDED, không còn ticket/TP cũ. Xem RELEASE-v1.2.md cho phạm vi và giới hạn mới. Nội dung v1.0/v1.1 bên dưới giữ làm lịch sử.

# Xác minh bản bàn giao — 25/10/2026

## Đã kiểm tra

- TypeScript strict + Vite production build.
- 32 unit/integration tests offline: S7 bị loại, parser danh sách, net R:R, pivot timing (fixture có nhiều pivot), tính causal của major swing confirmation, coherent ticket, không tạo TP giả khi thiếu kháng cự, invalidated/target-passed, volume gate, stale/missing benchmark, demo không có ngày tương lai, API symbol cap/method/auth, normalization, adjusted prices, VPS missing arrays.
- Gọi trực tiếp **VNDirect thật** cho VNINDEX/FPT/HPG, 1.000 nến/mã: FPT và HPG đến phiên **23/10/2026**, FPT 57.000 VNĐ, HPG 20.950 VNĐ. Gồm tải dữ liệu + phân tích + cache check khoảng **7,9 giây trong lượt thử này**, không phải SLA hoặc benchmark đại diện mọi mạng.
- Cache hit cùng FPT được xác nhận.
- Browser QA v1.1: 13 thẻ thống kê, thẻ Chờ setup lọc đúng 13 mã và SMC Longs lọc 5 mã trong bộ Demo 20 mã; màn scanner, Demo gắn nhãn, worker trả 20 kết quả, mở FPT từ bảng, summary trước chart, chart/layer controls, Settings và lưu một danh sách có tên.
- API preview thất bại có hiển thị lỗi rõ; Dừng quét hoạt động. Không tự đưa dữ liệu Demo vào kết quả live.

## Chưa xác minh / giới hạn

- Máy chủ preview tách biệt trong môi trường chạy bị timeout khi gọi upstream; vì vậy **chưa xác minh end-to-end browser → API → upstream thành công trong preview**. Adapter trực tiếp gọi VNDirect thành công như trên. Giao diện kiểm tra với Demo.
- VPS fallback kiểm thử bằng fixtures; chưa xác nhận nguồn VPS live trong lượt bàn giao.
- Chưa triển khai lên tài khoản Vercel, chưa kiểm tra egress/rate limit của vùng hosting thực tế. Cấu hình Vercel đã kèm sẵn.
- Chưa kiểm tra trên điện thoại thật; có CSS responsive và cuộn ngang bảng.
- Chưa backtest/out-of-sample hoặc đánh giá hiệu suất giao dịch. Không tuyên bố win rate, alpha hay lợi nhuận thực tế.

Bổ sung v1.1: regression long-only ở TP1/TP2/SMC/raw strategy, gate riêng từng setup, sizing theo mép trên entry và phí, phân biệt trạng thái bằng mã. Chưa tái kiểm tra nguồn live trong lượt nâng cấp; kết quả VNDirect thật phía trên thuộc lượt v1.0.
