# T+ Lab v1.98.0 · Nỗ lực, mẫu hình và cổ tức

Ngày 13/12/2026. Khi cập nhật, dừng Node cũ và khởi động lại cả giao diện và máy chủ để có API lịch quyền mới. Giữ dữ liệu trình duyệt.

## Đọc giá và khối lượng

Mở **Nỗ lực và kết quả** ở **Giá & volume**, **Chủ đạo & hợp lưu** hoặc các thẻ trong **Khuyến nghị tổng hợp**. Dòng sự kiện cũ chỉ sử dụng dữ liệu tới chính ngày trên dòng đó.

| Chỉ số | Cách tính |
| --- | --- |
| Nỗ lực | Khối lượng bình quân 1, 5, 10 hoặc 20 phiên chia bình quân 20 phiên liền trước mỗi cửa sổ |
| Kết quả | % thay đổi từ giá đóng cửa ngay trước cửa sổ tới giá chốt cuối cửa sổ |
| Hiệu suất | Độ lớn thay đổi ròng chia tổng độ lớn các thay đổi giá đóng cửa từng ngày. Giá đứng yên cho kết quả 0 |
| Vị trí | Mức đóng cửa trong biên thấp nhất đến cao nhất 63 và 252 phiên. Để trống khi thiếu kỳ hoặc biên bằng 0 |

Bỏ cửa sổ có phiên thiếu giao dịch. Khối lượng từ 1,3 lần với hiệu suất dưới 20% hoặc mức dịch chuyển nhỏ có thể là hấp thụ khi cả hai vị trí ≤25%, hoặc gặp cung khi cả hai ≥75%. Mức dịch chuyển nhỏ được quy ước tối đa 0,35 lần biên cao trừ thấp bình quân 20 phiên trước nhân căn bậc hai của số phiên. Đà tăng hoặc giảm có kết quả cần khối lượng ít nhất ngang nền, hiệu suất ≥35% và dịch chuyển hơn 0,5 lần thước đo trên.

Nhịp 5 và 20 phiên cùng tăng có lực mới cho kết luận đồng thuận, với điều kiện cửa sổ 10 phiên không cảnh báo. Các cửa sổ lồng nhau chỉ giải thích một nguồn dữ liệu. Không cộng nhiều phiếu hoặc suy đoán danh tính bên mua, bán.

## Khuyến nghị theo mẫu hình

Nằm trong **Kế hoạch phiên tới**, thay cho **Ít tin và cầu mới**. Phần công bố doanh nghiệp và hậu kiểm tại Bàn giao dịch vẫn riêng biệt. Không thêm nút lọc mẫu hình.

- Xét xác nhận gần nhất trong 5 nến ngày, 3 nến tuần và 2 nến tháng đã đóng. Dùng lại bộ nhận diện hai/ba đỉnh đáy, vai đầu vai, tam giác, cờ và các mẫu khác. Mỗi lần xét chỉ dùng các pivot đã xác nhận từ trước. Nền giá bổ sung dùng 20 nến có biên ≤18%, ba nến cuối vẫn đóng trong biên 17 nến trước và khối lượng lúc phá nền ≥1,3 lần bình quân nền.
- % từ tín hiệu bằng giá đóng cửa mới nhất chia giá đóng cửa đầu tiên có thể biết tín hiệu, trừ 1 rồi nhân 100. Ngày tín hiệu là 0%. Giữ nguyên dấu cả khi tín hiệu giảm. Tuần nghỉ lễ có thể phải đợi phiên sau mới xác nhận. Một lần đóng ngược qua mốc sẽ gắn nhãn mất mốc cho tín hiệu đó.
- Ngắn hạn cần ticket hợp lệ. Trung hạn đối chiếu MA20 tuần. Dài hạn cần xu hướng tháng, chất lượng doanh nghiệp, định giá và vùng giá Hold. Cảnh báo bán chỉ dành cho vị thế đang có. Mức vô hiệu theo hình học mẫu hình được tách khỏi SL của ticket.
- Các quy tắc trên là giả thuyết sàng lọc, chưa được kiểm định lợi nhuận ngoài mẫu. % kể từ xác nhận chưa tính chi phí hay khả năng khớp lệnh. Công thức điểm, điều kiện cấp ticket và SL/TP hiện có được giữ nguyên.

