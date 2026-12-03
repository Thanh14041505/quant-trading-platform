# T+ Lab v1.59.0 · Bộ lọc theo phương pháp và chuỗi VSA

[Bản kiểm kê chi tiết](AUDIT-v1.59.md) đối chiếu ZIP v1.56.0, các ảnh, yêu cầu ban đầu và từng ý tưởng trong năm đoạn bạn gửi. Ba kết luận cần đọc khi mở một mã là bằng chứng dòng tiền và cấu trúc, rule có kết quả gì trong lịch sử, và ticket còn vùng mua có R:R phù hợp hay không.

## Thử trong app

Giải nén, mở thư mục `tplus-lab`, chạy `npm ci` và `npm run dev -- --port 8081`. Mở `http://localhost:8081`. Dùng địa chỉ và cổng cũ để tiếp tục đọc dữ liệu đã lưu trên trình duyệt.

1. **Bộ lọc Scanner.** Vào **T+ Scanner → Bảng Scanner → Bộ lọc tự động và nâng cao**. Chọn phương pháp trước. **Quy tắc & tín hiệu** có nút kiểm định đúng rule, **Bối cảnh** lọc theo vị trí giá, mẫu nến hoặc cảnh báo. Thử Kijun D ±1%, bám DG D/W/M ±1%, MA9/20, MA1000/2000, EMA hoặc BB nén vùng cao/thấp. Chuyển giữa hai họ cùng dùng một rule hợp lưu để thấy lựa chọn được giữ.
2. **Chuỗi VSA có dữ liệu đối chứng.** Sao lưu snapshot đang dùng nếu cần, rồi chọn **Nạp bản sao** và mở `docs/examples/vsa-baf-2023.json`. Vào **Bàn giao dịch → Công cụ nghiên cứu / bổ sung → Replay giá**. Nhập BAF ở danh sách và mã mở chart, chọn ngày **10/04/2023**, bấm **Phân tích tại ngày này** rồi bật **Chuỗi VSA / Wyckoff đã ghi nhận**. Chart ghi ngày test cung **07/04** và ngày xác nhận **10/04**. Trong **Kích hoạt kỹ thuật**, tắt kiểm tra ở phiên hiện hành nếu đang đọc snapshot cũ, tìm BAF và chuyển sang Strategy Lab bằng **Backtest đúng rule**. Ca này tái lập trên trích đoạn lịch sử được lưu trong dự án.
3. **Chart và Market Map.** Bật **Mẫu nến**, **Trendline** hoặc vùng khối lượng ở D/W/M để đối chiếu cấu trúc trên kỳ đã chốt. Market Map có **Bộ lọc nghiên cứu** Leader, Hồi phục, Tích lũy và Đà tăng với độ phủ tương ứng. Mở một mã rồi Back để trở lại nhóm đang đọc.
4. **Order flow.** Vào **Money Flow → Order flow · CVD · VWAP → Thử mẫu order flow**. Mẫu có 4.800 CP, 400 CP thiếu side. VWAP dùng cả 4.800 CP và CVD +2.400 CP đến từ phần có side. Nạp tệp của mình theo định dạng trong app để xem các mức giá có khối lượng lớn và chuỗi theo phút.
5. **Fundamental.** Vào **Fundamental & Hold**, đồng bộ rồi thử FPT, AAA và ROS. So P/E/P/B với median 3 và 5 năm và xem mức độ phủ. Trong **Dữ liệu & phương pháp**, mở **Kiểm tra nguồn theo mã** để xem kỳ và lý do dữ liệu cũ/thiếu/lỗi. Khi đã tải OHLCV Hold, mở **Kế hoạch theo dõi → R:R tham chiếu Hold** để đọc hỗ trợ, mốc hủy, cản gần và R:R sau phí nếu đủ cơ sở giá cùng nguồn.

## Rule và phạm vi thực thi

