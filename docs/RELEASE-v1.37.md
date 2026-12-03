# T+ Lab1.37.0 — Kích hoạt kỹ thuật gần đây EVENTS-1 / SIG-1

Ngày27/10/2026, Asia/Ho_Chi_Minh. Nền1.36.0, SHA256 `2cff2aa37a750aa58059ccc1fde44269454125db9aca97a976f36c4408479c3b`. Hai ảnh người dùng là tham chiếu vị trí tab và nhóm bộ lọc, không dùng ảnh để bịa ngày/tín hiệu hiện tại.

## Kết quả và cách dùng

Tab **Kích hoạt kỹ thuật** đặt cạnh Bảng Scanner. Sau scan, bấm **Tính tín hiệu từ giá đã tải**. Không gọi lạiAPI. Mặc định xem lần xác nhận kỹ thuật trong≤3 phiên D; đổi0/1/3/5/10.0 là phiên đã chốt cuối của snapshot, không bảo đảm là hôm nay. Điểm tín hiệu khác Sức mạnh cổ phiếu STRENGTH-1 và checklist setup.

Bốn nhóm: xác nhận kỹ thuật, mới vào chuẩn bị, cảnh báo vị thế và bối cảnh mới. Chọn đúng tín hiệu để so giữa các mã: dropdown tự đồng bộ nguồn/khung/giai đoạn và bật sort độ mạnh. Khi xem tất cả, không sort điểm chéo chiến thuật; mặc định ngày mới → cùng tín hiệu → điểm, hoặc GTGD20. Có lọc ngành từ catalog đã đồng bộ, watchlist trong phiên, hiệu lực, dữ liệu hợp lệ và tìm mã; nút Đặt lại bộ lọc.

Mỗi dòng có mã/tên ngành/GTGD, điểm CP hiện tại, trạng thái Scanner hiện tại, rule/khung, ngày xác nhận/ngày kết thúc nến kỳ, tuổi D/tuổi khung, điểm tại xác nhận với từng số đo/công thức/đóng góp/khấu trừ, giá và% từ close xác nhận, trạng thái hiện tại/mốc gốc/lý do và nút Chart/Watchlist. Tự động có link Strategy Lab đúng SmartId+mã+khung; điều kiện nâng cao chưa là entry/exit hoàn chỉnh không gắn nhầm backtest. Không tự mua theo một dòng xác nhận.

## Ngày sự kiện và hiệu lực

- Tự động: `smartExecutionAt` chung với Strategy Lab/portfolio. Sự kiện mua kỹ thuật chỉ khi raw buy hiện tại true và raw buy trước false; không dùng việc vừa qua lọc thanh khoản làm trigger mới. `ruleMembershipAt` dùng riêng để ghi lần mới vào chuẩn bị của các bộ WATCH. Rule đúng liên tục trước cửa sổ sẽ không tự có dòng mới trong cửa sổ.
- Nâng cao: điều kiện false→true cho test đường, BB/nền MA9, cảnh báo và vị trí SMC. Phân kỳ ghi riêng từng oscillator/loại khi pivot vừa đủ3 nến phải, qua DIV-STRICT-1 và chưa bị phủ định lúc xác nhận. Nhiều oscillator cùng xuất hiện không thành nhiều phiếu độc lập.
- Ngày xác nhận = phiên D đầu tiên thông tin khả dụng. W/M dùng closedFrameSeries và availability index, không dùng kỳ chưa đóng. Tuần ngắn kết thúc thứNăm chỉ biết ở phiên đầu tuần sau nếu không có lịch nghỉ được xác minh. Ngày nến tuần/tháng có thể sớm hơn ngày khả dụng. Giá xác nhận/% sau đó dùng close D tại ngày khả dụng, chưa phải giá khớp lệnh.
- Điểm SIG-1 chỉ dùng prefix tới xác nhận, không sửa lại sau diễn biến tiếp theo. Trạng thái ACTIVE/INVALIDATED/ENDED/TRIGGERED dùng dữ liệu từ sau xác nhận tới snapshot hiện tại. Vi phạm một lần không hồi sinh.
- Stop/mốc gốc của sự kiện dương dùng close D xuyên xuống; phân kỳ dùng close của chính khung xuyên B và chính sách hết tuổi3 nến/sự kiện mới của activeDivergences. Không mô phỏng khớp SL intraday. PREPARE chuyển TRIGGERED khi có trigger; xem dòng trigger riêng cho vận động sau đó.
- Nến D tải trước16h VN bị loại theo fetchedAt, không lấy đồng hồ hiện tại để biến nến cũ thành đã chốt. Advanced W/M trong tab dùng đường đã khả dụng; các nút BB/DG W/M cũ ngoài bảng có thể còn chứa kỳ đang hình thành nên số đếm có thể khác. Quorum SMC vẫn đọc bối cảnh W/M hình thành từ prefix D theo engine gốc, được ghi rõ; không gọi chúng là xác nhận W/M độc lập.

