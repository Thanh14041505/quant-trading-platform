# T+ Lab v1.42.0 — Quản trị thoát lệnh EXIT-1

## Mục tiêu và phạm vi đã triển khai

Giữ SL bảo vệ, nhưng cho phép thử nghiệm giữ sóng dài thay vì luôn chốt ở TP% hoặc hết20–25 phiên. Các lựa chọn thoát dùng chung một engine, có công thức, ngày khả dụng và lý do từng lần bán. Không sửa điều kiện vào để tái tạo ví dụ thắng lớn, không tự chọn cách thoát tốt nhất sau khi xem kết quả.

| Module | Tích hợp |
| --- | --- |
| Backtest Lab một mã | EXIT-1, khung thoát D/W/M, chốt một phần, từng lần bán, thí nghiệm cùng entry, CSV/JSON có lý do |
| Backtest diện rộng | Dùng đúng `BacktestConfig.exitPlan` từ Backtest Lab; worker tuần tự/cache/checkpoint hiện có |
| Strategy Lab | Cùng EXIT-1, giữ identity SmartId và oscillator tại entry; khảo sát toàn kỳ hoặc chia development/test; thí nghiệm cùng entry |
| Backtest danh mục dùng chung vốn | Cùng quyết định thoát; chốt từng phần qua cap thanh khoản/settlement và phiên khóa; win rate gộp vị thế |
| Hold Backtest | Cùng EXIT-1 trên W/M; chọn bỏ/giữ kỳ hạn3/6/12/24 tháng; từng lần bán và thí nghiệm cùng entry |
| Replay Scanner / kiểm định hạng / event study Money Flow | Giữ mục đích quan sát hoặc đo forward return5/10/20/40; không phải simulator có quyết định bán nên không gắn TP giả vào những thước đo này |

Ticket/TP1/TP2 của Scanner trực tiếp không thay bởi cấu hình thí nghiệm thoát. Kết quả cũ vẫn đọc được; mỗi lượt giữ cấu hình đã chụp, không đổi theo form đang sửa. Không thêm API hoặc Vnstock.

## Hướng dẫn dùng

1. Sau khi có giá, mở module backtest và tìm **Quản trị thoát lệnh · EXIT-1**.
2. Chọn **Giữ theo luận điểm**, **Trailing ATR**, **Kết hợp**, hoặc **Chốt50% tại2R + giữ sóng**. Có lựa chọn riêng **Mất cấu trúc giá** trong dropdown.
3. Chọn khung thoát. Cùng khung vào giữ ý nghĩa của tín hiệu; DG_D/W/M dùng khung cấu trúc D/W/M tương ứng, dù trigger DG được thực thi trên D. Chọn W/M cho tín hiệu D là thay đổi giả thuyết quản trị, có thể chịu drawdown lớn hơn.
4. Chọn **Không ép chốt theo số phiên/tháng** nếu muốn thử giữ sóng. SL gốc vẫn có hiệu lực. Chọn áp dụng giới hạn thời gian để dùng maxHold hoặc kỳ hạn tháng của module.
5. Chạy và xem **Đọc hiệu quả thoát lệnh**, lý do từng vị thế và từng lần bán. Giá thoát của một vị thế chốt nhiều lần là bình quân theo CP; biểu đồ một mã dùng từng leg tại đúng ngày bán.
6. Muốn đối chiếu hành vi cũ: **Dùng cấu hình cũ để đối chiếu**. TP%, trailing% và adaptive cũ chỉ có hiệu lực khi EXIT-1 tắt. Stop ban đầu/vốn/phí vẫn lấy cấu hình của module.

Mặc định giao diện mới: Backtest Lab và danh mục dùng kết hợp; Strategy Lab và Hold dùng luận điểm, không tự xét cản DG. Các factory defaults cũ trong code giữ để phục vụ báo cáo/test tương thích. Khi bật EXIT-1, giá trị TP/trailing/minHold cũ còn trong object không có nghĩa đang áp dụng. Các ô tương ứng ở Backtest Lab được khóa và có giải thích.

