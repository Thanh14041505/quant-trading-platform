# T+ Lab1.28.0 — engine, kiểm chứng và quan sát phiên tới

Bản gốc đọc từ workspace/ZIP1.27.0, xác nhận bằng package.json. Giữ React19 / TypeScript / Vite / Node, long-only, dark theme, local và đường triển khai Vercel. Không Vnstock. Không xây Trung tâm chất lượng dữ liệu.

## Chạy trên máy của bạn

```powershell
npm ci
npm run dev -- --port 8081
```

Mở `http://localhost:8081/#desk`. Khuyến nghị Node22.12+ hoặc24. Giữ host/port để giữ origin và dữ liệu trình duyệt. Sao lưu JSON nhật ký trước khi đổi origin hoặc xóa browser data. ZIP không chứa cache hay tài khoản của bạn.

## Đối chiếu CSV ngày26/10

Nguồn: CSV347 mã bạn gửi, không phải một bộ OHLCV đầy đủ. Báo cáo máy đọc: `entry-audit/csv-diagnosis.json`.

- 347/347 mang regime BEAR. Quyết định chính:161 BLOCKED,63 WAIT_CONFIRMATION,57 WAIT_PRICE,43 WAIT_SETUP,18 EXTENDED,3 LOW_REWARD,1 LOW_RR,1 NO_PLAN. Không có BUY/PROBE.
- Cả41 ứng viên breakout và86 ứng viên pullback trong diagnostics bị BLOCKED. Tuy nhiên chỉ3 trường hợp đã có trigger mà blocker chỉ còn regime; cả3 cũng nằm ngoài vùng entry và chưa đạt R:R tại giá CSV. Không thể suy ra rằng bỏ chặn regime sẽ tự tạo lệnh tốt.
- 8 playbook đã trigger nhưng WAIT_PRICE đều có giá cao hơn maxBuy. Không nới vùng/TP chỉ để biến các trường hợp này thành BUY.
- 35 mã có ít nhất một playbook không bị blocker với một vùng entry còn đạt cap kinh tế cho giá tương lai. Đây là danh sách cần canh, chưa phải35 lệnh mua.110 mã có ít nhất một ticket với vùng kinh tế rỗng; các nhóm có thể giao nhau giữa nhiều playbook.
- Có20 playbook DG và2 Ichimoku NO_PLAN. Test tìm được lỗi hình học có thể gây NO_PLAN khi đệm ATR nhỏ; không quy mọi trường hợp này về cùng lỗi vì CSV không có đủ nến để dựng lại từng mã.

## Engine thay đổi gì

1. **BEAR không còn cấm đồng loạt trend setup khi đã bật thăm dò.** Nhánh leader yêu cầu: giá trên MA20/50, MA50 tăng, lợi suất tuyệt đối20 phiên dương, RS20 và RS60 dương trên các ngày chung đầy đủ, CMF không âm, không có cung/phân kỳ âm đang veto. Chỉ PROBE50% ngân sách rủi ro; vẫn phải có trigger, giá trong vùng, cản hợp lệ và R:R. STRONG_BEAR vẫn chặn mở mới. Không tự bật allowCountertrend.
2. **SL phải nằm dưới cả hỗ trợ và vùng vào.** Với một DG, low=0.995×đường nhưng buffer có thể chỉ0.3%, khiến SL cũ nằm trên low và ticket bị null. Nay SL=min(đáy cụm−buffer, mép dưới entry−buffer). Ichimoku cũng bảo vệ toàn vùng vào. Đây có thể làm SL rộng hơn/R:R thấp hơn; không phải thu hẹp stop để tạo lệnh.
3. **Đánh giá mọi hỗ trợ D/W/M gần giá**, thay vì chọn M trước rồi bỏ qua D dù D đang có kế hoạch khả thi. Cản phía trên vẫn xét gần trước; không bỏ cản khung lớn. Trạng thái thực thi/khả thi ưu tiên trước khung và điểm.
4. **Vùng kinh tế rỗng được báo trước chờ trigger/giá.** Nếu không giá nào trong entry đạt minRR/minProfit/ATR thì báo LOW_RR/LOW_REWARD. Không giữ nhãn chờ có vẻ sắp mua nhưng không có vùng hợp lệ.
5. **Trigger từ các bộ lọc được nối vào lớp ticket Scanner.** Dùng smartExecutionAt đã có trong Strategy Lab, gồm breakout/retest, Donchian+RS, NR7, RSI hồi, MACD trend, phân kỳ reclaim… Chỉ trigger đã chốt; membership chuẩn bị không tự là entry. Scanner bổ sung vùng vào, SL bảo vệ cả vùng, cản gần, phí, R:R, lot/risk. Nếu tín hiệu phiên trước đã vi phạm SL trong phiên mới thì cần trigger mới. Mỗi quy tắc có ID riêng để không nhầm primary/React key.
6. **Setup label đúng bối cảnh.** DG/Ichimoku trong thị trường yếu không tự bị gọi là đảo chiều khung lớn; phân biệt pullback còn xu hướng với nhịp hồi. MAJOR_REVERSAL dành cho playbook đảo chiều thực sự.

