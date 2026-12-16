# Từ sức khỏe thị trường đến kiểm chứng lệnh

## Tổng quan · v1.105–v1.107

1. Đọc bản tin theo ngày chốt. Kiểm tra chiều của VNINDEX với thay đổi tỷ lệ vượt MA50 trên cùng rổ sau 5 phiên. Đọc số mã có giá trước khi suy rộng.
2. Mở **Thanh khoản 5–120 phiên**. Tỷ trọng top 10/20/50 và phân vị 252 dùng giá nhân khối lượng. Từ v1.112, rổ VN30 có sẵn theo danh sách tham chiếu cố định. Các nhóm vốn hóa lớn, vừa, nhỏ chia ba theo số mã, có thể khác các bộ chỉ số chính thức.
3. Dùng **Lọc GTGD TB20** trên bảng Amihud để giới hạn rổ so sánh. Điểm cơ bản trên mỗi tỷ là trung bình của trị tuyệt đối lợi suất ngày dạng thập phân nhân 10.000 chia GTGD ngày tính bằng tỷ đồng. Trung bình phiên tăng và giảm được tính riêng. Độ lệch A bằng chênh lệch hai trung bình chia cho tổng. A dương có thể đi kèm độ nhạy giảm cao. Luôn xem hai trục và số phiên, đặc biệt ở kỳ 5 phiên. Chỉ số không cho biết lượng tiền cần để làm giá dịch chuyển.
4. Xem radar để kiểm tra từng điều kiện. Beta phiên đỏ là hệ số hồi quy lợi suất mã theo VNINDEX trên các ngày VNINDEX giảm. Khi phương sai bằng 0 hoặc có dưới 5 ngày giảm, hệ số để trống. Tín hiệu cạn cung cần đối chiếu với thanh khoản thoát.
5. Trên bản đồ ngành, trục ngang là chênh lệch lợi suất 20 phiên giữa nhóm đồng trọng số và VNINDEX. Trục dọc là thay đổi của chênh lệch đó sau 5 phiên. Vệt dùng cùng nhóm mã trong 46 phiên. Một ngành cải thiện vẫn có thể đang giảm giá.

## Replay và Sổ forward · v1.108

Trong kiểm định Scanner mở **Replay ticket T+**. Với quan sát ghi nhận trực tiếp mở **Sổ forward** ở Khuyến nghị tổng hợp. Hai nguồn tách biệt. Chọn kỳ 5, 10 hoặc 20 phiên rồi mở **Hiệu quả theo thị trường**.

Bảng đầu dùng toàn bộ tín hiệu trong tập và kỳ đã chọn. Tỷ lệ khớp tính trên lệnh đã đóng, kẹt và không khớp. Các kết quả hiệu suất dùng lệnh đã đóng. DD nối tiếp từng lệnh nên không phản ánh danh mục đồng thời. Chạm TP1 trước vẫn có thể lỗ vì chưa được phép bán.

Bảng tương tự chỉ chọn lệnh đóng cùng phương pháp, trạng thái và xu hướng. Phiên cuối kỳ đánh giá hoặc ngày thoát muộn hơn phải nằm trước ngày phát tín hiệu đích. Replay có thể dùng các tập sớm hơn. Khoảng cách Euclid dùng vị trí giá 60 phiên, ln(1+RVOL), log10 GTGD bình quân theo tỷ, log10(1+Amihud), điểm chia 30 và cộng thành phần 0,5 nếu biết cả hai ngành và khác ngành. Tối đa 50 ngày, một lệnh mỗi ngày, khoảng cách không quá 1,25.

Các ngưỡng là quy ước nghiên cứu. Cần ít nhất 30 lệnh đã đóng để hiện thống kê hiệu quả. Khoảng Wilson 95% chỉ để tham khảo vì các cửa sổ chồng lấn và một mã có thể xuất hiện nhiều lần. Không tự đổi điểm mua, tỷ trọng hay ngưỡng phát lệnh.
