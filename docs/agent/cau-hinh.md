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
| `defaultExchange` | `HOSE` | | Ghi đè theo mã: `boardOverrides` dạng `CEO,HNX` |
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
| Mốc chốt phiên | 16:00 VN | `session-clock.mjs` |
| Phiên bán đầu tiên | T+3 | `portfolio/settlement.ts` |
| Độ trễ công bố báo cáo giả định | 60 ngày | `hold/publication.mjs` |
| RegimeLab: phí / giữ tối thiểu / tối đa / đủ mẫu | 0,4% / 3 / 10 / 30 | `overview/regime-lab.ts` |

`quant/config.ts` → `DEFAULT_CONFIG` còn các giá trị như `minRrSwing: 2.0`, `minTpPct: 7`; `prepareAnalysis` ghi đè phần lớn bằng Settings. Đọc đúng chỗ trước khi kết luận ngưỡng đang dùng.

L14, THD, HTN và VCP nằm trong cả rổ mặc định, rổ rộng và rổ 204 mã của Backtest Lab. Với danh sách đã lưu, dùng nút **Bổ sung danh sách rộng** để thêm mã còn thiếu và giữ mã tự nhập.
