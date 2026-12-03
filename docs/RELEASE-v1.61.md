# T+ Lab v1.61.0 · Định giá và chu kỳ kinh doanh

Giải nén vào thư mục riêng. Dùng Node 22.9 trở lên, chạy `npm ci` rồi `npm run dev -- --port 8081`. Mở http://localhost:8081. Dùng cùng origin với bản cũ để đọc dữ liệu đã lưu.

## Thử theo thứ tự

1. Vào Fundamental & Hold → Chu kỳ & tích sản. Chọn một watchlist và bấm **Dùng danh sách này**. Nút này thay danh sách Hold đang xem. Bấm **Đồng bộ cơ bản**, **Tải lịch sử P/E, P/B cả danh sách** và **Tải chỉ tiêu theo kỳ cho danh sách**. Giá cho bảng chu kỳ ngành dùng luồng tải OHLCV của Hold hoặc giá đã quét. Nếu thiếu tên ngành, vào Sector Intelligence và đồng bộ phân ngành.
2. Chọn P/E, P/B hoặc gợi ý theo mã. Chọn 1, 3, 5 hoặc 10 năm. Hệ thống yêu cầu ít nhất 150 mẫu dương/năm, 12 × năm − 1 tháng, hai đầu cửa sổ cách tối đa 45 ngày và ít nhất 80% mẫu thu được dương. Phiên hiện tại được loại khỏi phân phối so sánh. Nếu sau nâng cấp mã còn cache 5 năm, bấm tải lịch sử để yêu cầu lại. Mã mới niêm yết có thể chưa có median 10 năm dù nguồn đã tải hết.
3. Ma trận phân chia tại percentile 50 và tăng trưởng bình quân 0%. Trung bình dùng doanh thu và lợi nhuận ròng TTM YoY bằng trọng số. DN có tăng trưởng bằng 0 nằm ở bảng bên dưới. Ngân hàng có thể thiếu doanh thu so sánh được. Không thay NIM hoặc thu nhập hoạt động vào ô tăng trưởng doanh thu. Khi nền so sánh có lỗ hay lợi nhuận bất thường, người xem cần đối chiếu BCTC trước khi dùng nhãn.
4. Bộ lọc ứng viên áp dụng thêm ROE ≥10% và percentile từ 10 đến dưới 25. P0–10 kích hoạt rà soát giá trị bẫy. P75 trở lên mang nhãn định giá cao theo lịch sử của mã. Danh sách phong cách đầu tư cho biết điều kiện rà soát từng luận điểm. ROE 10% là giả định cho **chiến thuật nghiên cứu mới**, độc lập với ngưỡng của checklist cơ bản cũ.
5. Với doanh nghiệp chu kỳ, mở bảng kịch bản và nhập số liệu đã kiểm tra. RNAV dùng giá trị tài sản trừ nghĩa vụ. EV/EBITDA chuyển EV thành vốn chủ sau nợ ròng và các quyền lợi khác. DCF dùng FCFF, WACC, tăng trưởng 5 năm, tăng trưởng dài hạn thấp hơn WACC. ROIC dùng NOPAT chia vốn đầu tư bình quân. P/E chuẩn hóa cần EPS đại diện qua chu kỳ. Các kịch bản này chưa có bộ giả định lịch sử để backtest.
6. Để kiểm tra chức năng backtest trong khoảng một phút, chọn **Dùng dữ liệu giả lập**, **P/B**, **3 năm**, **2022**, vốn 100 triệu, rồi **So sánh hai chiến thuật**. Nhật ký giả lập có bốn lệnh mua vào 30/08, 31/08, 09/09 và 14/09; giá và ngày giao dịch do bộ sinh minh họa tạo. Sau đó nhập tệp của một doanh nghiệp để thay dữ liệu giả lập. Tệp nhập gần nhất được lưu tại trình duyệt.

## Backtest có thể tái lập

Chạy từng mã và từng cửa sổ. Hai phương án dùng cùng tín hiệu P10–25, tăng trưởng TTM bình quân dương, ROE ≥10%. Phương án một lần giải ngân 85%. Phương án bốn lần giải ngân 10%, 20%, 30%, 25% của vốn đầu chu kỳ giao dịch. Lần hai cần giữ hỗ trợ. Lần ba cần RS dương, RVOL ≥1 và độ rộng ≥50% đang tăng. Lần bốn cần HH/HL và EPS tăng. Ba lần bổ sung yêu cầu percentile dưới 75, kinh doanh dương và ROE đủ ngưỡng; mỗi phiên chỉ phát tối đa một lệnh. Bán hết tại P90 hoặc khi tăng trưởng bình quân âm. Bắt đầu mỗi cửa sổ trống vị thế. Sau mỗi lần bán hết tính lại ngân sách từ tiền mặt. Lệnh chờ cuối kỳ không được khớp.

