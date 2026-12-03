# T+ Lab v1.49.0 — Hồ sơ chiến thuật theo phiên Replay

Trong Replay, chọn ngày và mã mở chart thuộc danh sách replay, bật **Tính hồ sơ chiến thuật cho mã mở chart**, rồi chọn **Phân tích tại ngày này**. Các nút lùi và tiến một phiên cũng chạy lại phép đối chiếu. Tắt tùy chọn để duyệt nhanh. Có thể bấm Dừng trong khi tính.

Bảng ngay trên chart cho biết hai ngày riêng biệt. Mốc cuối của nghiên cứu là phiên VNINDEX đã chốt liền trước ngày Replay. Nến ngày Replay được dùng để xác định mã có trigger đúng rule và khung hay chưa. Mã và VNINDEX đều cần có nến đúng hai mốc. Nếu thiếu lịch sử để chia mẫu, Replay vẫn giữ bảng mã và chart đã tính được.

Bộ nghiên cứu thử cùng 64 tổ hợp của Strategy Lab v1.48, giữ cách chọn trên 70% lịch sử đầu và đánh giá trên 30% sau. Khi có rule đứng đầu, bảng hiển thị tên, khung thời gian, số lệnh, lãi bình quân kỳ chọn, lợi nhuận ròng, drawdown và mức bằng chứng kỳ kiểm tra. Điều kiện gắn nhãn trùng Scanner. Quyền mua và các mốc của ticket vẫn theo kế hoạch tại phiên đang xem.

Hồ sơ được dựng lại theo yêu cầu cho một mã mỗi lần, dùng OHLCV đang có và cấu hình hiện tại. Kết quả được giữ cùng snapshot Replay đang mở. Hồ sơ Strategy Lab lưu trong trình duyệt và nhật ký Scanner là hai luồng độc lập. Dữ liệu đã điều chỉnh hồi tố, danh sách mã và phiên bản quy tắc từng tồn tại ngoài thực tế chưa được tái lập.

## Hai phiên để thử trên dữ liệu mẫu PAN

- 10/08/2026. Nghiên cứu chốt ngày 07/08. Rule BASE_ICHIMOKU khung D có 20 lệnh kỳ kiểm tra và trigger khớp ngày 10/08.
- 23/10/2026. Nghiên cứu chốt ngày 22/10. Cùng rule có 20 lệnh kỳ kiểm tra, return ròng 4,05% và drawdown −3,39%. Phiên 23/10 hiển thị chờ trigger.

Hai phiên trên là ví dụ chọn từ dữ liệu đã lưu để kiểm tra hành vi phần mềm. Test hồi quy thay đổi toàn bộ nến sau phiên Replay của cả PAN và VNINDEX và so sánh lại toàn bộ kết quả hồ sơ.
