# T+ Lab v1.76.0 — Xem lại shortlist đã bàn giao

## Luồng sử dụng

1. Mở **Khuyến nghị tổng hợp → Kế hoạch phiên tới** sau khi nến ngày đã chốt. Giữ các mã muốn theo dõi trong top 5 và bấm **Bàn giao**. Có thể lưu cả một phiên không có mã.
2. Mở **Bàn giao dịch → Theo dõi trong phiên → Kế hoạch đã lưu**. Chọn phiên, giờ ghi và rổ gốc. Có thể tải thêm giá D1 của các mã đã chọn nếu rổ hiện tại thiếu giá.
3. Đọc lý do và việc cần quan sát lúc bàn giao bên cạnh diễn biến sau phiên. Mở **Rổ, cấu hình và chi phí gốc** để biết phạm vi và ngưỡng áp dụng. Phiên đã lưu v1.75 chỉ có ngày và mã được đánh dấu thiếu mốc gốc.

Lần bàn giao đầu theo ngày tín hiệu, chế độ, rổ, cấu hình và phiên bản quy tắc được lưu trong IndexedDB của trình duyệt. Quét lại cùng khóa mở bản đã bàn giao, đồng thời cho xem kết quả tính hiện tại ở Khuyến nghị. Đổi rổ hoặc cấu hình tạo khóa khác. Hạng gốc giữ nguyên khi bỏ chọn một vài mã. Thứ tự ưu tiên giờ có quy tắc rõ cho mã thiếu radar, tránh đổi kết quả khi cùng dữ liệu đến theo thứ tự khác.

## Đọc hậu kiểm

- **WATCH** theo dõi trong 5 phiên đóng cửa theo lịch VNINDEX. Với mã chưa có ticket, app ghi lần đầu thấy ticket có vùng hợp lệ, kể cả ticket vẫn chờ. Tỷ lệ lên BUY/PROBE đọc riêng. Bằng chứng lấy từ bàn giao hoặc nhật ký Scanner cùng cấu hình, cùng rổ và nguồn. Hiển thị số phiên đã qua và số phiên quan sát được. Thiếu lượt quét cùng điều kiện làm giảm độ phủ.
- **BUY/PROBE** so giá mở phiên giao dịch kế với vùng đã giới hạn bởi giá mua tối đa và với xác nhận gốc. Ghi riêng vượt trần, dưới vùng, thiếu xác nhận, hết hạn, thiếu giá hay chưa có phiên tiếp theo. High/low giao vùng chỉ xác nhận đã chạm. App dùng mốc giờ mở 09:00 giờ Việt Nam để nhận diện bản ghi muộn khi có lịch thực tế. Bản ghi muộn nằm ngoài thống kê triển khai.
- **Kết quả giả lập** chỉ tính khi mô hình cho phép vào ở giá mở. Giữ phí đã lưu, báo ngày thoát, lợi suất ròng và diễn biến bất lợi. Theo quy ước D1 của app, chỉ xét thoát từ phiên thứ tư tính cả phiên vào. TP và SL cùng nến không rõ thứ tự hoặc chạm trong thời gian chưa có phiên thoát khả dụng không được gán lợi suất.
- **Đối chứng** ghép top 5 theo hạng gốc với hạng 6 trở đi trong cùng bản, theo nhánh và dải thanh khoản. Mẫu số của BUY/PROBE, WATCH và lợi suất để riêng. Có báo số mã thiếu nhóm ghép hay thiếu bằng chứng. Khi tổng hợp nhiều ngày, các đợt liên tiếp có định danh chỉ tính một lần. Việc thống kê không yêu cầu phải chọn cả 5 mã.

## Hai ca đã xem trên giao diện

- **HPG, 03/12/2026.** Từ snapshot giá VNDirect của 27 mã, mình bỏ chọn hai mã còn lại, bàn giao riêng HPG ở hạng 2. HPG còn chờ đóng trên 20.300 đồng với RVOL ≥1,3× và vị trí đóng đủ cao trong nến. Kế hoạch gốc chưa có ticket. Tải lại trang, đổi sang rổ 4 mã, lưu shortlist trống rồi chọn lại rổ 27 mã đều mở được đúng HPG và lý do gốc. Cửa sổ 5 phiên chưa bắt đầu ở thời điểm kiểm tra.
- **CMG, 30/11 → 01/12.** Trong **Replay giá**, ghim mốc RELIEF của ngày 30/11 rồi tiến một phiên. Vùng giá gốc 17.050–17.360 đồng và trần xấp xỉ 16.950 đồng đã khiến ticket không khả thi từ đầu. Ngày 01/12 mở 17.400 đồng. Replay hiển thị vượt trần khoảng 450 đồng và để trống lợi suất tại giá mở. CMG thuộc nhóm bị chặn trong Scanner. Ca này dùng OHLCV thật được tái lập theo ngày, không phải một shortlist đã được bàn giao trước phiên 01/12.

Các test tự động dựng riêng tình huống WATCH có và thiếu quan sát, giá mở vượt trần, hết hạn, thiếu nến đúng ngày, thay đổi cơ sở giá, TP/SL cùng nến và điều kiện thanh toán. Hai ca trên dùng giá lịch sử hiện có từ VNDirect. Chưa có cửa sổ 5 phiên quan sát tiến cứu hoàn tất từ lúc phát hành tính năng này và chưa có giao dịch thực để đối chiếu.

## Cho vòng review sau

Đối với các phiên và rổ đã khóa trước giờ mở kế, **top 5 có cho nhiều cơ hội vào đúng giá hơn nhóm cùng trạng thái và cùng thanh khoản ở hạng 6+ hay không?** Đếm riêng số setup lên ticket, số ticket có thể vào, tỷ lệ thực sự có dữ liệu quan sát và trung vị sau phí. Giữ cùng quy tắc thanh toán, gộp đợt trùng, giữ vài giai đoạn ngoài mẫu và phân tích tỷ lệ thiếu dữ liệu trước khi đổi cách xếp hạng.
