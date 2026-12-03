# T+ Lab1.33.0 — DIV-STRICT-1

## Kết luận nghiên cứu và phạm vi

Package1.32.0 có hai nhánh phân kỳ: `research.ts` so RSI/MACD/MFI/CMF ở pivot giá3/3, còn `quant/divergence.ts` dùng RSI Composite/pivot5/5 làm bối cảnh Scanner. Bộ lọc PK dương lấy ít nhất một trong4 oscillator, thường hoặc ẩn, trong10 nến của từng khung.10 nến M có thể kéo dài nhiều tháng; điều kiện cũ chưa có cực trị và độ chênh tối thiểu. Số180/352 trong ảnh không tự chứng minh dữ liệu sai, nhưng định nghĩa đó rộng hơn nhu cầu chọn tín hiệu hiếm của người dùng.

Nghiên cứu tài liệu 27/10/2026, nguồn chuyên môn gốc:

- RSI: https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-indicators/relative-strength-index-rsi — RSI30/70 là mốc thông dụng; phân kỳ/cực trị có thể tồn tại khi trend mạnh, không phải xác nhận đảo chiều độc lập.
- MFI: https://www.fidelity.com/learning-center/trading-investing/technical-analysis/technical-indicator-guide/MFI và https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-indicators/money-flow-index-mfi — thông lệ20/80;25/75 trong app là lựa chọn người dùng. Failure swing khác phân kỳ; không tự gắn nhãn failure swing chỉ vì có PK.
- MACD: https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-indicators/macd-moving-average-convergence-divergence-oscillator — không có giới hạn quá mua/quá bán cố định; có thể lặp phân kỳ trong trend mạnh. Mức điểm tuyệt đối phụ thuộc giá, nên app dùng ATR14 để có đơn vị so sánh nhất quán.
- CMF: https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-indicators/chaikin-money-flow-cmf và https://help.chaikinanalytics.com/en_US/knowledge-center/chaikin-money-flow — CMF âm dù cải thiện vẫn chưa xác nhận áp lực mua thắng. Công thức vị trí close trong high-low có thể lệch với biến động close-to-close khi có gap. Buffer±0.05 trong tài liệu là lọc cắt0, không phải bằng chứng cho ngưỡng phân kỳ±0.10 của app.

Các tài liệu cho ý tưởng, không chứng minh ngưỡng mới tối ưu tại VN. “Xa trung tính” là tiêu chí lọc, không phải một thang xác suất tin cậy. Chưa có thử nghiệm độc lập chứng minh tăng win rate.

## Công thức dùng chung

Giữ hình học LL/HL/HH/LH của từng loại thường/ẩn. Pivot giá có5–60 nến cách nhau; nhánh độc lập dùng3 nến trái/phải, chỉ công bố tại B+3. RSI Composite giữ5/5, chỉ công bố B+5. Không đặt ngày signal ngược về B.

| Thành phần | PK dương | PK âm |
|---|---|---|
| RSI14 | ít nhất một oscA/oscB≤30; chênh≥5 điểm | ít nhất một≥70; chênh≥5 |
| MFI14 | ít nhất một≤25; chênh≥5 | ít nhất một≥75; chênh≥5 |
| MACD line12/26 | cả hai<0; max(abs(A),abs(B))/ATR14 tại B≥0.5; abs(B−A)/ATR≥0.1 | cả hai>0; cùng biên độ chuẩn hóa |
| CMF20 | ít nhất một≤−0.10; abs(B−A)≥0.05 | ít nhất một≥+0.10; abs(B−A)≥0.05 |
| Chân giá | abs(priceB−priceA)≥max(0.5%×priceA,0.25×ATR14 tại B) | đối xứng |
| PK ẩn | tại B: SMA20>SMA50, SMA20 không giảm so3 nến trước | SMA20<SMA50, SMA20 không tăng |

Hình học oscillator vẫn phải đúng hướng của loại PK, không chỉ đạt abs(delta). Cực trị có thể ở một trong hai điểm, không ép cả hai RSI/MFI vào vùng quá bán/quá mua. MACD ở trên dùng MACD line, không nhầm với histogram và không gọi là MACD-V chuẩn.0.5ATR/0.1ATR, CMF0.10/0.05, delta5, chân giá và trend gate là giả thuyết đặt trước audit, chưa hiệu chỉnh theo kết quả. MFI/CMF yêu cầu có giao dịch ở cả hai pivot; thiếu ATR không tự điền giá trị để cấp signal.

