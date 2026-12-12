# T+ Lab v1.89 · Đối chiếu quyết định và chi phí giao dịch

- Mở chi tiết mã để đối chiếu Scanner với bộ lọc Focus hoặc ticket cấu trúc. Thử giá vào trên 100 cổ phiếu và xem rủi ro ròng.
- Phí và thuế tính trên giá khớp sau trượt giá. Vùng vào được chặn tại giá tối đa của ticket.

Chi phí mua bằng giá tham chiếu nhân (1 + trượt giá) nhân (1 + phí mua). Số tiền bán về bằng giá tham chiếu nhân (1 − trượt giá) nhân (1 − phí bán − thuế bán). R:R ròng dùng cùng hai hệ số cho SL và TP1. Kịch bản thận trọng của Portfolio vẫn nhân đôi trượt giá.

Kế hoạch đã lưu giữ hệ số cũ. Lịch sử đánh giá Khuyến nghị dùng khóa FILL-1 cho phiên mới. Các ngưỡng sát biên có thể thay đổi do tính phí trên giá khớp. Vùng giá là khoảng phân tích trước khi làm tròn bước giá theo sàn.
