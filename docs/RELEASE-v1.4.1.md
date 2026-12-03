# v1.4.1 — Hold OHLCV implementation

Giữ nguyên T+ Scanner và API market cũ. Hold dùng `/api/finfo?action=pricehistory&symbols=FPT&page=1`, mỗi trang400 dòng, một mã/request. VNINDEX/VN30 gọi vnmarket_prices; cổ phiếu gọi stock_prices. Dùng cùng limiter2, retry/backoff, cooldown và cache Finfo.

Implementation:
- server/finfo.mjs: query allowlist, auth, timeout, cache disk/memory, kiểm tra response.
- src/hold/prices.mjs: chuẩn hóa adjusted OHLC cổ phiếu sang VND; index giữ nguyên điểm, volume không nhân1000; kiểm tra trùng/xung đột, phân trang, nguồn hết lịch sử và lỗi tải dở.
- src/hold/client.mjs: IndexedDB, đọc từng trang, checkpoint theo mã, báo progress và hủy.
- src/hold/HoldWorkspace.jsx: nối loader vào scanner và backtest Hold; không dùng cache ngắn thay cho lịch sử sâu.
- tests/hold-prices.test.ts: test normalization, index units, pagination overlap, partial failures, cancellation và rate limit.

`requestComplete` phân biệt nguồn đã hết dữ liệu thực với request bị ngắt. Nếu chỉ nhận400 trong yêu cầu3000 do lỗi, dữ liệu có thể xem cho cửa sổ ngắn nhưng không được chạy backtest sâu. Khi nguồn thật chỉ có ít hơn yêu cầu và đã trả hết trang, app giữ đúng số thực có, không giả lập nến.

Kiểm chứng trực tiếp25/10/2026: FPT3000 nến, VNINDEX2286 nến hợp lệ; tất cả dữ liệu từ provider, không đưa fixture vào luồng live. Một record chỉ số không hợp lệ bị loại và có cảnh báo. Chưa xác nhận chạy Hold backtest live end-to-end từ UI trong đợt này. Benchmark thiếu ngày chung vẫn N/A, không forward-fill.

Chạy: npm ci, rồi `npm run dev -- --port 8081`. Audit: `npm run audit:prices -- --bars=3000`. Audit mặc định lưu JSON trong thư mục tạm hệ điều hành; có thể thêm --out=prices-audit.json.

83/83 test đã qua. Fundamental backtest vẫn bị khóa vì thiếu publication/PIT. Các giới hạn và công thức cơ bản của v1.4 tiếp tục áp dụng; xem RELEASE-v1.4.md.
