# Finlens / T+ Lab v1.87.0

VSA và pha Wyckoff · 11/12/2026

## Đọc màu trên chart D

Chú giải màu bật cùng lớp VSA bên cạnh biểu đồ. Rê chuột hoặc chạm vào nến để xem RVOL, biên độ so nền và vị trí giá đóng trong biên nến. Cột khối lượng dùng trung vị của 20 nến D đã chốt trước đó. Thân nến tiếp tục dùng màu theo hướng mở–đóng.

| Màu cột | Khối lượng so nền |
| --- | --- |
| Xanh lam | ≤ 0,75× |
| Xám sáng | > 0,75× và < 1,25× |
| Vàng | ≥ 1,25× và < 1,80× |
| Hồng | ≥ 1,80× |
| Xám mờ | Chưa đủ dữ liệu hoặc chưa chốt nến |

Khối lượng cao thể hiện giao dịch nhiều. Đọc cùng biên độ, vị trí đóng, hỗ trợ/cản và phản ứng phiên sau để hiểu hướng. Trên dữ liệu 11/12, CMG có khối lượng rất cao 5,710×, đóng ở đỉnh nhưng biên độ chỉ 1,11× trung vị. BVB có khối lượng thấp 0,717× và DPR ở ngưỡng cao 1,277×.

## Wyckoff A–E

**Chi tiết mã → Wyckoff** hiển thị dải pha, ngày xảy ra và ngày đủ bằng chứng, biên đã ghi, điều kiện tiếp theo và giá vô hiệu. Bật **Hiện pha trên biểu đồ** để vẽ dải pha trên chart D. Dải bắt đầu ở ngày pha được biết và kết thúc ở ngày mất hiệu lực hoặc hết cửa sổ nếu có.

- **A.** Theo dõi cao trào SC/BC, phản ứng AR và kiểm thử ST. Một phản ứng AR có thể chỉ được biết vài phiên sau ngày xuất hiện.
- **B.** Giữ biên ngang sau khi đủ căn cứ. Nếu chỉ nhận diện được trading range và xu hướng trước nền thiếu rõ ràng, app hiển thị B trung tính hoặc vào B trực tiếp mà không điền ngược A.
- **C.** Ghi ứng viên Spring/UTAD hoặc kiểm thử biên có khối lượng thấp. Ứng viên xuyên biên có cửa sổ kiểm tra, mốc vô hiệu và trạng thái riêng.
- **D.** Cần SOS/SOW có phản ứng giá, biên độ và RVOL. Hiển thị LPS/LPSY khi có lần kiểm thử phù hợp. Cấu trúc có thể đi thẳng từ B sang D.
- **E.** Cần giá tiến triển ngoài biên đã ghi với bằng chứng tiếp diễn. Biên nền và mốc vô hiệu giúp đối chiếu khi giá quay lại gần vùng cũ.

App mượn cách trình bày A–E, nhóm sự kiện và ngưỡng màu từ script Pine gửi kèm. Phân pha chỉ dùng dữ liệu đã có đến ngày quan sát. Thời gian chờ không tự kích hoạt D hoặc E. Biên và mốc sự kiện được ghi theo thời điểm xác nhận trong cửa sổ replay. Cả hai hướng là giả thuyết OHLCV. [StockCharts · phương pháp Wyckoff](https://chartschool.stockcharts.com/table-of-contents/market-analysis/wyckoff-analysis-articles/the-wyckoff-method-a-tutorial)

## Lọc và kế hoạch

**T+ Scanner → Bảng Scanner** có Tích lũy C, Tích lũy D, Rủi ro phân phối C/D/E và chọn pha A–E. Số đếm cùng phạm vi kết quả với ô tìm mã và lọc bổ sung. **Khuyến nghị tổng hợp → Wyckoff** có shortlist tối đa 5 mã C/D, nhóm phân phối và chế độ Mọi pha. C/D theo dõi cùng ngày đối chiếu. Pha C cần theo dõi phản ứng. Pha D chỉ hiện quyền mua nếu quy tắc T+ hiện hành đã đạt và giá còn trong giới hạn sau phí. Có thể xem các pha kết thúc trong Mọi pha.

## Dữ liệu thật và kiểm thử

Chrome đã kiểm tra rổ VNDirect 45 mã cắt dữ liệu tại phiên lịch sử 01/10. HUT xuất hiện ở bộ lọc Tích lũy C và tab Wyckoff. Trên chart, nến 01/10 có khối lượng vàng 1,668×, đóng 12,50 và giữ vùng 12,30–13,10 sau khi chạm 12,20. App yêu cầu test lại với RVOL ≤0,80× và ghi mốc vô hiệu khoảng 12,152. AR ở 13,10 xảy ra 09/09 và đủ bằng chứng 11/09. Thử nút vẽ pha xác nhận dải C xuất hiện đúng phiên.

Replay OHLCV cắt theo ngày cho thấy HUT đóng 12,00 ngày 05/10 và mất hiệu lực. IDC có SOS pha D ngày 07/10 nhưng trần vùng vào khoảng 34,775 thấp hơn giá phiên 35,60, nên đọc **Chờ giá về vùng** khi dùng đúng đồng hồ phiên. IDC mất pha D ở phiên sau. TRC đi từ SOW ngày 22/10 qua LPSY ngày 26/10 rồi vào E phân phối ngày 27/10. Trên mẫu phiên 11/12, 13 mã đang có pha A/B, 4 pha đã kết thúc và 28 mã chưa đủ bằng chứng. Hai bộ lọc C/D đều trống.

Đã chạy 3.150 quan sát theo mã–phiên trên 45 mã, kiểm tra 379 lần cùng ngày cắt với hoặc không có mảng nến tương lai, và 936 lần thay độ dài lịch sử đầu vào. Các phép so này không đổi kết quả. Dữ liệu lịch sử là giá thật VNDirect được cắt hồi cứu. Ca tổng hợp dùng cho kiểm thử hai hướng A–E, chất lượng phá biên, hết hạn và mất hiệu lực. Build production và 841 bài test đạt.

Vòng tới đo Spring đã test và SOS đã giữ lại biên trên toàn rổ, so tỷ lệ có vùng vào hợp lệ, tỷ lệ mất hiệu lực và lợi suất sau phí trong 5/10 phiên.

Giải nén bằng Node.js 22.9 trở lên. Chạy `npm start -- --port 8081` và mở `http://localhost:8081`.