## Công thức và các cách thoát

### SL gốc và thứ tự thực thi

SL gốc vẫn lấy như trước: theo stop tín hiệu hoặc % theo cấu hình/simulator. Không nới SL gốc xuống khi giá giảm. Stop được kiểm tra trước partial TP; nếu cùng nến vừa chạm stop vừa chạm đích chốt, dùng stop trước. Gap xuống stop khớp theo open bất lợi, không khẳng định khớp đúng stop.

Thoát kỹ thuật được xác nhận sau close, xếp cho open phiên kế tiếp. Chưa được bán theo giả định settlement hoặc không có volume thì phải chờ; phiên thực hiện có thể tệ hơn tín hiệu. Simulator danh mục còn áp dụng phiên khóa, giới hạn volume bán và bán từng phần qua nhiều phiên. Simulator một mã kế thừa giới hạn volume ở entry, chưa mô hình queue/cap bán từng phiên như danh mục.

### 1. Theo luận điểm — THESIS

- PK RSI/MFI/MACD/CMF: chờ PK âm mới của cùng oscillator trên khung thoát. Tái sử dụng DIV-STRICT-1 và pivot đã xác nhận; không bán tại ngày pivot chưa thể biết. Với DIV_WATCH/RECLAIM, oscillator chọn tại điều kiện chuẩn bị được truyền qua trigger và lưu ở vị thế; không lấy một oscillator khác xuất hiện về sau để thay luận điểm vào.
- Ichimoku/DG: hai nến đóng dưới Kijun, sau khi đã từng giữ/lấy lại Kijun từ lúc vào. Nếu mua tại DG khi còn dưới Kijun, không tự thoát ngay chỉ vì Kijun đã mất trước entry. SL gốc tiếp tục bảo vệ.
- Họ khác, cùng khung: dùng sell của rule gốc; family độc lập được đánh giá ở đúng lịch nến khả dụng. Khung thoát khác và family độc lập dùng rule của family đó. Rule phối hợp chưa có đối xứng ở khung khác dùng dự phòng công khai: hai nến mất MA20, lý do ghi `EXIT_THESIS_FALLBACK`.

PK âm không phải lúc nào cũng là đỉnh cuối cùng; có thể xuất hiện sớm hoặc rất muộn. Không có PK âm không đồng nghĩa an toàn. Chế độ THESIS không tự thêm MA9/MA20/trailing ATR vào lệnh PK, trừ khi người dùng chọn kết hợp.

### 2. Chandelier ATR

`TR = max(H−L, abs(H−close trước), abs(L−close trước))`.

`ATR(N) = Wilder RMA(TR,N)`; khởi tạo bằng trung bình N giá trị đầu.

`stop mới = max(stop cũ, SL gốc, highestHigh(N, kể từ entry) − k × ATR(N))`.

Mặc định N22, k3 trên khung thoát. Cửa sổ high được giới hạn thêm từ ngày khớp mua; không dùng đỉnh trước entry ép thoát vị thế vừa mua. ATR vẫn có warm-up trước entry. Đây là biến thể ratchet long của Chandelier: mức bảo vệ chỉ tăng, không hạ theo ATR. Tính sau nến đóng, áp dụng từ phiên kế. Nếu close đã dưới mức mới, xếp thoát open kế (`EXIT_ATR_CLOSE`); không dùng high hôm nay để giả lập stop đã bị chạm sớm trong cùng nến. Gap vẫn có thể vượt stop.

Trailing rộng thường giữ được nhiều dao động hơn nhưng trả lại nhiều lãi; trailing chặt có thể bị quét rồi giá tiếp tục tăng. Không có N/k được xác nhận tối ưu tại VN trong bản này.

### 3. Mất cấu trúc

