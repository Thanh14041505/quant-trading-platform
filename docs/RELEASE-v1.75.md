# T+ Lab v1.75.0 — Kế hoạch phiên tới

## Quyết định sau phiên

Mở **Khuyến nghị tổng hợp → Kế hoạch phiên tới**. Tối đa 5 mã T+ được ưu tiên. Ticket đủ điều kiện và ticket thăm dò đứng trước các mã cần theo dõi. Mỗi mã có chiến thuật, mốc chờ, lý do bị chặn, vùng giá, mua tối đa và mức vô hiệu khi có. Có thể tra mọi mã của lượt quét kể cả mã ngoài danh sách. Khi không có ticket, giao diện vẫn hiển thị chẩn đoán của lượt quét và đếm riêng nhóm cần theo dõi. Mở **Dòng tiền ngành** để kiểm tra mức lan tỏa GTGD và tỷ trọng sau khi bỏ hai mã giao dịch lớn nhất.

Nút **Theo dõi trong phiên** chuyển đúng nhóm đã chọn và ngày nguồn sang Bàn giao dịch. Danh sách này lưu trên trình duyệt và có thể chuyển về danh sách cá nhân. Bàn giao dịch đối chiếu ảnh giá từ nguồn hiện hành với ticket của ngày chọn. Tự cập nhật cần app đang mở. Giá chạm vùng vẫn cần điều kiện xác nhận trên ticket.

Hold có lối vào riêng cho **PTKT** và **PTKT kết hợp cơ bản**. Mỗi nhánh rút gọn tối đa 3 mã, mở được danh sách đầy đủ cùng tiêu chí P/E, P/B, ROE và ngày nguồn của nhánh kết hợp.

## Sức mạnh so với danh sách quét

Các mã tham chiếu phải cùng loại dữ liệu và có đủ chuỗi giá khớp 11 mốc phiên đóng cửa. Rổ loại chính mã đang xét và có trọng số bằng nhau tại đầu từng cửa sổ. Hiển thị lợi suất của mã, lợi suất rổ, chênh lệch điểm phần trăm 5/10 phiên, số phiên vượt rổ và sức chống chịu trên tập con các phiên rổ giảm. Hiển thị số mã có thể so và số phiên giảm. Cần ít nhất ba mã đối chứng. Thiếu dữ liệu thì để trống, không thay mẫu giữa hai cửa sổ. Nếu dữ liệu chỉ số có mặt, app chỉ dùng ngày phiên của chỉ số để căn lịch. Nếu thiếu, lịch thay thế cần ít nhất ba mã xác nhận cùng chuỗi ngày. Scanner và biểu đồ cùng dùng một kết quả. Thước đo OHLCV giúp quan sát sức mạnh giá và khối lượng. Số ròng theo chủ thể đọc trong Ngoại & tự doanh khi nguồn có dữ liệu cùng ngày.

## Đối chiếu các workspace

| Workspace | Vai trò trong luồng quyết định |
| --- | --- |
| Khuyến nghị tổng hợp | Một điểm bắt đầu cho shortlist T+, tra mã, dòng tiền ngành và hai nhánh Hold. |
| T+ Scanner | Nguồn trạng thái thực thi, vùng vào, thanh khoản và quản trị rủi ro. Có cột và sắp xếp sức mạnh theo rổ 5/10 phiên. |
| Hộp · Kênh · Mẫu hình | Xem nền, vùng đỡ, cản và vô hiệu từ biểu đồ của mã. |
| Bàn giao dịch | Mang nhóm theo dõi rút gọn cùng ngày của ticket qua phiên sau. Có thể quay lại danh sách cá nhân. |
| Strategy Lab | Đọc quy tắc, bằng chứng và các tập kiểm định của chiến thuật xuất hiện trên ticket. |
| Ngoại & tự doanh | Đọc giao dịch theo chủ thể, ngày nguồn và mức bao phủ khi có dữ liệu khớp. |
| Money Flow | Đọc diễn biến giá–khối lượng và bằng chứng dòng tiền của từng mã. |
| T+ Market Map | Đọc độ rộng, trạng thái thị trường và các ngành. Giao diện Kế hoạch mở trực tiếp phân tích dòng tiền ngành sẵn có. |
| Backtest Lab | Từ thẻ mã có thể mở hậu kiểm của chính mã đó. Đọc giả định khớp, phí, trượt giá và hạn chế thanh toán. |
| Fundamental & Hold | Nghiên cứu Hold PTKT hoặc kết hợp cơ bản. Hai nhóm có các tiêu chí riêng trong Khuyến nghị tổng hợp. |

## Kiểm tra giá thật đến hết 03/12/2026

Đối chiếu được 63 giá đóng cửa gần nhất của bảy mã giữa đầu vào ứng dụng và CafeF. Bảng tính thay đổi giá đóng cửa theo đúng ba hoặc bốn phiên giao dịch, kết thúc ngày 03/12. Chênh lệch 5 phiên được tính trên snapshot gồm 20 mã mặc định cộng 7 mã nêu dưới đây. Kết quả giá và sức mạnh nhìn lại không tương đương khả năng khớp lệnh tại ngày tín hiệu.

