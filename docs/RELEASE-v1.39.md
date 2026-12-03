# T+ Lab v1.39.0 — ngưỡng SMC xác nhận đỉnh/đáy dùng chung

Baseline là ZIP v1.38.0 đã giao, SHA256 `0487aa1a34bfaa3453e100f2633cbe6b61cedc0d97e24c2847cb6b2c565e3b63`. package.json/package-lock.json hiện1.39.0. Giữ React/TypeScript/Vite/Node, local8081 và cấu trúc module hiện tại.

## Cách dùng

Mở **Cài đặt & danh sách → SMC → Biên đảo chiều xác nhận swing (%)**, nhập6.5 (mặc định),6,8 hoặc giá trị muốn thử, rồi **Lưu cài đặt**. Input từ1 đến30%, bước gợi ý0.1; đây là giới hạn nhập liệu, không phải vùng tham số đã được chứng minh tốt. Giá trị dùng đơn vị phần trăm: nhập6.5, không nhập0.065.

Cấu hình được lưu cùng `tplus.settings` tại trình duyệt/origin hiện tại. Nâng từ bản cũ chưa có trường này tự nhận6.5, giữ các cài đặt khác. Reload cùng localhost8081 sẽ nạp lại giá trị đã lưu. Nếu trình duyệt không cho lưu, modal báo lỗi và không cập nhật state như thể đã lưu thành công. Đổi cổng/trình duyệt là vùng lưu khác.

Lưu làm tính lại Scanner từ OHLCV đã có, không bắt buộc gọi API lại. Các worker phân tích liên quan nhận tham số mới; cache phụ thuộc ngưỡng không được tái dùng giữa6.5 và8. Kết quả backtest đang chạy/đã hoàn tất giữ snapshot tham số của lượt đó; **chạy lại** để thử ngưỡng mới. Không sửa lịch sử lệnh/nhật ký quan sát đã ghi.

## Quy tắc

Ngưỡng `p = smcSwingPct/100` được đưa vào significantZigZag:

- Khi theo dõi đỉnh H, xác nhận khi `(H − low_hiện_tại)/H ≥ p`.
- Khi theo dõi đáy L, xác nhận khi `(high_hiện_tại − L)/L ≥ p`.
- Ngày tạo cực trị và ngày đủ biên đảo chiều là hai ngày khác nhau. Ngưỡng không phải mức tăng/giảm giữa hai giá close.
- Bảng Đỉnh/đáy mới tiếp tục chỉ dùng nến D đã chốt, loại sự kiện cùng nến cực trị khi không biết thứ tự intraday, giữ mốc khởi tạo8 nến và cửa sổ xác nhận≤10 phiên. Pivot ngắn3 trái/3 phải không đổi.

Giảm ngưỡng có thể xác nhận sớm hơn và nhạy hơn với nhiễu; không bảo đảm nhiều mã hơn trong bộ lọc10 phiên vì sự kiện đã xác nhận sớm có thể ra khỏi cửa sổ. Không có kết luận6.5% tối ưu hoặc tăng win rate. Quyền BUY/PROBE vẫn xét các điều kiện thực thi/rủi ro hiện có; không nới các điều kiện này để ép tạo mã mua.

## Phạm vi dùng chung và điểm khác biệt quan trọng

| Đường tính từng dùng8% | Hiện tại |
| --- | --- |
| SMC Scanner/Quorum D | Đúng phần trăm người dùng nhập |
| Đỉnh/đáy mới và các bộ lọc swing | Cùng phần trăm; hiển thị giá trị trên bảng/chi tiết |
| Chart swing/Fib D/W/M | Cùng cấu hình trong bản phân tích đang hiển thị |
| SMC độc lập ở Research, Smart BASE_SMC, Backtest Lab | Cùng input, giữ nguyên các điều kiện HH/HL, test và thoát |
| QUIET_FIB / nền SMC-Fib RVOL thấp | Lấy swing trước nền bằng input chung; cache theo FramePack chứa ngưỡng |
| Chất lượng tín hiệu SMC và bộ sự kiện kỹ thuật | Cùng swing; pack/export ghi ngưỡng, cache đổi khi cấu hình đổi |
| Strategy Lab và backtest danh mục | Cùng rule context/settings; lưu tham số lượt chạy |
| Hold technical W/M và Hold backtest SMC | Cùng input truyền xuyên worker; cache kỹ thuật phân biệt ngưỡng |
| Replay/kiểm định hạng tái dựng | Đi qua analyze/settings nên dùng cùng ngưỡng của lượt chạy |

**Quorum cũ có ngưỡng D = max(8%, min(14%, 2.6×ATR14/giá)).** Bản này bỏ việc tự nâng ngưỡng D theo ATR để input6.5 thật sự có nghĩa là6.5. ATR vẫn dùng cho các tính toán rủi ro/vùng giá đang có. Do đó chọn8 bây giờ là ngưỡng cố định8, không bảo đảm tái tạo toàn bộ thuật toán Quorum ATR8–14 của bản cũ.

Bias W12%/M16% riêng của Quorum là tham số bối cảnh khung lớn đã có, không phải ngưỡng8% được yêu cầu thay và vẫn giữ nguyên. Chart W/M và SMC độc lập W/M là quy tắc khác, từng dùng8 cố định nên nay đọc input chung. Giao diện Cài đặt nói rõ khác biệt này.

Các số8 không mang nghĩa xác nhận swing giữ nguyên: trailing stop8%, giá vượt MA20>8%, độ rộng nền8%, padding chart8%, số nến khởi tạo8. Fib61.8%/78.6% cũng giữ nguyên. Không thay mọi chữ số8 một cách máy móc.

