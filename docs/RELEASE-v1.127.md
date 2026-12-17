# T+ Lab 1.127.0 · Theo dõi co khối lượng theo nến tăng gốc

Trong **Tổng quan → Cổ phiếu nổi bật → Co khối lượng**, mã đã xác nhận được giữ đến khi có phiên đóng cửa vượt hẳn đỉnh hoặc thủng hẳn đáy của phiên tăng gốc. Chạm biên, râu nến xuyên biên, khối lượng tăng trở lại hay giá lùi hơn 3% nhưng còn trong biên đều giữ nguyên tín hiệu.

## Quy tắc CONTRACTION-2

1. Phiên gốc đóng cửa tăng ít nhất 3% so với phiên trước, RVOL20 từ 1,5 lần bình quân 20 phiên trước đó.
2. Sau ít nhất hai phiên, khối lượng bình quân kể từ sau phiên gốc giảm ít nhất 30% so với phiên gốc và khối lượng phiên đang xét thấp hơn phiên đầu sau phiên gốc. Có thể xác nhận muộn. Cả thời gian chờ xác nhận lẫn thời gian sau xác nhận đều phải giữ biên giá.
3. Một mã chỉ có một nến gốc đang theo dõi. Nếu cùng xác nhận trong một ngày, ưu tiên nến gần nhất. Giữ mốc đó đến khi thoát. Giá quay lại vùng cũ không khôi phục tín hiệu đã kết thúc. Phiên chạy tiếp có thể là nến gốc mới nếu đủ điều kiện và có xác nhận riêng sau đó.
4. Bảng hiển thị ngày, biên giá và tuổi của nến gốc. KL khi xác nhận được giữ cố định để giải thích lý do mã vào bảng. KL từ đó là mức thay đổi của KL bình quân sau nến gốc đến phiên mới nhất so với KL nến gốc. Cuộn bảng để xem toàn bộ mã.

## Giới hạn dữ liệu

Không có thời hạn theo số phiên. Hệ thống tính lại trên lịch sử đã tải, tính đến phiên đã chốt và khớp liên tục với VNINDEX. Cần cả 20 phiên trước nến gốc. Khi nến gốc nằm ngoài lịch sử hoặc có khoảng trống, không đủ căn cứ để tái dựng tín hiệu. Phiên không khớp lệnh không được dùng để xác nhận co khối lượng. Nếu đã xác nhận, phiên không khớp lệnh không đổi trạng thái và không góp vào bình quân.

Đây là danh sách quan sát. Thay đổi này không sửa điểm mua, SL, TP hoặc sổ lệnh.