Danh mục có **53 rule giao dịch**, **23 bộ bối cảnh/cảnh báo** và **82 tổ hợp rule × khung** trong hồ sơ chiến thuật theo mã. 17 rule mới gồm tám biến thể VSA/Wyckoff long, bốn biến thể Ichimoku và năm biến thể kết hợp chỉ báo. Upthrust → No Demand → SOW là cảnh báo cho vị thế long. Để thử chính xác một rule, mở từ Scanner hoặc **Backtest Lab → Backtest đúng rule của Scanner**. Cùng ID có trong Strategy Lab, Portfolio Lab, Replay và hồ sơ theo mã đúng khung hỗ trợ. Chạy lại hồ sơ đã lưu để tính thêm danh mục mới.

Rule mới xuất hiện dưới dạng nghiên cứu. Muốn Scanner xét ticket của rule mới, chọn một cấu hình **họ chủ đạo** cụ thể có họ tương ứng, chẳng hạn **Giá–volume / breakout** hoặc **Wyckoff / nền đáy** cho các chuỗi VSA. Ticket vẫn xét mốc gốc, cản, cap, phí, thanh khoản và R:R. Kết quả Backtest là mô phỏng trên giả định thực thi đã ghi trong báo cáo. Chạm Kijun/DG, MA dài, mẫu nến và cảnh báo giảm chỉ là điều kiện quan sát.

Vùng khối lượng D/W/M phân bổ khối lượng nến theo khoảng giá đóng nên là xấp xỉ. Với tape nhập, VWAP là tổng giá × khối lượng chia tổng khối lượng trong tệp, còn CVD cần side chủ động. Feed VNDirect D1 có giá trị và khối lượng khớp để tính bình quân cùng phiên khi đủ trường. Kết nối giao dịch live, độ phủ và quyền dữ liệu vẫn cần xác minh. [TradingView · Volume Delta](https://www.tradingview.com/support/solutions/43000725057-volume-delta/) · [DNSE · Market Data](https://developers.dnse.com.vn/docs/guide/market-data/connect/) · [SSI · Streaming Data](https://guide.ssi.com.vn/ssi-products/fastconnect-data/streaming-data)

## Những gì đã đo

- Chromium chạy đường BAF từ Scanner sang Strategy Lab đúng `VSA_PULLBACK_NS` khung D và tái lập trong Replay. Báo cáo từ 335 nến có 2 trigger thô và 0 lệnh đóng theo cấu hình chạy thử.
- Đã quét qua UI giá VNDirect cho VND, VCB, FPT và VNINDEX đến phiên 20/11/2026. Lượt tính riêng với 352 mã × 400 nến Demo hoàn tất trên môi trường phát triển. Hai phép kiểm có phạm vi khác nhau.
- Kiểm tra VNDirect trên 15 mã có 14 mã đủ ROE/ROA 5Q kỳ 30/09/2026, ROS dừng ở 31/12/2021. Chromium đọc được cả bốn cửa sổ P/E và P/B của FPT. Với OHLCV Hold 800 nến của VCB, giá D1 50.200, hỗ trợ W 50.000, mốc hủy 49.000 và cản W 55.100 cho R:R ròng tham chiếu 3,06× theo chi phí mặc định. Đây là số tại snapshot, cần kiểm tra lại theo giá và dữ liệu đang dùng.

## Checklist roadmap

- [x] Có từ các bản trước · OB/FVG riêng D/W/M, Market Map đi tới ticket, hồ sơ đúng rule và hậu kiểm theo mốc đã lưu.
- [x] v1.59 · Scanner chọn phương pháp trước, thêm bộ lọc Ichimoku/MA/EMA/BB/mẫu nến và chuỗi VSA/Wyckoff có mốc, hạn và điều kiện hủy.
- [x] v1.59 · Nối rule exact với các luồng kiểm định T+ và thêm bốn bộ lọc dòng tiền trên Market Map, cấu trúc chart, bộ đọc tape và tra cứu Fundamental theo trạng thái nguồn.
- [ ] Còn một phần · Biến thể hợp lưu Ichimoku trong tài liệu, các bước Wyckoff chi tiết, mô hình hình học, dữ liệu tape live, danh sách lịch sử đúng thời điểm và phạm vi test toàn thị trường.
- [ ] Tiếp theo · Đo riêng thăm dò tại vùng và chờ xác nhận qua nhiều phiên/cùng tập cơ hội, sau đó kiểm định ngoài mẫu và độ nhạy chi phí trước khi đổi mặc định mua.
