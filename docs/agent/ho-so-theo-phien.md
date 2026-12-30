# Hồ sơ theo phiên và cách đọc bảng tích sản

Cập nhật 30/12/2026. Mở **Tổng quan → Hôm nay làm gì**. Tra một mã trong rổ để xem quyết định T+, trạng thái tích sản và điều kiện cần kiểm tra lại.

## Vì sao tách hai kỳ hạn

Một doanh nghiệp có lợi nhuận tăng vẫn có thể đang ở đỉnh chu kỳ. Một mã giảm về hỗ trợ có thể giảm tiếp nếu đáy sau thấp hơn đáy trước. Lợi suất tiền mặt tăng cũng có thể chỉ do thị giá giảm. Vì thế, hồ sơ kiểm tra từng điều kiện theo thứ tự và cho biết lý do chờ. Không cộng điểm những tín hiệu cùng suy ra từ giá.

T+ phụ thuộc vào khả năng thực thi lệnh trong phiên tới, thanh khoản và trạng thái thị trường. Tích sản cần bằng chứng về sức khỏe doanh nghiệp, giá trả cho thu nhập hoặc vốn chủ và một vùng có thể theo dõi qua nhiều phiên. Khi VNINDEX chặn mua mới, vẫn có thể lập danh sách nghiên cứu dài hạn. Trạng thái này không gỡ chặn T+.

## Nguồn của từng kết luận

1. `recommend/use-report.ts` lấy `DecisionRun` và dựng `HorizonRun` trên cùng rổ. `decision/horizons.ts` giữ chi tiết trên dòng `HOLD_VALUE`, trước khi cắt danh sách hiển thị. Bổ sung lịch quyền hay cơ bản có thể sinh bản nghiên cứu mới. Bản quyết định T+ gốc giữ nguyên.
2. `investmentBook` trong `decision/action-plan.ts` kiểm tra mã bản quét cha rồi liên kết hai kết luận theo mã. Không dựng khi quét tạm. `InvestmentBrief`, `ActionPlan`, thẻ Hold và `StockProfile` đọc lại cùng kết quả. Nếu thiếu lý do, kiểm tra `missing`, `qualityFailures` và `holdReview`.
3. Vùng kỹ thuật thuần, bộ lọc cổ tức, ma trận định giá và rổ thu nhập LONG vẫn có mục đích riêng. Ví dụ, ma trận Accumulate cho biết định giá và kinh doanh cùng đạt điều kiện. Muốn cân nhắc tích sản còn phải kiểm tra vị thế, hỗ trợ và dư địa.
4. SL trên kế hoạch T+ lấy từ ticket. Khoảng cách bằng 100 × (giá phiên − SL) / giá phiên. Mức dưới 2% hoặc dưới một ATR14 có cảnh báo, mức bằng hoặc thấp hơn 0 đã chạm SL. Hàng chưa về có thể khiến lỗ thực tế lớn hơn giả định. Nhãn này không dời SL hay tự tăng khối lượng.

## Ba mốc thời gian

| Mốc | Được sử dụng thế nào |
| --- | --- |
| Phiên giá D | D1 đã chốt theo VNINDEX. Yêu cầu giá gốc đúng D khi tính lợi suất và chỉ đọc sự kiện đã biết đến D. Giá điều chỉnh dùng cho cấu trúc. |
| Ngày kiểm tra lịch | Từ D đến ngày nhận gói, thời điểm nhận không được vượt đồng hồ hiện tại. Một lịch hợp lệ không có sự kiện vẫn được tính đã kiểm tra. Cột lịch và số mã tính được lợi suất có thể khác nhau. |
| Ngày định giá | Theo chỉ tiêu ngành, chậm tối đa hai ngày làm việc so với D. Giá gốc và chỉ tiêu phải cùng ngày. Nếu cần thì dùng đúng một dòng giá gốc VNDirect của ngày đó. Đối chiếu với nến ngày đó trong dung sai 3%. Chỉ so với doanh nghiệp cùng ngày tham chiếu. |

