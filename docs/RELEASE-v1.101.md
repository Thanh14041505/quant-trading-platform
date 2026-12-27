# T+ Lab v1.101.0 · Tổng quan thị trường

[Ảnh máy tính](https://github.com/Thanh14041505/quant-trading-platform/blob/cada4aa3d6c9bd53617601503dc372ccc7f61325/docs/preview-v1.101/desktop.webp?raw=true) · [Ảnh điện thoại](https://github.com/Thanh14041505/quant-trading-platform/blob/cada4aa3d6c9bd53617601503dc372ccc7f61325/docs/preview-v1.101/mobile.webp?raw=true)

Ảnh chụp bằng **Thử Demo** trên Chromium với 8 mã. Khối lượng của bộ demo thay đổi rất ít nên các tỷ lệ cùng làm tròn về 1,00×. Ví dụ kiểm chứng bên dưới dùng dữ liệu lịch sử riêng.

## Tìm cổ phiếu có khối lượng bất thường

Trong **Tổng quan → Bảng giá**, chọn **RVOL20**. Hai lựa chọn **Tăng mạnh** và **Giảm mạnh** vẫn xếp theo biến động đóng cửa và hiển thị KL (triệu). Tìm theo mã hoặc chọn một ngành để thu hẹp bảng. Bấm mã đã phân tích để mở biểu đồ.

RVOL20 bằng khối lượng phiên chốt chia cho trung bình cộng khối lượng của **20 phiên liền trước**. Nếu phiên hiện tại chưa chốt lúc lấy dữ liệu (trước 16 giờ Việt Nam), bảng dùng phiên chốt trước đó. Đây là so sánh cả phiên. Không ngoại suy khối lượng trong ngày.

| Lựa chọn | Kết quả |
|---|---|
| Tất cả | RVOL20 giảm dần, kể cả 0 nếu nguồn ghi nhận khối lượng 0 |
| Bùng nổ ≥ 2× | Từ hai lần mức bình quân trở lên |
| KL thấp ≤ 0,7× | Lớn hơn 0 và tối đa 70% mức bình quân, xếp từ thấp đến cao |

Các ngưỡng dùng giá trị chưa làm tròn. Mã có cùng tỷ lệ xếp theo tên. Cột hiển thị hai chữ số thập phân, thanh màu chạm mức tối đa ở 4×. Trên máy tính, di chuột vào tỷ lệ để xem khối lượng gốc.

Cần 21 phiên ngày trùng lịch VNINDEX, giá đóng cửa hợp lệ, khối lượng hữu hạn và không âm, trung bình 20 phiên dương. Tỷ lệ thiếu bị loại khỏi cả ba bộ lọc RVOL20. Bảng cho biết số mã đủ dữ liệu trong tập sau khi tìm và lọc ngành. Mã thiếu lịch sử vẫn có thể xuất hiện trong hai chế độ biến động giá.

**Ví dụ kiểm chứng** với sáu mã trong `tests/fixtures/review-prices-2026-10-23.json`. Ngày 23/10/2026, KDH có khối lượng lớn nhất (7.885.300 cổ phiếu) nhưng đạt 1,85×. PVB giao dịch 199.245 cổ phiếu, đạt 2,52× và đứng đầu theo RVOL20. Chỉ PVB qua ngưỡng 2×. RVOL cao có thể xuất hiện trên mã thanh khoản thấp và cả khi giá giảm.

## Bảy góc nhìn

Bấm liên kết có mũi tên để mở workspace. Bộ lọc tìm mã và ngành chỉ áp dụng trong bảng giá. Các mục còn lại dùng rổ khớp phiên của lượt quét, mỗi mục có điều kiện dữ liệu riêng.

| Workspace | Thông tin trên Tổng quan |
|---|---|
| Khuyến nghị tổng hợp | Số mã sẵn sàng, thăm dò, chờ hoặc bị chặn theo cùng kết luận thực thi T+. Tối đa ba mã sẵn sàng hoặc thăm dò theo thứ tự chữ cái. |
| T+ Scanner | Ba điểm sức mạnh cao nhất trong các mã trạng thái OK có điểm cùng ngày. Điểm kỹ thuật không quyết định quyền mua. |
| Hộp · Kênh · Mẫu hình | Mỗi mã qua bộ lọc T+ có tối đa một cấu trúc hợp lưu trên khung ngày. Ưu tiên hiển thị mẫu hình đã xác nhận. Mẫu hình xác nhận vẫn có thể bị chặn giao dịch. |
| T+ Market Map | Tối đa 24 mã có giao dịch với RVOL20 cao nhất. Đổi kỳ 1, 5 hoặc 20 phiên để so biến động giá mà vẫn giữ nguyên vị trí mã. Diện tích các ô bằng nhau. Bấm ô đã phân tích để xem biểu đồ. |
| Money Flow | Ba CMF20 dương cao nhất và ba CMF20 âm thấp nhất từ kết quả D20. Đây là chỉ báo theo giá và khối lượng, không đo dòng tiền khớp lệnh thực tế. |
| Fundamental & Hold | Trung vị P/E và P/B dương đúng ngày, ROE theo điều kiện công bố của Hold, kèm số mã đóng góp riêng. Bản lưu lấy sau ngày đang xem bị loại. Thiếu ngày công bố thì dùng giả định trễ 60 ngày sau kỳ báo cáo. |
| Ngoại & Tự doanh | Giá trị ròng từng bên trong 1, 5 hoặc 20 phiên. Nếu thiếu số liệu thì chỉ ghi phần có số và số lượt mã–phiên quan sát được. Mỗi bên chỉ xếp hạng ba mã mua và ba mã bán đủ cả kỳ. |

## Phạm vi dữ liệu

- Nếu thiếu dữ liệu cơ bản hoặc giao dịch tổ chức, mở workspace tương ứng, đồng bộ rồi quay lại Tổng quan. Không tự tải từ nhà cung cấp khi mở trang. Demo không trộn bản lưu thật.
- Chỉ số cơ bản và giao dịch tổ chức là thông tin tham khảo từ bản lưu. Nguồn có thể cập nhật lại lịch sử hoặc thiếu thời điểm công bố. Không dùng các bảng này để tái dựng thông tin có sẵn trong phiên hay làm đầu vào backtest.
- Bản đồ, chỉ báo và khối lượng tương đối không tạo thêm lệnh. Không thay đổi điểm chiến thuật, cổng thực thi, backtest hay cấu hình R5.

## Kiểm tra

Sau `npm ci`, chạy tại thư mục gốc với Node.js 24. Playwright cần Chromium hoặc biến `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` trỏ đến trình duyệt cục bộ.

```sh
node --import tsx --test tests/overview-rvol.test.ts tests/overview-v195.test.ts tests/market-carpet.test.ts
npm test
npm run build
npm run check:size
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium npm run test:ui
```