Kiểm tra cùng response giá thật trên12 mã được chọn có chủ đích, so1.27 gốc với1.28 bằng cùng cấu hình CSV: `entry-audit/before-after.json`, có SHA256 ZIP baseline. Mẫu này không là toàn bộ347 mã, không ngẫu nhiên, và vẫn chưa có BUY/PROBE ở thời điểm đó. Không công bố tăng win rate hoặc tăng số lệnh. `review-entry-128.ts` cần ZIP1.27 gốc và Python3 để đối chiếu; audit thông thường không cần tải lại nguồn.

## Đã hoàn thiện các mục3/4/6/7 như thế nào

| Mục | Tính năng trong1.28 | Nơi dùng |
|---|---|---|
|3. Mổ xẻ | MFE/MAE, trả lại lợi nhuận, lý do thoát; stop rồi có high trở lại entry trong5 phiên, chỉ mẫu đủ kỳ; mức tăng3 phiên trước signal; setup→trigger→qua gate→queued→entry; trường hợp skip/settlement; gross trước phí nhưng đã có slippage so net | Strategy Lab → chạy → mở mã |
|3. So sánh kiểm soát | MA_FAST/D thuần, +CMF20≥0, chỉ+RS20>0, +CMF+RS. Cùng một mã, giá, thời gian, phí, entry/stop/exit. Bảng chỉ hiện development; khóa biến thể trước khi mở holdout, giữ lock theo fingerprint/cấu hình | Mổ xẻ → thí nghiệm MA retest |
|4. Market Health | MA20/50/200 với mẫu số riêng; biến đổi MA50 trên đúng mẫu chung5 phiên; breakout mới; failure trong5 phiên chỉ trên event đủ kỳ; high/low mới20 phiên; mức tham gia ngành từ catalog Market Map; tín hiệu mới/hủy/kéo dài/mất vì dữ liệu; tổng hợp Strategy Lab theo regime tại ngày signal | Bàn giao dịch → Market Health |
|6. Chuyển trạng thái | Nền, trigger, retest, leading→yếu, ticket hết hiệu lực, giá/thanh khoản/dữ liệu; giá/SL/cap và lý do trước–sau. Mã thiếu trong lượt partial là thiếu kết quả, không là mất setup theo giá | Chuyển trạng thái / Cảnh báo |
|6. Cảnh báo | Chỉ đổi trạng thái; snapshot quote đầu làm baseline. Dùng cùng ticket-zone function với bảng theo dõi; yêu cầu hai ảnh cùng phiên, mới hơn lượt scan. Dedupe mã/phiên/loại/ticket; hết cuối ngày hoặc đổi ticket | Theo dõi trong phiên → Cảnh báo |
|7. Rank test | Nhật ký tiến tới vẫn riêng. Tái dựng chính engine trên prefix tại từng ngày lịch sử; rank quintile hoặc score≥80/60/40/20; return net, excess VNINDEX, MAE, tỷ lệ không lãi, số mẫu; số cohort nhóm cao hơn nhóm thấp | Kiểm định thứ hạng → tái dựng |

**Giới hạn nghiên cứu:** chưa có bảo đảm một holdout chưa từng được người dùng xem ở báo cáo khác. Lock trong app không chứng minh điều đó; sau khi đã dùng test để chọn lại, không gọi nó ngoài mẫu. Nhật ký các phiên mới là nguồn kiểm chứng tiến tới. MFE tốt/stop rồi hồi/trigger trễ đều chỉ sinh giả thuyết, không tự sửa SL hay quy tắc.

Historical rank tối đa20 mã×60 ngày đánh giá/lượt, bước1–20 phiên, worker/progress/cancel/checkpoint/cache/export. Mặc định dùng bước5 để giảm CPU; chọn bước1 để chạy từng phiên. Không lấy điểm hiện tại gán về quá khứ. Chỉ mã qua lọc cơ bản lịch sử vào nhóm; thiếu kết quả tương lai của một mã thì bỏ cả cohort, không bỏ riêng mã xấu. Universe chọn hiện tại còn selection/survivorship bias, cửa sổ có thể chồng lấn. Báo cáo RECONSTRUCTED không được nhập thành nhật ký quan sát thật.

