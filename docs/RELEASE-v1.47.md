# v1.47.0 · Bối cảnh thị trường và phương pháp theo mã

Trong T+ Scanner → Bảng Scanner, chọn “Mọi bối cảnh thị trường / mã” rồi chọn kịch bản. Mở mã để xem regime VNINDEX, RS20/60, trạng thái D/W/M, ngày D lấy lại MA20, mốc W đã vượt và đáy làm hỏng luận điểm. CSV lưu trường Market_context_v1. Độ rộng trên chi tiết mã tính từ các kết quả đã phân tích có cùng ngày và đủ dữ liệu xu hướng D.

## Điều kiện nghiên cứu

- D dùng SMA20/50, W dùng SMA10/20 và M dùng SMA6/12. Xu hướng tăng yêu cầu close trên SMA nhanh, SMA nhanh trên SMA chậm và SMA nhanh tăng so với nến trước. Xu hướng giảm dùng các bất đẳng thức ngược lại. Tách “đan xen” và “thiếu mẫu”.
- Đọc các khung đã chốt theo thời điểm nhận feed. Với tuần/tháng ngắn do ngày nghỉ, tái dùng thời điểm biết nến đã chốt của closedFrameSeries. Yêu cầu ít nhất 200 nến VNINDEX và ngày chốt trùng với mã. Nếu hai snapshot giao phiên khác nhau, bối cảnh là thiếu dữ liệu.
- D phục hồi yêu cầu close trên MA20, cao hơn close cách 5 phiên và có ít nhất một close ở hoặc dưới MA20 trong 5 phiên trước. Ngày lấy lại MA20 tính từ lần vượt gần nhất.
- W đảo chiều tăng cần hai đỉnh thấp dần và hai đáy thấp dần trên ZigZag W theo ngưỡng SMC của người dùng. Sau khi đủ các pivot xác nhận, W phải đóng vượt đỉnh thấp gần nhất từ bên dưới. Hiệu lực đến hết tuần thứ 12 sau tuần break hoặc đến một close W dưới đáy đã ghi. Ngày biết sự kiện dựa trên lịch nến khả dụng. Nhãn “W đảo chiều tăng · D phục hồi” đòi hỏi ngày D lấy lại MA20 sau ngày biết sự kiện tuần.
- D hồi khi W còn giảm và chưa có break W còn hiệu lực → ưu tiên xem rule hồi ngắn, reclaim/phân kỳ. Trong Bear hoặc Strong Bear, D và W tăng, RS20/60 đều dương → ưu tiên retest MA/Ichimoku. Các kịch bản phục hồi được xét trước trường hợp leader ngược thị trường. M được hiển thị độc lập để nhận biết xung đột dài hạn.
- Trong Bull/Strong Bull, cả D/W/M tăng mới gắn nhãn thuận xu hướng. Sideways kèm W đan xen ưu tiên Wyckoff/BB. Thị trường yếu thiếu bằng chứng cho ngoại lệ được ghi phòng thủ. Các trường hợp còn lại là đan xen.
- Xếp phương pháp trong các họ đã chọn theo thứ tự: có setup, tỷ lệ bằng chứng dẫn dắt đạt, phù hợp bối cảnh, tỷ lệ bằng chứng xác nhận, ID. Khi có một ứng viên phù hợp bối cảnh nhưng bằng chứng dẫn dắt thấp hơn, chi tiết mã hiển thị phương án đó ở dòng riêng. Thay đổi này tác động bảng phương pháp, không thay công thức ticket, cap hay quyền mua.

## Kiểm định

Replay VIX ngày 14/04/2025: W đã xác nhận ngày 21/02, D lấy lại MA20 ngày 14/04. VIX ngày 21/04/2025: RS20 khoảng +11,75%, RS60 +36,59%, D/W tăng trong Strong Bear. Scanner mặc định cho BLOCKED cả hai ngày. Hai ví dụ chọn từ lịch sử để thử nhận diện bối cảnh; chưa kiểm định hiệu suất đầu tư.

Mẫu provider-sample 12 mã có 6 mã chưa đồng bộ phiên chốt với benchmark. Sáu mã còn lại có 1 hồi D trong W giảm, 2 thị trường đi ngang với W đan xen và 3 trường hợp khác. Phương pháp đứng đầu giữ nguyên trên cả 12 mã. Test tổng hợp kiểm tra trường hợp bối cảnh thực sự đổi thứ tự hai phương pháp ngang bằng về bằng chứng dẫn dắt, cutoff intraday, thời điểm xác nhận pivot, hủy và hết hạn.

Nguồn nền cho phép so hiệu suất mã với chỉ số: [StockCharts ChartSchool – Price Relative](https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-indicators/price-relative-relative-strength). Các cửa sổ, quy tắc kết hợp và thời hạn trên là thiết kế của app. Phân ngành/độ rộng ngành vẫn xem ở Market Map. Chưa đưa lịch sử ngành point-in-time vào bộ xếp phương pháp.
