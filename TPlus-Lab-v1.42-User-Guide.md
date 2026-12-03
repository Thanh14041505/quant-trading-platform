# T+ Lab / Finlens v1.42 — Sổ tay sử dụng theo công việc

Dành cho Thanh: scan sau phiên, chuẩn bị mã cho những phiên kế tiếp, theo dõi sức mạnh qua nhiều ngày và thử nghiệm chiến thuật. Đối chiếu trực tiếp package.json và code v1.42.0 ngày 27/10/2026. Hướng dẫn hành vi hiện có; không phải báo cáo xác nhận hiệu suất đầu tư.

## Tra cứu nhanh

1. [Bản đồ module và đầu ra](#1-bản-đồ-module-và-đầu-ra)
2. [Thiết lập và dữ liệu](#2-thiết-lập-và-dữ-liệu)
3. [T+ Scanner: 8 tab](#3-t-scanner-8-tab)
4. [Chi tiết mã và chart](#4-chi-tiết-mã-và-chart)
5. [Bàn giao dịch](#5-bàn-giao-dịch)
6. [Strategy Lab](#6-strategy-lab)
7. [Money Flow Intelligence](#7-money-flow-intelligence)
8. [T+ Market Map](#8-t-market-map)
9. [Backtest Lab và backtest diện rộng](#9-backtest-lab-và-backtest-diện-rộng)
10. [Fundamental & Hold](#10-fundamental--hold)
11. [Quản trị thoát EXIT-1](#11-quản-trị-thoát-exit-1)
12. [Lịch dùng và tình huống thực hành](#12-lịch-dùng-và-tình-huống-thực-hành)
13. [Giải nghĩa điểm số, chỉ tiêu và lỗi thường gặp](#13-giải-nghĩa-điểm-số-chỉ-tiêu-và-lỗi-thường-gặp)
14. [Sao lưu và vận hành local](#14-sao-lưu-và-vận-hành-local)

## 1. Bản đồ module và đầu ra

| Module | Input chính | Output | Câu hỏi nó giúp trả lời |
| --- | --- | --- | --- |
| Cài đặt & danh sách | Universe, độ sâu giá, họ chủ đạo, SMC, vốn/phí/ngưỡng | Bộ giả định dùng cho lần tính mới | Tôi đang yêu cầu app tìm loại cơ hội nào, trên dữ liệu nào? |
| T+ Scanner | OHLCV các mã, VNINDEX, settings | Trạng thái, sức mạnh, setup, ticket, kết luận phiên tới | Mã nào đạt điều kiện hiện tại; mã nào cần chờ điều gì? |
| Chi tiết mã | Một kết quả Scanner | Luận điểm, bằng chứng thuận/nghịch, chart, vùng giá và lý do chưa mua | Vì sao mã này được/không được chọn, mốc nào làm luận điểm đổi? |
| Bàn giao dịch | Các lượt scan đã ghi, giá cập nhật; một số công cụ cần nhập thêm | Cohort theo dõi, nhật ký, chuyển trạng thái, kiểm định hạng, mô phỏng vốn | Những lựa chọn của app có giữ được chất lượng qua thời gian không? |
| Strategy Lab | SmartId cụ thể, D/W, danh sách mã, kỳ và giả định thực thi | Lệnh/đường vốn của đúng rule, mổ xẻ, thử cách thoát | Bộ lọc tôi đang dùng đã hoạt động ra sao trong dữ liệu đang có? |
| Money Flow | OHLCV và kết quả tính từ Scanner; ngành đã lưu | Nhãn hành vi, bằng chứng và điều kiện xác nhận/phủ định | Giá–volume đang phù hợp với hành vi nào? |
| Market Map | Giá đã scan, VNINDEX, catalog ngành | Ma trận ngành/mã, RS/CMF/cung–cầu, tương quan | Sức mạnh đang tập trung ở đâu, mã nào đi cùng nhau? |
| Backtest Lab | Một family độc lập, mã, D/W/M, giả định lệnh | Lệnh, NAV, chi phí, drawdown và so sánh | Một kỹ thuật chung và cách thoát được định nghĩa đã cho kết quả gì? |
| Fundamental & Hold | Finfo, phân ngành, lịch sử định giá và OHLCV W/M | Định giá tương đối, chất lượng, kỹ thuật dài hơn, kịch bản | Doanh nghiệp có đáng nghiên cứu dài hơn, và kỹ thuật đang ở đâu? |

Luồng hằng ngày thuận tiện: **Scan → Kết luận/Market Health → danh sách phiên tới → Chi tiết mã → Theo dõi tự động**. Money Flow/Map hỗ trợ đọc luận điểm; các Lab dùng cho nghiên cứu có chủ đích.

## 2. Thiết lập và dữ liệu

### 2.1. Phiên giá, thời điểm tải và thời điểm xác nhận

Ba thời điểm khác nhau:

- **Phiên giá:** nến nguồn đang có tới ngày nào.
- **Thời điểm tải:** app nhận snapshot lúc nào. Nạp lại file cũ không biến nó thành dữ liệu mới.
- **Ngày xác nhận:** lúc quy tắc đủ bằng chứng; có thể trễ nhiều phiên so với ngày tạo đáy/đỉnh.

App dùng ngưỡng bảo thủ **16:00 giờ Việt Nam** ở các luồng xác nhận nến D. Đây là chính sách xử lý nến của app, không phải giờ đóng cửa sàn. Scan lúc15h vẫn dùng để quan sát, nhưng nhiều kết quả có thể là EARLY hoặc dùng nến chốt trước. Muốn lượt EOD nhất quán, tải lại sau16h và kiểm tra ngày nguồn. Chỉ đợi đến16h rồi mở snapshot tải15h không cập nhật timestamp gốc.

Mỗi module có cách xử lý nến đang hình thành riêng. Market Map có thể phản ánh snapshot D1 mới nhất; các tín hiệu xác nhận W/M, Strength, Money Flow và backtest có lọc nến đã chốt. Khi số liệu khác nhau, so phiên và điều kiện nến trước khi kết luận engine mâu thuẫn.

### 2.2. Danh sách và lịch sử

- **Universe:** các mã app thực sự phân tích. Có nút bổ sung danh sách rộng352 mã; số đang dùng phụ thuộc settings đã lưu của bạn.
- **400/800/1.000/2.000/3.000 nến:** độ sâu yêu cầu. Cửa sổ dài giúp chỉ báo tháng, nhưng mã mới niêm yết vẫn không đủ DG dài.
- Thiếu MA200/DG129 tháng → N/A có thể hoàn toàn đúng. Không dùng số ngày thay số tháng.
- GTGD20 xấp xỉ sử dụng close×volume; giá có thể đã điều chỉnh. Kiểm tra đơn vị ở từng màn hình.

Một khác biệt quan trọng: mặc định bộ lọc cơ bản có `minValue=500`, đơn vị triệu VNĐ, tức500 triệu/ngày; bộ **Ưu tiên theo dõi** yêu cầu ít nhất5 tỷ/ngày hoặc ngưỡng bạn cài nếu cao hơn. Vì thế có mã qua Scanner nhưng không vào Top theo dõi. Muốn lọc cơ bản5 tỷ, nhập5.000 ở ô đơn vị triệu; đây là thao tác cấu hình, không phải ngưỡng hiệu suất đã được chứng minh tối ưu.

### 2.3. Họ chiến thuật chủ đạo

Chọn tại Cài đặt → CHIẾN THUẬT. Có Ichimoku/DG, MA, BB, SMC, PK, Wyckoff/nền đáy, giá–volume/breakout.

- Tất cả chủ đạo: hành vi tổng hợp nền1.40/1.41.
- Chọn riêng: primary ưu tiên setup thuộc ít nhất một họ được chọn. Nhiều họ là OR, không phải bắt tất cả cùng đạt.
- Các họ khác vẫn được tính, hiện cảnh báo/tham khảo. Những điều kiện dữ liệu, thanh khoản, cấu trúc long, SL/TP, phí/R:R và chính sách countertrend vẫn áp dụng.
- Sức mạnh STRENGTH-1 không đổi theo sở thích. Điểm phù hợp cơ hội/primary/shortlist có thể đổi.
- Không có primary chủ đạo không có nghĩa cổ phiếu yếu tuyệt đối; có thể chưa có setup phù hợp cách giao dịch đã chọn.

Để nghiên cứu có thể so sánh, nên giữ một hồ sơ trong một đợt quan sát. Nếu đổi hồ sơ/ngưỡng, ghi nhận thay đổi; không gộp nguồn chọn như thể cùng một thí nghiệm.

### 2.4. SMC, Ichimoku, vốn và phí

- SMC swing chung mặc định6.5%; hạ ngưỡng thường làm swing nhạy hơn, không đảm bảo tốt hơn. Đây là mức đảo chiều để xác nhận swing, không là mục tiêu lợi nhuận6.5%.
- Quorum vẫn có bias W12%/M16% riêng; pivot ngắn3/3 là cơ chế khác.
- Ichimoku mặc định9/17/26, shift26; DG65/129 là midpoint high–low, không phải MA65/129.
- Vốn/rủi ro/tỷ trọng phục vụ sizing. Không tự đồng bộ số dư hay lệnh thực từ công ty chứng khoán.
- Mặc định code vốn100 triệu, risk1%, tối đa20%/mã; đó là giả định khởi tạo, không phải xác định vốn phù hợp với cá nhân bạn.
- Phí mua/bán0.15%/0.15%, thuế bán giả định0.1%, slippage0.1% mỗi chiều có thể chỉnh. Lab có thể giữ bản sao cấu hình khi mở/chạy, nên đọc thông số của kết quả, không chỉ form hiện tại.

## 3. T+ Scanner: 8 tab

### 3.1. Kết luận & phiên tới

**Input:** toàn bộ lượt phân tích, mức phủ, VNINDEX, Market Health, ticket và hồ sơ chủ đạo.

**Output:** kết luận cho phần vốn dự kiến mở mới, số BUY/PROBE và danh sách chờ giá/chờ trigger/nền chuẩn bị/chờ thị trường/countertrend đang tắt. Mỗi mã có điều kiện xác nhận và phủ định.

**Cách dùng:** chờ giá tải và phân tích hoàn tất; đọc số mã có dữ liệu, ngày và trạng thái EARLY/STALE; mở phần giải thích; chọn ít mã có điều kiện dễ kiểm tra trong các phiên kế.

**Bạn nhận được:** một kế hoạch quan sát cụ thể thay vì chỉ thấy0 BUY.

**Đọc đúng:** “Ưu tiên giữ tiền cho lệnh mới” không phải yêu cầu bán hết cổ phiếu/ETF đang nắm. Không có BUY có thể vì giá cao hơn cap, thiếu trigger, biên mỏng hoặc dữ liệu chưa đủ; không tự chứng minh toàn thị trường xấu. App không tính một tỷ lệ cash tối ưu.

### 3.2. Bảng Scanner

**Input:** các mã đã phân tích và bộ lọc đang bật.

**Output:** sức mạnh, action, setup, primary, GTGD20, giá, entry/SL/TP, cap và R:R.

Cách thao tác:

1. Bắt đầu Tất cả, xem số lượng và nguồn lỗi.
2. Sort GTGD20 để nhận biết quy mô giao dịch, hoặc sort Sức mạnh để so góc nhìn kỹ thuật chung.
3. Mở Có thể mua, Thăm dò, Chờ vùng mua; đây là ba hoàn cảnh khác nhau.
4. Sau đó mới chọn một bộ thông minh/nâng cao khớp câu hỏi của bạn.
5. Nếu kết quả biến mất, kiểm tra các điều kiện đang AND với nhau, query, khung và độ mới; không mặc định hết cơ hội.

| Trạng thái | Cách hiểu thực dụng |
| --- | --- |
| Có thể mua | Engine nhận diện setup, trigger và ticket đủ điều kiện tại giá snapshot; giá đặt thực tế vẫn cần kiểm tra |
| Thăm dò | Nhánh hỗ trợ hoặc countertrend có điều kiện riêng;50% ngân sách rủi ro, không mặc định50% vốn |
| Chờ vùng mua | Có kế hoạch nhưng cần giá về vùng; chạm giá vẫn phải xác nhận lại |
| Chờ breakout | Có nền/kế hoạch, chưa đủ phá nền/volume |
| Chờ xác nhận | Có setup nhưng bằng chứng/nến kích hoạt chưa đủ |
| Chờ setup | Chưa hình thành setup, khác với chỉ chờ giá |
| R:R/biên mỏng | Dư địa sau phí chưa đạt, cần đọc cản/entry; không ép dời target |
| Không mua đuổi | Kế hoạch đã chạy xa/vượt TP/cap theo quy tắc |
| Cần xem lại | Mở lý do cụ thể: dữ liệu, veto, thiếu plan hoặc countertrend đang tắt |

**Điểm quan trọng:** SMC Longs, Discount, BB nén, PK dương, nền MA9 là điều kiện/quan sát độc lập. Khớp chúng chưa bằng BUY của ticket tổng hợp.

### 3.3. Chủ đạo & hợp lưu

**Input:** SmartSnapshot D/W, trạng thái nâng cao và phân tích giá–volume đã có; không tải giá mới.

**Output:** số họ kích hoạt/chuẩn bị/rủi ro, các bằng chứng chi tiết, vai trò chủ đạo/tham khảo và mốc cần chờ.

Góc Hợp lưu: thử lọc setup chủ đạo; ≥2 họ kích hoạt; cả kích hoạt và cảnh báo; trigger mới≤3 phiên D. Đọc từng dòng thay vì chỉ đếm số nhãn. D/W cùng họ và các thành phần một rule phối hợp không được coi thành nhiều phiếu độc lập; các họ vẫn dùng chung OHLCV.

Góc Giá–volume: xem tăng/giảm×volume cao/thấp, sau đó chọn diễn giải theo bối cảnh. PV-1 dùng RVOL≥1.3/cạn≤0.8 so20 phiên trước, cùng biên nến/close/MA/mốc giá.

Ví dụ: tăng volume thấp trong xu hướng còn giữ và chưa vượt cản khác với breakout volume thấp; giảm volume thấp giữ hỗ trợ khác với thủng đáy ít giao dịch. Có thể cùng tồn tại bằng chứng thuận và nghịch. Chưa có nhãn không đổi thành đang bán ra. Tab này không tự cấp ticket hoặc xác suất thắng.

### 3.4. Kích hoạt kỹ thuật

**Input:** giá đã tải + các rule hiện tại; cần bấm tác vụ tính/cập nhật nếu chưa có báo cáo/cache đúng snapshot.

**Output:** sự kiện mới, ngày xác nhận, tuổi, giá sau xác nhận, hiệu lực hiện tại và SIG-1 với giải thích recipe từng rule.

Quy trình gọn: tuổi0/1/3 phiên → loại Xác nhận kỹ thuật → chọn một tín hiệu cụ thể → sort độ mạnh giữa các mã cùng tín hiệu/khung/stage → kiểm tra trạng thái còn hiệu lực và giá đã chạy bao xa → mở chi tiết/Test đúng rule.

Tuổi0 là phiên chốt cuối snapshot, không tự là ngày hiện tại. Phân biệt ngày đánh giá hiện hành, lần kích hoạt gần nhất và khởi đầu một episode điều kiện lặp. Ngày khớp backtest thường là phiên sau ngày xác nhận.

**Bạn nhận được:** “mới có gì đáng chú ý?” và so chất lượng của cùng một loại sự kiện.

**Đọc đúng:** SIG-1 khác Strength. Không so80 điểm PK với70 điểm BB rồi kết luận PK chắc thắng hơn. PREPARE/RISK/CONTEXT không đổi thành entry. Không phải mọi điều kiện nâng cao đều có backtest đúng nghĩa; dùng link có sẵn, không gắn nhầm sang một rule gần tên.

### 3.5. Market Health

**Input:** giá các mã trong scope, VNINDEX, ngành đã lưu; lịch sử scan cho phần thay đổi tín hiệu.

**Output:** % trên MA20/50/200 với mẫu số riêng; breakout mới; failed breakout đã đủ5 phiên; high/low mới20 phiên; ngành tham gia; số liệu thay đổi tín hiệu.

Đọc lần lượt: độ phủ/ngày → MA50 và thay đổi5 phiên cùng mẫu → breakout thất bại/đủ kỳ → high mới so low mới → ngành có nhiều mã tham gia.

**Bạn nhận được:** bối cảnh để hiểu vì sao có cơ hội riêng lẻ nhưng chưa nên mở rộng nghiên cứu/mức rủi ro mặc định theo kết luận app.

Đây là **độ rộng trong mẫu đang theo dõi**. Breakout thất bại chỉ tính với sự kiện đã đủ5 phiên sau, không lấy trường hợp chưa đủ kỳ làm thành công. Trường hợp có quá ít sự kiện không hỗ trợ kết luận mạnh. Thiếu ngành thì đồng bộ catalog ở Market Map/Hold.

### 3.6. Biến động mã

**Input:** giá hai phiên, hoặc worker tái dựng Scanner, hoặc các lượt đã quan sát thật.

**Output:** mã cải thiện/suy yếu/trái chiều, giá trị trước–sau và lý do đổi.

Ba nguồn nên chọn đúng:

- Giá & cấu trúc: xem nhanh những thay đổi đo trực tiếp được từ OHLCV.
- Quyết định Scanner tái dựng: bấm tính để chạy engine trên hai prefix. Chậm hơn và là hồi cứu theo quy tắc hiện tại.
- Nhật ký quan sát thật: so những gì app đã ghi ở các lượt trước; phụ thuộc việc bạn đã scan.

Xem cả tích cực và tiêu cực trên toàn scope; không chỉ Top10. Mã mất điều kiện vì lỗi nguồn khác mã mất hỗ trợ vì giá. Không còn Top theo dõi không tự là suy yếu. Tái dựng không được ghi đè thành quan sát thật trong quá khứ.

### 3.7. Giá & volume

**Input:** OHLCV đã tải; lookback1/3/5/10/20 phiên, ngưỡng tăng/giảm volume và giá, thanh khoản tối thiểu.

**Output:** danh sách phiên có vol cao/cạn, giá tăng/giảm mạnh, close gần đỉnh/đáy và giữ giá ít vol.

Mặc định lookback5, vol cao1.8×/cạn0.5×, giá±3%; đây là ngưỡng tìm sự kiện có thể chỉnh. Khác ngưỡng PV-1 ở tab Chủ đạo & hợp lưu. RVOL dùng20 nến trước, loại chính cây đang xét khỏi mẫu số.

Dùng khi muốn tìm “cây vol bất thường như ACB”: lọc volume cao, sort mới nhất hoặc GTGD20, chọn mã rồi xem chart/vị trí trong nền/cản. Có thể thêm vào watchlist trong phiên, tối đa20 mã.

**Bạn nhận được:** nguồn ý tưởng quan sát. Volume cao không tự là mua gom; giá tăng không tự là breakout hợp lệ. Một mã nhiều ngày/nhãn là nhiều sự kiện, không là nhiều cổ phiếu khác nhau.

### 3.8. Đỉnh / đáy mới

**Input:** nến D đã chốt, ZigZag theo SMC chung hoặc pivot3/3.

**Output:** giá cực trị, ngày tạo, ngày xác nhận, độ trễ, tuổi≤10 phiên và hiệu lực mốc.

Chọn swing lớn hoặc pivot ngắn, loại đáy/đỉnh, tuổi0/1/3/5/10, sort mới hoặc GTGD20. Nếu theo dõi đảo chiều, so giá hiện tại với giá lúc xác nhận; độ trễ có thể khiến giá đã xa đáy.

Đáy được xác nhận không đồng nghĩa đáy cuối cùng; xác nhận đỉnh không đồng nghĩa phải bán hết. Đỉnh/đáy chưa bị phá là quy tắc theo close; SL cứng có thể xử lý khác. Đây là công cụ nhận biết cấu trúc, không là bộ dự đoán cực trị.

## 4. Chi tiết mã và chart

**Input:** một Analysis của Scanner, OHLCV và cấu hình đã dùng.

**Output:** lý do trạng thái, nhiều playbook, primary, bằng chứng, vùng giá, Strength breakdown, chart, Wyckoff/SMC/PK và sức cản20/40 phiên.

### 4.1. Thứ tự đọc để đỡ quá tải

1. Action + primary + lý do chưa mua. Xác nhận họ chủ đạo của lượt tính.
2. Ngày giá, nguồn, nến đã chốt hay còn hình thành, có thiếu benchmark không.
3. Chart W rồi D để hiểu quy mô; bật từng nhóm layer cần thiết.
4. Entry/giá mua tối đa/SL/TP và cản nằm giữa.
5. Strength breakdown: mạnh ở RS, xu hướng hay một phần khác; có kéo dài/trừ điểm không.
6. Bằng chứng trái chiều, kế hoạch phiên tới và điều kiện phủ định.
7. Nếu cần kiểm nghiệm, dùng backtest đúng rule; không suy hiệu suất từ hình chart đẹp.

### 4.2. Ticket cần đọc những gì?

- Entry zone: vùng tham chiếu của setup.
- Max buy/cap: giới hạn giá theo chi phí/R:R/dư địa; không mặc định cả vùng entry đều còn mua được.
- SL: mốc vô hiệu của kế hoạch mua mới. Nếu đã có vị thế, phải đối chiếu SL gốc của lệnh thật.
- TP1/TP2: mục tiêu theo cấu trúc; TP2 có thể có điều kiện, không phải sẽ đạt.
- Cản1/2/3: mốc trung gian; không phải mốc nào cũng là TP.
- R:R: kiểm tra ròng tại giá hiện có, và tại mép vùng; giá đặt khác thì tỷ lệ đổi.
- Shares: sizing theo vốn/giới hạn và lô100, không phải số cổ phiếu bắt buộc mua.

Ví dụ giả định: entry20–21, cap20.4, close20.9. Giá nằm trong entry nhưng vượt cap; không đọc thành “được mua20.9”. Tên setup tốt hay Strength cao không bù phần thiếu này.

### 4.3. Chart và Wyckoff

Chọn D/W/M đúng câu hỏi. Nền ngắn giúp tìm trigger; cấu trúc trung hạn/lớn giúp hiểu range và cản. “Xem trọn vùng Wyckoff” hỗ trợ quan sát cấu trúc, không nâng chất lượng chứng cứ.

Bật lần lượt MA/BB, TK/KJ/DG, SMC, Wyckoff, PK. Đọc giá trị trên header theo nến đang rê chuột; giá trị hiện tại của line W/M khác đường lịch sử trên nến đang xem. Một số layer khung lớn có thể còn hình thành; đọc chú thích của layer.

Không có hộp Wyckoff có thể vì chưa đủ range theo quy tắc; vùng tham chiếu xám không biến thành tích lũy đã xác nhận. Nhãn Spring/SOS/SOW là sự kiện theo điều kiện và độ trễ tương ứng, không chứng minh có tổ chức điều khiển.

### 4.4. Sức cản giá–volume20/40 phiên

So hai cửa sổ, số đợt phản ứng độc lập, đợt đã đủ3 phiên hậu kiểm, RVOL và việc giá đã chấp nhận vượt vùng chưa. STRONG là mức bằng chứng phản ứng lịch sử của vùng, không là xác suất bị cản ở lần tới.

Không có test là chưa biết, không tự là cản yếu. Vượt rồi giữ có thể làm bằng chứng cản cũ hết hiệu lực. Ước lượng volume phân bổ trong vùng từ H–L không phải volume-at-price thật hoặc tồn kho của bên bán.

## 5. Bàn giao dịch

Mục này phục vụ theo dõi những lựa chọn của engine và nghiên cứu; app chưa kết nối lệnh/số dư công ty chứng khoán. Các tab nghiên cứu bổ sung nằm trong phần mở rộng.

### 5.1. Theo dõi tự động — tab nên dùng mỗi ngày

**Input:** các lượt scan đã lưu, nguồn FOCUS/BUY_NOW/PROBE và giá đã có.

**Output:** nhóm mã từng được chọn, lần đầu/lần gần nhất, sức mạnh hiện tại, median5/10/20 phiên đã ghi, độ phủ, RS/drawdown cùng cửa sổ.

Mặc định window10, hiển thị50, nguồn chọn gần60 phiên; có thể đổi window5/10/20, số hiển thị30/40/50, retention20/40/60/120. Các mã ngoài giới hạn bảng được giữ ở phần ngoài ưu tiên; không xóa nhật ký.

Cách dùng: chọn CLOSED khi muốn so nhất quán lượt chốt → đọc median cùng samples/coverage → đối chiếu Strength hiện tại và RS/khả năng giữ giá → mở mã nếu có thay đổi đáng kể.

Ví dụ EVF hôm trước được ưu tiên, hôm sau mất Top10: cohort giúp xem EVF vẫn mạnh qua10 phiên hay thật sự suy yếu. Mất Top10 do mã khác vượt lên khác với giá phá cấu trúc.

Median là trung vị các điểm đã ghi, không phải làm lại điểm hôm nay cho10 phiên cũ. Chưa có đủ ngày scan thì phải chờ; không tự lấp dữ liệu. Cohort có thể gộp các hồ sơ chủ đạo/ngưỡng khác nhau; dùng nguồn lựa chọn để theo dõi, không gọi là thí nghiệm tham số kiểm soát.

### 5.2. Nhật ký tín hiệu

**Input:** lượt quan sát thực, settings/version/phase lúc ghi, giá được tải ở các phiên về sau.

**Output:** quan sát và forward return/MFE/MAE sau5/10/20/40 phiên, giả định vào open phiên sau ngày ghi nhận và kết thúc theo kỳ đo.

Đây là cách kiểm tra engine tiến tới mà không cần bạn nhập giao dịch thật. Lọc cùng version, cấu hình, CLOSED và kỳ đủ dữ liệu. Quan sát đầu tiên cùng ngày/phase/cấu hình được giữ, không viết lại thành bản đẹp hơn sau khi biết kết quả.

Giả định đánh giá chuẩn không phải PnL của tài khoản hoặc lệnh theo SL/EXIT-1. Chưa đủ kỳ là đang chờ, không phải lãi/lỗ0. Xuất nhật ký JSON định kỳ; file nhật ký không thay thế file giá snapshot.

### 5.3. Kiểm định thứ hạng

Có phần dùng nhật ký quan sát và phần tái dựng lịch sử bằng Scanner. Tái dựng nhập10–20 mã đã tải, ngày bắt đầu/kết thúc, bước đánh giá và horizon; giới hạn20 mã×60 ngày/lượt.

**Output:** nhóm điểm/thứ hạng so lợi suất ròng, vượt VNINDEX, MAE, tỷ lệ không lãi sau phí và số cohort.

Dùng để kiểm tra “nhóm điểm cao có tốt hơn nhóm thấp?”. Xem nhiều ngày và số mẫu, không chỉ một hàng return. Universe hiện tại có selection/survivorship bias; các cohort chồng thời gian không độc lập. Kết quả không tự hiệu chỉnh score hay xác nhận nhóm≥80 sẽ thắng.

### 5.4. Theo dõi trong phiên và Cảnh báo

**Input:** watchlist1–20 mã và ticket đã có; có nút cập nhật snapshot, polling5 phút khi bật trong khung app cho phép.

**Output:** giá D1 mới nhất nguồn trả về, vị trí so vùng/cap/SL và cảnh báo khi điều kiện chuyển trạng thái.

Đây là danh sách nhỏ chủ động, khác cohort30–50 mã. Thêm các mã có mốc rõ rồi cập nhật; đọc ngày/giờ nguồn. Polling5 phút không biến nguồn D1 thành tick realtime; chạm vùng chưa đủ trigger mua.

Lượt cập nhật đầu làm mốc, cần snapshot sau mới phát hiện thay đổi; cảnh báo có chống trùng/hết hiệu lực. Đóng app không có push nền tự chạy. Đổi tab có giữ workspace nhưng Chrome freeze/discard, máy sleep hoặc mất mạng vẫn có thể ngắt công việc.

### 5.5. Vốn & rủi ro

**Input:** vốn và các kế hoạch nhập tay: mã, entry, SL, CP, ngành.

**Output:** rủi ro giả định và mức tập trung theo danh mục kế hoạch.

Có ích trước khi đặt nhiều lệnh: nhiều mã cùng ngành/cùng biến động không tự là đa dạng hóa. App chưa biết vị thế thật nếu không nhập; SL không đảm bảo khớp đúng mức. Bạn có thể bỏ qua phần nhập kế hoạch nếu chỉ muốn theo dõi engine, vì cohort/journal không cần nhập giao dịch.

### 5.6. Backtest danh mục dùng chung vốn

**Input:** giá đã tải, VNINDEX, một Smart rule D, vốn/risk/cap ngành/cap vị thế/correlation, sàn/ngành, settlement và EXIT-1.

**Output:** cash/tiền chờ, NAV, vị thế mở, lệnh, lý do không khớp và tổng phí.

Chạy sau khi hiểu rule ở Strategy Lab: cùng tiền phải cạnh tranh nên không thể mua mọi signal. Chọn BASE hoặc CONSERVATIVE; kịch bản thận trọng có slippage cao hơn và bỏ phiên một giá/khóa theo giả định. Không có giá đủ thì không tải thêm ở công cụ này.

Giá trị lớn nhất là giải thích tín hiệu nhiều nhưng lệnh ít do vốn, room ngành, tương quan, thanh khoản hoặc settlement. Đọc skipped trước khi kết luận rule không hoạt động. Nhãn ngành/sàn hiện tại chưa là membership lịch sử chính xác; partial có thể tạo nhiều lần bán nhưng EXIT-1 gộp win rate theo vị thế đóng hết.

### 5.7. Replay giá

**Input:** snapshot hiện có, ngày quá khứ, tối đa20 mã và settings hiện tại.

**Output:** Scanner/chart tại prefix tới ngày chọn, không hiện nến tương lai.

Dùng học đọc luận điểm: chọn một ngày, ghi nhận mình hiểu gì, tiến từng phiên rồi xem điều gì đổi. Không gán kết quả replay thành nhật ký quan sát thật. Giá điều chỉnh và universe hiện tại vẫn có bias, replay chưa tái tạo mọi vintage dữ liệu ngày xưa.

### 5.8. Lịch sự kiện, Cơ hội & điều kiện, Phiên tới

Lịch sự kiện hiện **nhập tay có URL nguồn và thời điểm công bố**, chưa có feed tự động được kiểm chứng. Lịch trống không có nghĩa không có sự kiện. Cần xuất/nhập JSON riêng nếu muốn sao lưu.

Cơ hội & điều kiện cho xem các playbook và phân loại phần còn thiếu; hữu ích nghiên cứu thêm. Với quy trình hằng ngày, lấy primary/hồ sơ chủ đạo và Kết luận & phiên tới ở Scanner làm điểm xuất phát để khỏi đọc hai bảng như cùng một thứ hạng. Tab Phiên tới ở Desk dẫn về Scanner.

## 6. Strategy Lab

**Dùng khi:** bạn chọn một bộ thông minh như MA_FAST, DG_W, BASE_MFI, QUIET_RANGE… và muốn kiểm tra đúng rule đó.

**Input:** SmartId, khung D/W (DG có đặc thù thực thi D), danh sách nhận từ bộ lọc hoặc toàn mã đã tính, thời gian, stop/fees/liquidity/settlement và EXIT-1.

**Output:** setup/trigger/lệnh thực hiện, vị thế mở, đường vốn/thống kê từng đoạn, từng lệnh, mổ xẻ và thí nghiệm cách thoát.

Quy trình:

1. Từ một bộ lọc cụ thể bấm Test đúng rule; kiểm tra mã/rule/khung nhận được.
2. Bắt đầu bằng một rule để hiểu cơ chế. Membership chuẩn bị không phải entry; nhiều bộ cần phá nền trong các phiên sau.
3. Với lịch sử chỉ vài tín hiệu, chọn Khảo sát toàn kỳ để thấy hết lệnh.
4. Chọn cách thoát trước khi chạy. PK-W có thể thử THESIS cùng W để quan sát khác biệt so ATR/kết hợp, luôn giữ SL.
5. Đọc số lệnh đóng/mở, chi phí, MFE/MAE và lý do thoát; sau đó mới đọc win rate.
6. Nếu muốn so các mã, giữ cùng rule, khung, thời gian và giả định thực thi.

Khảo sát toàn kỳ là hồi cứu, không phải ngoài mẫu. Chế độ development/test vẫn có để kiểm chứng tiếp; thiếu số lệnh không ngăn hiển thị nhưng phải ghi mẫu nhỏ. Không có PF khi không có tổng lỗ không có nghĩa PF vô hạn đáng tin.

**Mổ xẻ chiến thuật:** xem pipeline setup→trigger→eligible→queued→filled. Stop rồi bật lại chỉ gợi ý thử entry/stop; MFE cao nhưng thực lãi thấp gợi ý thử exit; tốt trước phí/kém sau phí gợi ý lợi thế mỏng. Các chẩn đoán không tự ra kết luận thay stop/trigger.

**Ablation MA retest:** MA thuần, +CMF, +RS, +CMF+RS giữ cách thực thi; phần chọn biến thể ở development, khóa một lựa chọn trước khi mở holdout. Công cụ khóa không làm một đoạn bạn đã xem ở nơi khác trở thành dữ liệu chưa dùng.

**Phân biệt:** rule Strategy Lab có thể kích hoạt nhưng ticket Scanner chưa cho mua vì Scanner còn chọn primary, vùng/cản/chi phí/R:R. Backtest không là cách vượt veto của Scanner hoặc dự báo win rate cho lần tới.

## 7. Money Flow Intelligence

**Input:** OHLCV và kết quả tính từ Scanner; catalog ngành đã lưu cho phần peers; danh sách cá nhân tùy chọn.

**Output:** leading, leader nghỉ, dấu hiệu hấp thụ/tích lũy, test cung, breakout, rũ bỏ chờ xác nhận, suy yếu/phân phối và rủi ro; nhãn có thể chồng nhau.

Khung có D20/ngắn, D60/trung, D120/lớn, W20 tuần đã đóng. Đây là cửa sổ đọc hành vi, không là cam kết sẽ tăng trong số phiên tương ứng.

Cách dùng:

1. Tìm một mã từ Scanner hoặc lọc ngành/watchlist nhỏ.
2. Bắt đầu D60 để nhìn cấu trúc, đối chiếu D20 để xem diễn biến gần; W20 cho bối cảnh dài hơn.
3. Đọc bằng chứng ủng hộ và trái chiều/thiếu dữ liệu.
4. Đọc cải thiện/suy yếu và mốc xác nhận/phủ định.
5. Chuyển về chi tiết/ticket khi có kế hoạch tham gia; nhãn hấp thụ không tự tạo entry.

Dữ liệu trực tiếp hiện có OHLCV, một số snapshot có tổng khớp lệnh/thỏa thuận. Khối ngoại chưa có nguồn tích hợp đã kiểm chứng, tự doanh chưa khả dụng, không có phân loại tổ chức/cá nhân. Không suy “CMF dương là tiền tổ chức” hoặc “volume thấp là gom”. Thỏa thuận tổng không phải tiền mua ròng.

**Thí nghiệm tín hiệu Money Flow:** chọn nhãn để xem forward return/MFE/MAE ở5/10/20/40 phiên và đối chứng theo mô hình đang có. Đây là event study, khác backtest vào/ra có SL/EXIT-1. Một phần lợi suất sau sự kiện chưa trả lời cách quản trị một lệnh thực.

## 8. T+ Market Map

**Input:** giá đã scan, VNINDEX và catalog phân ngành VNDirect. Đồng bộ phân ngành nếu chưa có; không cần tải toàn bộ fundamental để xem map.

**Output:** ba tab ngành, mã và tương quan; dùng worker, có zoom/pan/nhãn/tìm kiếm và audit JSON.

### 8.1. Quy trình ngành → mã

Chọn cấp ngành nhất quán, ví dụ cấp3 → chọn cửa sổ20/60/120 phiên → đọc ngành có đủ mẫu → bấm ngành để xem mã → tìm primary/ticket ở Scanner. Có thể dùng bộ lọc nền kỹ thuật để thu hẹp quan sát.

Ngành là cohort các mã trong universe đang xem, chỉ số bình quân đều tái cân bằng, không phải chỉ số ngành toàn thị trường/vốn hóa chính thức. Cần đủ số thành viên tối thiểu và≥70% phủ nhóm. Catalog hiện tại chưa là danh mục thành viên lịch sử.

### 8.2. Ba ma trận và cách đọc

| Góc nhìn | Trục X | Trục Y | Cách dùng |
| --- | --- | --- | --- |
| CMF × RS | CMF20 | RS so VNINDEX | Phải/trên: flow proxy dương và vượt index; vẫn phải xem giá có giãn không |
| RS × đà RS5 | RS | RS hôm nay−RS5 phiên trước | Phải/trên: mạnh và cải thiện; phải/dưới: vẫn mạnh nhưng đà tương đối chậm lại |
| Cầu–cung × giá/MA20 | 0.6CMF20+0.4 volume có dấu theo thay đổi close, chuẩn hóa | (close−SMA20)/mean(TR14) | Phải/trên: giá/cầu thuận; phải/dưới: ứng viên gom?; trái/trên: kéo/test?; trái/dưới: yếu giá/cầu |

RSn = [(C/C_n)/(VNINDEX/VNINDEX_n)−1]×100. Ví dụ stock tăng5%, index tăng3%, RS≈1.94%; không phải score hoặc xác suất.

Tên Leading trong ma trận cung–cầu không tự có nghĩa vượt VNINDEX. Ma trận đó dùng hai tọa độ khác. Dấu hỏi ở gom/test rất có ý nghĩa: chỉ là giả thuyết OHLCV, không định danh tổ chức.

Đuôi5 phiên được tính từ lịch sử thực có theo cohort hiện tại, không phải hoạt ảnh forecast. Mũi tên có thể cải thiện trong vùng vẫn yếu; vị trí và hướng là hai thông tin khác nhau. Đổi khung quan sát là đổi phép so, không phải mã tự nhiên mạnh lên.

### 8.3. Tương quan lợi suất

Chọn danh sách nhỏ (tối đa30 mã để xem ma trận), số phiên và ngưỡng. Xem các cặp Pearson cao và nhóm mọi cặp đạt ngưỡng, không chỉ một chuỗi liên kết lỏng.

Có ích phát hiện nhiều mã trong shortlist đang đi giống nhau. Tương quan quá khứ không cố định, không là quan hệ nhân quả và không tự đảm bảo đa dạng hóa trong cú giảm mạnh. Thiếu phiên chung không được điền giá giả.

## 9. Backtest Lab và backtest diện rộng

### 9.1. Backtest Lab một mã

**Dùng khi:** bạn muốn thử family độc lập MA, Ichimoku, BB, RSI/MACD/MFI/CMF, Wyckoff, SMC hoặc Confluence trên D/W/M.

**Input:** mã/nguồn thật hoặc Demo, family, khung tín hiệu, ngày, vốn/risk/stop/chi phí/settlement và EXIT-1.

**Output:** lệnh, đường vốn/benchmark, drawdown, lợi suất tháng, thống kê, vị thế chưa đóng và giả định thực thi; có CSV/JSON.

Khác Strategy Lab: đây là family chung; “MA” ở đây không tự là mọi biến thể MA_FAST/MA_SLOW, hoặc bất kỳ ticket của Scanner. Đọc Rule đã chạy trong kết quả.

Đọc kết quả theo thứ tự: nguồn và phạm vi → số entry/lệnh đóng/mở → đường vốn/exposure → drawdown/lệnh xấu → return sau phí → cách thoát/MFE/MAE → win rate/PF. Có0 lệnh đóng nhưng còn vị thế không có nghĩa0 lợi nhuận; return NAV có unrealized, win rate chỉ lệnh đóng.

Khi so nhiều family, giữ cửa sổ và giả định như nhau. Không chọn quán quân cùng tập test rồi coi là holdout chưa sử dụng.

### 9.2. Backtest diện rộng

**Input:** danh sách nhiều mã, cấu hình từ Backtest Lab, một/all family.

**Output:** bảng thống kê từng tài khoản giả lập riêng, lỗi từng mã, train/test/toàn kỳ, sort và checkpoint để tiếp tục.

Dùng khi đã có câu hỏi cụ thể về family; bắt đầu phạm vi nhỏ để đọc lỗi/lịch sử/chi phí, rồi mở rộng. Dùng dừng/tiếp tục cùng tham số và giữ bản xuất JSON. Click một mã để chạy lại chi tiết; giá tải lại có thể khác snapshot bảng cũ.

Nhiều mã riêng cùng vốn100 triệu không có nghĩa bạn có đủ tiền mua tất cả bằng100 triệu. Muốn đánh giá chung vốn, chuyển Backtest danh mục. GTGD20 lọc từ snapshot hiện tại không đại diện toàn lịch sử. Mã0 lệnh return0 có thể đứng đầu khi mã khác lỗ; nhìn số lệnh trước.

## 10. Fundamental & Hold

Mục tiêu nghiên cứu doanh nghiệp và bối cảnh2–10 tháng hoặc dài hơn. Kết hợp định giá tương đối, độ phủ và W/M; chưa có backtest fundamental point-in-time hợp lệ.

### 10.1. Định giá doanh nghiệp

**Input:** mã, dữ liệu Finfo/peers đã đồng bộ, lịch sử3/5 năm và giá cùng cơ sở.

**Output:** P/E, P/B, EPS, BVPS, ROE, ROA; so lịch sử/peers; kiểm tra tính nhất quán; dải kịch bản multiple; thông tin doanh nghiệp nếu nguồn có.

Đọc doanh nghiệp làm gì → chất lượng/sự mới của dữ liệu → EPS/BVPS và multiple có dùng được không → cùng nhóm ngành nào → thấp so với lịch sử hay peers → giá và kỹ thuật W/M.

P/E thấp có thể do lợi nhuận chu kỳ cao; P/B thấp chưa tự là rẻ. App khóa một số phép tự tính nếu giá/multiple/mẫu số lệch cơ sở hoặc không đủ dữ liệu. Median multiple từng doanh nghiệp dương không phải P/E ngành tổng vốn hóa/tổng lợi nhuận. Dải P25/median/P75 là kịch bản theo mẫu, không là khoảng tin cậy hay giá chắc chắn sẽ tới.

### 10.2. Hold Scanner

**Input:** danh sách Hold, data cơ bản, giá W/M và ngành.

**Output:** nhóm định giá thấp+tích lũy, chất lượng+xu hướng, theo dõi tích lũy, sector leader, giá hợp lý/cao, valuation chưa xác nhận/thiếu dữ liệu, cùng score/coverage.

Dùng shortlist doanh nghiệp để nghiên cứu, sau đó mở chi tiết. Điểm Hold khác Strength T+ vì câu hỏi và dữ liệu khác. Không nâng một mã thiếu BCTC thành rẻ chỉ vì chart mạnh; không loại doanh nghiệp dài hạn chỉ vì T+ chưa có entry.

### 10.3. Định giá + điểm vào

**Input:** định giá có tham chiếu và điều kiện timing; giá/ticket được kiểm tra thêm khi mở mã.

**Output:** nơi valuation/timing đồng thuận, những điều còn thiếu, ticket nếu đủ.

“Đồng thuận” chưa cấp quyền mua: xem dữ liệu cùng cơ sở, nến/trigger, entry/cap/SL và phí. Ngân hàng/chứng khoán/bảo hiểm ưu tiên cách so PB theo logic module; ngành khác còn xét PE/PB và chất lượng. Nhãn rẻ không là lý do tự bình quân xuống.

### 10.4. Sector Intelligence

**Input:** danh sách Hold, catalog ngành cấp chọn hoặc nhóm tự tạo, data cơ bản/giá.

**Output:** độ rộng, định giá, rank kỹ thuật W/M và lịch sử rank đã lưu.

Dùng cùng một cấp/nguyên tắc nhóm; mở ngành để kiểm tra bao nhiêu mã đủ mẫu. Rank lịch sử đã quan sát cần lưu snapshot, không tự có mọi ngày cũ. Phân biệt ngành mạnh nhờ nhiều thành viên với một mã kéo nhóm, và so cùng độ phủ.

### 10.5. Hold Backtest

**Input:** giá mã+VNINDEX, family W/M, phí/risk/SL, kỳ hạn tháng hoặc EXIT-1.

**Output:** NAV, benchmark chỉ số, lệnh/leg, vị thế mở, chi phí và thử cách thoát.

Mặc định giao diện mới dùng THESIS không ép kỳ hạn; nếu chọn áp dụng time cap thì3/6/12/24 tháng mới có hiệu lực. Kiểm tra báo cáo thực chạy, không đọc số6 tháng trên form như luôn là ngày phải bán.

Đây là backtest kỹ thuật. Fundamental backtest đang khóa do chưa xác minh lịch sử công bố/version BCTC; không đưa EPS hiện tại vào năm trước. Không dùng số liệu Hold backtest để xác nhận một chiến thuật chọn cổ phiếu rẻ theo BCTC.

### 10.6. Dữ liệu & phương pháp

Đọc nguồn/ngày/coverage và lỗi từng mã khi kết quả bất thường. Đồng bộ chỉ những danh sách cần nghiên cứu để tiết kiệm API. Dữ liệu cũ/không nhất quán cần xử lý theo nguồn, không diễn giải N/A thành một doanh nghiệp xấu.

## 11. Quản trị thoát EXIT-1

Dùng chung ngôn ngữ ở các simulator giao dịch. Không thay TP1/TP2 của Scanner trực tiếp chỉ vì bạn đổi thí nghiệm backtest.

| Lựa chọn | Khi muốn kiểm tra | Đánh đổi cần quan sát |
| --- | --- | --- |
| THESIS | Giữ tới khi luận điểm/rule ngược đổi; PK cùng oscillator/khung | Có thể chờ lâu, trả lại lãi, ít lệnh đóng |
| ATR | Bảo vệ động theo biến động | Có thể bị quét trong rung lắc hoặc trả lại lãi khi rộng |
| STRUCTURE | Mất low của10 nến trước trên khung thoát | Có thể thoát trước khi xu hướng kết thúc |
| HYBRID | Điều kiện đầu tiên giữa luận điểm/ATR/cấu trúc và cản đã bật | Nhiều nhánh thoát, có thể thoát sớm hơn THESIS |
| Partial | Chốt một phần ở sốR rồi giữ phần còn lại | Có lãi chốt trước nhưng phần runner có thể làm tổng vị thế lỗ |

ATR mặc định22×3, Wilder; high được giới hạn trong cửa sổ và kể từ entry, không lấy đỉnh trước mua làm lãi đã kiếm được. Stop chỉ tăng; tính sau close, hiệu lực phiên sau. Structure không gồm low nến đang xét trong mốc so. SL gốc luôn được bảo vệ theo khả năng bán/giả định của simulator.

THESIS Ichimoku/DG không tự bán vì chỉ chạm DG W/M. Nếu bật xét cản mạnh thì cần phản ứng trưởng thành RES-1 và bị từ chối hiện tại. Mất Kijun dùng hai nến sau khi đã giữ/lấy lại đường; không veto một entry chỉ vì Kijun đã mất trước mua.

R=entry khớp−SL gốc, trước phí. Ví dụ giả định100/SL90,2R=120. Bán một phần cần đủ lô bán và lô giữ; không tự nâng SL về hòa vốn. Với EXIT-1, win rate tính theo vị thế đã đóng hết, các leg vẫn xem riêng. MFE là biên tốt nhất khi giữ, không đảm bảo có thể bán ở đỉnh đó.

**Thí nghiệm giữ cùng entry:** sáu phương án định trước, tối đa30 trigger gần nhất, cùng entry/SL/CP/phí; mỗi trigger là tài khoản độc lập. Hữu ích với vài tín hiệu để đọc từng trường hợp. Không cộng chúng thành danh mục, không chọn biến thể thắng nhất rồi gọi là kiểm chứng. Còn runner chưa tính phí bán phần mở; mark-to-close khác lãi đã chốt.

## 12. Lịch dùng và tình huống thực hành

Các số mã/thời lượng dưới đây là gợi ý tổ chức công việc, không phải ngưỡng giao dịch đã được kiểm định.

### 12.1. Sau phiên, khoảng20–30 phút

1. Tải lượt EOD sau16h theo quy tắc app, kiểm tra phiên/nguồn; chờ phân tích hoàn tất.
2. Kết luận & phiên tới: hôm nay app thiếu cơ hội vì đâu?
3. Market Health: đủ mẫu chưa, mạnh bên trong hay chỉ vài mã kéo?
4. Theo dõi tự động: xem lại những mã từng chọn; không bỏ chỉ vì mất Top10.
5. Kích hoạt kỹ thuật: tìm trigger mới0–3 phiên, chọn đúng rule để so.
6. Chọn khoảng3–5 mã cần đọc sâu; xem chi tiết, bằng chứng trái chiều, cap và mốc hủy.
7. Thêm các mã có điều kiện rõ vào watchlist nhỏ cho phiên sau; kiểm tra nhật ký đã lưu.

Không cần chạy tất cả Lab mỗi chiều. Ngày không có BUY vẫn có sản phẩm hữu ích: danh sách chờ và điều kiện khiến nó trở thành cơ hội hoặc bị hủy.

### 12.2. Trong phiên, vài phút mỗi lần có chủ đích

Mở watchlist nhỏ, cập nhật snapshot; đối chiếu ngày/giờ nguồn và vùng đã ghi. Nếu giá tới mốc, đọc lại điều kiện trigger/ticket và khả năng bán, không thay kế hoạch chỉ vì một màu xanh. Tín hiệu W/M cần nến đóng không được coi là xác nhận giữa kỳ.

### 12.3. Cuối tuần

- Xem Market Map và Sector Intelligence để kiểm tra bối cảnh theo cùng kỳ.
- Chọn một câu hỏi nghiên cứu: ví dụ THESIS-W so ATR-W của một rule PK, hoặc MA thuần so MA+CMF.
- Giữ dữ liệu/chi phí/universe cố định; đọc từng lệnh, cả lệnh xấu và vị thế mở.
- Ghi cấu hình và kết luận dưới dạng giả thuyết, sau đó quan sát tiến tới.
- Sao lưu snapshot/journal/các báo cáo quan trọng.

### 12.4. Bốn tình huống

**Không có mã mua:** kiểm tra EARLY/dữ liệu → đọc phân bố lý do → danh sách phiên tới/chuẩn bị → ghi mốc cần chờ. Không bật countertrend/hạ R:R chỉ để xuất hiện BUY.

**EVF rời Top10 nhưng vẫn giữ giá:** cohort median/samples và RS → Biến động mã → cấu trúc/SL riêng. Mất vị trí tương đối khác với luận điểm bị phủ định.

**Nền đáy volume cạn kéo dài:** bộ QUIET/Wyckoff/Fib → Money Flow đọc trái chiều thiếu cầu → chi tiết xem range/SL → chờ đúng trigger của rule → Strategy Lab để thử. Chưa breakout không gọi là ticket mua.

**PK tuần nhưng muốn giữ sóng:** đọc ngày xác nhận thật và giá đã chạy → đúng rule trong Strategy Lab/Backtest → THESIS-W và giữ SL → so cùng entry với ATR/kết hợp/partial → đọc lệnh còn mở và drawdown. Không lấy đường giá tăng sau đó để khẳng định có thể biết trước toàn sóng.

## 13. Giải nghĩa điểm số, chỉ tiêu và lỗi thường gặp

### 13.1. Năm thứ không được đọc như một

| Thước đo | Trả lời | Không suy ra |
| --- | --- | --- |
| Strength STRENGTH-1 | Mạnh theo kỹ thuật/RS/giữ giá/flow/thanh khoản tới mức nào? | Điểm80=80% thắng hoặc được mua |
| SIG-1 | Một sự kiện có chất lượng theo recipe của chính rule thế nào? | So điểm trực tiếp khác rule/khung |
| Checklist setup | Có bao nhiêu điều kiện có trọng số của setup đã đạt? | 100 checklist=100 sức mạnh hay chắc tăng |
| Điểm phù hợp cơ hội | Mã phù hợp shortlist/hồ sơ ưu tiên hiện tại tới đâu? | Tính chất bất biến của cổ phiếu |
| Action/ticket | Kế hoạch hiện có đủ điều kiện thực thi tại giá snapshot không? | Đảm bảo giá đặt/giá thoát hoặc lợi nhuận |

Strength: RS30, xu hướng25, giá–volume20, giữ giá15, thanh khoản10, có trừ điểm/trần vì kéo dài/cung và thiếu dữ liệu. Nhãn70/85 là thang kỹ thuật, chưa là xác suất.

Focus khi chọn họ riêng: chủ đạo40 + tham khảo10 + Strength20 + thực thi20 + CMF5 + RS5. Tất cả chủ đạo giữ công thức Focus cũ. Các phần còn tương quan; điểm là thứ tự ưu tiên có giải thích, không là tổng bằng chứng thống kê độc lập.

Lưu ý về RVOL: Activity/PV-1/Money Flow dùng20 nến trước, loại nến đang xét khỏi mẫu số; volumeRatio trong Scanner và RVOL Map dùng trung bình20 nến có nến đang xét theo implementation hiện tại. Vì vậy cùng một ngày có thể khác giá trị. So sánh trong cùng module/công thức và ngày dữ liệu; đây là điểm cần lưu ý của bản1.42, không tự coi chênh lệch là dòng tiền vừa thay đổi.

### 13.2. Chỉ tiêu backtest

- **Win rate:** lệnh/vị thế đóng có lãi sau phí theo cách tính của simulator; đọc số mẫu và phần đang mở.
- **PF:** tổng lãi/tổng lỗ; N/A khi không có mẫu số thích hợp, không tự là hoàn hảo.
- **Expectancy:** PnL trung bình mỗi lệnh; còn phụ thuộc sizing/vốn, không chỉ chất lượng entry.
- **MFE/MAE:** giá từng đi thuận/ngược khi giữ; không là mức chắc khớp được.
- **Max drawdown:** sụt giảm từ đỉnh NAV theo mark; khác với khoảng SL của một lệnh.
- **Exposure:** thời gian có vị thế. Return thấp nhưng exposure rất thấp cần đọc khác với luôn giữ cổ phiếu.
- **Wilson:** cận thống kê theo giả định đơn giản; mẫu phụ thuộc, chọn nhiều chiến thuật và ít lệnh làm diễn giải hạn chế.
- **Benchmark:** đọc là mã mua–giữ hay VNINDEX, cùng phí/đã thanh lý chưa; các module không luôn dùng một benchmark giống nhau.

### 13.3. Các lỗi dễ mắc

1. Chỉ mở Có thể mua và bỏ mọi nhóm chuẩn bị.
2. Chồng quá nhiều bộ lọc AND rồi kết luận không có cơ hội.
3. Sort điểm mạnh tín hiệu chéo nhiều rule.
4. Bỏ mốc ngày xác nhận vì chỉ nhìn điểm pivot.
5. Nhầm thăm dò50% risk thành50% vốn.
6. Mua đuổi cổ phiếu mạnh nhưng đã vượt cap.
7. Đọc nhãn tích lũy/gom như dữ liệu định danh tổ chức.
8. Tính mọi nhãn/khung là bằng chứng độc lập.
9. Gộp các lượt khác hồ sơ/ngưỡng thành thí nghiệm đồng nhất.
10. Xem0 lệnh đóng như0 PnL dù còn vị thế.
11. Lấy return của từng mã riêng cộng thành tài khoản dùng chung vốn.
12. Đổi nhiều tham số cùng lúc, rồi không biết phần nào làm kết quả đổi.
13. Tìm biến thể thắng nhất trên cùng lịch sử rồi xem là đã kiểm chứng ngoài mẫu.
14. Đọc định giá thấp như được phép bỏ qua SL/luận điểm.
15. Nghĩ cache/khôi phục snapshot là cập nhật giá mới hoặc xóa cache là luôn chữa đúng lỗi.

## 14. Sao lưu và vận hành local

Chạy đúng origin đang dùng:

```powershell
npm ci
npm run dev -- --port 8081
```

Mở `http://localhost:8081`. Giữ cùng host/port/profile Chrome để đọc lại settings và dữ liệu trình duyệt; `localhost`, `127.0.0.1`, port khác hoặc trình duyệt khác có thể là vùng lưu khác.

Phân biệt các bản sao:

| Bản sao | Giữ gì | Dùng khi |
| --- | --- | --- |
| Snapshot giá JSON | OHLCV, nguồn/ngày và thông tin lượt lưu | Khôi phục bộ giá đã dùng, nghiên cứu cùng dữ liệu |
| Nhật ký tín hiệu JSON | Quan sát trước đây, settings/version/phase | Giữ lịch sử chọn mã và đánh giá tiến tới |
| Báo cáo Lab/Study JSON | Cấu hình và kết quả thí nghiệm, một số báo cáo kèm snapshot | Tái xem giả định và đối chiếu kết quả |
| Lịch sự kiện JSON | Thông báo bạn nhập, URL và thời điểm | Khôi phục lịch thủ công |

Bản sao giá không thay nhật ký; nhật ký không chứa đầy đủ giá lịch sử. Xóa dữ liệu trình duyệt có thể xóa các bản lưu này. Nên xuất trước khi dọn dữ liệu, đổi máy hoặc đổi origin.

Với lỗi một số mã: đọc lỗi nguồn/thiếu nến; không có kết quả thay thế không có nghĩa cổ phiếu yếu. Với tiến độ đứng: phân biệt tải giá, phân tích, worker tự chọn dừng, Chrome freeze và snapshot cũ. Các workspace chính được giữ khi đổi module, nhưng không đảm bảo tính toán tiếp khi hệ điều hành ngủ hoặc Chrome discard tab. Không dùng refresh như bước đầu tiên nếu tác vụ nghiên cứu chưa xuất/checkpoint.

## Phạm vi kiểm tra tài liệu

Đã đối chiếu package.json1.42.0 và code UI/engine cho Scanner, views/ticket/Strength, cohort/journal, Market Health, Map, Money Flow, Strategy/Backtest/EXIT-1, Hold và công cụ Desk. Đây là hướng dẫn từ code; không tuyên bố đã kiểm tra click trực tiếp trên Chrome của Thanh. Tên/khả dụng có thể khác nếu bạn đang chạy bản cũ hoặc chưa tải dữ liệu cho module tương ứng.
