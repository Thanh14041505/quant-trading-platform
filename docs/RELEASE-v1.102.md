# T+ Lab v1.102.0 · Đọc phiên trên Tổng quan thị trường

## Bảng giá và Nhóm ngành

Hai bảng cùng chiều cao khi nằm cạnh nhau, cả khi bấm **Xem thêm**, đổi cách xếp hay lọc mã. Danh sách ngành cuộn riêng nếu dài hơn khung. Từ chín ngành trở lên có ô tìm nhanh. Chọn ngành để lọc bảng giá, bấm lại hoặc chọn **Bỏ lọc** để xem cả rổ. Trên điện thoại hai bảng xếp dọc.

## Bản đồ nhiệt

Chọn **Khối lượng**, **GTGD khớp** hoặc **RVOL20** để thay đổi cách chọn mã và diện tích ô. Các ô cùng ngành nằm cạnh nhau. Ô lớn thể hiện giá trị lớn theo thước đo đang chọn, độc lập với mức tăng giảm giá. Di chuột hoặc dùng phím Tab để đọc chi tiết bên dưới. Chọn mã đã phân tích để mở biểu đồ.

- Khối lượng và GTGD lấy tối đa 60 mã cao nhất, thu về 30 nếu bản đồ hẹp hơn 550 px. GTGD chỉ dùng giá trị khớp thật của VNDirect đúng phiên, bỏ các bản ghi trùng, thiếu hoặc bất nhất. Nút bị mờ khi không có giá trị hợp lệ.
- RVOL20 giữ nhóm tối đa 24 mã. Mẫu số là trung bình khối lượng 20 phiên liền trước, không tính phiên chốt.
- Đổi **1, 5, 20 phiên** để xem biến động giá trên cùng bố cục. Xanh biểu thị tăng, đỏ biểu thị giảm, vàng là đứng giá và xám là thiếu lịch sử đồng bộ. Màu đậm nhạt dựa trên độ lớn biến động chia căn bậc hai số phiên. Phần trăm ghi trong ô là lợi suất cả kỳ. Bộ lọc ngành ở Bảng giá chỉ tác động lên bảng đó.

