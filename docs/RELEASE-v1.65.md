# T+ Lab v1.65.0 · Độ phủ dòng tiền theo ngành

**Fundamental & Hold → Chu kỳ & tích sản** hiển thị số mã đủ dữ liệu trên toàn bộ phạm vi của từng dòng. Bấm tên ngành để xem mã nào vào mẫu và lý do của từng mã thiếu. Chu kỳ ngành chỉ gắn pha khi có **ít nhất 3 mã và đạt từ 70% độ phủ**. Cách này xử lý ca v1.64 có thể gắn “Dẫn dắt” khi RS60 thực chất chỉ do một mã cung cấp.

## Thử ngay trong app

Giải nén vào thư mục riêng. Trong `tplus-lab` chạy:

```sh
npm ci
npm run dev -- --port 8081
```

Mở [localhost:8081](http://localhost:8081). Dùng lại đúng địa chỉ và cổng đang dùng nếu muốn đọc dữ liệu đã lưu trước đó.

1. Mở **Fundamental & Hold → Chu kỳ & tích sản** và bấm **Thử mẫu độ phủ ngành**. Bảng chuyển sang dữ liệu giả lập phiên **30/09/2026** ngay trong phần chu kỳ.
2. **Nhóm A** hiện **3/4 · 75% · Dẫn dắt**. **Nhóm C** hiện **4/4 · 100% · Phân phối**. **Nhóm B** chỉ có **1/4 · 25%**, nên hiện **Thiếu độ phủ**.
3. Bấm **Nhóm B** để xem BM2 thiếu nến phiên đang xem, BM3 có nến nhưng không có giao dịch và BM4 chưa tải giá. BM1 vẫn hiện RS60 và CMF20 riêng để đọc bằng chứng quan sát được.
4. Bấm **Về dữ liệu của tôi**. Mẫu chỉ đổi phần chu kỳ, không lưu vào snapshot, danh sách Hold hay Scanner. Với dữ liệu thật, đặt danh sách mã ở **Danh sách Hold**, tải **OHLCV Hold** và đồng bộ phân ngành nếu cần.

## Cách đọc mẫu

Mẫu số lấy từ **Danh sách Hold đang chọn**, bao gồm mã chưa tải hoặc không được sử dụng. Các mã có trong cache nhưng ngoài danh sách không đi vào phép tính. Ngành được nhóm theo mã ngành. Trường hợp chưa phân ngành vẫn hiện trong độ phủ toàn danh sách để có thể kiểm tra mã thiếu.

Phiên đối chiếu là nến VNINDEX đã chốt gần nhất tại hoặc trước ngày tra cứu. Thời điểm lấy dữ liệu được giữ riêng cho từng chuỗi để ảnh chụp trong phiên vẫn ở trạng thái tạm tính. Mỗi mã dùng 61 nến chung phiên với VNINDEX cho RS60, phải có giao dịch phiên cuối và đủ dữ liệu tính CMF20. MA20, đáy mới 60 phiên, drawdown, RS60 và CMF20 của hàng tổng hợp dùng cùng tập mã. Hồi đỉnh chỉ tính nhịp đã hoàn tất, kèm số mã đóng góp vào kết quả. Định giá và điểm năng lực doanh nghiệp của Hold dùng dữ liệu riêng.

Các pha là mô tả tập mã đủ dữ liệu theo danh sách và phân ngành đang chọn. Khi tra quá khứ, danh sách và phân ngành vẫn là phạm vi hiện tại. Mức độ đại diện của tập Hold có thể khác phạm vi của chỉ số ngành toàn sàn. RS60 dùng mức thay đổi tương đối với VNINDEX. Nếu mọi nguồn cùng thiếu một phiên, cần lịch giao dịch độc lập để phát hiện. CMF20 là chỉ báo giá–khối lượng.

## Cảnh báo lịch giá ở Market Map

Nếu chuỗi giá mã có phiên giao dịch trong cửa sổ đang xét mà VNINDEX thiếu ngày đó, Market Map báo ngày và mã phát hiện lỗi. Cửa sổ RS/đà và cửa sổ tương quan được kiểm tra theo lịch riêng. Nến có khối lượng bằng 0 được ghi là chưa giao dịch và không tạo tín hiệu dòng tiền hoặc chuyển nhóm.

## Kiểm chứng

607/607 test đạt. TypeScript và production build thành công. Chromium đã kiểm tra mẫu mỏng, dữ liệu bổ sung đủ ngưỡng, nến tạm tính, ngày tra cứu, danh sách Hold và màn hình 390 px. Lượt tải giá trực tuyến ngày kiểm tra trả 400 nến VNDirect mỗi mã cho VNINDEX, ACB, FPT và HPG đến 27/11/2026. Mẫu ba cổ phiếu này đủ cửa sổ RS20/60/120 và tương quan ở cả ba cửa sổ. Vite vẫn cảnh báo kích thước bundle chính.

## Checklist roadmap

- [x] **Độ phủ pha ngành** · Cùng mẫu cho RS60, CMF20 và độ rộng. Xem được lý do thiếu đến từng mã.
- [x] **Lịch giá Market Map** · Đối chiếu ngày giao dịch với VNINDEX và xử lý riêng nến không có khối lượng.
- [ ] **Hold theo kỳ báo cáo** · Hiển thị cơ sở và kỳ của từng chỉ tiêu. Xử lý riêng checklist đang có dữ liệu khác quý và kiểm định với ngày công bố thực tế.
- [ ] **Ngoại × Tự doanh** · Thêm nguồn và phạm vi khớp lệnh/thỏa thuận theo dòng để đo độ phủ của cả hai trục.
- [ ] **VSA/Wyckoff và mẫu giá** · Tiếp tục nối các chiến thuật còn thiếu vào backtest đúng rule.