Một sự kiện được giữ tối đa3 nến sau xác nhận: tuổi0/1/2/3. Mỗi oscillator chỉ giữ sự kiện mới nhất; đồng thời trái chiều ưu tiên âm. PK dương mất hiệu lực nếu có một close từ ngày xác nhận trở đi thủng low B; PK âm mất hiệu lực nếu close vượt high B. Hồi lại sau khi mất hiệu lực không hồi sinh sự kiện cũ. SL cứng là lớp thực thi riêng, không phải đợi close hoặc hết tuần/tháng để xử lý.

CMF có thể đi từ âm sang dương ở pivot sau; không ép cả hai nằm âm. MACD được giới hạn cùng phía0 theo giả thuyết đảo chiều sâu đã nêu. Hidden divergence được tách ý nghĩa tiếp diễn với trend gate, không gọi mọi PK dương là đảo chiều.

## Đồng bộ các module

- `src/quant/divergence-policy.ts`: chất lượng, ngưỡng đối xứng, tuổi và vô hiệu hóa dùng chung.
- `src/research.ts`: detector4 oscillator; `prepareFrame` cấp sự kiện strict cho Backtest Lab, Strategy Lab, chart và Hold. Góc nhìn PK trong research được đánh giá ở D/W/M đã khả dụng, không để sự kiện ở kỳ đang chạy che mất tín hiệu của kỳ đã đóng.
- `src/divergence-filter.ts`, `views.ts`, `ResearchPanel.tsx`, `Chart.tsx`: số đếm strict, ghi tiêu chí/giá trị oscillator và lý do; dựa fetchedAt để nến tải sớm không thành EOD vào ngày hôm sau.
- `src/smart-filters.ts`, `SmartFilters.tsx`: BASE_RSI/MACD/MFI/CMF và DIV_WATCH/DIV_RECLAIM dùng dữ liệu strict và tuổi mới. MA/MACD_TREND/crossover không bị đổi thành chiến thuật phân kỳ.
- `src/quant/divergence.ts`, `quant/strategies/s6-divergence.ts`: RSI Composite giữ oscillator riêng, đồng thời yêu cầu RSI14 thật tại cùng pivot đạt hình học, cực trị30/70, delta và chân giá của policy. Không áp mốc30 vào Composite Index. Có giá trị RSI14 trong lý do S6. Helper MACD cũng dùng cùng policy; sửa ghi chú nhầm line/histogram và tái dùng EMA26.
- `src/quant/context.ts`, `model.ts`: live Scanner truyền phần nến đã chốt riêng cho xác nhận PK Composite; lịch sử dùng prefix đã có. Giá/ticket hiện hành vẫn xét riêng.
- `src/adaptive-exits.ts`, `hold/technical.mjs`: PK âm/độ rộng technical Hold dùng cùng detector strict và trạng thái còn hiệu lực. Portfolio dùng `smartExecutionAt`, nên nhận rule mới tự động. PK âm chỉ cảnh báo/thoát long; không tạo short.
- SMART-2.4, DESK-6, app/package/CSV/diagnostics1.33.0. Cache Strategy cũ không trộn với rule mới; backup DESK-1…5 đọc được nhưng không so chuyển trạng thái khác phiên bản.

RSI Composite5/5 và RSI thuần3/3 không được tuyên bố là một chiến thuật giống hệt. Cùng policy chất lượng không có nghĩa cùng ngày signal/SL/exit. Phiên bản trước có thể cho phép thăm dò dựa vào PK mà bản mới loại bỏ; không nới target hay stop để bù lại số mã ít hơn. Ví dụ fixture KDH trước đó: khi mất luận điểm phân kỳ, còn ICHI_RETEST có R:R khoảng0.89<1.3, nên LOW_RR thay vì giữ PROBE cũ.

## Chạy và kiểm tra

```powershell
npm ci
npm run dev -- --port 8081
```

Ctrl+F5, phân tích lại snapshot/scan và chạy lại backtest để áp rule mới. Không cần xóa cache giá, watchlist hay lịch sử. Báo cáo cũ vẫn là kết quả rule cũ, không tự đổi thành bằng chứng cho DIV-STRICT-1. Bộ PK có thể trả0 mã, kể cả trong một thị trường tăng.

```powershell
npm test
npm run build
npm run audit:divergence -- C:\path\TPlus-Lab-v1.32.0.zip
```

Audit cần Python3 để mở baseline ZIP và Node22.9+. Nếu không truyền path, script thử ZIP phát hành trước ở `../release132/TPlus-Lab-v1.32.0.zip`. Dùng đúng bản1.32.0; không tự giả lập baseline. Chi tiết kết quả trong `docs/divergence/VALIDATION.md` và `actual-audit.json`.
