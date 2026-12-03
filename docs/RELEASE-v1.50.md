# T+ Lab v1.50.0 — Hiệu năng hồ sơ chiến thuật

Mở Strategy Lab → Hồ sơ chiến thuật từng mã, chạy danh sách đã tải và theo dõi tiến độ theo mã và tổ hợp. Cuối lượt, giao diện ghi số tổ hợp tính mới, hồ sơ dùng lại, mã lỗi và thời gian xử lý sau khi nạp hồ sơ. Có thể dừng rồi chạy lại trong cùng trình duyệt. Mã đang tính dở sẽ được tính lại. Mỗi hồ sơ hoàn tất vẫn phải khớp với dữ liệu mã, VNINDEX, ngày chốt và cấu hình để được dùng lại.

Engine lưu tạm ngày phiên đã định dạng, giới hạn 8.192 timestamp. Bộ backtest tính thanh khoản đủ điều kiện một lần cho mỗi nến trong một lượt khung, chỉ tính chuỗi RS bổ sung khi chọn gate RS. Các quy tắc chuẩn bị dùng lại kết quả membership và chỉ tra lại nền quá khứ khi nến hiện tại thỏa điều kiện giá và RVOL của breakout. Worker trả xác nhận ngắn khi tìm được hồ sơ trùng.

## Số đo

Mẫu OHLCV đã lưu của 12 mã, mỗi mã có 800–2.000 nến đầu vào. Cùng cấu hình mặc định, trong một lượt Node cho mỗi bản, thời gian tính 768 tổ hợp từ 33,17 giây xuống 10,94 giây. Đối chiếu toàn bộ bảng chỉ tiêu và lựa chọn rule cho từng mã cho kết quả giống hệt nhau. Thời gian trên máy người dùng phụ thuộc lịch sử, CPU, trình duyệt và bộ nhớ.

Bài kiểm tra worker tái lập bằng lệnh `node --import tsx scripts/stress-exact-profiles.mjs 300 400`. Script tạo 300 mã giả lập có chuỗi giá riêng theo mã, mỗi mã 400 nến đầu vào, dùng chung VNINDEX demo. Ngày cuối được giữ ngoài kỳ nghiên cứu. Mỗi giai đoạn khởi động worker mới.

| Giai đoạn | Mã tính mới | Hồ sơ dùng lại | Giây |
| --- | ---: | ---: | ---: |
| Chạy 100 mã rồi dừng worker | 100 | 0 | 13,56 |
| Chạy lại toàn bộ 300 mã | 200 | 100 | 25,30 |
| Chạy lại lần nữa | 0 | 300 | 0,49 |

Tổng cộng đã tính mới 19.200 tổ hợp. Phép đo dùng worker Node với checkpoint trong bộ nhớ, có tính chi phí trao đổi dữ liệu giữa hai luồng. Kiểm thử cuối tới cuối cho IndexedDB và giao diện trình duyệt, cũng như đo trên dữ liệu thực toàn sàn với lịch sử dài, vẫn còn mở.