## Bản đồ code

| Nhóm | File |
| --- | --- |
| Nguồn cấu hình duy nhất | src/quant/smc-config.ts |
| Cài đặt, lưu/nạp, truyền input | src/model.ts, src/App.tsx, src/quant/config.ts, types.ts, context.ts |
| Quorum và metadata | src/quant/smc.ts, src/quant/strategies/s9-smc.ts |
| Đỉnh/đáy và chart | src/turns.ts, src/workspace/TurnBoard.tsx, ScanWorkspace.tsx, src/Chart.tsx, views.ts |
| Rules và dữ liệu frame | src/research.ts, src/technical.ts, src/smart-filters.ts, SmartFilters.tsx, src/strategy-lab/quiet-base.ts |
| Backtest và cache | src/backtest.ts, BacktestLab.tsx, BulkBacktest.tsx, src/strategy-lab/backtest.ts, rules.ts, StrategyLab.tsx, src/portfolio/engine.ts |
| Sự kiện/chất lượng | src/signal-events/engine.ts, quality.ts, cache.ts, types.ts, SignalEventsPanel.tsx |
| Hold | src/hold/technical.mjs, engine.mjs, analysis-pipeline.mjs, analysis.worker.js, useHoldAnalysis.jsx, HoldWorkspace.jsx |
| Nhật ký | src/desk/engine.ts kiểm tra ngưỡng nếu có; CohortPanel.tsx xuất ngưỡng và giải thích việc gộp cấu hình |

Settings mới có trường `smcSwingPct`. FramePack/TurnPack/SignalEventPack/metadata backtest mang giá trị tương ứng. TURN-2, EVENTS-2 và SMART-2.6 phân biệt thay đổi engine/cache. Strategy Lab và bulk cache trước đây chọn riêng một số trường settings nên đã bổ sung ngưỡng, không chỉ dựa vào việc App đổi state.

Nhật ký cũ giữ nguyên, không thêm ngưỡng như thể đã quan sát bằng thuật toán mới. SettingsKey của lượt mới bao gồm ngưỡng. Cohort vẫn giữ mã từng được chọn qua các cấu hình; báo cáo cohort là hợp các lượt lựa chọn, không phải thí nghiệm đối chứng6.5-vs8. Xuất JSON có settingsKey/ngưỡng để phân biệt. Không chọn ngưỡng tốt nhất trên cùng dữ liệu rồi gọi đó là kiểm chứng ngoài mẫu.

## Kiểm chứng

- 11 kiểm thử mới: default/migration thiếu trường, đơn vị và giá trị sai; cấu hình6/6.5/8/12; cùng input giữa Quorum, turns, rule độc lập, Smart, portfolio; causality qua prefix/thay dữ liệu tương lai/nến chưa chốt; chất lượng tín hiệu; QUIET_FIB; cache Strategy/Events/Hold; metadata backtest; SSR nhãn ngưỡng.
- Hai kiểm thử lịch sử cũ đang cố định kỳ vọng8% được đổi sang **truyền rõ8%**, giữ nguyên kỳ vọng cũ. Không sửa kỳ vọng để che thay đổi default6.5.
- Toàn bộ418 test pass; TypeScript/Vite build pass. Còn cảnh báo bundle chính>500kB, không phải lỗi build.
- `docs/smc-config/audit.json`:13 lịch sử provider thật đã đóng băng,39 kịch bản6.5/8/12, không gọi API. Điểm Sức mạnh không đổi ở cả39 kịch bản so baseline. Raw rule độc lập ngoài SMC tại20 phiên cuối mỗi mã không đổi khi so6.5-vs8.
- Trong bộ fixture này, default6.5 đổi trạng thái tổng hợp BSR từ COUNTERTREND_OFF sang EXTENDED, CEO từ WAIT_SETUP sang COUNTERTREND_OFF so1.38. Đây không phải khuyến nghị hiện tại, không phải giá live27/10 và không chứng minh6.5 tốt hơn. Chi tiết pivot/ngày xác nhận, số signal/lệnh SMC độc lập theo ngưỡng có trong audit.
- POW fixture: cùng đỉnh13.30 tạo30/09, ngưỡng8 xác nhận15/10 còn6.5 xác nhận06/10. Đây là ví dụ cho thay đổi thời điểm và việc tín hiệu có thể rời nhóm mới10 phiên, không phải dự báo thị trường.

Chưa kiểm tra tương tác Chrome thật/reload trình duyệt người dùng; kiểm tra hiện có là unit/SSR/pipeline/build. Chưa có holdout chưa xem hay nghiên cứu đủ để chọn ngưỡng tối ưu. Lịch sử giá điều chỉnh/current universe còn selection/survivorship bias. Các kịch bản audit dùng tham số định trước, không chọn theo lợi nhuận tốt nhất.

## Chạy

Giữ .env.local riêng của bạn; ZIP không chứa bí mật hoặc node_modules. Giải nén và chạy:

```powershell
npm ci
npm run dev -- --port 8081
```

Mở http://localhost:8081 . Đổi giá trị tại Cài đặt & danh sách → SMC → Lưu cài đặt. Chờ phân tích lại, kiểm tra ngưỡng ở Đỉnh/đáy mới/Smart/Backtest. Chạy lại các bài backtest muốn so sánh; không dùng báo cáo cũ như kết quả của tham số mới.

```powershell
npm test
npm run build
npm run audit:smc-config -- PATH_TO_v1.38_ZIP
```
