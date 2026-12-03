# T+ Lab v1.64.0 · Đọc phương pháp và kế hoạch của một mã

Màn hình chi tiết dùng chung cho **Bảng Scanner**, **Market Map** và **Replay**. Cạnh đồ thị có phương pháp khớp nhất, bằng chứng đạt hoặc còn thiếu, mốc giá trên khung tương ứng và các phương pháp đồng hạng. Bằng chứng ngoài mẫu của từng mã nằm ở một mục riêng. **Xem kế hoạch** đưa tới ticket của playbook Scanner thực sự chọn, với phiên giá, điều kiện xác nhận, entry, cap, SL, TP1, TP2, R:R ròng và điều kiện hủy.

Thứ hạng trên đồ thị dùng checklist kỹ thuật. Việc chọn playbook thực thi còn xét họ chủ đạo, trạng thái của ticket và các điều kiện rủi ro. Khi hai kết quả khác nhau, giao diện hiện tên cả hai và lý do chọn playbook. Đường giá mua tối đa xuất hiện trên chart D khi nó cắt vùng entry.

## Chạy và thử trong app

Cần Node.js 22.9 trở lên. Giải nén, mở terminal trong thư mục `tplus-lab`, chạy:

```sh
npm ci
npm run dev -- --port 8081
```

