# T+ Lab v1.52.0 — Order Block và Fair Value Gap

Trong chi tiết mã hoặc Replay, chọn khung D, W hoặc M ngay trên chart. Bật Order Block, Fair Value Gap hoặc cả hai. Hai lớp mặc định tắt. Vùng tăng màu xanh, vùng giảm màu đỏ. OB có viền liền, FVG có viền đứt. Mở bảng Vùng SMC còn hiệu lực dưới chart để xem giá, ngày nến gốc, phiên xác nhận và trạng thái đã chạm. Bảng liệt kê cả vùng ngoài thang giá hiện tại.

## Quy tắc vẽ

- Với mỗi khung, app chọn ba vùng còn hiệu lực được xác nhận gần nhất cho từng loại và từng hướng. Vì vậy có tối đa sáu OB và sáu FVG khi bật cả hai.
- OB dùng ngưỡng ZigZag trong Cài đặt. Sau khi giá đóng cắt qua swing đã được xác nhận ở nến trước, tìm nến ngược hướng gần nhất trong 60 nến trước có biên high–low từ 1,2% giá đóng. Lấy toàn bộ biên nến đó và kiểm tra biên xa vẫn giữ qua phiên xác nhận. Sau đó, một close dưới đáy OB tăng hoặc trên đỉnh OB giảm làm vùng hết hiệu lực. Một nến gốc chỉ cấp một OB mỗi hướng.
- FVG dùng khoảng trống giữa nến thứ nhất và thứ ba. Với vùng tăng, low nến thứ ba cao hơn high nến thứ nhất ít nhất 1,2% high đó. Với vùng giảm, high nến thứ ba thấp hơn low nến thứ nhất ít nhất 1,2% low đó. Vùng giữ nguyên biên khi được lấp một phần và biến mất khi giá chạm hoặc xuyên hết biên xa.
- Chỉ nến đã chốt của khung đang xem cập nhật trạng thái. OB và FVG bắt đầu vẽ tại phiên xác nhận. Với tuần hoặc tháng ngắn do ngày nghỉ, có trường hợp phải đợi phiên giao dịch đầu tiên ở kỳ mới. Replay giới hạn dữ liệu theo phiên đã chọn. Các hình chữ nhật thể hiện vùng còn hiệu lực tại snapshot đang xem.
- Đây là lớp quan sát cấu trúc theo OHLCV. Ticket SMC hiện hữu có quy tắc chọn vùng vào lệnh riêng.

## Kiểm tra trên mẫu VSC

Ở ngưỡng swing 6,5%, Replay 04/01/2024 xác nhận OB tăng khung D với nến gốc 02/01, biên 14.087–14.649 đồng trên chuỗi giá đã điều chỉnh. Khi lùi về 03/01, OB này chưa xuất hiện. Cùng snapshot ngày 04/01, số vùng OB và FVG cộng lại lần lượt là 12 trên D, 10 trên W và 8 trên M. Ngưỡng swing và các lần điều chỉnh giá của nhà cung cấp có thể ảnh hưởng kết quả đối chiếu.