Close < low thấp nhất của N nến **trước** trên khung thoát, mặc định10 → thoát open kế (`EXIT_STRUCTURE`). Không gồm low nến đang xét trong mốc so sánh, không cần chọn pivot tương lai. Đây là cấu trúc trailing đơn giản, không tự gắn nhãn SOW/CHoCH.

### 4. Kết hợp

Áp dụng ATR, cấu trúc và luận điểm; điều kiện xuất hiện trước có quyền xếp thoát. Cản mạnh được xét nếu checkbox bật. Nếu nhiều lý do cùng nến, ưu tiên ghi ATR → cấu trúc → luận điểm → cản. Giá thực hiện vẫn là open kế, không phải mức cản/close dự báo.

Kết hợp có thể thoát sớm hơn chờ PK âm. Nhiều điều kiện thoát không tự chứng minh hiệu quả hơn.

### Cản DG W/M có bằng chứng mạnh

Chỉ xét khung cao hơn: D→W/M, W→M; M không thêm khung cao hơn giả. Dùng DG65/129 từ nến đã khả dụng và vùng giá đang biết tại phiên quyết định.

Cần đồng thời: giá đang trên entry; ít nhất2 phản ứng đã trưởng thành, nhãn STRONG của RES-1 trong40 phiên; có phản ứng đủ mới theo RES-1; phiên hiện tại đỏ, close≤45% biên, high gần DG trong max(0.5ATR,0.5% mốc), close không vượt DG. Chỉ chạm đường không đủ để bán.

RES-1 dùng phản ứng tại **vùng giá cố định của đường đang biết**, không kiểm định lại đường DG lịch sử di động. Ba phiên hậu kiểm phải thực sự đã có; phản ứng chưa trưởng thành không được cộng bằng dữ liệu tương lai. OHLCV không cho biết chủ thể bán hay lệnh chờ tại vùng.

### Chốt một phần và giữ phần còn lại

R = entry khớp − SL gốc, trước phí. Mốc chốt = entry + sốR × R. Mặc định preset bán50% tại2R; có thể tắt bằng0% hoặc điều chỉnh.

Ví dụ entry100, SL90 → 2R=120. Chỉ thực hiện khi đã có khả năng bán theo simulator và target chạm. Cần bán≥100cp và còn≥100cp; không đủ lô thì không tạo partial giả. Danh mục chia tiếp theo thanh khoản, theo dõi số CP đã bán tới phần dự kiến. Không tự đưa SL về hòa vốn, không tự thay TP Scanner. Stop vẫn ưu tiên khi nến mơ hồ.

Bộ mô phỏng một mã ghi các leg rồi gộp PnL/fees theo vị thế đã đóng toàn bộ để tính win rate; runner còn mở chưa là lệnh thắng đóng. Danh mục cũng gộp theo mã+ngày entry cho EXIT-1, trong khi bảng giữ từng lần bán. Return cuối kỳ có unrealized; phần chưa bán chưa chịu phí bán. Có thể đã chốt lãi một phần nhưng toàn vị thế cuối cùng vẫn lỗ.

## Thí nghiệm cách thoát trên cùng entry

Có trong báo cáo Backtest Lab, Strategy Lab và Hold. Sáu biến thể định trước: rule + TP15%/time cap hiện tại, luận điểm, ATR22×3, mất đáy10, kết hợp, 50% tại2R+kết hợp.

Lấy tối đa30 trigger gần nhất trong cửa sổ; mỗi trigger là tài khoản độc lập với cùng entry/SL/CP/chi phí/settlement. Engine kiểm tra các giá trị này bằng nhau, sai thì dừng. Các lệnh có thể chồng nhau nên không cộng thành lợi nhuận danh mục và không xem là mẫu độc lập. Chưa có open phiên sau thì không dựng entry. Còn vị thế cuối cửa sổ ghi rõ mark-to-close; không ép đóng để có win rate.

Bảng cho từng trigger/biến thể, giá vào, ngày thoát/còn giữ, lợi suất trên vốn ban đầu của lệnh, MFE/MAE nếu đóng và lý do. Không xếp “cách tốt nhất”, không tự tối ưu. Có progress, hủy worker và xuất JSON. Không gọi thêm giá.