So sánh thêm mua và giữ 85% từ open sau ngày đầu đủ percentile. Lợi suất định giá cả cổ phiếu và tiền mặt tại ngày cuối. Drawdown lấy từ đỉnh tài sản đánh dấu mỗi phiên, bao gồm tiền ban đầu. Phí giả định 0,15% mỗi chiều, thuế bán 0,1%, trượt giá 0,1% mỗi chiều. Quy mô mua theo lô 100 trong mọi cửa sổ, kể cả các giai đoạn còn quy tắc lô lịch sử khác. Chưa mô phỏng thanh khoản, trần sàn, độ trễ thanh toán hay lãi tiền mặt. Quy mô vị thế giới hạn theo vốn từng mã, chưa có danh mục nhiều mã tranh cùng ngân sách.

### Định dạng tệp lịch sử

Tệp JSON chứa một mã. Mẫu rút gọn dưới đây minh họa kiểu dữ liệu. Một backtest có độ phủ cần nhiều năm nến và các kỳ BCTC tương ứng.

```json
{
  "schema": 1, "symbol": "ABC", "source": "URL hoặc tên bộ dữ liệu đã đối chiếu",
  "basis": "raw_vnd", "actionsComplete": true,
  "bars": [
    {"date":"2020-03-31","open":20100,"close":20000},
    {"date":"2020-04-01","open":20100,"close":20300,"split":1,"dividend":0,"rs":0.03,"rvol":1.2,"breadth":0.58,"supportHeld":true,"higherHighLow":false}
  ],
  "reports": [
    {"periodEnd":"2020-03-31","availableOn":"2020-04-27","eps":2100,"bvps":16000,"roe":0.14,"profitGrowth":0.10,"revenueGrowth":0.08,"epsGrowth":0.09}
  ]
}
```

- Nến đã đóng, tăng dần theo phiên. Giá raw VND/CP. EPS TTM và BVPS theo số cổ phần tại cuối kỳ tương ứng. ROE, YoY, breadth, RS nhập dạng phân số. RS dương nghĩa là mạnh hơn benchmark. RVOL là hệ số. Hai cờ cấu trúc dùng thông tin có thể biết lúc đóng cửa. Thiếu cờ thì bỏ trống.
- availableOn là ngày đầu tiên báo cáo đã công khai **trước lúc chốt tín hiệu**. Nếu công bố sau giờ đóng cửa, dùng phiên kế. Khi điều chỉnh BCTC, giữ cả hai phiên bản cùng periodEnd với ngày availableOn khác nhau. Không suy ngày công bố từ ngày cuối quý. Quá 200 ngày kể từ cuối kỳ, hệ thống bỏ số liệu đó khi phát tín hiệu.
- split là số CP mới cho mỗi CP cũ tại đầu phiên sự kiện. dividend là tiền thực nhận trên mỗi CP cũ. Mô hình đơn giản ghi có tiền ngay tại phiên đánh dấu. Bên nhập chịu trách nhiệm xác định ngày và cơ sở. Quyền mua trả tiền, cổ phiếu bị hủy niêm yết hay cổ tức về tài khoản trễ cần được nghiên cứu riêng. Chỉ đánh dấu actionsComplete nếu lịch sử phù hợp với mô hình. Nguồn công bố và điều chỉnh được khai báo bởi người nhập; app kiểm tra cấu trúc và trình tự, không tự xác thực hồ sơ gốc.
- Lịch sử khởi động trước cửa sổ kiểm định rất quan trọng. Ví dụ kiểm định 2008 với median 5Y cần có giá, cơ sở cổ phần và BCTC có ngày công bố từ trước đó khoảng 5 năm. Đọc số phiên đủ đánh giá, số phiên đủ percentile và ngày đầu/cuối thực có. 0 lệnh với dữ liệu đủ khác với chưa đủ quan sát. Bộ ZIP chưa có lịch sử PIT Việt Nam xuyên năm chu kỳ được nêu.

## Vĩ mô, đòn bẩy và ngành

