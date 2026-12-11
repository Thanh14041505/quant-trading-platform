# Finlens / T+ Lab v1.85.0

Phiên kiểm tra 11/12/2026

## Khuyến nghị và vùng giá

Vùng mua gom và Đảo chiều tách điểm kỹ thuật, vùng quan sát, cản gần và vùng giá đủ biên. Engine chọn cản cấu trúc gần nhất, tính lãi/lỗ và R:R từ giá phiên theo chi phí hiện hành, rồi tìm phần giao giữa vùng quan sát và trần giá đáp ứng cả R:R ròng lẫn dư địa giá gộp. Mã có điểm cao vẫn có thể hiện với trạng thái theo dõi hoặc biên mỏng. Hậu kiểm Gom dùng vùng giá đủ biên nếu có. Dự phóng mẫu hình hiển thị riêng và cần đánh giá lại sau khi vượt cản. Kịch bản T+ nêu rõ TP1 và TP2 có điều kiện khi ticket có các mốc này.

**BVB trước/sau.** Cùng phiên, giá 10.400 đồng, vùng nền 10.250–10.570, mốc vô hiệu xấp xỉ 9.943 và cản 10.650. Bản cũ ghi cả vùng là vùng mua và gọi cản là mục tiêu. Bản mới ghi **Biên mỏng · không có vùng vào**, với dư địa ròng +1,79%, lỗ ước tính tại mốc vô hiệu −4,97% và R:R 0,36× so với ngưỡng 1,30×. Trần giá lý thuyết khoảng 10.189 đồng nằm dưới đáy vùng 10.250. Giá trần hiển thị được làm tròn xuống theo đồng. [VNDirect · lịch sử BVB](https://api-finfo.vndirect.com.vn/v4/stock_prices?q=code:BVB&sort=date:desc&size=12&page=1)

## Phân kỳ

Các nút PK RSI, MACD, MFI và CMF đọc cùng phân kỳ dương đã xác nhận với tab Phân kỳ trong Khuyến nghị. Chọn D/W/M và **Còn hiệu lực** hoặc **Mới xác nhận**. Scanner đếm theo phạm vi lọc đang xem. Radar ứng viên sớm và lịch sử vẫn có chế độ riêng, gồm phân kỳ dương, âm, thường và ẩn. Bộ lọc kích hoạt của Strategy Lab tiếp tục dùng điều kiện giao dịch riêng.

**DPR.** Trên rổ VNDirect 27 mã, DPR xuất hiện sớm ngày 08/12 rồi xác nhận phân kỳ dương ngày 09/12 ở cả bốn chỉ báo D. Đến 11/12, cả bốn nút cũ đếm 0. Bản mới đếm 1 ở **Còn hiệu lực** và 0 ở **Mới xác nhận**. Điều kiện thị trường vẫn chặn mở vị thế mới theo quy tắc hiện hành.

## VSA và biểu đồ

VSA đọc khối lượng và biên độ so với trung vị của 20 nến trước đã chốt, dùng ý tưởng phân bậc khối lượng từ Pine. Phản ứng ở hỗ trợ hoặc kháng cự được ghi cùng ngày phát hiện, giá xác nhận, mốc vô hiệu và cửa sổ kiểm tra. Mốc đã ghi giữ nguyên trong quá trình đánh giá các nến kế tiếp. Đây là quan sát OHLCV. Quy tắc mở vị thế hiện hành dùng các điều kiện riêng.

**NVB** bị từ chối tại cản ngày 08/12 với RVOL 6,00× và xác nhận khi đóng dưới 15.800 ngày 10/12. **VCB** còn chờ đóng trên 49.350 sau nến phản ứng ngày 09/12, với mốc vô hiệu dưới 47.000. **ELC** có phản ứng cản đã mất hiệu lực và **BVB** ghi nhận khối lượng thấp 0,717× ở phiên 11/12.

Chi tiết mã đặt chart lên toàn chiều rộng. Kéo ngang để lùi phiên, cuộn trong chart hoặc dùng nút +/− để zoom, và bấm **Về hiện tại** để khôi phục cửa sổ. **Mở rộng biểu đồ** có thể đóng bằng Esc. Ba nhóm trong **Lớp biểu đồ** chứa các công tắc lớp. Khung D có tùy chọn màu khối lượng VSA. Khi xem lịch sử, các lớp phụ thuộc kế hoạch hiện tại tự ẩn. [TradingView · tham khảo thao tác biểu đồ](https://www.tradingview.com/support/solutions/43000748166-how-to-configure-your-supercharts/)

## Phân nhóm ngành

Các nhóm chi tiết gồm Cao su tự nhiên, Nhựa & sản phẩm nhựa, Phân bón, Cảng biển & vận tải biển, Hạ tầng & dịch vụ hàng không, Bao bì & đóng gói, Thiết bị điện & máy công nghiệp, Dệt may & giày dép, Điện & năng lượng, Cấp thoát nước, Vật liệu xây dựng và Xây dựng công trình. Phân loại dựa trên mã ngành cấp 4 của VNDirect và đối chiếu bảng OPVIA hoặc hồ sơ của các doanh nghiệp đa mảng. Khuyến nghị, Market Map, Money Flow và chi tiết mã đọc chung danh mục. Phân nhóm BĐS, ngân hàng, chứng khoán và thép giữ theo cấu hình trước. OPVIA là nguồn đối chiếu phân nhóm khi phát triển. [Bảng OPVIA](https://brokerdesk.opvia.vn/#bang-gia) · [Danh mục VNDirect](https://api-finfo.vndirect.com.vn/v4/industry_classification?page=1&size=500)

**Ví dụ thật trên rổ kiểm tra 45 mã.** So hai cửa sổ 5 phiên cùng mẫu tới 11/12, rổ Hóa chất gộp trước đây có 11/19 mã tăng và GTGD khớp lệnh +15,06%, được xếp **Chưa thấy sóng**. Sau chia nhóm, Cao su tự nhiên có 6/6 mã tăng và vượt rổ, trung vị giá +4,16% so với rổ +1,04%, GTGD +36,27% và vẫn tăng +76,98% nếu bỏ GVR. Nhựa có 2/5 mã tăng và GTGD −11,36%. Các kết quả phụ thuộc danh sách và độ phủ. [VNDirect · giá lịch sử](https://api-finfo.vndirect.com.vn/v4/stock_prices)

## Kiểm chứng và vòng kế tiếp

Kiểm chứng dữ liệu thật dùng mẫu 27 cổ phiếu cùng VNINDEX cho BVB, DPR và VSA, mở rộng lên 45 cổ phiếu để so nhóm ngành. Kiểm thử kiểm soát bổ sung ca giá lùi về vùng đủ biên, phân kỳ hết hiệu lực, phản ứng VSA thiếu xác nhận và ranh giới kéo/zoom. Mẫu thật này dùng để kiểm chứng các luồng và phép tính.

Chrome đã kiểm tra BVB trước và sau, DPR trong Khuyến nghị và Scanner, VSA NVB, kéo/zoom và thoát chế độ rộng bằng Esc, rồi đối chiếu sáu mã Cao su tự nhiên giữa Market Map và bộ lọc Money Flow.

Vòng tới có thể so VSA xác nhận với bộ lọc chỉ dùng giá và RVOL, ghép theo thanh khoản, xu hướng ngành và khoảng cách tới cản. Đo tỷ lệ có điểm vào đủ R:R và diễn biến 5/10 phiên trên toàn bộ rổ, gồm cả ca đứng giá hoặc giảm.

Giải nén bản production bằng Node.js 22.9 trở lên, chạy `npm start -- --port 8081` rồi mở `http://localhost:8081`.
