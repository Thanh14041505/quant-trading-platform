# Toàn cảnh đa khung (trang Tổng quan)

**Vì sao làm:** các workspace chạy rời nhau, cuối ngày không có một chỗ trả lời "tiền đang ở đâu, nên xem mã nào".

- Khung 1/5/20/60 phiên: biến động VNINDEX, % mã tăng, ngành (trung vị), tỷ trọng giá trị giao dịch so với nền trước đó, mã mạnh hơn chỉ số.
- Trạng thái: xu hướng MA10/20/50 kết hợp độ rộng MA50. Ngưỡng 35%/50% là quy ước ban đầu, **chưa backtest**.
- "Nên xem trước": mỗi khung 5/20/60 dẫn dắt +1, thuộc ngành đang hút tiền +1, Scanner cho hành động +2.
- Chỉ là bối cảnh, không đổi cổng mua. Logic ở `src/overview/horizons.ts`.

## Bổ sung: ba rổ, theo dõi thay đổi, kiểm chứng
- Ba rổ (T+, trung hạn, dài hạn/cổ tức) đọc từ báo cáo Khuyến nghị để không tạo ra hai nguồn sự thật.
- Mã vào/rớt: tính lại danh sách trên dữ liệu đã cắt phiên cuối, không cần lưu lịch sử.
- Kiểm chứng: các đợt 5 phiên không chồng lấn. Có thiên lệch sống sót (rổ hiện tại), chưa gồm phí, thanh khoản, điểm Scanner.