## MA/BB, Wyckoff và thanh khoản

- Giá trị MA9/20/50/200 và BB giữa/trên/dưới theo nến đang rê chuột, cả D/W/M. MA=SMA; BB20,2σ population, thiếu nến hiện—. Vùng warmup tính trên toàn history đang có, không chỉ80/160 nến đang nhìn. BB có cả đường giữa. W/M cuối có thể còn hình thành như chú thích chart.
- **CEO:** source lần đầu2000 nến timeout, retry800 nến thành công; cả3 quy mô chưa có trading range đủ điều kiện. Chart giờ giải thích và vẽ biên swing đã xác nhận màu xám để xem cấu trúc khi có đủ swing. Đây không phải range tích lũy/phân phối đã xác nhận và không dùng sinh Spring/SOS/SOW. Range thật giữ màu vàng và quy tắc cũ; không đủ cả swing thì không vẽ hộp tùy ý. Có nút xem trọn cấu trúc. Độ dài theo swing trong thang quan sát, không nới hộp theo phần trăm để bao mọi mã.
- Scanner có sort **GTGD trung bình20 phiên cao trước**, có thể chọn cả trong bộ ưu tiên/nền. Mặc định vẫn theo bộ lọc; chọn sort điểm/GTGD/R:R/tên là lựa chọn rõ ràng. Hiện GTGD20 cạnh giá và thêm trường CSV `Avg_value20_VND`, `Avg_volume20`, `App_version`. GTGD20 này xấp xỉ TB(close điều chỉnh×volume), gồm20 nến mới nhất snapshot; không gọi là tiền ròng.

## Bảng giá–volume để chọn watchlist

Bàn giao dịch → Giá & volume. Xem1/3/5/10/20 phiên, lọc/ngưỡng/tìm mã/sort GTGD/RVOL/biến động; chọn tối đa20 mã chuyển sang theo dõi nhẹ.

- RVOL=volume phiên / TB20 phiên trước, **không bao gồm chính phiên đó**.
- Default vol cao≥1.8×, vol cạn≤0.5×; giá tăng/giảm≥3%. GTGD trước phiên≥1 tỷ và volume TB≥50k có thể điều chỉnh. Các ngưỡng là giả thuyết sàng lọc, không được tối ưu từ ảnh ACB.
- Vol cao+close≥70% biên+nến xanh: nhãn phản ứng cầu; vol cao+close≤30%+nến đỏ: phản ứng cung. Không định danh tổ chức/cá nhân, không tự là BUY.
- Vol cạn+|return|≤1%: giá đang giữ với giao dịch thấp, chưa xác nhận test cung.
- Response thật ACB23/10: close21,300đ, volume40,992,200cp, TB20 trước6,885,120cp, RVOL5.9537379×; tăng3.9024%. Nhận diện được đúng cây trong ảnh. Giá trị này là fixture nguồn đã tải, không phải dữ liệu mô phỏng.

## Các tính năng tiếp từ yêu cầu trước

- **Backtest danh mục dùng chung vốn:** một cash account; giới hạn risk tổng, tỷ trọng mã/ngành/số vị thế, tương quan60 phiên và participation; lô100, tiền chờ về, hoãn bán khi chưa đủ số phiên, partial liquidation; gap cap; slippage/phí/thuế; BASE và CONSERVATIVE. CONSERVATIVE bỏ phiên một giá/khóa theo kịch bản và slippage×2, không gán xác suất khớp. Nhãn sàn/ngành thiếu không suy đoán. Budget ở open đóng băng trước kết quả khớp cả ngày; không dùng close/high/low tương lai để cấp vốn cho lệnh khác cùng open. Room được giải phóng trong ngày chỉ dùng từ phiên sau. Đây là simulator quy tắc chọn ở Portfolio Lab, không tái lập toàn bộ lớp ticket Scanner.
- **Replay:** chính Scanner + chart + health trên prefix, tối đa20 mã. Nút±1 phiên tính lại thật, worker/progress/cancel; không ghi replay vào nhật ký thật. Loại investor activity thiếu publication availability. Giá hiện có có thể đã điều chỉnh; chưa là toàn bộ vintage/PIT dữ liệu doanh nghiệp.
- **Lịch sự kiện có URL và thời điểm khả dụng:** form/import/export do bạn nhập, mặc định trống. Không có feed tự động đã kiểm chứng; không giả báo lịch trống là không có sự kiện. Dùng max(publishedAt,recordedAt), không gán tin nhập sau về quá khứ.
- Giữ theo dõi20 mã mỗi5 phút, cache browser/disk từ1.27; không tính lại cả Scanner khi chỉ cập nhật watchlist. D1 polling chưa là tick realtime.

