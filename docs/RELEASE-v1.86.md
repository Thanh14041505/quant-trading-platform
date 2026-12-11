# Finlens / T+ Lab v1.86.0

Money Flow Intelligence · phiên kiểm tra 11/12/2026

## Đọc cầu và độ bền

Bảng xếp theo **Cầu duy trì**, **Cầu mới xuất hiện** và các trạng thái cần kiểm tra. Chọn mã để xem các cửa sổ 5/10/20 phiên, nguyên nhân nhãn, khoản đóng góp của phiên lớn nhất và kết quả khi bỏ phiên đó. Danh sách ưu tiên giới hạn 5 mã đạt ngưỡng thanh khoản Scanner. Có thể lọc theo ngành, trạng thái, mã và danh sách cá nhân, rồi mở chart hoặc kế hoạch Scanner và quay lại đúng ngữ cảnh.

Chỉ số là tổng vị trí đóng cửa trong biên nến nhân GTGD xấp xỉ `đóng cửa × khối lượng`, chia tổng GTGD xấp xỉ trong cửa sổ. Vị trí đóng biến thiên từ −1 ở đáy tới +1 ở đỉnh; nến biên bằng 0 là trung tính. Cách đọc lấy ý tưởng từ CMF, đổi trọng số khối lượng thành giá trị xấp xỉ để so các phiên của cùng mã. Điều kiện giá đóng ≥60% biên tương ứng đóng góp theo vị trí từ +0,20. Toàn bộ phép đo dùng lịch phiên chung và nến đã chốt; nến thiếu giữ là thiếu. [StockCharts · Chaikin Money Flow](https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-indicators/chaikin-money-flow-cmf)