Ảnh Demo với 26 mã · [Điện thoại](https://github.com/Thanh14041505/quant-trading-platform/blob/cada4aa3d6c9bd53617601503dc372ccc7f61325/docs/preview-v1.102/heat390.webp?raw=true)

![Bản đồ nhiệt theo ngành trên máy tính](https://github.com/Thanh14041505/quant-trading-platform/blob/cada4aa3d6c9bd53617601503dc372ccc7f61325/docs/preview-v1.102/heat1440.webp?raw=true)

## Vì sao có ROE nhưng thiếu P/E và P/B?

Lượt quét giá lấy nến, còn P/E và P/B có ngày báo cáo riêng. Trước đây Tổng quan chỉ đọc bản lưu có ngày chỉ số trùng ngày giá. ROE lại được xét theo kỳ báo cáo và ngày công bố. Vì vậy hai hệ số có thể cùng trống ngay cả khi quét giá thành công.

Khi phần **Nền tảng doanh nghiệp** gần vào màn hình, ứng dụng đọc bản lưu Hold, kể cả lịch sử P/E và P/B hợp lệ. Với phiên giá trong 10 ngày gần đây, phần này tự yêu cầu chỉ số còn thiếu qua Finfo theo lô tối đa 20 mã. Quét 354 mã có thể cần 18 lô nếu thiếu toàn bộ. Kết quả không ghi đè hồ sơ Hold. Demo không gọi nguồn này.

- **Gần nhất** lấy quan sát gần nhất của từng mã đến ngày chốt, lùi tối đa 10 ngày lịch theo quy tắc Hold. Trung vị chỉ gồm hệ số dương, có độ phủ riêng. Mã có P/E âm không đóng góp vào trung vị P/E. Từng hệ số có thể gồm nhiều ngày quan sát.
- **Đúng phiên** bỏ quan sát lệch ngày. Nút chọn ngày hiện khi có dữ liệu dương cũ hơn. Nếu nguồn thiếu, dùng **Cập nhật P/E và P/B còn thiếu**. Máy chủ có thể lưu kết quả Finfo trong 6 giờ.
- ROE vẫn dùng bản lưu Hold, ngày công bố hoặc giả định trễ 60 ngày khi thiếu ngày công bố. Bấm **Fundamental & Hold** để đồng bộ số liệu báo cáo.
- Các giá trị chỉ dùng cho màn hình Tổng quan, không cấp tín hiệu mua hay đưa vào backtest.

### Đối chiếu với VNDirect

Ngày 14/12/2026, kiểm tra riêng FPT, HPG, MBB, VCB và SSI. Cả năm mã có giá đến ngày 14/12 và hệ số đến ngày 11/12. Phát lại phản hồi này trong Chromium cho kết quả **8,73× P/E** và **1,39× P/B** ở chế độ Gần nhất. Cả hai trở về 0/5 mã ở chế độ Đúng phiên. Phiên kiểm tra này không có bản lưu ROE. Kết quả chỉ đại diện cho năm mã lúc kiểm tra.

![Nền tảng doanh nghiệp với năm mã từ VNDirect](https://github.com/Thanh14041505/quant-trading-platform/blob/cada4aa3d6c9bd53617601503dc372ccc7f61325/docs/preview-v1.102/real-hold.webp?raw=true)

## Cổ phiếu nổi bật

Các tab dùng phiên đã đóng theo lịch VNINDEX, giới hạn 10 mã mỗi phía và mở biểu đồ khi mã đã phân tích.

| Góc nhìn | Cách đọc |
|---|---|
| Sát đỉnh / đáy | Mã tăng đóng cửa trong 10% trên cùng của biên cao–thấp, hoặc mã giảm trong 10% dưới cùng. Vị trí 100% là giá cao nhất. Loại biên bằng 0 và phiên không có giao dịch. |
| Chuỗi tăng / giảm | Tối thiểu 3 phiên liên tiếp cùng chiều, xét tối đa 10 phiên. Lợi suất từ giá đóng trước chuỗi tới đóng cửa hiện tại. Đứng giá, thiếu phiên hay không giao dịch đều ngắt chuỗi. |
| Co khối lượng | Tìm phiên tăng ít nhất 3%, RVOL20 ít nhất 1,5× cách đây 3 hoặc 5 phiên, ưu tiên mốc 3. Khối lượng trung bình các phiên sau giảm ít nhất 30% so với phiên tăng và phiên cuối thấp hơn phiên đầu sau tăng. Mọi giá đóng sau đó giữ ít nhất 97% giá đóng phiên tăng. Không đòi hỏi từng phiên đều giảm khối lượng. |
| Top giá | Xem song song mã tăng và giảm kèm khối lượng triệu cổ phiếu. |
| Bùng nổ / KL thấp | So sánh hai đầu RVOL20 theo ngưỡng ≥ 2× và 0 < RVOL20 ≤ 0,7×. Thanh dài thể hiện tỷ lệ lớn, độc lập với chiều giá. |

![Chuỗi tăng giảm trong rổ Demo](https://github.com/Thanh14041505/quant-trading-platform/blob/cada4aa3d6c9bd53617601503dc372ccc7f61325/docs/preview-v1.102/pair1440.webp?raw=true)

### Tác động VN-Index

Bấm **Tính theo vốn hóa HOSE** để yêu cầu danh sách cổ phiếu niêm yết và vốn hóa đúng phiên trước. Chỉ bật khi xem phiên thật đã chốt hôm nay vì nguồn danh sách niêm yết là danh sách hiện tại. Số điểm thay đổi VN-Index trên đầu bảng lấy từ chính hai giá đóng cửa chỉ số.

Khi đủ vốn hóa cho toàn bộ danh sách HOSE trả về, ước tính mỗi mã bằng mức VN-Index phiên trước nhân tỷ trọng vốn hóa phiên trước của mã trên cả danh sách, nhân lợi suất một phiên của mã. Chỉ hiển thị mã trong rổ có giao dịch và giá khớp lịch. Kết quả là ước tính vì thành phần, điều chỉnh quyền và số chia chính thức có thể khác. Tổng các thanh không đại diện mức thay đổi toàn chỉ số.

Nếu thiếu vốn hóa, bảng chỉ tính đóng góp vào nhóm HOSE có vốn hóa theo **điểm phần trăm**. Không suy rộng từ rổ quét ra điểm VN-Index. Mã không có số bị loại, không điền 0.

## Kiểm tra lại

Dùng Node 24 sau khi cài bằng `npm ci`.

```sh
node --import tsx --test tests/overview-*.test.ts tests/market-carpet.test.ts
npm test
npm run build
npm run check:size
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium npm run test:ui
npm run package:release
```