## Tín hiệu ít và kiểm chứng

Strategy Lab thêm **Khảo sát toàn kỳ** làm mặc định giao diện mới. Không bắt chia vài lệnh thành nhiều fold để được xem kết quả. Cần ít nhất30 phiên trong cửa sổ, chỉ báo vẫn cần warm-up riêng; có1/5 lệnh vẫn hiển thị. Chế độ chia development/test giữ để kiểm tra tiếp và vẫn hiển thị mẫu nhỏ.

Khảo sát toàn kỳ không có ngoài mẫu: `sampleMode=EXPLORE`, không tạo fold/holdout; các trường train/test trong schema tương thích cùng trỏ số liệu toàn kỳ, UI/CSV/audit ghi rõ phạm vi. Thí nghiệm ablation có khóa holdout chỉ chạy trong chế độ chia tập, không biến toàn kỳ thành holdout giả. Số mẫu đủ hay ít là mô tả, không khẳng định xác suất thắng lệnh tới. Giữ rule đã chọn trước, kiểm chứng tiến tới bằng nhật ký; không chọn ngưỡng thắng nhất trên cùng dữ liệu rồi gọi là xác nhận.

## Sửa lịch khả dụng W/M

Backtest Lab/diện rộng trước dùng nhóm W/M và bỏ nhóm cuối. Tuần/tháng rút ngắn có thể được phát hành ở nến cuối kỳ dựa vào dữ liệu kỳ sau. Bản này dùng `closedFrameSeries` giống Strategy/Hold: ngày kết thúc kỳ theo lịch có thể phát hành tại close; kỳ rút ngắn do thiếu phiên chỉ phát hành khi có dữ liệu kỳ kế, không lùi tín hiệu về trước.

Ngày nến và ngày khả dụng có thể khác nhau. Điều kiện thoát dùng chỉ số availability, không chỉ timestamp của pivot/nến. Các worker loại nến D đang hình thành theo quy tắc chốt chung của app. Khi chạy lại báo cáo W/M cũ, ngày/lệnh có thể đổi do sửa tính nhân quả; kết quả lưu cũ không tự bị viết lại.

## Nghiên cứu đã đọc