Ứng dụng kèm ba số liệu đã công bố ngày 03/10/2026 cho kỳ 09/2026. FDI là tăng trưởng vốn thực hiện lũy kế so cùng kỳ, CPI là tăng trưởng tháng so cùng kỳ, GDP là tăng trưởng quý so cùng kỳ. Mở [bản công bố của Cục Thống kê](https://www.nso.gov.vn/tin-tuc-thong-ke/2026/10/bao-cao-tinh-hinh-kinh-te-xa-hoi-quy-iii-va-9-thang-nam-2026/). Có thể nhập lại [tệp mẫu](examples/macro-nso-2026-09.json). Tệp nhập thay toàn bộ quan sát macro. Mỗi mã chuỗi cần duy trì cùng định nghĩa, tần suất và phạm vi suốt lịch sử.

Khóa chuỗi gồm gdp, cpi, fed, us10y, vn10y, fx, deposit, interbank, omo, credit, m2, publicInvestment, fdi, margin, investorCash, freeFloat và adtv. Giá trị phần trăm nhập 5.08 cho 5,08%. Tỷ giá nhập đồng/USD, các giá trị tiền nhập tỷ đồng. Margin/ADTV diễn giải theo số ngày giao dịch. Chỉ so các tập margin/free float/ADTV cùng phạm vi. Ngày ba nguồn có thể lệch nhau; xem ngày kỳ tại bảng chỉ tiêu.

Ngày xem quyết định bản sửa đổi nào được chấp nhận. Điểm tiền tệ là trung bình ba nhóm (lãi nội địa/OMO; tín dụng/M2; điều kiện bên ngoài và CPI). Mỗi nhóm cần tối thiểu hai chuỗi hợp lệ có hai kỳ so sánh. Hướng biến động mã hóa bằng −1/0/+1 tùy tác động quy ước. Ngưỡng ±0,25 phân loại nới lỏng/thắt chặt. GDP, FDI và đầu tư công cho bối cảnh riêng. Đây là nhãn nghiên cứu, chưa kiểm định quan hệ nhân quả. So sánh phương pháp lưu phiên bản với [FRED/ALFRED](https://fred.stlouisfed.org/docs/api/fred/realtime_period.html).

Bảng thị trường và ngành chạy trên mã đã tải, cùng phiên, tối thiểu 61 nến. Ít hơn ba mã thì ghi thiếu mẫu. Breadth là tỷ lệ đóng trên MA20, new low là tỷ lệ đóng thấp hơn 60 phiên trước. RS60 yêu cầu lịch mã khớp benchmark. Năm nhãn thị trường được xác định từ breadth, new low, drawdown và CMF. Phân phối/dẫn dắt ngành cần RS và CMF cùng chiều. Kiểm tra phạm vi mã trước khi diễn giải kết quả của một watchlist thành tín hiệu thị trường. Phân ngành theo catalog đang dùng, chưa có thành phần ngành point-in-time cho các năm cũ.

## Kiểm kê

- Dùng lại engine percentile và median 3/5 năm, pipeline dữ liệu Holding, ROE/ROA, tính thuế/phí theo giả định được công bố, dữ liệu OHLCV, catalog phân ngành và workspace đọc dữ liệu đã lưu. Lớp Darvas/Wyckoff, mẫu hình và ngoại/tự doanh của v1.60 được giữ trong các module tương ứng.
- Mới: cửa sổ 1/10 năm, ma trận kinh doanh, năm watchlist, sáu luận điểm, năm phép tính kịch bản, hai chiến thuật PIT kèm đối chứng, monitor trạng thái thị trường/ngành, nhập dữ liệu vĩ mô và đòn bẩy.
- Chưa có feed tự động đủ lịch sử cho ngày công bố/điều chỉnh BCTC từng mã, NIM/NPL, RNAV dự án, margin toàn thị trường và toàn bộ chuỗi vĩ mô Việt Nam. Dùng nhập theo nguồn gốc khi có dữ liệu. Chưa kiểm định hiệu quả thực tế ngoài mẫu qua năm giai đoạn hay xếp hạng chiến thuật theo từng mã.
- Cơ sở dùng EPS chuẩn hóa cho doanh nghiệp có lợi nhuận chu kỳ: [Aswath Damodaran, NYU Stern](https://pages.stern.nyu.edu/~adamodar/New_Home_Page/valquestions/normearn.htm).
