# Checklist T+ Lab · từ giá vào đến tỷ trọng

Mốc gốc là v1.113.0 (PR #38). Mỗi dòng đánh dấu phần đã triển khai. Hiệu quả đầu tư phải được kiểm định riêng. Khi review, so sánh từng nhánh với nhánh liền trước. Merge lần lượt từ 01 và kiểm tra nhánh đích đã chuyển về main trước mỗi lần merge. Giữ commit gốc giúp GitHub nhận ra phần đã hợp nhất.

| Xong | Bản | Phạm vi và cách kiểm tra |
|---|---|---|
| [x] | 1.114 | SIZE-1 dùng chung giới hạn vốn và ngân sách rủi ro, làm tròn xuống lô 100. |
| [x] | 1.115 | IC-1 đo tương quan hạng theo phiên, kỳ nắm giữ và bối cảnh. Xem [báo cáo yếu tố](factor-ic-report.md). |
| [x] | 1.116 | MOM-1 đối chiếu mua giữ, động lượng và lọc MA200. Xem [đối chứng](baseline-momentum.md). |
| [x] | 1.117 | RS-1 đo phân vị 20/60/120 phiên và đường RS. Từng kỳ cần 30 mã có dữ liệu cùng ngày. |
| [x] | 1.118 | REAL-1 tách ngoại, tự doanh, GTGD khớp lệnh và cảnh báo thỏa thuận. Thiếu dữ liệu thì bỏ trọng số tương ứng. |
| [x] | 1.119 | SECTOR-1 phân hạng ngành A–D và lọc mã dẫn dắt. Bật riêng khi muốn dùng cấp ngành để điều chỉnh T+ và Hold. |
| [x] | 1.120 | PRICE-2 và WF-1 bổ sung [hồ sơ vùng mua, SL, điểm cản, TP, MFE/MAE, kỳ vọng và kiểm định cuốn chiếu](ENTRY-PRICING.md). |
| [x] | 1.121 | MANAGE-1 đo phần giữ lại, tính SL Chandelier và giá hòa vốn ròng. Xem [mẫu đo theo họ chiến thuật](runner-study.json). |
| [x] | 1.122 | GAP-1 giảm cỡ lệnh theo P95 mức giảm trong ba phiên đầu. Khi không đủ 120 mẫu, kiểm tra nhãn ATR_ESTIMATE. |
| [x] | 1.123 | WEEK-1 dùng ATR tuần, theo dõi 40/30/30 và Stage 2. Tự đối chiếu giao dịch T1 đã khớp trước khi xem T2/T3. |
| [x] | 1.124 | TREND-1 trong Khuyến nghị có bộ lọc ngày, tuần và tháng, bằng chứng, tuổi xu hướng và trạng thái thiếu nến. |
| [x] | 1.125 | TURN-1 kiểm tra đáy cao hơn, lấy lại MA, cải thiện RS và dòng tiền. Dưới hai xác nhận giới hạn 20 điểm. |
| [x] | 1.126 | EXPOSURE-1 tính lại tỷ trọng từ VNINDEX và độ rộng. Thang 0/25/50/75/100% điều chỉnh từng ticket T+, không tự giao dịch hay bán vị thế cũ. |

## Cách đối chiếu trong ứng dụng

1. Mở Cài đặt, chọn đúng sàn, nhập phí, thuế và trượt giá. Giữ chế độ giá mặc định BALANCED để kiểm tra vùng khả thi. CLASSIC là đối chứng. Bật từng tùy chọn thử nghiệm riêng, quét lại cùng dữ liệu và lưu cấu hình cho mỗi lần đo.
2. Kiểm tra giá tại hai biên vùng mua. Với dữ liệu mẫu NAB ngày 21/01/2026, giá 12.207 đ và cản 12.416 đ cho trần mua 11.800 đ thấp hơn đáy vùng 12.200 đ. Kết quả đúng là không có vùng vào, số cổ phiếu bằng 0. Xem tests/entry-pricing.test.ts.
3. Khi bật tỷ trọng thị trường, 0% chặn lệnh mới, 25% chỉ xét mã đủ cả RS, dòng tiền, ngành và xu hướng ngày/tuần. Dưới 100 mã có đủ 261 phiên chung, hệ thống dùng điểm VNINDEX và báo độ phủ. Khi phát lại OHLCV thiếu dữ liệu ngành hoặc tổ chức tại thời điểm đó, không suy đoán mã dẫn dắt từ dữ liệu hiện tại. Không so thẳng kết quả này với quét live có đủ nguồn.
4. Trong kiểm định, chọn walk-forward trên dữ liệu đã xác minh, mỗi phiên một lần. Với mặc định 120/40, cần tối thiểu 200 phiên để xét sau giai đoạn khởi tạo 249 phiên. Đọc cả số lệnh khớp, drawdown và kỳ vọng theo R. Mô phỏng theo cặp ticket dùng để so sánh cách lọc và thoát. Dùng mô phỏng tài khoản để xét thêm tiền mặt và ngày thanh toán.

## Điều kiện chưa đạt để thay đổi mặc định

- [ ] Chạy mẫu độc lập đủ dài sau mốc đã dùng để phát triển. Rổ 39 mã HOSE hiện tại bị thiên lệch sống sót. 400 nến chưa đủ cho cửa sổ WF-1 mặc định. Kết quả B1 −19,28%, B2 −22,27%, B3 −12,05% và VNINDEX −13,81% chỉ mô tả mẫu này.
- [ ] Bổ sung mẫu EXIT-1 HYBRID theo từng họ. Trong bốn tín hiệu ngoài PROBE chỉ hai trường hợp đo được kết quả. Breakout −0,242R và Pullback −0,837R. Dưới 100 mẫu hoặc P25 không dương thì runnerR vẫn trống. Dù bật tùy chọn, R:R yêu cầu không được nới dựa vào kỳ vọng chưa kiểm chứng.
- [ ] Xác nhận hiệu quả ngoài mẫu so với B3 với cùng dữ liệu, chi phí và chính sách khớp lệnh. Đo riêng từng thay đổi trước khi kết hợp. Chưa có bằng chứng để tự động thay trọng số hay tăng rủi ro.

## Tái lập báo cáo

Giữ bản sao cache đầu vào đã xác minh theo mã trong MARKET_CACHE_DIR. Dữ liệu giá không đi kèm bản phát hành. Lệnh cuối ghi lại cả bảng tham số, nên so sánh thay đổi trước khi đưa vào sử dụng.

```sh
npm run study:ic -- --bars 400 --stride 5
npm run study:baseline -- --bars 400
npm run study:runner -- --bars 400 --stride 1
```