## Bao phủ thực tế

35 preset hiện có, D/W theo khả năng, QB và W_TREND_D_TEST chỉD; DG_D/W/M chỉ chạy một lần ởD để tránh duplicate hai card D/W cùng thử nếnD. Không thêm/sửa chiến thuật giao dịch. Các preset chuẩn bị có cả sự kiện mới vào chuẩn bị và trigger sau chuẩn bị.

Nâng cao: Tenkan/Kijun D/W/M, DG D/W/M, BB nén D/W/M, nền MA9, mất MA9 hai phiên, DG gãy D/W/M, sát cản, SMC Longs, SMC+Composite, Discount và từng phân kỳ RSI/MACD/MFI/CMF dương/âm thường/ẩn D/W/M. Test nâng cao giữ quy tắc tested về dung sai/giữ đường, chưa ép điều kiện nến xanh như Smart rule. Đỉnh/đáy vẫn ở tab riêng. BUY/PROBE/chờ giá/R:R/không mua đuổi/cần xem lại là trạng thái thực thi, không được giả thành sự kiện kỹ thuật mới. Không emit35 bản sao generic SELL chỉ vì nhiều rule cùng mấtMA9; nhóm rủi ro của nâng cao được hiển thị riêng.

## Nghiên cứu trước thiết kế: nguồn, ý tưởng và giới hạn

Đã đọc tài liệu chuyên môn/nguồn gốc phương pháp, không lấy hiệu quả thị trường Mỹ làm bằng chứng cho VN:

