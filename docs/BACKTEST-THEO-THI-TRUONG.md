# Backtest theo trạng thái thị trường
**Mục đích:** biết trạng thái hiện tại hợp chiến thuật nào, mã nào.
- 5 trạng thái theo MA50/MA200 của VNINDEX và độ rộng MA50; đổi trạng thái sau 3 phiên.
- Vào ở giá mở cửa phiên sau; giữ tối thiểu 3, tối đa 10 phiên; cắt lỗ 2×ATR theo giá đóng cửa; phí 0,4%.
- Mã ít lệnh được co về trung bình ngành (k = 30).
- Hạn chế: thiên lệch sống sót, ngưỡng chưa tối ưu, chưa walk-forward, không dùng setup của Scanner.