- [StockCharts — Chandelier Exit](https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-overlays/chandelier-exit): công thức high22−3×ATR22 làm nền cho trailing. App bổ sung ratchet và thực thi phiên sau để không dùng high/low cùng nến theo thứ tự thuận lợi giả.
- [StockCharts — RSI](https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-indicators/relative-strength-index-rsi): phân kỳ có thể xuất hiện nhiều lần trong xu hướng mạnh. Vì vậy chờ PK ngược là lựa chọn cần so với trailing/SL, không mặc định bắt đỉnh.
- [TradingView — Strategies](https://www.tradingview.com/pine-script-docs/concepts/strategies/): tham khảo partial exits, costs, giả định intrabar và lookahead. Không nhập hiệu suất backtest nước ngoài thành bằng chứng cho VN.

Các quy tắc Kijun, đáy10, partial2R, RES-1 và tổ hợp là giả thuyết triển khai minh bạch, chưa chứng minh là tối ưu tại VN. Biên độ, gap, settlement, queue thanh khoản và điều chỉnh giá vẫn tạo rủi ro.

## Bản đồ code

- `src/exit-engine.ts`: cấu hình/validation, packs D/W/M đã khả dụng, nhận định thoát, ATR ratchet, DG/RES-1, lot partial. Cache tối đa32 lịch sử gần đây; danh mục dựng lười cho mã thực sự có vị thế.
- `src/backtest.ts`: thực thi, stop trước partial, cash/fees/settlement, leg và gộp vị thế; W/M availability dùng chung.
- `src/research.ts`, `smart-filters.ts`, `strategy-lab/rules.ts`: truyền oscillator gốc qua preparation→trigger; không thay tiêu chí PK/entry.
- `src/strategy-lab/backtest.ts`, `worker.ts`: identity rule, phạm vi mẫu, cache EXIT-1, ablation tách khỏi khảo sát.
- `src/portfolio/engine.ts`: dùng chung exitAt; partial qua thanh khoản, tính win rate theo vị thế đóng hết.
- `src/ExitControls.tsx`, `ExitReview.tsx`, `ExitStudyPanel.tsx`, `exit-study.ts`, `exit-study.worker.ts`: form/giải thích, audit leg, thí nghiệm cùng entry.
- `src/BacktestLab.tsx`, `BulkBacktest.tsx`, `bulk-backtest.worker.ts`, `strategy-lab/StrategyLab.tsx`, `portfolio/PortfolioLab.tsx`, `hold/HoldWorkspace.jsx`, `hold-backtest.worker.js`: điểm tích hợp UI/worker; Hold giữ bộ thông số Ichimoku của chính Hold cho entry/exit.
- `tests/exits-v142.test.tsx`, `tests/exit-study-v142.test.ts`, `tests/backtest.test.ts`, `scripts/audit-exits.ts`, `docs/exits/audit.json`: kiểm tra và số liệu thực đo.

## Báo cáo kiểm tra

- **467/467 test pass**, TypeScript và production build pass. Còn cảnh báo bundle chính >500kB. Chưa có kiểm tra tương tác trực tiếp trên Chrome.
- Đối chiếu ZIP1.41 trên12 lịch sử provider đóng băng, 36 cấu hình: D không đổi;35/36 cấu hình giữ metrics/trades/equity cũ khi EXIT-1 tắt. Một cấu hình DPR/CMF/W đổi do lịch khả dụng W/M được sửa; audit lưu số liệu trước/sau, không quy thành cải thiện alpha.
- Thí nghiệm12 trường hợp trên CEO/POW/VSC/BSR, các rule CMF-W/RSI-W/Ichimoku-D: tổng720 lượt mô phỏng có entry, tối đa30 trigger mỗi trường hợp. Giá là lịch sử thật đã lưu; mọi lệnh/PnL là **mô phỏng**, không là giao dịch đã thực hiện. Không chọn tham số theo lợi suất và chưa có holdout chưa xem.
- CEO trong snapshot800 nến từ2023–2026 không có entry CMF-W/RSI-W hợp lệ theo rule strict hiện tại. Có dấu phân kỳ trên chart không tự đồng nghĩa có entry khớp; không dựng lệnh để chứng minh giữ được x2/x3. Lịch sử/vintage khác có thể cho kết quả khác.
- Kiểm tra synthetic có gắn nhãn unit: bỏ TP/time cap để giữ sóng, native/opposite exits, stop/gap/settlement, partial cash/fees/CP, runner mở không tính win, ATR không dùng high tương lai trong cùng nến, W/M availability, future-mutation và thí nghiệm entry giống nhau.
- Số đo warm projection: median 0.0027ms, p95 0.0045ms, tối đa 0.0539ms trên môi trường kiểm tra này.
- Đo400 phép `exitAt` đã warm cache trên cùng chuỗi POW; đây không phải400 mã khác nhau, không gồm API, dựng packs, scan hay Chrome. Số đo chính xác ở JSON; không dùng nó để hứa thời gian toàn bộ universe.

## Chạy local

Node≥22.9, giải nén và vào thư mục `tplus-lab`:

```powershell
npm ci
npm run dev -- --port 8081
```

Mở `http://localhost:8081`. Dùng cùng origin/port để đọc settings/cache/nhật ký đang lưu. ZIP không kèm node_modules/dist/khóa riêng. Chạy `npm test`, `npm run build`; `npm run audit:exits` cần ZIP1.41 làm baseline, có thể truyền đường dẫn bằng `npm run audit:exits -- <đường-dẫn-ZIP>`.
