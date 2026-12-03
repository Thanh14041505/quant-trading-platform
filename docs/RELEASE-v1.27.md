# T+ Lab 1.27.0 — Bàn giao dịch local

## Mục đích

Dành cho luồng scan khoảng15h → chuẩn bị phiên tới → theo dõi có điều kiện. Giữ React/TypeScript/Vite, Node API, long-only, dark theme và nguồn giá hiện tại; không dùng Vnstock, không thêm dịch vụ trả phí. Không huấn luyện hay tinh chỉnh tín hiệu theo ví dụ ORS/VSC được nêu trong trao đổi.

## Cách dùng

1. Giải nén, vào thư mục `tplus-lab`, chạy `npm ci` và `npm run dev -- --port 8081`. Mở `http://localhost:8081/#desk`. Khuyến nghị Node22.12+ hoặc24.
2. Scan tại T+ Scanner như trước. Đợi tải và phân tích hoàn tất; nhật ký tự lưu, không cần mở Bàn giao dịch. Kiểm tra thông báo lưu. Dữ liệu Demo được tách khỏi giá thật.
3. Scan15h được ghi rõ quan sát sớm nếu có nến hôm nay chưa chốt theo bộ lọc16:00 đang dùng. Bộ lọc D dùng nến đã chốt (thường là phiên trước ở thời điểm15h); giá/ticket Scanner có thể gồm nến mới nhất. Ngày của hai lớp được hiển thị riêng. Sau16h có thể scan lại để có bản đã chốt, không ghi đè bản sớm. Đây là quy tắc thận trọng của app, không phải tuyên bố rằng mọi sàn đóng cửa lúc16h.
4. Bàn giao dịch / Phiên tới: xem tối đa20 ứng viên theo điểm Scanner hiện có, vùng theo dõi, phủ định, mức mua tối đa; mở chi tiết để kiểm tra ticket. Ticket INVALIDATED/TARGET_PASSED không tạo kế hoạch mới.
5. Theo dõi trong phiên: chọn1–20 mã, cập nhật riêng hoặc bật5 phút. Tắt khi đóng/rời workspace; chỉ chạy khi trình duyệt đang hiện trong khung9:00–15:05 ngày thường, nghỉ11:30–13:00. Chưa có lịch nghỉ lễ. Một lượt yêu cầu tối đa21 chuỗi gồm VNINDEX, lịch sử400 nến, batch4 tuần tự; không tính lại toàn Scanner. Không thay snapshot cuối ngày. Hiển thị nguồn, ngày giá và fetchedAt. Nguồn có thể chậm hoặc chỉ cập nhật cuối ngày: không gọi đây là tick realtime, không xác nhận breakout từ volume ngày chưa hoàn tất.
6. Strategy Lab: chạy lại để dựng cache thống kê mới; mở mã để xem mổ xẻ lệnh test theo lý do thoát và regime tại ngày tín hiệu. Không tự chọn chiến thuật tốt nhất theo số liệu này.
7. Vốn & rủi ro: nhập khoản vốn khả dụng và các kế hoạch long dự kiến; giá nhập VNĐ/cp. Đây là bảng phân bổ chung vốn, không đồng bộ tài khoản chứng khoán và chưa phải backtest portfolio. Ngành tự nhập, không phải phân loại được xác thực.
8. Xuất JSON nhật ký định kỳ. Phục hồi chỉ thêm lượt thiếu, không ghi đè bản đang có. Snapshot giá xuất/nhập riêng tại Scanner. Giữ cùng host/port để dùng lại dữ liệu trình duyệt; đổi từ8080 sang8081 tạo origin khác, cần xuất/nhập bản sao. File ZIP không chứa dữ liệu cá nhân của bạn.

## Module và luồng dữ liệu