Cầu duy trì cần dương trong cả hai nhóm 5 phiên liền nhau và có bằng chứng ở 10 phiên cũ hơn. Hai nhóm 5 phiên cần ít nhất 3 phiên đóng cao trong biên; nhóm 10 phiên cũ cần ít nhất 5. Một phiên chiếm quá 55% phần đóng góp cùng chiều hoặc làm điểm còn lại thấp hơn 5% sau khi bỏ phiên mạnh nhất sẽ chặn tín hiệu ở cửa sổ đó. Cầu mới đo sự cải thiện ở 5 phiên gần nhất so với 5 phiên liền trước. Đây là ngưỡng kỹ thuật để sàng lọc. Kiểm tra thêm GTGD các phiên đóng tăng/giảm, lợi suất giá và phản ứng quanh cấu trúc để đọc phiên có gap. [StockCharts · OBV](https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-indicators/on-balance-volume-obv) · [StockCharts · phương pháp Wyckoff](https://chartschool.stockcharts.com/table-of-contents/market-analysis/wyckoff-analysis-articles/the-wyckoff-method-a-tutorial)

## So với hoạt động thực và kế hoạch

GTGD khớp lệnh VNDirect dùng rổ có đủ hai cửa sổ 5 phiên giống nhau. Bảng cho đọc số tuyệt đối, thay đổi tỷ trọng, số ngày vượt trung vị tỷ trọng 5 phiên liền trước và tỷ trọng khi bỏ ngày chi phối. Hệ quả hữu ích của phép so là nhận ra trường hợp tỷ trọng tăng trong lúc GTGD tuyệt đối giảm. GTGD khớp lệnh đo mức hoạt động. [VNDirect · dữ liệu giao dịch](https://api-finfo.vndirect.com.vn/v4/stock_prices)

Đối chứng giá lấy rổ quét và ngành, loại mã đang xét, dùng chung với **Dẫn đầu 5/10/20**. Sóng ngành và nhóm vốn hóa chỉ ghép khi cùng phiên. Ngoại và tự doanh lấy số tổng hợp theo nguồn độc lập, có lũy kế, số phiên mua/bán và độ phủ; có thể cập nhật riêng mã từ app. Kế hoạch và điều kiện mua vẫn lấy từ Scanner.

VWAP theo phút cần chuỗi giá và khối lượng khớp có mốc thời gian. CVD cần thêm chiều chủ động của các giao dịch. VNDirect D1 có tổng khớp lệnh nên app vẫn hiển thị giá bình quân phiên bằng GTGD khớp chia khối lượng khớp, tách thỏa thuận. DNSE Trade Extra có luồng realtime với phía mua/bán do nhà cung cấp suy ra và yêu cầu xác thực. Chưa xác minh được đường tải bù cho phiên đã đóng. Đã gỡ bảng Order flow/CVD/VWAP cần nạp tay khỏi workspace. [DNSE · Market Data](https://developers.dnse.com.vn/docs/guide/market-data/connect/) · [DNSE · xác thực WebSocket](https://developers.dnse.com.vn/docs/sdk/build_websocket/) · [Lee và Ready · suy luận chiều giao dịch](https://doi.org/10.1111/j.1540-6261.1991.tb02683.x)

## Dữ liệu thật

- Rổ kiểm tra 45 mã VNDirect ngày 11/12 có 5 mã cầu duy trì gồm KBC, FCN, IDC, BFC, BVB và 5 mã cầu mới gồm DPR, HUT, PCH, TPB, DDV. KBC có chỉ số +53,4% / +61,4% / +60,3% ở 5/10/20 phiên. BVB có cầu duy trì, đồng thời vùng gom trong Khuyến nghị vẫn thiếu dư địa sau chi phí.
- CMG có 5/5 phiên tỷ trọng GTGD khớp lệnh vượt nền cũ, nhưng chỉ số OHLCV 5 phiên từ +23,5% chuyển thành −10,1% khi bỏ phiên chi phối. NVB có GTGD khớp lệnh bình quân tăng 135,23% trong khi giá 5 phiên giảm 1,91% và chỉ số 10/20 phiên đều âm. Hai ví dụ cho thấy mức hoạt động và dấu hiệu cầu có thể đi khác hướng.
- KLB vượt cả rổ lẫn ngành trong 5/10/20 phiên. Tỷ trọng GTGD tăng 0,21 điểm % và chuyển sang −0,07 điểm % khi bỏ phiên tỷ trọng cao nhất. Nhóm 10 phiên cũ nhất chỉ có 4 phiên đóng cao trong biên, thấp hơn ngưỡng cầu duy trì.

Kiểm tra trên Chrome gồm lọc Cao su tự nhiên, so KBC/CMG/NVB, mở chart CMG và quay lại đúng mã đang lọc. Nút cập nhật CMG trả ngoại VNDirect đủ 5/5 phiên, tự doanh CafeF mới có 1/5 phiên tại thời điểm kiểm tra. App hiển thị số tự doanh là phần có dữ liệu. FPT hiển thị giá bình quân khớp 47,82 nghìn đồng/cp ngày 11/12. Build production thành công và 825 bài test đạt.

## Hậu kiểm và vòng sau

Replay 55 phiên từ 25/09 đến 11/12 trên cùng rổ 45 mã, mỗi lần chỉ tính từ dữ liệu đã có tới ngày tín hiệu. Đối chứng là các mã còn lại đủ dữ liệu cùng ngày, cùng kỳ hạn. Có 2.224 quan sát đủ 5 phiên tương lai và 2.004 quan sát đủ 10 phiên. Nhóm cầu duy trì vượt rổ trung bình −0,37 điểm % sau 5 phiên (112 quan sát), +0,60 điểm % sau 10 phiên (95 quan sát). Trung vị kỳ hạn 5 phiên là −0,47 điểm %. Ở kỳ hạn 10 phiên, nếu cho mỗi ngày phát tín hiệu trọng số như nhau thì chênh lệch trung bình chỉ +0,04 điểm %. Đây là mẫu mã đã chọn, cửa sổ chồng lấn, chưa mô phỏng giá vào, chi phí hoặc giờ hàng về.

Câu hỏi tiếp theo là lọc thêm GTGD duy trì, sức mạnh ngành và vùng vào có đủ R:R có cải thiện kết quả sau 5/10 phiên qua nhiều trạng thái thị trường hay không. Cần tách mẫu hiệu chỉnh và mẫu đánh giá, so cùng điều kiện thanh khoản và tính số lần có điểm vào hợp lệ.

Giải nén bản production bằng Node.js 22.9 trở lên, chạy `npm start -- --port 8081` rồi mở `http://localhost:8081/#money-flow`.
