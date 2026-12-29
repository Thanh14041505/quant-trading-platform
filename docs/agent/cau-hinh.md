# Cấu hình và hằng số

`Settings` và `defaults` ở `src/model.ts`; giới hạn hợp lệ ở `src/settings-validation.ts`.

## Settings mặc định

| Khóa | Mặc định | Giới hạn | Ghi chú |
| --- | --- | --- | --- |
| `watchlist` | 24 mã trong `quant/config.ts` | 1–1000 mã | Bổ sung rổ 358 mã từ Cài đặt |
| `bars` | 3000 | 400/800/1000/2000/3000 | |
| `capital` | 100.000.000 | 1e5–1e14 | VND |
| `risk` | 1 | 0,01–10 | % vốn mỗi lệnh |
| `maxPosition` | 20 | 1–100 | % vốn |
| `minValue` | 500 | 0–1e6 | **triệu** VND |
| `minVol` | 50.000 | | cp/phiên |
| `minPrice` | 5.000 | | VND |
| `minRR` | 1,3 | 0–20 | |
| `probeMinRR` | 1 | 1–20 | |
| `minProfitPct` | 3 | 1–30 | |
| `buyFee`, `sellFee` | 0,15 | 0–5 | % |
| `sellTax`, `slippage` | 0,1 | 0–5 | %; trượt giá tính mỗi chiều |
| `planMode` | `BALANCED` | `CLASSIC`, `BALANCED`, `STRICT` | |
| `targetPolicy` | `CONTEXTUAL` | hoặc `CONSERVATIVE` | |
| `defaultExchange` | `HOSE` | | Ghi đè theo mã: `boardOverrides` dạng `CEO,HOSE` |
| `strategyLeads` | `all` | | Họ chiến thuật chủ đạo |
| `smcSwingPct` | 6,5 | 1–30 | |
| `tenkanPeriod`, `kijunPeriod`, `spanBPeriod`, `displacement` | 9, 17, 26, 26 | | Ichimoku (khác bộ 9-26-52 phổ biến, có chủ đích) |
| `dgTolerance` | 2 | 1,5–2 | % Dao Găm |
| `allowCountertrend` | false | | |
| `allowEarlyProbe` | true | | |
| `alpha*` | false | | Cờ thử nghiệm |

## Hằng số ngoài Settings

| Hằng | Giá trị | File |
| --- | --- | --- |
| Sàn thanh khoản quét / Khuyến nghị / ưu tiên mua | 0,5 / 3 / 5 tỷ | `liquidity.ts` |
| Lịch sử tối thiểu (Scanner) | 250 nến | `quant/config.ts` (`minHistoryRows`) |
| Mốc chốt phiên | 15:00 VN | `session-clock.mjs` |
| Phiên bán đầu tiên | T+3 | `portfolio/settlement.ts` |
| Độ trễ công bố báo cáo giả định | 60 ngày | `hold/publication.mjs` |
| RegimeLab: phí / giữ tối thiểu / tối đa / đủ mẫu | 0,4% / 3 / 10 / 30 | `overview/regime-lab.ts` |

`quant/config.ts` → `DEFAULT_CONFIG` còn các giá trị như `minRrSwing: 2.0`, `minTpPct: 7`; `prepareAnalysis` ghi đè phần lớn bằng Settings. Đọc đúng chỗ trước khi kết luận ngưỡng đang dùng.

L14, THD, HTN và VCP nằm trong cả rổ mặc định, rổ rộng và rổ 204 mã của Backtest Lab. Với danh sách đã lưu, dùng nút **Bổ sung danh sách rộng** để thêm mã còn thiếu và giữ mã tự nhập.

## Cờ thử nghiệm `alpha*`

Tất cả mặc định tắt. Phần "tác động ở đâu" lấy từ nơi code đọc cờ; mô tả ngắn theo nhãn trong Cài đặt.

| Cờ | Tác dụng khi bật | Đọc ở |
| --- | --- | --- |
| `alphaExposure` | thang tỷ trọng theo VNINDEX và độ rộng: co cỡ lệnh, có thể hạ về `WAIT`; mở ngoại lệ mã dẫn dắt khi `STRONG_BEAR` | `focus.ts`, `recommend/engine.ts`, `alpha/exposure.ts` |
| `alphaBlueSky` | cho mua breakout đỉnh mới chưa có kháng cự, thoát theo trailing | `execution.ts` |
| `alphaRunner` | R:R hỗn hợp (chốt một phần, giữ phần còn lại) khi đủ mẫu | `execution.ts`, `alpha/manage.ts` |
| `alphaGap` | giảm cỡ lệnh theo rủi ro khoảng trống trong ba phiên chưa bán được | `execution.ts`, `structure-confluence.ts`, `fast.ts` |
| `alphaDivUnified` | dùng một định nghĩa phân kỳ âm thống nhất (`bearVeto`) cho Focus | `focus.ts` |
| `alphaExitMa9` | tín hiệu bán của mô phỏng danh mục theo mất MA9 hoặc phân kỳ | `portfolio/scanner.ts` |
| `alphaRank` | thêm hạng RS theo rổ vào điểm (cần ≥ 30 mã cùng phiên) | `recommend/engine.ts` |
| `alphaFlow` | thêm dòng tiền ngoại, tự doanh vào điểm T+ | `recommend/engine.ts` |
| `alphaSector` | cổng ngành cho T+ và Hold (ngành hạng D bị trừ hoặc loại) | `recommend/engine.ts` |
| `alphaHold` | Hold theo ATR tuần, giải ngân ba phần, Stage 2 | `range-plan.ts`, `recommend/engine.ts` |
| `alphaTurn` | chấm đảo chiều theo bốn xác nhận | `recommend/engine.ts` |
| `alphaTrend` | tính ma trận xu hướng D/W/M (chỉ hiển thị, không nằm trong khóa cấu hình phân tích) | `alpha/trend-matrix.ts` |
