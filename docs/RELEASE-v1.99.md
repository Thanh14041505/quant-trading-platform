# T+ Lab v1.99.0 · Giá, khối lượng và xác nhận mẫu hình

Ngày 13/12/2026

## Chạy localhost

Dừng tiến trình cũ bằng Ctrl+C rồi chạy từ thư mục chứa `package.json`.

```sh
npm run dev -- --port 8081
```

Mở [localhost:8081](http://localhost:8081). Node vẫn đọc `.env.local` nếu có. Tham số cổng trên dòng lệnh được ưu tiên hơn `PORT`, mặc định là 8080. Cũng nhận `--port=8081` và `-- port 8081`. Sai số cổng sẽ báo lỗi để tránh vô tình mở địa chỉ khác.

Trước đây Node chạy với `--watch`. Khi nạp cấu hình, Vite tạo rồi xóa module tạm dưới `node_modules/.vite-temp`. Node phát hiện thay đổi, khởi động lại và lặp quá trình này. Trong lần tái hiện, máy thử khởi động lại 17 lần trong 9 giây. Phiên bản mới để Vite tự cập nhật giao diện. Khi đổi mã máy chủ hoặc `.env.local`, khởi động lại lệnh trên. Giữ nguyên cổng và trình duyệt để dùng lại bản lưu.

## Một nơi để đọc giá và khối lượng

Mở **T+ Scanner → Giá & volume**. Trong **Chủ đạo & hợp lưu**, mỗi mã có tóm tắt và liên kết mở đúng mã ở bảng này. Chọn **Bối cảnh phiên, dấu hiệu bất thường và ngưỡng lọc** để kết hợp hướng giá, thanh khoản, diễn giải, nhóm bằng chứng và ngưỡng sự kiện.

![Giá và khối lượng đa phiên](https://github.com/Thanh14041505/quant-trading-platform/blob/cada4aa3d6c9bd53617601503dc372ccc7f61325/docs/preview-v1.99/volume.png?raw=true)

- Mặc định mỗi mã có một dòng cho phiên chốt gần nhất, bao gồm cả phiên yên ắng. Đổi sang 3, 5, 10 hoặc 20 phiên để tra lịch sử. Chỉ lọc theo hợp lưu hiện tại ở chế độ một phiên. Mã chỉ số, dữ liệu chưa xác minh, phiên không giao dịch và phiên có dưới 20 nến tham chiếu bị loại.
- Các cửa sổ 1, 5, 10, 20 phiên cùng kết thúc tại ngày trên dòng. **Khối lượng tương đối** là bình quân trong cửa sổ chia bình quân 20 phiên ngay trước nó. **Kết quả** là biến động từ giá đóng ngay trước cửa sổ. **HS** là độ lớn dịch chuyển ròng chia tổng độ lớn các bước giá đóng cửa. Cột 1 phiên hiển thị vị trí đóng trong biên nến.
- **So hai cụm 5 phiên** dùng hai đoạn liên tiếp không chồng lấn. Khi cụm đầu tăng ít nhất 2%, khối lượng bình quân cụm sau tăng ít nhất 25% mà mức tăng giá chỉ còn từ 0 đến một nửa, ứng dụng báo đà tăng yếu dần. Các cảnh báo mất hỗ trợ, cung ở vùng cao hoặc áp lực bán được xét trước.
- **Vị trí 63 và 252 phiên** là khoảng cách từ đáy tới giá đóng chia toàn biên của từng kỳ. Chỉ diễn giải hấp thụ ở vùng thấp khi cả hai ≤25%. Nếu một kỳ ≥75% thì hạn chế mua đuổi. Thiếu lịch sử được hiển thị bằng dấu gạch.
- Các ngưỡng tùy chỉnh chỉ điều chỉnh nhãn sự kiện và tiêu chí thanh khoản. Đọc bối cảnh phiên dùng các mốc RVOL 1,3× và 0,8×, biên nến, ATR14, hỗ trợ và cản. Nếu giá giảm dưới hỗ trợ hoặc MA50 theo điều kiện cảnh báo của phiên, ứng dụng ưu tiên cảnh báo đó dù giá 5 và 20 phiên trước vẫn tăng.
- **Kế hoạch phiên tới** giữ thứ tự nhóm mua, thăm dò, theo dõi và ưu tiên cấu trúc sẵn có. Trong cùng nhóm, cầu duy trì ngoài vùng cao được xếp trước cầu mới hoặc kiểm định hỗ trợ. Mã gặp cảnh báo được xếp sau. Việc sắp xếp có thể thay đổi 5 mã hiển thị, giữ nguyên điều kiện cấp ticket, điểm chiến thuật, SL, TP và các kế hoạch đã lưu.

## Hợp lưu theo mẫu hình

Trong **Hộp · Kênh · Mẫu hình**, dùng **Thẻ tín hiệu** hiện có để kết hợp mẫu với phân kỳ, Bollinger Bands (BB), MA, mây Ichimoku, nỗ lực và vùng giá. Đổi khung ngày, tuần hoặc tháng để kiểm tra chỉ báo trên đúng khung. Vị thế 63/252 và khối lượng luôn tính bằng phiên ngày, đến ngày đầu tiên biết nến khung lớn đã chốt.

![Tín hiệu và chỉ báo lúc xác nhận](https://github.com/Thanh14041505/quant-trading-platform/blob/cada4aa3d6c9bd53617601503dc372ccc7f61325/docs/preview-v1.99/patterns.png?raw=true)

- Trong **Khuyến nghị tổng hợp → Kế hoạch phiên tới**, mở **Khi xác nhận** để đọc những gì đã biết lúc xuất hiện mẫu. Với tín hiệu cũ còn giữ mốc, mở **Hiện tại** để kiểm tra thay đổi. % từ tín hiệu vẫn đo từ giá đóng cửa tại phiên đầu tiên có thể biết xác nhận, giữ nguyên dấu cả với mẫu giảm.
- **Phân kỳ** dùng bộ kiểm tra chất lượng hiện có của RSI, MACD, MFI và CMF. Hai điểm xoay phải thuộc chính mẫu và cùng phía đáy hoặc đỉnh thích hợp. Mỗi điểm cần 3 nến bên phải để xác nhận. Phân kỳ mới có tuổi tối đa 3 nến sau xác nhận. Từ nến thứ 4 đến 20 chỉ dùng làm bối cảnh nếu chưa mất hiệu lực. Phân kỳ ngược chiều còn hiệu lực cảnh báo xung đột.
- **Xu hướng tăng** cần giá trên MA20 đang lên, MA20 trên MA50, giá trên mây và Tenkan từ Kijun trở lên. BB20 cần mở rộng với giá vượt trung tâm ít nhất 1 độ lệch chuẩn hoặc giá kiểm định rồi giữ đường giữa bằng nến hồi. Đảo chiều điều kiện cho xu hướng giảm. Mây dùng cấu hình của Scanner và các giá trị đã dịch từ quá khứ. Giá trên dải trên cách MA20 ít nhất 2,5 ATR được xem là đã giãn.
- **Ngắn hạn** cần mẫu tăng giữ mốc, hợp lưu kỹ thuật, lực cầu, vị trí phù hợp và ticket hợp lệ. **Trung và dài hạn** còn đối chiếu MA20 tuần, tháng cùng vùng giá Hold có điều kiện cơ bản. Tín hiệu giảm hướng tới quản trị vị thế đang giữ. Không tạo lệnh bán khống.
- **Sự kiện doanh nghiệp và phản ứng giá** đã được gỡ khỏi Khuyến nghị tổng hợp cùng tác vụ tự tải công bố. Bản ghi hậu kiểm cũ vẫn đọc được. Bản ghi mới đánh dấu thiếu độ phủ công bố. Lịch cổ tức VNDirect trong Fundamental & Hold hoạt động riêng.

Các quy tắc lọc và ưu tiên này chưa được kiểm định lợi nhuận ngoài mẫu. Nhiều chỉ báo có chung nguồn giá. Sự đồng thuận không cho biết xác suất thắng hay danh tính bên mua bán.
