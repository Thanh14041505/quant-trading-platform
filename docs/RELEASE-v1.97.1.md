# v1.97.1 · Tải tiếp lịch sử định giá trong Fundamental & Hold

## Sử dụng

1. Dừng Node cũ trước khi cập nhật. Chạy lại cả máy chủ và giao diện, ví dụ `npm run dev -- --port 8081`. Dùng đúng địa chỉ, cổng và hồ sơ trình duyệt cũ để đọc được IndexedDB.
2. Mở **Fundamental & Hold**. Nếu danh sách có mã chưa có dữ liệu doanh nghiệp, bấm **Đồng bộ cơ bản**.
3. Bấm **Tải lịch sử P/E, P/B cả danh sách**. Thanh tiến độ tách riêng mã dùng lại, tải mới, thiếu chỉ tiêu và lỗi. Bấm **Dừng tác vụ** rồi bấm lại nút tải để tiếp tục những mã còn thiếu. Việc tải tiếp cần trình duyệt cho phép lưu IndexedDB.
4. Với danh sách trên 10 mã, Hold chờ người dùng chọn tải lịch sử. Vẫn có thể tải lại riêng một mã từ màn hình chi tiết. Máy chủ có thể dùng lại phản hồi cùng truy vấn trong 6 giờ.

## Đo trên danh sách 355 mã

Ngày chốt chung 11/12/2026, khoảng yêu cầu 10 năm. Số lượt gọi chỉ tính phần lịch sử P/E và P/B.

| Tình huống | Lượt gọi | Kết quả |
| --- | ---: | --- |
| Cách cũ, ước tính từ số dòng từng chỉ tiêu với 500 dòng mỗi trang | 3.032 | GEX, FTS và HCM cần 10 lượt mỗi mã |
| Máy chủ Node gọi VNDirect Finfo khi chưa có dữ liệu lưu | 36 | 48,87 giây cho 1.330.570 quan sát, 352 mã có cả hai chỉ tiêu |
| Chromium phát lại phản hồi đã đo, có sẵn 77 mã theo định dạng v1.97 | 28 | Bỏ qua đúng 77 mã, kiểm tra 278 mã còn lại |
| Tải lại trang và bấm lại sau khi đã lưu | 1 | Chỉ yêu cầu DMX thiếu P/E, CK8 thiếu P/B và VDV thiếu cả hai |

Thời gian trên máy chủ chưa tính tải OHLCV, đồng bộ cơ bản, lưu IndexedDB hay hiển thị biểu đồ. Số lượt gọi và thời gian thực tế tùy ngày chốt, mạng, phân trang, dữ liệu nguồn và các lần thử lại. Có cả hai chuỗi cũng chưa đảm bảo đủ mẫu dương cho từng cửa sổ định giá.

## Cách xử lý

- Máy chủ dùng `/api/finfo?action=valuation` lấy hai chỉ tiêu từ VNDirect, tối đa 10 mã chung khoảng ngày mỗi lô, hai lô đồng thời. Đọc trang kế tiếp khi cần và kiểm tra phân trang, mã, chỉ tiêu, ngày, giá trị trước khi lưu.
- Từng lô được lưu theo mã. Hold dùng lại lịch sử hoàn tất cùng kỳ, kể cả định dạng cũ. Với kỳ mới trong vòng 30 ngày từ lần tải đầy đủ, Hold đối chiếu thêm một tuần dữ liệu cũ. Nếu không khớp, ứng dụng tải lại toàn kỳ cho mã liên quan. Điều chỉnh xa hơn có thể chưa phản ánh cho đến lần tải đầy đủ kế tiếp.
- Cửa sổ tải thường là 10 năm. Tab **Chu kỳ & tích sản** bắt đầu từ 01/01/2020 và giữ phần lịch sử dài hơn đã có. Worker chỉ nhận dữ liệu thay đổi. Công thức định giá, chấm điểm, SL và TP được giữ nguyên.
- Khi gặp giới hạn HTTP 429, ứng dụng dừng lấy thêm lô. Chờ theo thông báo nguồn rồi bấm tải lại. Nếu máy chủ báo chưa hỗ trợ lịch sử theo lô, cần khởi động lại Node với mã nguồn mới.

Đã đối chiếu riêng FTS bằng cả hai cách gọi. Toàn bộ 2.244 cặp ngày và giá trị cho mỗi chỉ tiêu cùng thống kê 1, 3, 5 và 10 năm đều khớp.
