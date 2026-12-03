# T+ Lab v1.60.0 — Nghiên cứu đánh biên và dòng tiền tổ chức

Giải nén, vào thư mục có package.json. Chạy npm ci rồi npm run dev -- --port 8081. Dùng lại địa chỉ cũ để đọc snapshot đã lưu. npm test và npm run build kiểm tra bản phát hành.

## Thử ngay với giá đã có

1. Quét giá hoặc nạp snapshot docs/examples/vsa-baf-2023.json qua “Nạp bản sao”. Trong T+ Scanner mở **Hộp giá, kênh xu hướng, mẫu hình & động lượng sớm**. Chọn D, W hoặc M và quy mô ngắn / trung / dài. Các lựa chọn tín hiệu phản ánh những gì engine tìm thấy trong tập hiện tại. Bộ lọc thứ hai kết hợp AND. Chọn mã để xem hai biên, số liệu và chart. Cũng mở được bảng này trong Money Flow, Market Map và chi tiết mã.
2. Tìm mã đánh biên: chọn “Wyckoff · Sát đáy” hoặc “Darvas · Sát đáy”. Ví dụ hộp 20.000–24.000 đ có vùng theo dõi 20.000–20.600 đ. Vị trí = (giá đóng − đáy)/(đỉnh − đáy). Dưới 0 là đã thủng. Có lựa chọn thứ hai tính theo phần trăm so với giá đáy cho người muốn so (close/đáy − 1) ≤15%. “Retest đáy từ dưới” đánh dấu phiên sau lần đóng dưới đáy có high chạm biên cũ nhưng close vẫn ở dưới. “Lấy lại đáy” khi low xuyên biên nhưng đóng trong hộp, hoặc sau phiên đóng dưới đáy nay đóng lại trong hộp. Theo dõi động lượng hoặc nến đảo chiều đi kèm. Vượt giá đóng biên trên chưa tự cho phép mua đuổi.
3. Trong chart chính của mã/Replay có lớp **Hộp Darvas**, **Kênh song song**, **Mẫu hình giá** và lớp Wyckoff cũ. Có thể đổi D/W/M. Chọn quy mô Wyckoff cũng đổi quy mô Darvas. Một mã tạo vai đầu vai ngày và cốc tuần cần hai lần đọc độc lập.
4. Fundamental & Hold → Hold Scanner → Góc nhìn kỹ thuật → Darvas W/M · 15% dưới hộp. Chi tiết checklist giải thích tình trạng Wyckoff, giá Darvas nếu có và ngày của khung. Trong phần kỹ thuật Hold chọn overlay Wyckoff để xem tham chiếu các biên. Điểm F cơ bản và ticket T+ không cộng tự động vì có hộp.

**Ví dụ có thể tái lập.** Nạp snapshot BAF trong ZIP. Ở quy mô trung, nến D ngày 10/04/2023 cho Darvas 11.529–12.647 đ và ba đáy đang tạo. Nến W chốt 07/04 chưa có hộp Darvas. Nến M chốt 31/03 cho Darvas 8.676–22.764 đ. Các ngày khác nhau do dùng nến hoàn tất của từng khung.

## Kiểm kê theo yêu cầu