| Mã | 3 phiên | 4 phiên | So rổ 5 phiên | Quan sát trước hoặc đầu nhịp |
| --- | ---: | ---: | ---: | --- |
| VTP | +4,80% | +6,10% | +1,13 đ.% | Đến 03/12 khối lượng bằng 2,45 lần bình quân trước đó. Nhịp tăng ngày 23/11 đã không tiếp diễn có lợi theo mô phỏng khớp mở phiên sau. |
| CMG | +5,52% | +12,73% | +8,80 đ.% | Ngày 30/11 tăng 6,83%, RVOL 4,18×. Mở cửa phiên kế tiếp 17.400 đồng, trên mua tối đa 16.950 đồng của ticket. |
| ELC | +4,95% | +7,07% | +2,58 đ.% | Giá tương đối đã khỏe lên ngày 02/12 dù giá dưới MA20. |
| NVL | +4,15% | +9,69% | +11,11 đ.% | Nhịp hồi 26/11–01/12 tăng 12,99% từ nền yếu, RVOL phiên đầu 0,86×. Bộ lọc chưa thấy setup phù hợp. |
| KLB | +11,15% | +17,96% | +21,31 đ.% | Nền 5 phiên trước nhịp 25/11 rộng 4,46%, RVOL phiên bật 7,78×. Mở cửa kế tiếp 11.050 đồng, trên mua tối đa 10.390 đồng. |
| NVB | +10,49% | +8,97% | +3,41 đ.% | Ngày 01/12 tăng 5,59%, RVOL 1,11×, trước đó sức mạnh tương đối yếu. |
| PCB | +25,00% | +26,37% | +24,44 đ.% | Có nền chuẩn bị 23, 25 và 26/11 với mốc 9.200 và vô hiệu 8.900 đồng. RVOL ngày 01/12 đạt 8,60×. Ngày sau mở 10.400 đồng, trên mua tối đa 9.870 đồng. Lịch sử giá của mã vẫn quá ngắn để qua điều kiện của Scanner. |

Trong 24 lần replay chỉ dùng dữ liệu sẵn có đến phiên đó của bảy mã, engine ra 16 chặn, 8 chờ, 0 mua/thăm dò. Chỉ PCB được radar nhận diện sớm trong nhóm này. Đến 03/12, sáu mã ở trạng thái đã giãn, NVL chưa có setup. Snapshot 27/27 mã ngày 03/12 cho 0 ticket mua T+, 3 mã theo dõi (VNM, HPG, MWG) và 3 Hold theo PTKT. Bản sao dùng kiểm thử chỉ có giá, thiếu dữ liệu cơ bản Finfo nên cho 0 Hold kết hợp.

Hậu kiểm quan sát trên 20 mã mặc định, từ 01/2025 đến 03/12/2026, ghép ngày và quy mô mẫu với các mã RS20 mạnh so với VNINDEX là đối chứng cũ. Mô phỏng vào tại mở phiên sau, ra tại đóng cửa phiên thứ tư kể từ ngày tín hiệu, gồm phí và trượt giá của app. Nhóm chuẩn bị có trung vị −0,75% so với −0,78% (446 cặp). Nhóm tăng tốc có trung vị −1,34% so với −1,19% (286 cặp). Đây là mẫu quan sát D1, có thiên lệch do phạm vi mã và chưa mô phỏng giới hạn giá vào hoặc khả năng khớp trong ngày. 560 kiểm tra cắt chuỗi xác nhận kết quả tại ngày tín hiệu không đổi khi bỏ dữ liệu tương lai. Các nhãn mới chỉ dùng sắp xếp việc theo dõi, không nâng hạng thành mua.

Tài liệu momentum cho thấy cần kiểm định riêng theo kỳ nắm giữ, chi phí và thị trường. Cơ chế giao chứng khoán về thành viên trước 13h T+2 cần được phân biệt với giá cao/thấp cả ngày. Khi dùng D1 cho nghiên cứu, app giữ quy ước thận trọng về phiên có thể thoát sau khi hàng về. [Nghiên cứu UEH](https://digital.lib.ueh.edu.vn/handle/UEH/61932) · [Short-term Momentum](https://openaccess.city.ac.uk/id/eprint/31278/1/MS_short_term_mom_v27.pdf#page=3) · [Quyết định 54 của VSDC](https://vsdc.vn/vi/led/3253) · [Chu kỳ tại VNDirect](https://support.vndirect.com.vn/hc/vi/articles/9816355920153-Chu-k%E1%BB%B3-thanh-to%C3%A1n-ch%E1%BB%A9ng-kho%C3%A1n)

## Bàn giao cho vòng sau

- Build production và 662 test đạt. Test mẫu bao phủ nến chưa chốt, lịch giá lệch, thiếu đối chứng, ngưỡng thanh khoản, quá mua tối đa và chuyển tối đa 5 mã sang Bàn giao dịch. Kiểm tra giao diện dùng bản sao giá thật của 27 mã. Chưa đối chiếu toàn bộ danh sách thực tế của người dùng.
- `src/workspace/scan-relative.ts` chịu trách nhiệm rổ chung. `src/recommend/short-radar.ts` chịu trách nhiệm trạng thái giá–khối lượng. `src/recommend/session-opportunities.ts` xếp công việc theo trạng thái có sẵn của engine. `src/desk/session-focus.ts` lưu nhóm phiên theo ngày.
- Giả thuyết nên kiểm định tiếp là nhịp nền hẹp + chống chịu trong ngày rổ yếu + ngành lan tỏa có cho nhiều điểm vào hợp lệ hơn RS đơn thuần không. Đăng ký trước ngưỡng và lấy lần tín hiệu đầu, lưu cả mã bị bỏ qua, giá trần ticket, giá mở, dữ liệu đủ điều kiện thanh toán, phí, tỷ lệ có thể khớp và lợi suất sau khớp. Giữ nhóm tăng sốc từ nền yếu riêng trong hậu kiểm để biết giá phải trả cho việc bắt sớm hơn.
