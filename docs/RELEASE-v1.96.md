# T+ Lab v1.96 · Tải theo màn hình, kiểm thử trình duyệt và CI/CD

- Tách các màn hình, giữ bộ lọc khi chuyển tab, chỉ khởi động worker phân tích khi có giá.
- Kiểm tra kích thước tải đầu, chạy Playwright desktop và mobile, đóng gói ứng dụng kèm SHA-256 trên GitHub Actions.

## Đọc biểu đồ

Chọn **Chỉ giá và khối lượng** để tạm ẩn lớp kỹ thuật khi các vùng mua, Fibonacci và kháng cự nằm gần nhau. Mốc đo được giữ nguyên. **Khôi phục các lớp** đưa biểu đồ về đúng tùy chọn trước đó. Khi tắt các lớp tương ứng, biểu đồ bỏ qua việc tìm sự kiện Wyckoff trên 250 nến, nhận dạng mẫu nến, dựng đường xu hướng và tính vùng thanh khoản.

## Kiểm tra bản build

Dùng Node.js 24 và chạy từ thư mục gốc của dự án.

```sh
npm ci
npm test
npm run build
npm run check:size
npx playwright install --with-deps chromium
npm run test:ui
npm run package:release
```

Nếu đã có Chromium, có thể đặt biến `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` và bỏ bước tải trình duyệt. Playwright dùng Vite preview ở 127.0.0.1 cổng 4175, chặn API và kết nối bên ngoài. Ngày thử cố định, danh sách thử gồm tám mã. Mỗi luồng chạy ở 1440 × 960 và 390 × 844 trên Chromium. Đây là giả lập cảm ứng, chưa bao gồm Safari trên thiết bị thật.

- Kiểm tra lần mở đầu chưa tải các màn hình nặng hoặc worker phân tích. Mở cài đặt, đóng bằng Escape và đi thẳng đến Strategy Lab.
- Rà điểm VNINDEX bằng bàn phím, chuyển khoảng thời gian, chọn ngành, sắp xếp, sang Scanner rồi quay lại và mở Money Flow.
- Từ bảng giá vào FPT, ẩn và khôi phục các lớp, đo chênh lệch, đổi khung, phóng to, thoát và trở về danh sách đã lọc.
- Giả lập mất tệp Strategy Lab để kiểm tra khả năng trở về Tổng quan.
- Mở các màn hình qua đường dẫn trực tiếp và xác nhận lần truy cập kế tiếp nhớ màn hình đã chọn.

## Kích thước tải ban đầu

Số liệu dưới đây dùng bản build production. Tổng JavaScript tính bằng cộng số byte gzip từng tệp từ điểm vào và toàn bộ phụ thuộc tĩnh, mỗi tệp tính một lần. Không cộng các màn hình chưa mở và worker tải sau khi có giá. Mốc so sánh v1.95 có cùng dashboard.

| Phiên bản | JavaScript gzip | CSS gzip |
| --- | ---: | ---: |
| v1.94 | 600,03 kB | 29,23 kB |
| v1.95 | 605,09 kB | 31,74 kB |
| v1.96 | 286,37 kB | 21,57 kB |

Ngưỡng CI là 320.000 byte JS và 38.000 byte CSS sau nén. Tốc độ thực tế còn tùy thiết bị, mạng và dung lượng bản lưu. Khi khôi phục phiên có dữ liệu, ứng dụng có thể tải thêm worker và phần Khuyến nghị để duy trì nhật ký quan sát. Màn hình đã mở tiếp tục giữ bộ lọc và tác vụ đang chạy.

## Phân phối

GitHub Actions chạy trên PR vào `main`, khi cập nhật `main` và khi chạy thủ công. Quy trình chỉ có quyền đọc nội dung repo. Khi lỗi, báo cáo Playwright, ảnh và trace nếu có được giữ 7 ngày. Sau khi kiểm tra đạt trên `main`, mục Artifacts chứa gói `tplus-lab-<commit>` được giữ 30 ngày. Dùng bản này để chạy Node hoặc quay lại bản trước.

Tải và giải nén artifact vào thư mục mới. Dùng Linux, Node.js 24 và thay số phiên bản theo gói đã tải.

```sh
sha256sum -c tplus-lab-1.96.0.tar.gz.sha256
tar -xzf tplus-lab-1.96.0.tar.gz
npm start
```

Gói chứa giao diện đã build và mã chạy API. Cấu hình biến môi trường riêng trên máy chạy. Gói không kèm khóa, bản lưu hay dữ liệu cá nhân. Chính sách triển khai Vercel hiện có được giữ nguyên. Workflow này không tự phát hành lên production.
