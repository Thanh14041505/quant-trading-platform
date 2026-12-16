# v1.112.0 · Đọc dòng tiền và tìm mã Hold có cổ tức

## 1. Xác định dòng tiền và độ rộng

1. Vào **T+ Scanner**, chọn rổ và quét giá ngày. Chọn rổ đủ rộng vì kết luận chỉ mô tả các mã đã quét. Chờ phân tích xong.
2. Mở **Tổng quan** hoặc **T+ Scanner → Market Health**. Đọc thẻ **Trạng thái dòng tiền** và phần **Ưu tiên nghiên cứu**. GTGD tăng cũng có thể là bán tháo. Hãy xem thêm tỷ trọng GTGD mã tăng và độ rộng.
3. Đọc thẻ **VNINDEX và độ rộng**. Nếu VNINDEX tăng mà trên một nửa số mã giao dịch giảm, thẻ báo **Xanh vỏ đỏ lòng**. Ở chiều ngược lại, thẻ báo **Đỏ vỏ xanh lòng**. Mã đứng giá vẫn nằm trong mẫu số. Cảnh báo hiện số lần cùng phân kỳ trong tối đa 5 phiên đủ mẫu gần nhất.
4. Mở **Đối chiếu 1, 5, 20 phiên và quy tắc phân loại**. So bình quân đều, trung vị và số mã tăng, ngang, giảm. Mức **Rõ rệt** cần từ 60% mã ngược hướng và chênh lệch giữa chỉ số với bình quân rổ ít nhất 0,5 điểm phần trăm theo chiều chỉ số. Không suy ra đóng góp điểm của từng mã khi thiếu trọng số.

Mỗi kỳ cần ít nhất 5 mã có giao dịch ở phiên cuối và phủ ít nhất 70% rổ cùng lịch VNINDEX. GTGD 5/20 so bình quân 5 phiên mới nhất với 20 phiên liền trước trên cùng tập có dữ liệu. Dùng GTGD khớp khi đủ lịch, nếu thiếu thì dùng giá nhân khối lượng nhất quán cho cả hai kỳ của mã đó. Tỷ trọng GTGD bên tăng lấy giá nhân khối lượng của nhóm tăng chia tổng hai nhóm tăng và giảm. Mức tập trung top 10 tính cả mã đứng giá.

| Trạng thái theo thứ tự xét | Hướng nghiên cứu |
|---|---|
| Bán tháo | Chờ đáy mới giảm và phiên hồi có xác nhận |
| Áp lực phân phối | Theo dõi gãy nền, bảo vệ vị thế |
| Cạn thanh khoản | Tìm nền cạn cung, kiểm tra độ nhạy giảm và khả năng thoát |
| Dòng tiền chọn lọc | So sức mạnh tương đối của ngành và chờ kiểm định hỗ trợ |
| Cầu suy yếu | Tìm mã chịu được phiên giảm và chờ độ rộng cải thiện |
| Dòng tiền bùng nổ | Kiểm tra vượt đỉnh 20 phiên với RVOL từ 1,3 lần |
| Phục hồi diện rộng | Theo dõi nhịp kiểm định MA20 |
| Cân bằng | Theo dõi vùng hỗ trợ đã được kiểm định |

Khi thiếu dữ liệu hoặc không có giao dịch tăng, giảm để so sánh, hệ thống báo **Thiếu mẫu**. Các ngưỡng là quy tắc sàng lọc, chưa được kiểm chứng về lợi nhuận và không tự kích hoạt lệnh.

## 2. So VN30 và ba nhóm vốn hóa

1. Tại **Tổng quan → Dòng tiền · Thanh khoản và phân bổ**, mở **Phân bổ theo vốn hóa và VN30**. Với dữ liệu thật, app tự tải vốn hóa Finfo khi mở lần đầu. Nếu nguồn lỗi, chọn **Tải lại vốn hóa rổ**. Bảng VN30 dùng giá và khối lượng nên vẫn đọc được khi thiếu vốn hóa.
2. Chọn **5, 10 hoặc 20 phiên** để so với cùng số phiên liền trước. Mỗi mã cần đủ cả hai kỳ và có giao dịch phiên cuối. Đọc GTGD bình quân ngày, tỷ trọng, thay đổi tỷ trọng theo điểm phần trăm, thay đổi GTGD, giá bình quân đều, tỷ lệ mã tăng và Amihud 20 trung vị.
3. Xem nhóm tăng tỷ trọng mạnh nhất. Chỉ ghi nhận thêm xác nhận khi GTGD tuyệt đối và giá bình quân cùng tăng, ít nhất một nửa số mã tăng. Tỷ trọng tăng một mình có thể do phần còn lại giảm giao dịch. GTGD là ước tính hai chiều, không đo mua ròng.
4. Mở dòng **GTGD dẫn đầu** để xem các thành viên và chọn mã đã phân tích để mở chi tiết. Kiểm tra số mã có dữ liệu và danh sách thiếu trước khi so sánh.