| Hạng mục | v1.59 đã có | v1.60 bổ sung / giới hạn |
|---|---|---|
| Tích lũy trong hỗ trợ OB/FVG | chartZones dựng OB/FVG tăng/giảm, biết thời điểm xác nhận và loại vùng mất hiệu lực | Dùng lại vùng tăng còn hiệu lực. Vùng phải đã biết ở đầu chuỗi, ít nhất 3/5 close trong vùng, close cuối trong vùng, toàn biên 5 nến ≤8% close. Bộ lọc chỉ trong số vùng còn được engine trả về. |
| Hộp và đánh biên | Trading range Wyckoff có swing, kiểm thử biên, chọn scale trên chart | Tái dùng rangeAt cho Scanner. Darvas là biến thể nghiên cứu: tìm đỉnh mới cục bộ, xác lập sau 3 high thấp hơn, tiếp theo tìm đáy có 3 low cao hơn. Đòi hỏi hộp đã biết trước nến xét; tiếp tục quan sát tối đa 3 phiên sau lần phá để nghiên cứu hồi. Chọn cửa sổ tìm hộp 20/60/120 nến của chính khung. Wyckoff chọn bộ tham số SHORT/MEDIUM/LARGE sẵn có. Gần đáy chưa xác nhận entry. |
| Gãy biên và động lượng | Có SOW, Spring, phân kỳ, VSA và nhiều trigger xác nhận | Gãy đáy + lực giảm yếu dần nếu đóng dưới đáy và ≥2/4 chỉ báo hồi sớm. Có “lấy lại đáy + nến đảo tăng”. Nghiên cứu nhịp rũ / reclaim áp dụng cho cả hai loại hộp. |
| Nhịp hồi trước giao cắt và chiều ngược lại | Layer CMF, RSI, MACD, MFI, RS/ΔRS và rule phân kỳ | Theo dõi RSI/MFI so 50, CMF và MACD histogram so 0. Hồi sớm khi còn dưới ngưỡng, hai bước gần nhất tăng và thay đổi ba nến dương. Chiều yếu sớm đối xứng phía trên. Mỗi thành phần ghi giá trị và Δ3. Khi ít nhất hai thành phần cùng báo thì xuất hiện trong bộ lọc. Histogram tăng dưới 0 có nghĩa khoảng cách MACD–signal đang thu hẹp; bản thân MACD có thể vẫn đi xuống. |
| Cụm nến phiên mới | 8 rule gồm nhấn chìm, búa/sao băng có xác nhận, inside breakout và ba nến nghỉ | Tái dùng candlePatternsAt và nhóm đảo chiều/tiếp diễn. Thêm doji và ứng viên sao mai/sao hôm 3 nến theo thân, hướng giá trước đó và close vượt nửa thân nến đầu; biến thể này không yêu cầu gap. |
| Mẫu hình giá | Đã có mẫu nến; hai nhóm hình học khác nhau | Hai/ba đỉnh đáy, vai đầu vai thuận/ngược, cốc tay cầm, cờ tăng/giảm. Có trạng thái đang tạo/vừa xác nhận bằng giá đóng và mốc phải vượt. Cờ là heuristic cột cờ + nhịp nghỉ hẹp ngược hướng; cốc yêu cầu hai mép tương đương, đáy trải trên nhiều nến, tay cầm giữ nửa trên. Chưa hiệu chỉnh tỷ lệ đúng theo khung/ngành; không giả định mục tiêu hay tỷ lệ thắng. |
| Trendline và kênh | Trendline hai pivot, độ đệm ATR, ngày phá/retest/lấy lại đã có | Dùng lại trendLines. Biên đối diện song song cách đường gốc theo cực trị quan sát tới thời điểm xác nhận cặp pivot. Kiểm tra nến hiện tại với hai biên có thể dựng từ phiên trước. Mốc cạnh kênh là tham chiếu, không phải bằng chứng phía đối diện đã được test nhiều lần. |
| Wyckoff Fundamental | Phân biệt thiếu 22 nến, chưa tìm thấy range, Spring/Upthrust và flow trên W/M đã đóng | Có xác nhận tiếp theo sau Spring 1–3 nến: cùng nền/đáy đã biết khi sự kiện xảy ra, giữ lại đáy, đóng vượt đỉnh nến rũ và flow dương. Hiển thị Darvas riêng khi tìm thấy. Hộp một mình không được coi là tích lũy. |
| Dòng tiền tổ chức và mô hình vĩ mô | Market Map có CMF/RS/proxy, không thể xác định bên giao dịch từ OHLCV | Dashboard dữ liệu ngoại/tự doanh thực nhập, ma trận thứ tư ở module riêng, 6 nhãn giả thuyết, kiểm định 5 phiên và công cụ nghiên cứu vĩ mô bên dưới. Không có bộ số liệu 2023–nay được cấp sẵn trong ZIP. |

## Mô hình giá và cách kiểm chứng

Hai/ba đỉnh đáy và vai đầu vai dựa trên chuỗi pivot 3/3 đã được xác nhận trước nến scan, có điều kiện xu hướng trước đó. Các cực trị lặp lại có dung sai giá 3,5%; hai vai phải tương đương, phần đầu lệch ít nhất 4% và biên từ vai tới cổ >4,5%. Vai đầu vai dùng mốc ngang bảo thủ của hai pivot cổ gần đồng mức. Phương pháp sẽ bỏ qua cổ dốc. Một mẫu có thể cùng lúc phù hợp nhiều tên. Với cốc, thời gian hoàn thiện tối thiểu 16 nến từ mép tới mép, depth >8%, có từ ba nến gần đáy và tay cầm ít nhất ba nến. Cờ dùng pole 10 nến di chuyển ≥12%, nghỉ 5 nến hẹp hơn nửa độ dài pole. Đây là các định nghĩa có thể kiểm tra. Đổi mỗi ngưỡng làm thay đổi cả tần suất và chất lượng. Chưa có backtest đầy đủ các mẫu giá trong Strategy Lab; có thể dùng Replay trên snapshot rồi so với baseline và đối chứng ngoài mẫu trước khi cho rule tác động ticket.

## Ngoại & tự doanh