![Khuyến nghị theo mẫu hình trên dữ liệu 11/12/2026](https://github.com/Thanh14041505/quant-trading-platform/blob/cada4aa3d6c9bd53617601503dc372ccc7f61325/docs/preview-v1.98/patterns.png?raw=true)

## Cổ tức và tích sản

Chọn **Fundamental & Hold → Cổ tức → Quét cổ tức** hoặc dùng danh sách đang quét trong **Khuyến nghị tổng hợp → Hold dài hạn → PTKT + cơ bản**. Bộ lọc kết hợp theo điều kiện đồng thời. Có thể thử tỷ suất tối thiểu 5%, đều ba năm, sau đó bật kiểm tra định giá ngành khi có dữ liệu cơ bản và giá cùng phiên.

- [Nguồn sự kiện VNDirect](https://api-finfo.vndirect.com.vn/v4/events?q=code%3AVNM%7Elocale%3AVN%7Egroup%3AinvestorRight%7Etype%3ADIVIDEND%2CSTOCKDIV%2CKINDDIV&sort=effectiveDate%3Adesc&size=50). Chỉ lấy quyền đã công bố, từ đầu năm thứ năm trước tới 365 ngày tiếp theo. Dùng ngày công bố, ngày giao dịch không hưởng quyền và lịch trả tiền riêng biệt. Ngày trả trong lịch không xác nhận người giữ đã nhận tiền.
- Tiền mặt được ghi theo đồng/CP. Cổ tức CP và CP thưởng tách riêng, chỉ dùng tỷ lệ của hai loại này để quy đổi số cổ phần khi so tiền mỗi CP qua nhiều đợt. Chưa quy đổi các hình thức tách, gộp hoặc quyền mua khác. Hai đợt khác năm hoặc kỳ cùng ngày vẫn được giữ. Quyền trùng có mức chi mâu thuẫn sẽ không được dùng để tính tỷ suất.
- Tỷ suất là tổng tiền trước thuế đã quy đổi theo ngày không hưởng quyền trong 12 tháng chia giá đóng cửa gốc, tối đa 7 ngày tuổi. Tách đợt sắp tới khỏi 12 tháng đã qua. Thiếu dữ liệu hiển thị dấu gạch. Giá có thể điều chỉnh vào ngày không hưởng quyền.
- Đều ba năm nghĩa là có quyền tiền mặt trong từng năm của ba năm dương lịch đã kết thúc. Khoản đặc biệt hoặc giá giảm mạnh có thể đẩy tỷ suất quá khứ lên cao. Cần kiểm tra thêm dòng tiền và khả năng duy trì cổ tức.
- **Đạt chất lượng và định giá ngành** cần có tiền mặt, dữ liệu cùng phiên, điều kiện ngành và chu kỳ của Hold, bội số và giá trong trần tham chiếu. Không tự coi P/E thấp hoặc tỷ suất cao là tín hiệu mua.

![Lịch cổ tức và bộ lọc](https://github.com/Thanh14041505/quant-trading-platform/blob/cada4aa3d6c9bd53617601503dc372ccc7f61325/docs/preview-v1.98/dividends.png?raw=true)

### Đo thử ngày 13/12/2026

| Hạng mục | Kết quả |
| --- | --- |
| 355 mã, chưa có giá lưu | 8 lượt lịch quyền và 13 lượt bổ sung giá, khoảng 9,1 giây trên máy thử |
| Dữ liệu nguồn | 1.522 bản ghi trên 295 mã, 1.520 sự kiện sau đối chiếu |
| Tỷ suất 12 tháng | 159 mã có đủ căn cứ |
| Đều ba năm | 105 mã, trong đó 55 mã đạt thêm tỷ suất ≥5% trước khi xét chất lượng ngành |
| Ngày không hưởng quyền trong 30 ngày | 4 mã |

Lịch và giá thay đổi theo nguồn. Các số liệu trên minh họa độ phủ, không phải danh sách mua. Thay đổi bộ lọc chỉ xử lý dữ liệu trong trình duyệt. Ngoài giá có sẵn, máy chủ dùng lô tối đa 50 mã cho lịch và 20 mã cho phần giá thiếu. Phản hồi được lưu tối đa 6 giờ.