## File tích hợp

| Nhóm | File |
|---|---|
|Engine / ticket / shared rule | `src/execution.ts`, `trade-structure.ts`, `model.ts`, `quant/context.ts`, `focus.ts`, `diagnostics.ts` |
|Chart / Wyckoff / sort | `Chart.tsx`, `chart-values.ts`, `money-flow/range-context.ts`, `scanner-sort.ts`, `App.tsx`, `ui-polish.css` |
|Mổ xẻ /4 biến thể / lock | `strategy-lab/backtest.ts`, `diagnosis.ts`, `worker.ts`, `StrategyLab.tsx`, `ExperimentPanel.tsx` |
|Market Health / volume | `desk/market-health.ts`, `MarketHealthPanel.tsx`, `RegimeSummary.tsx`, `activity.ts`, `ActivityBoard.tsx` |
|Nhật ký / chuyển / cảnh báo | `desk/engine.ts`, `alerts.ts`, `opportunities.ts`, `Desk.tsx`, `desk.css` |
|Portfolio / execution scenarios | `portfolio/engine.ts`, `worker.ts`, `PortfolioLab.tsx` |
|Replay | `replay/engine.ts`, `worker.ts`, `Replay.tsx`; clock tùy chọn ở `model.ts`, `technical.ts`, `hold/technical.mjs` |
|Rank tái dựng | `ranking/history.ts`, `worker.ts`, `HistoricalRanking.tsx` |
|Lịch có nguồn | `desk/events.ts`, `EventCalendar.tsx` |
|Kiểm tra / dữ liệu | `tests/entry-v128.test.ts`, `portfolio.test.ts`, `replay-alerts-events.test.ts`, `enhancements-v128.test.ts`, `scripts/audit-v128.ts`, `feature-node-worker.mjs`, `docs/entry-audit/` |

Nhật ký DESK-2 tách khỏi DESK-1 để không gộp điểm của engine mới vào engine cũ. Backup1.27 còn đọc được, có selector engine; không sửa lại quan sát cũ.

## Nguồn phương pháp

- TraderSync: https://tradersync.com/support/how-can-i-read-my-mfe-and-mae-report/ — cách trình bày MFE/MAE; không suy ra nới/siết stop có lợi nếu chưa thử đối chứng.
- StockCharts: https://chartschool.stockcharts.com/table-of-contents/market-indicators/percent-above-moving-average — breadth; mẫu cá nhân được ghi rõ, không là toàn thị trường.
- Portfolio123: https://portfolio123.customerly.help/en/articles/13770-how-to-run-a-rank-performance-test — nhóm thứ hạng theo từng ngày; chưa mượn kết quả lợi nhuận nước ngoài áp vào Việt Nam.
- TrendSpider: https://help.trendspider.com/kb/scanner/market-scanner — scanner/conditions dùng chung logic; app dùng rule trigger/ticket/ledger chung thay vì viết alert BUY độc lập.
- TradingView: https://www.tradingview.com/support/solutions/43000712747-bar-replay-how-and-why-to-test-a-strategy-in-the-past/ — replay/ẩn tương lai; wrapper này chỉ có prefix giá, không tuyên bố toàn bộ PIT.
- QuantConnect: https://www.quantconnect.com/docs/v2/writing-algorithms/reality-modeling/trade-fills/supported-models — tách quy tắc tín hiệu và mô hình khớp; phiên bản này chưa có order book Việt Nam.
- SSI: https://www.ssi.com.vn/khach-hang-ca-nhan/quy-dinh-giao-dich/quy-dinh-giao-dich-co-phieu — tham khảo quy định; số phiên nguyên và biên độ suy từ adjusted OHLCV chỉ là scenario, không thay lịch/giá tham chiếu chính thức.

Báo cáo kiểm tra: `entry-audit/VALIDATION-v128.md`; dữ liệu máy đọc: `validation-v128.json`. Không có kết luận chiến thuật tốt nhất hay cải thiện lợi nhuận đã được chứng minh từ đợt thay đổi này.