| File | Trách nhiệm |
|---|---|
| `src/desk/engine.ts` | Đóng băng quan sát, so chuyển trạng thái, nghiên cứu tương lai, độ rộng, kiểm định hạng, phân bổ vốn, thống kê MFE/MAE |
| `src/desk/storage.ts` | IndexedDB riêng; transaction check/add nguyên tử, không ghi đè; phục hồi trong một transaction |
| `src/desk/useLedger.ts` | Tự ghi sau khi tải/phân tích ổn định; trạng thái lỗi lưu có hiển thị, không giả báo đã lưu |
| `src/desk/Desk.tsx`, `desk.css` | Workspace riêng với7 tab, tái sử dụng phân tích/nguồn giá và liên kết chi tiết mã |
| `src/App.tsx` | Điều hướng `#desk`, hook nhật ký độc lập màn hình đang mở |
| `src/strategy-lab/backtest.ts`, `StrategyLab.tsx` | Tổng hợp diagnostics trong worker, chia nhóm regime, cache format mới |
| `src/quant/regime.ts` | Tách hàm phân loại chung cho hiện tại và snapshot lịch sử; công thức hiện có không đổi |
| `server/price-cache.mjs`, `market.mjs`, `local.mjs` | Cache giá local trên ổ đĩa, giữ nguyên nguồn/đơn vị/timestamp; Vercel không bật mặc định |
| `tests/desk.test.tsx`, `tests/price-cache.test.ts` | Kiểm tra thời điểm khả dụng, cohort, phí, rủi ro, cache và empty state |
| `scripts/audit-desk.ts`, `docs/desk/experiment.json` | Thí nghiệm fixture thật và tải compact mô phỏng, ghi rõ khác biệt |

Dữ liệu: nguồn giá → cache API → snapshot Scanner → worker hiện có → quan sát compact bất biến trong IndexedDB. Kết quả sự kiện lấy OHLCV cập nhật của các lần scan sau; không tạo lịch sử tín hiệu hồi tố.

## Định nghĩa và công thức

- Nhật ký: giữ lần đầu mỗi ngày ghi, tập phiên giá, EARLY/CLOSED, cấu hình đầy đủ, mode và cohort thực nhận. Cùng khóa không sửa lại giá/điểm/lý do nếu scan lại. Partial có thể lưu để theo dõi, nhưng bị loại khỏi kiểm định hạng. Không phải nhật ký từng tick hay mỗi lần điều kiện thay đổi trong ngày. Import kiểm tra phiên bản, cấu trúc, timestamp, định danh khóa và toàn bộ bản ghi trước khi ghi dữ liệu; không chứng thực tính thật của file do người dùng sửa.
- Kết quả5/10/20/40 phiên: entry open phiên có giá đầu tiên SAU NGÀY THỰC SỰ GHI, không dùng ngày tín hiệu cũ để mua hồi tố. Exit close phiên thứ H. Chi phí: `cost=open*(1+slip)*(1+buyFee)`, `proceeds=close*(1-slip)*(1-sellFee-sellTax)`, return=`(proceeds/cost-1)*100`. Các tỷ lệ trong công thức là số thập phân. MFE=max(0, max(high)/entry−1), MAE=min(0, min(low)/entry−1); biên giá không gồm phí thoát. Chỉ số đối chứng dùng đúng ngày vào/ra và cùng giả định chi phí; thiếu ngày thì excess=N/A. Cần còn phiên giá gốc trong lịch sử để tránh backfill khi chuỗi đã bị cắt ngắn. Đếm phiên giá của mã; không giả tạo phiên thiếu hoặc giá khớp lúc bị đình chỉ.
- Đây là event study, không có SL/TP, thanh toán T+, queue, capacity, vốn chung hoặc mô hình khả năng thoát. Return không phải kết quả giao dịch khả thi được bảo đảm. Giá điều chỉnh và dữ liệu nguồn mới có thể được sửa hồi tố; chưa đóng băng toàn bộ vintage OHLCV tương lai cho mọi nghiên cứu.
- Kiểm định hạng:5 nhóm theo thứ hạng giảm dần của điểm Scanner, tie theo mã; nhóm1 cao nhất. Chỉ cùng cấu hình hiện tại, cùng mode, CLOSED, cohort đủ≥10 mã, không partial, tất cả phiên bằng ngày ghi, đủ kết quả của toàn cohort. Trung bình từng nhóm trong từng cohort rồi trung bình đều theo cohort. Không lặng lẽ bỏ mã chưa có kết quả. Không có CI/p-value hoặc khẳng định ưu thế do các kỳ có thể chồng lấn; chưa xử lý universe lịch sử/survivorship đầy đủ.
- Market Health: số mã có close>MA20/MA50 chia mẫu đủ50 nến đã chốt và cùng phiên chỉ số. Mẫu là danh sách cá nhân. Coverage<70% hoặc VNINDEX<200 nến → thông báo thiếu mẫu. Regime giữ công thức MA20/50/200, slope và CMF hiện có. Gợi ý hành vi theo regime là giả thuyết thực hành, chưa phải chiến thuật đã chứng minh lợi thế.
- Mổ xẻ: chỉ lệnh test đã đóng, số lệnh, return/MFE/MAE trung bình, số lệnh có MFE dương rồi đóng không lãi, nhóm lý do thoát. Regime được tính từ features nhân quả tại ngày signal, cùng hàm phân loại hiện tại, cần200 nến; thiếu đúng ngày VNINDEX → UNKNOWN. Không tối ưu tham số. Mẫu và điều kiện khớp của simulator cũ vẫn áp dụng.
- Chuyển trạng thái: so quan sát liên tiếp từng mã cùng cấu hình; so nền, action, tập filter D. Không so khác cấu hình/mode. Mất filter không đồng nghĩa phân phối. Chưa có push/email hay cảnh báo khi app đóng.
- Vốn chung: `used=Σ entry*(1+slip)*shares*(1+buyFee)`, `risk=Σ max(0, cost−SL*(1−slip)*shares*(1−sellFee−tax))`, `cash=capital−used`. Tỷ trọng chia vốn khả dụng, có cảnh báo vượt vốn. Đây là lỗ dự kiến nếu bán được đúng SL, không phải maximum loss. Chỉ bội100, 0<SL<entry, mỗi mã một kế hoạch. Chưa có correlation, actual holdings, tiền/chứng khoán chờ về, giá mark-to-market hay tái cân bằng.
- Cache local `.cache/market`: trong phiên90 giây; snapshot lấy sau16h có phiên giá bằng ngày tải được giữ tối đa18 giờ và hết hiệu lực lúc9h ngày sau. Cache trước16h không được kéo dài qua đêm. Giữ nguyên fetchedAt, không biến cache thành giá mới. File lỗi bị bỏ qua; disk không ghi được thì browser snapshot/memory còn hoạt động. Không bật lưu giá ổ đĩa mặc định trên Vercel. Trong phiên mặc định theo dõi5 phút thay vì quét hơn300 mã liên tục.

