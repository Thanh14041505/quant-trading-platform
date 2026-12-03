# v1.26 — Bộ lọc và Strategy Lab

Chạy Node22.9+: `npm ci` rồi `npm run dev -- --port 8081`, mở http://localhost:8081.

Scanner → mở Bộ lọc tự động → chọn kỹ thuật → bấm Backtest đúng bộ lọc. Danh sách chuyển sang Lab là các mã đang hiển thị sau các bộ lọc bổ sung. Có thể chọn toàn danh sách đã scan và nhiều kỹ thuật để so sánh. Không tải thêm API. Bộ chuẩn bị cần breakout đỉnh6 nến của nền trong10 nến sau, RVOL≥1.2, trước khi mô phỏng entry. Không thay bằng backtest MA/BB chung.

7 bộ mới: DONCHIAN_RS (đỉnh20+RS20+RVOL); RSI_PULLBACK (MA+RSI+CMF); BREAK_RETEST (breakout20, retest2–10, volume co); MACD_TREND (MA50+MACD+RSI+CMF); NR7_BREAK (nến trước nhỏ nhất7 rồi phá lên); SQUEEZE_RS (BB_BREAK+RS+volume); W_TREND_D_TEST (tuần đã đóng MA20>MA50, ngày test MA20). Tổng21 bộ. Ngưỡng chính xác có trong SMART_PRESETS và smartRule, không tuyên bố bộ nào tốt nhất mọi thị trường.

Lab có win rate test/train, số lệnh, Wilson lower95%, return ròng, lợi suất/lệnh, DD, PF,3 giai đoạn test và stress phí/slippage×2. Sort win rate được hỗ trợ; mặc định ưu tiên đủ20 lệnh rồi cận Wilson. Cận này không phải xác suất thắng lệnh tới và có giới hạn khi giao dịch phụ thuộc nhau. Bấm mã xem lệnh test, mốc SL/TP, MFE/MAE và lý do thoát. Xuất CSV/JSON, cache theo fingerprint toàn OHLCV/benchmark/availability/tham số, checkpoint, cancel. Nạp lượt lưu giữ nguyên cấu hình/ngày giá; chi tiết từ giá đã thay đổi bị từ chối để tránh ghép sai snapshot.

Entry close-signal → next daily open. Chỉ long, min3 phiên trước bán, phí/thuế/slippage/lô100/capacity và settlement dùng simulator hiện hữu. Thêm SIGNAL stop: mốc theo tín hiệu/ATR, thiếu dùng fixed%; gap dưới stop bỏ mua. LEGACY/FIXED cũ giữ nguyên mặc định. Weekly chỉ phát tại ngày khả dụng, không lặp lại mỗi ngày. Ngày tải trước16h không tự thành EOD khi đồng hồ qua16h: cần tải lại. Backtest dùng cùng full indicator history với snapshot worker, không cắt320 nến làm lệch EMA.

Train/test mặc định70/30; mỗi đoạn bắt đầu flat, không mang pending order từ train.3 đoạn test là fixed-rule chronological slices, không phải walk-forward optimization. Vị thế cuối đoạn chưa bán được mark-to-close; win chỉ tính lệnh đóng còn return có PnL mở. Chưa phải portfolio, chưa có historical-universe/delisted hay mô hình trần/sàn/queue/market-impact đầy đủ. Chọn mã/chiến thuật sau xem test có multiple-testing/selection bias.

## Kiểm tra

248/248 tests đạt, TypeScript/Vite build đạt (còn cảnh báo main chunk>500KB). Bao gồm prefix-causality D/W/DG, availability,7 rule positive/negative, preparation≠entry, split, structural gap stop, cache revision và SSR.

Stress actual analysis worker:352 mã×3000 nến SYNTHETIC,0 lỗi,1 outstanding,≤4/batch,173.05s; main heap223.8MiB, process RSS546.9MiB. Đây là CPU/transport, không phải tốc độ API hay lợi nhuận.

Fixture thật6 mã KDH/DXP/MWG/VGT/PVB/MML×21=126 tổ hợp,871 lệnh test cộng các tổ hợp (không phải871 mẫu độc lập),5 tổ hợp đạt≥20 lệnh test; cả5 âm sau phí mặc định. Không tối ưu lại ngưỡng sau xem test. Chi tiết: strategy-lab/real-fixture-audit.json. Không có bằng chứng đủ để tuyên bố lợi thế tại VN. Chưa thực hiện browser E2E/visual hoặc deploy Vercel; SSR không thay thế các bước đó.

## File tích hợp

src/smart-filters.ts, SmartFilters.tsx: registry21, nhóm4 loại, band/squeeze cache. src/strategy-lab/rules.ts: shared rules, availability, snapshot. backtest.ts/worker.ts/StrategyLab.tsx: simulation/ranking/UI. src/research.ts: callback tái dùng packs; model.ts: snapshot tính trong worker; App.tsx: tab/hash/handoff. src/backtest.ts: optional SIGNAL stop. Không rewrite các màn hình khác.

## Nghiên cứu đối chiếu (26/10/2026)

- TrendSpider Group Strategy Tester: https://trendspider.com/blog/group-strategy-tester/ — học workflow cùng rule trên watchlist, bảng so nhiều metrics, export; từng tài khoản độc lập khác portfolio.
- TradingView Strategies: https://www.tradingview.com/pine-script-docs/concepts/strategies/ — tham khảo mô phỏng chi phí, fill và hạn chế broker emulator.
- QuantConnect walk-forward: https://www.quantconnect.com/docs/v2/writing-algorithms/optimization/walk-forward-optimization — phân biệt validation theo thời gian với tối ưu; bản này không tối ưu.
- StockCharts BB squeeze: https://chartschool.stockcharts.com/table-of-contents/trading-strategies-and-models/trading-strategies/bollinger-band-squeeze — contraction không xác định hướng, cần breakout.
- Price channels: https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-overlays/price-channels — channel quá khứ, loại nến hiện tại khỏi đỉnh20.
- RSI: https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-indicators/relative-strength-index-rsi — context xu hướng; không máy móc mua oversold.
- MACD: https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-indicators/macd-histogram — crossover có trễ, không là phiếu độc lập với mọi oscillator.
- NR7: https://chartschool.stockcharts.com/table-of-contents/trading-strategies-and-models/trading-strategies/narrow-range-day-nr7 — nén rồi phá hướng; bản VN chỉ lấy long.
- Bailey et al., Probability of Backtest Overfitting: https://www.davidhbailey.com/dhbpapers/backtest-prob.pdf — nguy cơ chọn đẹp từ nhiều trial. Không tuyên bố đã tính PBO/CSCV.

Ý tưởng nice-to-have cho lượt sau, chưa triển khai: paper-trading ledger ghi snapshot tín hiệu theo thời gian thật; portfolio với vốn chung/correlation/exposure ngành; regime-matched controls và bootstrap theo thời gian; sensitivity grids chỉ trên development set; notifications cục bộ. Không tự triển khai auto-trading hoặc tối ưu theo test.