Mở mục **Ngoại & tự doanh** ở sidebar. Chọn tải mẫu CSV. Mỗi dòng là một mã và ngày thị trường Việt Nam. Có thể dùng dấu phẩy hoặc chấm phẩy; giá trị là số nguyên/thập phân chưa định dạng hàng nghìn, đơn vị **đồng**. Dòng trùng giống nhau được gộp, cột trống được bổ sung, số khác nhau trên cùng khóa báo xung đột và giữ tập dữ liệu cũ. Tệp phải có tiêu đề:

```csv
date,symbol,foreign_net_vnd,prop_net_vnd,turnover_vnd
```

Giá trị ròng = mua − bán. Cả ba cột tiền phải cùng phạm vi khớp lệnh/thỏa thuận; giữ trống khi nguồn không cung cấp. Kiểm tra ngày, phạm vi và hệ số đổi đơn vị tại nguồn trước khi nhập. Nếu GTGD trống, có thể nhập CSV bổ sung chỉ chứa GTGD thực tế hoặc chọn đúng cơ sở rồi bấm **Bổ sung GTGD trống từ dữ liệu đã quét**. VNDirect stock_prices trong baseline chỉ lưu chi tiết hoạt động tới 60 phiên mỗi mã; không dùng close × volume lấp phần còn thiếu. Dữ liệu nhập lưu trong IndexedDB tại cùng origin.

- Cửa sổ 5/10/20/40/60/120/252/504 phiên, ngày chốt tùy chọn. Cần đủ phiên mới có tổng ròng cửa sổ; bằng 0 khác thiếu. Lịch ưu tiên VNINDEX thật đã tải; nếu chỉ có CSV thì dùng hợp ngày của tệp. Khi tệp thiếu toàn bộ một phiên, riêng CSV không chứng minh tính liên tục. Nạp VNINDEX tương ứng khi kiểm định lịch sử.
- Matrix X ngoại / Y tự doanh. Mỗi trục = tổng ròng / tổng GTGD cửa sổ. Thiếu mẫu số thì không vẽ điểm. Đọc breadth theo số mã đủ cửa sổ trong tệp. Chuỗi +/- là số phiên chung mua/chung bán liên tục tới ngày chốt trong lịch đang xét, mọi ngày thiếu hoặc bằng 0 ngắt chuỗi. Cột tỷ lệ ngày mua dùng số phiên có ròng >0 / độ dài cửa sổ.
- Có tổng 5/20/60, chênh TB5–TB20, z của tỷ lệ ròng phiên cuối so với 60 phiên **trước** theo từng khối. Thiếu 60 phiên hoặc độ lệch chuẩn bằng 0 thì để trống.
- 6 giả thuyết dùng quan sát tới ngày chọn. **Institutional Leader** hai bên ròng dương, RS20 và CMF20 dương. **Early Accumulation** tỷ lệ ròng 5D của cả hai tốt hơn 20D, MA9 thay đổi ≤1,5% trong 5 nến, biên 6 nến ≤8%. **Foreign Absorption** ngoại bán, giữ nền, RS và CMF cùng cải thiện 5 phiên. **Distribution Risk** cả hai bán, CMF âm, RS suy yếu. **Foreign Reversal** ngoại 60D âm nhưng 5D và 20D dương. **Weak Bounce** hồi 5 phiên, cả hai bán, RS20 âm. Các nhãn cần giá sẽ trống khi thiếu mã/benchmark cùng ngày. Chọn một mã và **Kiểm định giả thuyết** để so lợi suất ròng bình quân 5 phiên với đối chứng định kỳ, tách 70/30 theo thời gian. Chi phí hai chiều tùy chọn, không xếp chồng vị thế trong nhóm được chọn. Đây là phép thử lợi suất kỳ hạn giả định dữ liệu có trước open kế tiếp, chưa xác thực timestamp công bố từng bản ghi và chưa phải mô phỏng danh mục.

### Đường lấy dữ liệu miễn phí

CafeF có trang tra cứu và xuất dữ liệu theo kỳ; tra theo đúng mã ở tab Khối ngoại và Tự doanh. Giao diện ghi xuất tối đa một năm/lần. Muốn có hai năm, ghép các lần xuất rồi đối chiếu ngày và đơn vị. Vnstock MCP công bố các method ngoại/tự doanh ở tầng mở rộng; endpoint demo Vietstock chưa chứng minh được quyền tải đều đặn toàn thị trường hai năm miễn phí. Tài liệu VietFin mô tả adapter CafeF cho cả hai bảng. Có script tùy chọn dùng adapter này, không kèm API key trả phí:

```bash
python -m pip install vietfin
python scripts/import-institutional.py FPT MBB --start 2023-01-01 --foreign-unit-vnd 1 --prop-unit-vnd 1 --output flow.csv
```

Hai hệ số 1 ở ví dụ chỉ dùng **nếu đã xác minh** cột hai khối là VND; nếu nguồn dùng triệu đồng, đặt 1000000 cho phía đó. Adapter để trống GTGD. Trong môi trường build lần này không tải được gói VietFin từ PyPI để xác nhận endpoint live. Đường CSV độc lập vẫn hoạt động. Cần kiểm tra một mã và một phiên với nguồn gốc trước khi chạy nhiều mã. Không giả định một ngày không có dòng tự doanh đồng nghĩa tự doanh giao dịch ròng bằng 0.

### Công cụ nghiên cứu macro (CLI)

```bash
python -m pip install pandas numpy
python scripts/study-institutional.py macro.csv --flow foreign --events events.csv --cost-bps 40 --output study.json
```

Một mã hoặc một universe tổng hợp có định nghĩa ổn định mỗi lần chạy. macro.csv chứa một dòng **mỗi phiên** từ 2023 tới ngày muốn nghiên cứu. Cột date, foreign_net_vnd, prop_net_vnd, turnover_vnd, stock_open, stock_close, us10y_change_bp, dxy_return, usdvnd_return, vnindex_return, etf_net_vnd. Return dạng fraction. Hai cột giá cùng cơ sở điều chỉnh. Các cột biến động là giá trị **đã biết tại lúc đóng cửa Việt Nam**. Dữ liệu Mỹ đóng muộn cần căn theo timestamp ở Việt Nam. ETFflow phải là dòng tạo/rút vốn, tách khỏi chuyển động do giá tài sản. Broad USD của Fed có thể dùng cho một thí nghiệm proxy có nhãn riêng, không gọi đó là DXY. File events.csv có date,label; nhập phiên VN đầu tiên thực sự biết tin. Tên output phải mới để giữ nguyên báo cáo cũ.

Output gồm Pearson/Spearman với lag 0/1/3/5/10/20, chuỗi rolling Pearson 60/120/252, hồi quy đa biến OLS đồng thời và event study trung bình flow 5 phiên trước/sau so với ngày 0. Walk-forward dùng ≥252 phiên ban đầu, sau đó mở rộng train, test từng đoạn 60 phiên; báo lỗi dự báo tuyệt đối trung bình và lợi suất trung bình khi dự báo flow dương, sau chi phí, so với lịch định kỳ. Bỏ kết quả không đủ mẫu/ma trận thiếu hạng. Mô hình giải thích liên hệ thống kê; chưa có kiểm định quan hệ nhân quả, hiệu chỉnh nhiều giả thuyết hay dữ liệu ETF/FX point-in-time chung toàn kỳ. Kiểm tra đường tính bằng fixture tổng hợp không phải bằng chứng alpha cho sàn Việt Nam.

## Nguồn nghiên cứu

- [StockCharts — Wyckoff](https://chartschool.stockcharts.com/table-of-contents/market-analysis/wyckoff-analysis-articles/wyckoff-market-analysis), [mẫu nến và hỗ trợ](https://chartschool.stockcharts.com/table-of-contents/chart-analysis/candlestick-charts/candlesticks-and-support), [double bottom](https://chartschool.stockcharts.com/table-of-contents/chart-analysis/chart-patterns/double-bottom-reversal), [cup with handle](https://chartschool.stockcharts.com/table-of-contents/chart-analysis/chart-patterns/cup-with-handle), [trend channel](https://chartschool.stockcharts.com/table-of-contents/overview/technical-analysis-101/ta-101-part-9).
- [Darvas — hình thành đỉnh hộp rồi đáy hộp](https://s3.amazonaws.com/trading-products/darvas/Darvas-Bonus-Article.pdf). Đánh biên và theo dõi hồi dưới đáy là giả thuyết bổ sung theo yêu cầu của Thanh. Darvas truyền thống tập trung breakout.
- [VietFin — foreign](https://vietfin.readthedocs.io/en/v0.2.0/reference/equity/ownership/foreign.html), [proprietary](https://vietfin.readthedocs.io/en/stable/reference/equity/ownership/prop.html), [Vnstock MCP — quyền sử dụng](https://vnstocks.com/docs/vnstock-mcp/free/danh-muc-cong-cu), [CafeF — bảng tự doanh theo mã](https://cafef.vn/du-lieu/lich-su-giao-dich/hose/bst-4.chn), [Vietstock — API demo](https://datafeed.vietstock.vn/Home/ApiDocumentation?selectedApiId=15), [FRED — chỉ số USD diện rộng](https://fred.stlouisfed.org/series/DTWEXBGS).