## Nguồn tham khảo cho cách vận hành

- QuantConnect, Reconciliation: https://www.quantconnect.com/docs/v2/writing-algorithms/live-trading/reconciliation — khác biệt thời điểm dữ liệu và kết quả live/backtest; không suy ra hiệu quả tại Việt Nam.
- Portfolio123, Rank Performance: https://portfolio123.customerly.help/en/articles/13770-how-to-run-a-rank-performance-test — ý tưởng chia nhóm theo thứ hạng; bản này dùng nhật ký prospective, không dựng universe lịch sử.
- StockCharts, Percent Above Moving Average: https://chartschool.stockcharts.com/table-of-contents/market-indicators/percent-above-moving-average — độ rộng theo MA; mẫu cá nhân không là toàn thị trường.
- HNX, FAQ: https://cbtd.hnx.vn/vi-vn/hoi-dap.html ; SSI quy định giao dịch: https://www.ssi.com.vn/khach-hang-ca-nhan/quy-dinh-giao-dich/quy-dinh-giao-dich-co-phieu . Bộ lọc16h là chính sách app thận trọng; khung polling không thay cho lịch giao dịch chính thức theo từng sàn/ngày.

## Kiểm tra và giới hạn

Xem `docs/desk/VALIDATION.md` và `experiment.json`. Chưa có forward sample sau ngày ghi nhận nên không công bố win rate mới hay kết luận chiến thuật tốt nhất. Không có cam kết dự báo breakout ORS/VSC hoặc tín hiệu đảo chiều trong downtrend. Chưa tích hợp tick/stream, phân loại tổ chức/cá nhân hoặc nguồn realtime trả phí. Không thêm màn Data Health riêng.

Ưu tiên giai đoạn tiếp: thu mẫu nhật ký thật trước; sau đó backtest portfolio dùng chung vốn, tiền/cổ phiếu chờ về và tương quan; rồi kiểm chứng execution VN và replay point-in-time. Chưa triển khai các phần này trong1.27.0.