Mở [http://localhost:8081](http://localhost:8081). Dùng lại đúng địa chỉ và cổng trước đây để đọc IndexedDB đã có. Để thử snapshot mẫu mà giữ dữ liệu đang dùng, chạy app ở cổng khác, ví dụ 8082. Nạp mẫu sẽ thay bản sao và danh sách mã trên cổng thử.

1. Trong **T+ Scanner → Nạp bản sao**, chọn `docs/examples/vsa-baf-2023.json` trong ZIP. Đây là giá lịch sử đến 10/04/2023. Bảng Scanner sẽ chặn mua mới vì phiên giá đã cũ.
2. Mở **Bàn giao dịch → Công cụ nghiên cứu / bổ sung → Replay giá**. Chọn ngày **10/04/2023**, nhập **ORS** ở **Mã mở chart** và bấm **Phân tích tại ngày này**.
3. Với cấu hình mặc định, đồ thị ưu tiên **CONT-1**. Bấm **Xem kế hoạch** để thấy **Retest Tenkan M · Chờ xác nhận**. Cap **8.561 đ** thấp hơn đáy entry khoảng **9.168 đ**. Cần cả xác nhận kỹ thuật lẫn cấu trúc vào có đủ dư địa.
4. Đổi mã sang **BAF** và phân tích lại cùng ngày. Nhiều phương pháp đồng hạng. Ticket **Pullback** ghi giá D1 **12.353 đ**, vùng chờ hợp lệ **12.059–12.119 đ** sau khi áp cap, SL khoảng **11.842 đ** và TP1 **12.647 đ**. Kiểm tra điều kiện giữ vùng khi giá quay lại. Có thể bấm **Ghim Entry / SL / TP tại phiên này** để giữ mốc của kế hoạch đang thử.
5. Với dữ liệu đã quét mới, vào **T+ Market Map → Dòng tiền đổi chiều**. Mở nhóm có tín hiệu, chọn một mã và bấm **Xem kế hoạch**. Nút **Về Market Map** đưa về nhóm đang đọc. Với snapshot mẫu cũ, chọn **Kiểm định danh sách đang quét** để xem phần lịch sử.

Giá và quyết định có thể khác khi người dùng đổi cấu hình phí, R:R, họ chủ đạo hoặc mục tiêu. Replay giữ nguyên nguồn giá lịch sử đã nạp và ghi rõ mốc mô phỏng.

## Nguồn và ngày giá

- Phân tích nến đã chốt dùng thời điểm lấy từng feed. Lượt lấy trước 16:00 giờ Việt Nam vẫn giữ nến cuối là tạm tính khi được mở lại. Sau phiên, Scanner yêu cầu cập nhật nếu mã hoặc VNINDEX còn snapshot tạm tính. CONT-1 chỉ neo vào nến đã chốt. Replay cắt cả hai feed trước khi phân tích.
- Scanner chặn mua mới khi ngày giá của mã và VNINDEX lệch nhau. Sức mạnh và dòng tiền dùng mốc lấy giá riêng cho hai feed. Snapshot có phiên giá sau ngày lấy bị báo lỗi khi nạp.
- Checklist Hold W/M và Chu kỳ ngành dùng thời điểm lấy của từng mã. Trên dữ liệu tải 14:00 ngày 30/08/2024, W dừng ở 23/08 và M ở 31/07. Giá tải lúc 16:30 cùng ngày có thể dùng nến 30/08.
- Nhật ký đổi chiều giữ lần quan sát đầu tiên. Lượt scan thực mới có thể ghi. Hậu kiểm dùng các quan sát ghi từ sau mốc chốt đến trước open phiên kế và đợi đủ 5/10 phiên. Bản ghi mới kiểm tra thêm nguồn và giá VNINDEX ở phiên tín hiệu. Các nến volume bằng 0 không góp mức cao/thấp của hành trình. Nhật ký đang mở nhận cập nhật từ tab khác.
- BAF/ORS trong ZIP có 1.057 mã–phiên đủ điều kiện, 3 ngày thiếu VNINDEX, 124 tín hiệu “Mới cải thiện” đủ 5 phiên theo dõi, 60 lần đóng cao hơn open phiên kế. Đây là mẫu đối chiếu logic tính và lịch giao dịch của hai mã.

## Kiểm chứng

Bản gốc v1.63 có 591/591 test đạt. Bản v1.64 có 602/602 test đạt, TypeScript và production build thành công. Vite vẫn cảnh báo kích thước chunk chính. Đã kiểm tra thao tác mở mã và ticket, lưu snapshot, quay lại Market Map và các trạng thái Replay trên Chromium. Quét trực tuyến BAF, ORS và VNINDEX trả 400 nến mỗi mã từ VNDirect đến 27/11/2026. Hậu kiểm đủ 5/10 phiên được chạy với nguồn HTTP kiểm soát để xác minh mốc ngày mà không cần chờ các phiên tương lai của lượt live.

## Checklist roadmap

- [x] **Mở một mã và đọc quyết định T+.** Phương pháp, bằng chứng lịch sử và khả năng thực thi cùng xuất hiện trong Scanner, Market Map và Replay.
- [x] **Sửa căn cứ ngày giá.** CONT-1, mốc Ichimoku W/M, tổng hợp dòng tiền, Hold W/M và Chu kỳ ngành dùng thời điểm lấy phù hợp. Kiểm tra lưu và hậu kiểm nhật ký có quan sát khi đóng rồi mở lại app.
- [x] **Các lớp nghiên cứu đã có từ v1.59–v1.63.** VSA test cung và chuỗi xác nhận, cảnh báo suy yếu, OB/FVG hai chiều D/W/M, Darvas/Wyckoff, nhóm mẫu hình, trendline/kênh, động lượng sớm và Dòng tiền đổi chiều. Một số mô hình đã có exact-rule trong Strategy Lab. Danh mục rule và giới hạn của khối cấu trúc được ghi theo từng bản. [v1.59](RELEASE-v1.59.md) · [v1.60](RELEASE-v1.60.md) · [v1.63](RELEASE-v1.63.md)
- [ ] **Dòng tiền tổ chức.** Ma trận Ngoại × Tự doanh có từ v1.60, trục X là ngoại, Y là tự doanh, mặc định 20 phiên. Có sáu giả thuyết và cửa sổ lịch sử. Việc tiếp theo là gắn phạm vi khớp lệnh/thỏa thuận và nguồn tới từng dòng, rồi đo độ phủ đủ cả hai trục. CafeF có xuất theo mã tối đa một năm/lần. Chưa xác minh nguồn miễn phí ổn định để tự động nạp lịch sử tự doanh nhiều năm toàn thị trường. [Ngoại STK trên CafeF](https://cafef.vn/du-lieu/lich-su-giao-dich-stk-3.chn) · [Tự doanh NHH trên CafeF](https://cafef.vn/du-lieu/lich-su-giao-dich/hose/nhh-4.chn) · [Ví dụ bản tin HOSE](https://www.hsx.vn/vi/tin-tuc/hose-thong-ke-giao-dich-tu-doanh-ngay-17-06-2025/2381669)
- [ ] **Chu kỳ ngành và Hold.** App đã có median P/E/P/B, phân vị, 21 bộ tiêu chí ngành và backtest theo ngày khả dụng. Cần bổ sung độ phủ RS/CMF theo ngành trước khi gắn nhãn dẫn dắt, đồng bộ kỳ NIM/NPL/ROE theo từng trường và kiểm định trên báo cáo có ngày công bố. MBB dùng P/B và chất lượng tài sản, FPT dùng P/E với chất lượng tăng trưởng, HPG đọc P/B cùng chu kỳ lợi nhuận. Median quý trong tài liệu ACB/KDH và median ngày của app dùng tần suất khác nhau. [v1.61](RELEASE-v1.61.md) · [v1.62](RELEASE-v1.62.md)
- [ ] **Kiểm định rule và dữ liệu trong phiên.** Mở rộng exact-rule và kiểm định ngoài mẫu cho các chuỗi VSA/Wyckoff và mẫu giá chưa nối Strategy Lab. CVD, order flow và đường VWAP intraday cần nguồn lệnh có thời gian, khối lượng, giá và thông tin phân loại phù hợp.
