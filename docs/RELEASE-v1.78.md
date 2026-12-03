# T+ Lab v1.78.0 — Dẫn đầu theo rổ và theo ngành

## Xem sau phiên

Mở **Khuyến nghị tổng hợp → Dẫn đầu 5/10/20**. Chọn kỳ 5, 10 hoặc 20 phiên để xem tối đa 10 mã xếp theo chênh lệch lợi suất. Chọn **Toàn rổ đã quét** hoặc một ngành có dữ liệu. Mỗi mã hiển thị lợi suất giá, chênh lệch với rổ và số mã đối chứng. Bấm chi tiết để so cả ba kỳ, hoặc mở chart của mã. Nếu thiếu phân ngành, nút **Đồng bộ phân ngành** lấy danh mục VNDirect Finfo. [Nguồn phân ngành](https://api-finfo.vndirect.com.vn/v4/industry_classification?page=1&size=500)

Scanner và chart có cột **So mẫu quét 5/10/20**. Có thể nhảy sang Scanner với đúng kỳ đang chọn. Bản lưu cũ chỉ có RS5/10 tiếp tục hiển thị hai kỳ đó. Giá trị 20 phiên cần dữ liệu mới.

Thứ hạng dựa vào lợi suất giá. Rổ đối chứng bỏ chính mã, có cùng lịch giá đã chốt và chia đều vốn đầu mỗi kỳ. VNINDEX chỉ cung cấp lịch, giá so sánh lấy từ rổ đã quét. RS5/10 vẫn dùng cohort đủ 11 nến như bản cũ. RS20 dùng cohort riêng đủ 21 nến kết thúc cùng phiên. Do đó mở thêm kỳ 20 không làm loại mã khỏi phép so ngắn hoặc làm đổi RS5/10. Rổ ngành cũng dùng đúng lịch của rổ quét.

Thanh khoản xem qua **GTGD trung vị của kỳ chọn** và **khối lượng trung vị của kỳ chọn so với 20 phiên ngay trước kỳ đó**. Báo nguồn khớp lệnh hoặc ước tính D1 cho từng quan sát. Bộ lọc tùy chọn lấy ngưỡng GTGD khởi đầu từ Cài đặt, yêu cầu có giao dịch trong ít nhất 80% số phiên và giữ hạng theo giá gốc. Có thể lọc riêng khối lượng thấp dưới 0,8× nền, bình thường từ 0,8× đến dưới 1,3×, hoặc cao từ 1,3×. Hiện tượng giá khỏe đi kèm khối lượng thấp là mô tả thị trường. Chưa có bằng chứng từ phép đo này về danh tính người mua hay hành vi tích lũy.

## Đối chiếu giá thật

Mẫu kiểm tra là 27 mã ngày 03/12/2026, có 27/27 đủ cùng lịch cho ba kỳ. Nguồn giá VNDirect và GTGD khớp lệnh theo phiên. Mẫu ngành Ngân hàng có 10 mã theo Finfo cấp 2, tương đương 9 đối chứng riêng cho mỗi tên. Finfo xếp mã PCB trong Dịch vụ tài chính, dù tổ chức phát hành là PVcomBank. App theo phân ngành hiển thị để phép so có thể tái lập. [Hồ sơ PCB tại PVcomBank](https://www.pvcombank.com.vn/tin-tuc/tin-pvcombank/pvcombank-dau-moc-upcom-va-buoc-chuyen-sang-giai-doan-tang-toc-moi)

| Mã | Chênh so 26 mã còn lại 5 / 10 / 20 phiên | Hạng toàn rổ 5 / 10 / 20 | GTGD trung vị 5 phiên | KL trung vị 20 phiên / 20 phiên nền |
| --- | --- | --- | ---: | ---: |
| KLB | +21,31 / +40,75 / +43,04 đ.% | 2 / 1 / 1 | 36,98 tỷ | 0,94× |
| CMG | +8,80 / +6,21 / +0,91 đ.% | 4 / 4 / 9 | 15,21 tỷ | 0,94× |
| PCB | +24,44 / +27,04 / +29,98 đ.% | 1 / 2 / 2 | 18,29 tỷ | 1,00× |
| NVB | +3,41 / +5,97 / +3,93 đ.% | 6 / 5 / 4 | 9,43 tỷ | 0,69× |

**KLB trong Ngân hàng.** Ngày 23/11, trước phiên tăng 6,86% ngày 25/11, KLB đã đứng hạng **1/10** ở kỳ 5 phiên, **2/10** ở 10 phiên và **8/10** ở 20 phiên. Kỳ 5 phiên giảm 1,92% trong khi 9 ngân hàng còn lại giảm 3,94%, tức hơn ngành **2,01 điểm phần trăm**. GTGD trung vị 5 phiên **1,21 tỷ**, khối lượng trung vị **0,62×** mức của 20 phiên liền trước. Đến 03/12 KLB đứng đầu cả ba kỳ và hơn ngành **23,33 / 42,17 / 42,88 điểm phần trăm**. [Lịch nghỉ giao dịch 24/11 của HNX](https://knowledge.hnx.vn/vi-vn/chi-tiet-lich-nghi-gd-60023839.html?_page=1)

Trước nhịp bật, **PCB** đã hơn rổ ở cả ba kỳ với khối lượng 5 phiên **0,97×** nền. **NVB** mới hơn rổ ở 20 phiên và còn yếu ở 5/10 phiên. **CMG** yếu hơn rổ ở cả ba kỳ tại phiên 27/11, trước khi bật ngày 30/11. Ngày 03/12, CMG vẫn giảm **1,63%** trên kỳ 20 phiên dù chênh lệch dương **0,91 điểm phần trăm**. Các ca được chọn để đọc lại đặc điểm, chưa ước lượng xác suất tăng hoặc khả năng mua được trước nhịp.

Đã đối chiếu RS5 và RS10 với công thức cũ qua 260 phiên giá thật trên 20 mã mặc định. Kết quả giữ nguyên. Kiểm tra độc lập 5.200 phép tính RS20 trùng với phép tính trực tiếp. Ca hồi quy dùng dữ liệu mẫu bao gồm mã thiếu nến, nhóm ngành quá nhỏ, bản lưu chưa có kỳ 20 và bộ lọc thanh khoản giữ hạng gốc.

Đã nạp 27 mã giá thật qua giao diện, đồng bộ Finfo, mở chi tiết KLB trong Ngân hàng và so ba kỳ. Kỳ 20 toàn rổ với ngưỡng 0,5 tỷ và khối lượng thấp vẫn giữ NVB ở hạng gốc 4 với GTGD trung vị 13,06 tỷ. Mở Scanner từ bảng chọn sẵn kỳ 20. Chart KLB khớp kết quả +43,04 điểm phần trăm toàn rổ.