- [Fidelity — RSI](https://www.fidelity.com/learning-center/trading-investing/technical-analysis/technical-indicator-guide/rsi): RSI có các vùng30/70 và có thể duy trì vùng cực trị trong xu hướng mạnh. Ý tưởng chấm mức sâu và phản ứng giá tách biệt; độ sâu riêng không khẳng định đáy/đỉnh.
- [Fidelity — MFI](https://www.fidelity.com/learning-center/trading-investing/technical-analysis/technical-indicator-guide/mfi): giá+volume, divergence phải đọc trong bối cảnh. App giữ gate25/75 theo yêu cầu trước đây, không gọi đó là ngưỡng phổ quát hoặc sửa sang20/80.
- [Fidelity — MACD](https://www.fidelity.com/learning-center/trading-investing/technical-analysis/technical-indicator-guide/macd): MACD không có biên0–100, vị trí so0 và whipsaw trong range cần được xem xét. App tách MACD divergence với MACD cắt signal; dùng ATR để so độ lớn giữa các mã. Ngưỡng ATR là giả thuyết riêng, tài liệu không xác nhận cutoff của app.
- [Fidelity — CMF](https://www.fidelity.com/learning-center/trading-investing/technical-analysis/technical-indicator-guide/cmf): CMF dùng vị trí đóng cửa trong nến và volume, không định danh người mua. Chấm độ lệch/độ cải thiện, không tự gọi tổ chức mua gom.
- [John Bollinger — Rules](https://www.bollingerbands.com/bollinger-band-rules): band tag riêng không tạo quyết định mua/bán; tránh nhiều indicator trực tiếp liên quan thành nhiều bằng chứng. Vì vậy co hẹp, phá biên và retest có profile riêng; không coi nén là chắc chắn sắp tăng. Median/percentile theo lịch sử chính mã, các chỉ số nén tương quan không cộng nhiều phiếu.
- [Wyckoff Analytics — Method](https://www.wyckoffanalytics.com/wyckoff-method/): xem giá/volume, phản ứng quanh range cùng bối cảnh. Bộ nền chấm thời gian yên/nhịp co/khả năng giữ giá; không định danh tổ chức và không ép pha.
- [Lo, Mamaysky, Wang2000 — NBER](https://www.nber.org/papers/w7613): gợi ý biểu diễn mẫu kỹ thuật thành điều kiện tính được và kiểm tra kết quả có điều kiện. Không triển khai kernel model hoặc chuyển kết quả Mỹ sang VN.
- [Sullivan, Timmermann, White1999 — Journal of Finance](https://doi.org/10.1111/0022-1082.00163): lưu ý data snooping khi xem nhiều rule. Trọng số dưới được công bố trước audit, không điều chỉnh theo return của mẫu này; cần development/holdout và nhật ký tiến tới trước khi tin vào khả năng xếp hạng.

Dữ liệu chỉ là OHLCV và VNINDEX đã có; không tích hợp API mới hay dữ liệu investor identity. Chỉ báo trễ theo cửa sổ MA/oscillator; pivot thêm3 nến phải, W/M thêm trễ kỳ/availability. Thị trường đầu cơ, gap, thanh khoản thấp và xu hướng kéo dài có thể khiến diễn giải thất bại. Chưa có xác suất thành công, forecast hay xác nhận loại nhà đầu tư.

## SIG-1: quy tắc điểm

Mỗi recipe có4 thành phần với tổng trọng số100. Mỗi thành phần = trọng số ×clamp(q,0,1), làm tròn0.1. Điểm cuối round(tổng − khoản trừ), giới hạn0…100. Thiếu metric nhận0, không phân bổ lại trọng số; coverage<70 thì tổngN/A. Điểm cao ở BEAR nghĩa cảnh báo rõ hơn; ở PREPARE/CONTEXT chỉ độ rõ điều kiện. Trung lập dùng |CMF| và ghi rõ không chọn hướng.

Chỉ so **cùng origin, rule, khung, khung đường, stage và side**, không so MACD80 với BB70. Cùng profile có thể tái dùng thành phần có ý nghĩa, nhưng weight/định nghĩa rule khác nhau; không bịa35 mô hình độc lập/đã được huấn luyện.

| Profile | Bằng chứng/công thức q chính | Điểm dễ hiểu sai |
|---|---|---|
| Retest MA | low gần mốc:1−khoảng cách/2.5%; close theo hướng:(loc−.5)/.4; dốcMA20/ATR; CMF/.20 | Chạm MA khi xu hướng giảm chưa là đảo chiều; gate từng rule vẫn riêng |
| Ichimoku/DG test | giữ đường, vị trí đóng, dốcMA20 bối cảnh, CMF; đường W/M phải khả dụng | Đường phẳng/sát giá có thể test nhiều lần; không phải nhiều tín hiệu độc lập |
| Breakout BB | (close−mốc)/ATR/.8, (RVOL−1)/1.5, (loc−.5)/.4,1−percentile trước/100 | Volume có thể là cung; vượt quá xa bị trừ, phá biên có thể thất bại |
| Donchian | ba bằng chứng breakout; thành phần4 =RS20/10% | RS là hiệu suất tương đối, chưa phải forecast |
| NR7 | ba bằng chứng breakout; thành phần4 =1−range nến trước/mean range7 | Nến nhỏ không xác định hướng; chỉ ghi sau trigger có phá lên |
| SOS Wyckoff | vượt biên, RVOL, close, (min(test đáy,đỉnh)−1)/3 | Chỉ rangeAt đủ swing; không tự gắn pha/tổ chức |
| Breakout retest | proximity, đóng phục hồi, (1−Vol5/20trước)/.7, CMF | Volume nhỏ cũng có thể thiếu cầu; cần rule giữ biên cũ |
| Phân kỳ RSI/MFI | độ sâu vượt30/70 hoặc25/75; chênh hai chân:(Δ−5)/15; chân giá:(Δgiá/ATR−.25)/1.25; close theo hướng | Cực trị có thể kéo dài; regular và hidden có gate trend riêng |
| Phân kỳ MACD | depth=max|MACD pivot|/ATR tạiB; qdepth=.25+.75×(depth−.5); qleg=(Δ/ATR−.1)/.4 | Không dùng giá trị MACD thô để so hai mã có thang giá khác |
| Phân kỳ CMF | qdepth=.25+.75×(max|CMF pivot|−.1)/.2; qleg=(Δ−.05)/.15 | CMF là proxy giá–volume, không tiền ròng/identity |
| MACD cắt signal | −MACD/ATR, Δhist/ATR/.15, trend, CMF; trừ5 mỗi lần đổi phía vượt2 lần trong10 nến, tối đa15 | Range gây whipsaw; khác MACD divergence |
| RSI reset | (RSI−50)/10, proximityMA, trend, CMF | Không đồng nhất RSI vượt50 với phân kỳ từ vùng30 |
| BB compression |1−width/median lịch sử, duration tối đa10, giữ gầnMA20, flow/imbalance | Median dùng tối đa120 mẫu theo bandRead, tối thiểu20 mẫu; chưa dự báo hướng |
| Ichimoku ride | số nến bám5, dốcTenkan/ATR,1−giãnTenkan/5%, CMF | Bám đường không là một entry; giá giãn vẫn rủi ro |
| Leader rest | (return60−10%)/20%,1−closeBand6/6%, volume co, CMF | Tên bộ là proxy giá; RS thị trường xem riêng |
| MA9 base nâng cao | số close bámMA9/5, volume co,1−distanceMA9/2%, CMF | Không ép có BB nén hoặc gọi đây là breakout |
| Quiet base | (run−5)/15, (.8−medianRVOL)/.5,1−vị trí vùng,1−closeWidth/6% | Thời gian dài/gần đáy cũng có thể thiếu cầu/bục nền |
| Rising base | (nền−12)/18,1−|dốcMA9−1%|/1.5%, volume co, CMF | Độ dốc quá nhanh không thưởng vô hạn; cần breakout sau chuẩn bị |
| Dryup Wyckoff |1−spreadRatio, vị trí trong35% dưới, volume co, CMF | Không xác nhận tổ chức mua; range phải có căn cứ |
| SMC | độ nâng đáy swing/ATR/2, proximity, close, CMF | BASE_SMC dùng swing8%; Quorum dùng đúng zigzag engine đã tạo trên prefix |
| Risk/Context | độ xuyên mốc hoặc proximity, volume/close/flow theo recipe | Điểm cao có thể là rủi ro rõ; Discount/sát cản không tự là entry |

RSI/MFI depth: q=.25+.75×độ sâu vượt ngưỡng/20; CMF/MACD như trên; từng q đều clamp. Khấu trừ cho trigger không phải phân kỳ: close vượt anchor quá1.5ATR thì trừ10 điểm/ATR vượt thêm, tối đa15. Không nâng target hay thu hẹp SL để làm điểm đẹp. ATR là Wilder14 từ Features; Quorum swing dùng trực tiếp zigzag của engine (engine đó chọn scale theo meanTR14), không đổi scale để lấy điểm cao.

### Trọng số từng preset: thứ tự4 thành phần của profile

| Rule | Profile chuẩn bị/tín hiệu | Trọng số |
|---|---|---|
|BASE_MA|RETEST|30 / 30 / 25 / 15|
|MA_FAST|RETEST|35 / 30 / 25 / 10|
|MA_SLOW|RETEST|30 / 25 / 35 / 10|
|MA_FLOW|RETEST|30 / 25 / 20 / 25|
|BASE_ICHIMOKU|ICHI_TEST|35 / 30 / 20 / 15|
|DG_D|ICHI_TEST|35 / 30 / 20 / 15|
|DG_W|ICHI_TEST|35 / 25 / 25 / 15|
|DG_M|ICHI_TEST|35 / 25 / 25 / 15|
|ICHI_PULLBACK|ICHI_TEST|25 / 35 / 25 / 15|
|ICHI_RIDE|ICHI_RIDE|25 / 30 / 30 / 15|
|W_TREND_D_TEST|RETEST|30 / 25 / 35 / 10|
|BASE_CONFLUENCE|ICHI_TEST|30 / 25 / 25 / 20|
|BASE_BB|BREAKOUT|25 / 30 / 25 / 20|
|BB_BREAK|BREAKOUT|25 / 25 / 25 / 25|
|DONCHIAN_RS|DONCHIAN|30 / 30 / 25 / 15|
|NR7_BREAK|NR7|25 / 30 / 25 / 20|
|SQUEEZE_RS|BREAKOUT|25 / 30 / 20 / 25|
|BREAK_RETEST|RETEST_BREAK|35 / 30 / 20 / 15|
|BASE_WYCKOFF|WYCKOFF_BREAK|30 / 30 / 25 / 15|
|BASE_SMC|SMC|35 / 30 / 20 / 15|
|BASE_RSI|DIVERGENCE|30 / 30 / 20 / 20|
|BASE_MFI|DIVERGENCE|35 / 25 / 20 / 20|
|BASE_MACD|DIVERGENCE|30 / 35 / 20 / 15|
|BASE_CMF|DIVERGENCE|35 / 30 / 15 / 20|
|DIV_WATCH|DIVERGENCE|35 / 30 / 25 / 10|
|DIV_RECLAIM|DIVERGENCE|25 / 25 / 20 / 30|
|MACD_TREND|MACD_CROSS|30 / 30 / 25 / 15|
|RSI_PULLBACK|RSI_RESET|30 / 30 / 25 / 15|
|BB_WATCH|COMPRESSION|40 / 30 / 20 / 10|
|BB_BASE|COMPRESSION|35 / 25 / 25 / 15|
|LEADER_REST|LEADER_REST|25 / 25 / 35 / 15|
|QUIET_RANGE|QUIET|30 / 30 / 20 / 20|
|QUIET_FIB|QUIET|25 / 35 / 20 / 20|
|RISING_BASE|RISING|30 / 30 / 25 / 15|
|WYCKOFF_DRYUP|DRYUP|30 / 30 / 25 / 15|

Các bộ SMART_WATCH khi thực sự vượt nền chuyển profile BASE_BREAK với trọng số của chính bộ đó; giai đoạn chuẩn bị giữ profile riêng. Công thức cụ thể/giá trị/từng điểm có trong UI và JSON. Recipe nâng cao nằm cùng engine, không gán điểm mặc định đẹp cho điều kiện thiếu.

## Kiến trúc / file đã sửa

- `src/signal-events/types.ts`: schema EVENTS-1, state/stage, bản ghi điểm SIG-1.
- `quality.ts`: registry35 recipe, từng metric/công thức/weight, thiếu dữ liệu, deductions.
- `engine.ts`: dựng D/W/M một lần/mã, dùng cùng ruleMembershipAt/smartExecutionAt, phát hiện onset và pivot, điểm frozen, theo dõi mốc gốc, availability và provenance. Dùng lại mảng indicator causal qua prefixFeatures cho Composite thay vì computeFeatures12 lần.
- `cache.ts`: fingerprint đầy đủ OHLCV, nguồn, phase chốt, benchmark, phạm vi, rule settings và mode; không invalid vì đổi vốn/fee không thuộc phép chấm kỹ thuật. Không dùng cache cũ cho dữ liệu/phiên khác.
- `worker.ts`: một mã/request, cấu hình/benchmark gửi một lần, lỗi từng mã, kiểm tra loại dữ liệu thật/Demo.
- `SignalEventsPanel.tsx`, `signal-events.css`: tab, bộ lọc, sort trong nhóm so sánh, chi tiết điểm, progress/cancel/resume, IndexedDB checkpoint, ngành/watchlist, JSON, links đúng rule.
- `src/workspace/ScanWorkspace.tsx`: tab/hash mới và chuyển callback backtest; sửa thêm watchlist rỗng để thêm mã lần đầu được, vẫn cap20.
- `src/App.tsx`: CSS, launch Strategy Lab đúng rule/mã/khung, hiển thị version/CSV1.37.
- `src/strategy-lab/rules.ts`: createRuleContext nhận clock tùy chọn cho availability; các caller cũ giữ default, không đổi quy tắc hoặc version SMART-2.5. DESK-8/STRENGTH-1 không đổi vì score/ticket Scanner giữ nguyên.
- `tests/signal-events-v137.test.tsx`, `scripts/audit-signal-events.ts`: tests/audit/benchmark. package/lock/README cập nhật1.37.

Không ghi events tái dựng vào nhật ký quan sát thật và không sửa backtest fills. Worker chỉ chạy khi người dùng bấm tính, không thêm việc vào toàn bộ lượt Scanner hằng ngày. Cache hoàn tất dùng lại khi mở tab; dừng/đóng tab có thể mất tối đa vài mã chưa checkpoint, bấm tiếp tục tính phần thiếu. Cache ghi không thành công thì không hứa đã lưu bền; có xuất JSON. Phạm vi tối đa500, không âm thầm cắt danh sách.

## Kiểm tra và dữ liệu thực

- `npm test`: **397/397 pass**, gồm14 kiểm tra mới: registry, onset, score/date causal, không sửa điểm khi có dữ liệu sau, nến chưa đóng, Friday/holiday-short week, tháng ngắn, pivot3/3, feature prefix đúng recomputation, cache, shared rules, SSR và worker lỗi từng mã/mixedDemo.
- `npm run build`: TypeScript/Vite pass. Bundle chính khoảng877kB minified, vẫn có cảnh báo>500kB. Worker tách khỏi xử lý UI.
- BaselineZIP1.36 so13 lịch sử thật đã lưu: **0 thay đổi** stock score/strength, primary, decision, toàn bộ ticket/checklist từng playbook.
- Mẫu hiện có: 169 sự kiện, 80 tự động và89 nâng cao; 117 xác nhận, 27 chuẩn bị, 16 rủi ro, 9 bối cảnh. Tất cả169 ID duy nhất. Đây là13 lịch sử chọn trước và nhiều sự kiện tương quan, không phải169 cơ hội độc lập hoặc báo giá hôm nay.
- 13 pack trả về tổng336,548 bytes JSON, trung bình703ms/mã trong lượt đo có tải máy đồng thời.
- Stress **400 lượt** tính toàn bộ bảng, lặp13 lịch sử thật: **127.64s** trên máy audit. Không API, không đo network, không phải400 mã khác nhau hoặc đo trên Chrome/máy người dùng. Không suy ra chắc chắn thời gian máy bro. Có progress/cancel/checkpoint để quản lý tác vụ có thể mất vài phút.
- Chưa thực hiện kiểm tra trực quan/zoom/interaction trên Chrome thật trong môi trường này. SSR kiểm tra nội dung và source review responsive/cancel; không gọi đây là browser end-to-end QA.

## Thí nghiệm kết quả sau tín hiệu

Hai ngày cutoff định trước15/09 và30/09/2026, chỉ dùng prefix ở mỗi cutoff; xét trigger tự động trong10 phiên gần đó, giá open phiên sau xác nhận tới close phiên10, phí mua0.15%, bán0.15%, thuế0.1%, slippage0.1% mỗi chiều. Có79 dòng đủ horizon, nhiều dòng cùng mã/rule và có overlap. Không dùng SL, vốn chung hay settlement ở thí nghiệm này; đây là event study, không win rate giao dịch.

So trong cùng rule/khung; giữ một sự kiện mới nhất/mã, chỉ tách nhóm nếu≥4 mã khác nhau. Bốn mã vẫn quá ít để khẳng định hiệu quả; đây chỉ là kiểm tra phản biện sơ bộ.

| Rule/khung | Số mã | Nhóm điểm cao return10 ròng TB | Nhóm điểm thấp return10 ròng TB |
|---|---:|---:|---:|
|BASE_BB:D|4|1.00%|3.44%|
|BB_WATCH:D|4|-1.11%|3.44%|
|MA_FAST:D|4|-3.55%|5.76%|
|DG_D:D|4|-4.76%|-2.32%|
|BASE_ICHIMOKU:D|4|-1.26%|-5.75%|

Nhóm cao tốt hơn nhóm thấp ở1/5 nhóm có thể tách; các nhóm khác thiếu mẫu. **Chưa có bằng chứng chất lượng SIG-1 dự báo lợi suất tốt hơn.** Không nắn trọng số từ kết quả này. Thang này mô tả mức đáp ứng/độ rõ setup theo giả thuyết; không dùng để tự tăng vốn hoặc cấp quyền mua.

Giới hạn: cùng universe hiện tại đã xem trước, survivorship/selection bias, dữ liệu có thể điều chỉnh hồi tố, tín hiệu/cửa sổ chồng lấn, chưa có holdout chưa nhìn, chưa tái lập vintage dữ liệu nguồn. Cần nhật ký tiến tới và test ngoài mẫu nhiều mã/giai đoạn trước khi đánh giá giá trị xếp hạng. Không gọi nghiên cứu nước ngoài là xác nhận lợi thế của ngưỡng này ởVN.

## Chạy và kiểm tra trên máy bro

Node≥22.9, giải nén bản1.37; giữ.env.local cá nhân nếu có. Chạy:

```powershell
npm ci
npm run dev -- --port 8081
```

Mở http://localhost:8081, Ctrl+F5 sau thay code nếu cần, không xóa Site Data. Scan hoặc dùng snapshot có sẵn → Kích hoạt kỹ thuật → Tính tín hiệu từ giá đã tải → chọn0/3/5/10 phiên → chọn đúng tín hiệu → so các mã và mở khoản điểm. Cột điểm CP/trạng thái Scanner hiện tại là thông tin riêng; luôn kiểm tra ticket/giá/R:R/vốn trước giao dịch. Nền chuẩn bị không cần có điểm Sức mạnh CP cao.

Tái chạy audit: `npm run audit:signal-events -- /đường/dẫn/TPlus-Lab-v1.36.0.zip`; thêm `--stress400` để đo400 lượt lặp. Kiểm tra riêng `node --import tsx --test tests/signal-events-v137.test.tsx`. Raw kết quả và nguồn dữ liệu nằm trong docs/signal-events/actual-audit.json.
