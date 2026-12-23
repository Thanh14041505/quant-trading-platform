# Đo phễu lọc và sửa ba điểm trong luồng tín hiệu

- **Phễu lọc** (T+ Scanner, đóng mặc định): đếm mã và setup theo quyết định. Chỉ đọc, không đổi quyết định. Chưa gồm lớp Focus.
- **Breakout đỉnh mới** (cờ `alphaBlueSky`, mặc định TẮT): khi chưa có kháng cự, TP1 là mốc chốt một phần theo bội số rủi ro, không phải dự báo giá.
  Vì TP1 được đặt đủ xa, cổng R:R luôn qua; bộ lọc thật là lỗ ròng tối đa và khoảng cách SL theo ATR. Chưa backtest; chưa có thoát trailing tự động, người dùng tự dời SL.
- **Lý do chính**: setup đã kích hoạt nhưng thiếu kế hoạch được ưu tiên hiển thị hơn "không mua đuổi".
- **Focus**: tính CONT-1 là nền hợp lệ, tránh loại lệnh engine đã cho mua.