Ví dụ, sáng 30/12 có thể xem phiên 29/12 với P/B và giá gốc 28/12, lịch vừa tải 30/12. Quyền mới công bố 30/12 chưa được đưa vào lợi suất phiên 29/12. Số mã trong rổ Hold và rổ quét có thể khác nhau. Nếu Tổng quan có 358 mã và Hold kiểm tra đủ 355 mã trùng với rổ quét, số đã kiểm tra tối thiểu là 355/358 khi các gói hợp lệ. Một số mã vẫn có thể thiếu giá gốc, VNINDEX, nến điều chỉnh hay mẫu số EPS/BVPS. Lịch nghỉ lễ chưa được trừ khỏi hai ngày làm việc.

## Cách đọc một mã

- **Chất lượng và giá trị** dùng bộ tiêu chí theo ngành. Xem P/E hoặc P/B, ngày quan sát, tham chiếu lịch sử 5 hoặc 3 năm, hoặc ít nhất ba mã so sánh. Ngành chu kỳ dùng P25 khi đủ lịch sử và kiểm tra diễn biến biên lợi nhuận. Cần động lượng kinh doanh dương, chỉ tiêu không đắt hơn tham chiếu và giá hiện tại không vượt trần định giá. Trần là ước tính theo chỉ tiêu và mẫu số, không bảo đảm giá sẽ quay về đó.
- **Cổ tức** là thông tin bổ sung. Nhãn cổ tức cần tiền mặt đều ba năm và lợi suất 12 tháng từ 4% đến dưới 10%, không có cảnh báo. Lợi suất từ 10% hoặc dữ liệu chi trả bất thường cần rà soát. Một mã giá trị vẫn có thể vào danh sách khi chưa có lịch cổ tức. Ô trống không mang nghĩa 0%.
- **Vùng quan sát** bắt đầu tại MA20 cao hơn của tuần và tháng đã đóng, kết thúc thấp nhất giữa hỗ trợ cộng 2% và trần định giá. Khi có cản nằm trong vùng, Hold có thể thu hẹp thêm đến cản đó. Dùng `intersectZone` của Hold, làm tròn vào trong theo đồng. Giá D có thể thay đổi vị trí so với vùng. Hỗ trợ đổi khi có kỳ đóng mới, trần đổi khi có bằng chứng định giá mới.
- **Vùng đủ biên** chỉ lấy từ `holdRoom`. Kiểm tra cản thực, lãi ròng tối thiểu 5%, R:R tối thiểu 1,5 hoặc cấu hình cao hơn và giới hạn rủi ro áp dụng. Ví dụ, nếu vùng quan sát là 21.780–22.210 đ và cản ở 22.280 đ, ngay cả từ đáy vùng đến cản cũng chỉ còn khoảng 2,3% trước phí. Có vùng quan sát mà chưa đủ biên là hợp lý.
- **Cân nhắc từng phần** cần giá trong vùng đủ biên của Hold kết hợp, kỳ đóng gần nhất và giá hiện tại giữ cả hai MA20, vị trí không quá 60% biên 252 phiên, đáy 20 phiên không thấp hơn 20 phiên trước và chưa gãy nền. Mốc 60% kế thừa bộ lọc thu nhập. Đây là giả thuyết thận trọng, có thể bỏ lỡ cổ phiếu tăng mạnh. Chờ cầu xác nhận và xem lại khi mất hỗ trợ, chất lượng suy yếu hoặc nguồn chi trả thay đổi.

## Kiểm chứng trước khi đổi luật

- Kiểm tra hồi quy bằng `tests/action-plan.test.ts`, `tests/hold-opportunities.test.ts`, `tests/upgrade112.test.ts`, `tests/close-coverage.test.ts` và `e2e/daily-investment.spec.ts`.
- Khi có đủ bản lưu, so nhóm đạt toàn bộ với nhóm chỉ đạt chất lượng và định giá, nhóm thiếu điều kiện nền, cùng VNINDEX. Cố định rổ và thời điểm có thông tin, lấy giá có thể giao dịch sau khi quan sát. Theo dõi lợi nhuận sau phí, mức giảm sâu nhất, tỷ lệ vượt chỉ số và số mẫu sau 3, 6, 12 tháng. Không cộng hai lần cổ tức đã nằm trong giá điều chỉnh.
- Ghi riêng giai đoạn thị trường, tỷ lệ mã thiếu dữ liệu và số phiên danh sách rỗng. Không dùng báo cáo tải hôm nay để giả lập quyết định trong quá khứ. Các kiểm thử hiện tại xác minh cách ghép dữ liệu và phân loại, chưa xác minh hiệu suất đầu tư.