Ba nhóm lớn, vừa và nhỏ chia gần đều theo thứ hạng vốn hóa trong mẫu Finfo. Cần ít nhất 9 mã và 70% rổ có vốn hóa hợp lệ không quá 7 ngày đến phiên chốt. Tỷ trọng ba nhóm dùng tổng GTGD phần có vốn hóa. VN30 và ngoài VN30 dùng tổng GTGD toàn bộ phần có giá hợp lệ. Hai bảng có thể có mẫu số khác nhau.

Rổ VN30 tham chiếu cố định theo danh sách người dùng cung cấp, không tự cập nhật khi cơ cấu và không tái dựng thành phần lịch sử. Muốn đủ 30/30, thêm các mã còn thiếu vào danh sách quét.

ACB, BID, BSR, CTG, FPT, GAS, GVR, HDB, HPG, LPB, MBB, MCH, MSN, MWG, SAB, SHB, SSB, SSI, STB, TCB, TCX, VCB, VHM, VIB, VIC, VJC, VNM, VPB, VPL, VRE.

## 3. Tìm cổ phiếu vùng giá thấp có cổ tức tiền mặt

1. Quét giá thật sau khi chốt phiên, tối thiểu 252 nến ngày. Chọn từ 756 phiên nếu muốn đánh giá đủ ba năm giao dịch.
2. Vào **Khuyến nghị tổng hợp → Hold dài hạn → Cấu trúc giá + cổ tức**. Chọn **Quét cổ tức**. Không cần đồng bộ P/E hay P/B trước. Nên quét lại sau khi nâng cấp vì bản cũ có thể chưa lưu giá gốc.
3. Mở **Cân nhắc gom**. Đọc tiền mặt thường trên mỗi cổ phiếu, lợi suất, vị trí giá trong hai khung, đáy 20 phiên, MA20 và trần xem xét. Bấm mã để xem chi tiết. **Tổng quan → Khuyến nghị phiên** hiển thị tối đa ba mã đạt của rổ Scanner.
4. Nếu chưa thấy mã mong muốn, nhập mã vào **Tìm mã Hold**, chọn **Xem cả mã chờ** hoặc mở **Thiếu dữ liệu**. Kiểm tra mục **Điều kiện gom, vùng giá và nguồn chi trả**. Bảng **PTKT + cơ bản** vẫn có tiêu chí riêng.
5. Với rổ Hold độc lập, vào **Fundamental & Hold**, nhập danh sách, bấm **Tải OHLCV Hold**, mở **Cổ tức** rồi bấm **Quét cổ tức**. Rổ này có thể khác danh sách ở Tổng quan.

### Cách đọc kết quả

- Vị trí bằng khoảng cách từ giá đóng cửa đến đáy chia cho biên đỉnh đáy của nến điều chỉnh. Yêu cầu vị trí không quá 35% cả trong 252 phiên và khung dài nhất có đủ 756, 504 hoặc 252 phiên. Nếu chỉ có 252 phiên thì hai cột dùng cùng khung. Vùng thấp trong lịch sử giá chưa chứng minh doanh nghiệp rẻ theo giá trị nội tại.
- Đáy 20 phiên gần nhất không thấp hơn đáy 20 phiên trước, giá đóng cửa từ MA20 và có giao dịch. Dùng VNINDEX, nến điều chỉnh và giá đóng cửa gốc cùng ngày. Không đưa giá Demo, phiên đang chạy hoặc giá cũ quá 7 ngày vào danh sách.
- Lợi suất trước thuế bằng tiền mặt thường 12 tháng theo ngày không hưởng quyền chia giá đóng cửa gốc. Loại khoản được ghi rõ là đặc biệt và quy đổi theo cổ tức cổ phiếu, cổ phiếu thưởng. Dữ liệu có thể thiếu quyền mua, tách gộp hoặc mô tả khoản bất thường. Đây là quyền đã công bố, chưa xác nhận tiền đã về.
- Cần tiền mặt thường trong cả ba năm dương lịch đã kết thúc, lợi suất từ 5% đến dưới 10%. Từ 10% cần kiểm tra thêm. Cảnh báo về lịch quyền, tỷ lệ chi trả cao hơn EPS, EPS không dương hoặc dòng tiền hoạt động không dương ở doanh nghiệp phi tài chính cũng chuyển mã vào nhóm chờ nếu có dữ liệu. Thiếu báo cáo có thể bỏ sót rủi ro.
- Trần xem xét lấy mức thấp hơn giữa trần vùng 35% của hai khung đã quy về giá gốc và tiền mặt thường trên mỗi cổ phiếu chia 5%. Rà soát khi mất đáy hoặc cổ tức bị cắt. Thu nhập quá khứ không bảo đảm khoản trả tiếp theo.

## Thay đổi nguồn dữ liệu

Đã gỡ bảng vĩ mô, nút cập nhật, nhập liệu, chỉ báo liên quan và API của bảng. Chu kỳ cổ phiếu theo giá, độ rộng và GTGD vẫn hoạt động. Bản nâng cấp không xóa bản ghi cũ trên trình duyệt. Nếu chạy máy chủ cục bộ, cập nhật cả frontend và máy chủ rồi khởi động lại.
