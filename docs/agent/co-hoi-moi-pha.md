# Cơ hội mọi pha

Xác minh lần cuối 02/01/2027 · [Hồi sau bán tháo và 88 quy tắc](hoi-va-88-quy-tac.md). Mở lý do từ chặn sang chờ, lọc theo mã và từng cổng trên cùng tập mã và phiên.

Xác minh lần cuối 02/01/2027 · [Kỳ thoát và chuyển giữ](ky-thoat-va-chuyen-giu.md). Phát lại đủ bốn cách có thêm bảng chuyển từ chặn sang chờ, thêm vé và kết quả tín hiệu Radar của nhóm đó theo từng pha yếu.

Xác minh lần cuối 01/01/2027. Ưu tiên đầu tiên trong [nhu cầu](nhu-cau.md). Câu hỏi gốc là một cổ phiếu vừa báo hồi trong Bear mạnh còn thiếu gì, kể cả khi cuối phiên không có vé.

Xem thêm [Kế hoạch đảo chiều](ke-hoach-dao-chieu.md) trong cùng mục để thử vùng mua, SL và TP riêng cho 5 họ.

## Dùng trên desktop

1. Quét giá D1 sau khi đóng cửa. Vào **Tổng quan → Cơ hội mọi pha**. Đường dẫn từ T+ Scanner, Khuyến nghị, Radar và hồ sơ mã cùng mở bảng này. Hồ sơ giữ bộ lọc mã vừa xem.
2. Bảng tự đo phiên cuối. **Có tín hiệu** giữ tất cả mã phát ít nhất một trong 88 quy tắc. **Hồi & đảo chiều** lọc 16 quy tắc ở [bài tháng 7](doi-chieu-co-hoi.md). **Tất cả mã** hiện cả mã đang chờ, chưa báo và thiếu lịch. Năm thẻ đầu ưu tiên thanh khoản, qua giá tối thiểu, không có cảnh báo Radar, sắp GTGD20 ước tính giảm dần. Không diễn giải thứ tự này thành xác suất tăng.
3. Nhập rổ trước khi chạy bằng mã cách nhau bằng dấu phẩy hoặc khoảng trắng. Bỏ trống để xét cả rổ đã xác minh. Chọn ngày từ 22 đến 24/07/2026 và DGW, GEL, FTS để kiểm tra nếu có đủ lịch sử. **Đo tín hiệu** chạy nhanh. **So 4 cách xét vé** chạy thêm Scanner với giá thật, cần nhiều thời gian hơn. Có thể dừng và thu hẹp rổ. Khi bấm nút, đọc ngày và số mã ở dòng kết quả. Thay ô nhập sẽ chưa chạy lại.
4. Chọn một dòng bằng nút mã. Mở các điều kiện chặn, giá, quy tắc, điểm, kế hoạch, lý do và kết quả mô phỏng. Mũi tên cạnh mã mở hồ sơ hiện tại. **Thêm vé khi thử** gồm các mã có vé ở ít nhất một phương án thử mà hiện hành không cấp. Lọc pha theo Scanner, đồng thời xem nhãn Radar. Các lọc phía dưới chỉ áp dụng cho bảng tín hiệu, không thay tài khoản ở trên.
5. Đọc số phiên đã khớp, số lệnh còn mở và sụt vốn trước khi so lợi nhuận. Không có vé thì danh mục có thể nằm tiền mặt trọn kỳ. Mở **Xem mã thay đổi** để xem cả lượt chuyển từ bị chặn sang chờ. **Xuất toàn bộ JSON** giữ kết quả của lần chạy, kể cả dòng ngoài bộ lọc. Bản phát lại là phép thử. Quyền mua và quản lý vị thế vẫn theo Scanner đã quét.

## Ba phép đo

- **Tín hiệu độc lập.** `edge/radar-rules.mjs` cung cấp `opportunityAt` cho Radar và `edge/opportunities.mjs`. Trên nến D1 đã đóng có giao dịch, cần 61 nến liên tục, một số quy tắc cần thêm lịch sử. Không truyền pha hay Focus vào hàm chọn. Vẫn dùng VNINDEX trong công thức RS và giữ toàn bộ mã ngành đã xác minh khi chỉ xem một mã. Radar xét độ rộng và ba phiên xác nhận, Scanner dùng `detectRegime`. Khác nhãn không có nghĩa là sai ngày.
- **Phản ứng giá.** Một dòng mỗi mã mỗi phiên dù nhiều quy tắc cùng báo. Thử giá mở cửa kế tiếp và SL 2 ATR14 từ giá mở, thoát sau 10 phiên kể từ mua, sớm nhất mở cửa T+3, hoãn khi khóa sàn, tính phí, thuế, trượt giá và bước giá. SL hiển thị tại phiên chốt chỉ ước tính từ giá đóng. Chọn khoảng ngày tín hiệu, đo kết quả tới nến cuối có sẵn. Trung bình chỉ lấy lượt đã đóng của các ngày báo có đủ 11 phiên sau, tránh tính sớm riêng lệnh chạm SL. Ghi cả lỗ và không khớp. Các lượt có thể chồng nhau, chưa giới hạn vốn, khác phép thử tháng 7 đã lọc thanh khoản và tránh mua lặp. Nhóm bị chặn đo cơ hội giả định, chưa thể quy lãi lỗ cho một cổng.
- **Vé và tài khoản.** `edge/opportunity-study.mjs` dùng lại `decision/policy-series.ts` và `policy-study.ts` với `comparison=OPPORTUNITIES`. Phát lại mọi mã đã chọn, kể cả mã không báo Radar. Cắt giá tại từng phiên, cần 250 nến để xét vé, không dùng giao dịch tổ chức hiện tại cho quá khứ. Mỗi phương án có cùng vốn đầu kỳ, lịch chọn, cơ chế đặt lệnh và bán. Giữ vốn cuối ngày, chỉ thử khớp phiên kế, T+3, tiền bán T+2, không thanh lý ép khi hết kỳ. Một ngày chỉ đối chiếu vé. Từ hai ngày có mô phỏng nếu giá ngày, đơn vị, sàn và ngành cho phép. Không áp thêm trần tỷ trọng theo pha ở cấp tài khoản. Kết quả chịu ảnh hưởng thay đổi kế hoạch, lựa chọn lệnh và vốn còn lại.

| Nhánh phát lại | Điều kiện thay đổi |
| --- | --- |
| Hiện hành | Giữ cấu hình đang dùng. Thiếu nguồn, phạm vi khác, nến điều chỉnh lại hoặc chênh ngày có thể khác phiên đã lưu. |
| Bỏ cổng pha | Gỡ nhãn khỏi điều kiện lập kế hoạch, yêu cầu mã dẫn pha yếu, đóng băng, Focus, mẫu hình và điều chỉnh tỷ trọng theo thị trường. Giữ giá, RS, dữ liệu chỉ số và thăm dò ngược xu hướng riêng mã. |
| Bỏ điểm tổng | Chỉ bỏ ngưỡng Focus 60/100. Vẫn cần điều kiện nền, độ phủ và họ chủ đạo. Điểm hiển thị để đối chiếu. |
| Bỏ cả hai | Kết hợp hai thay đổi. Không tự cấp vé cho tín hiệu thiếu xác nhận, vùng giá, thanh khoản, R:R hoặc lô. |

Các phương án thử không đi vào Settings, worker phân tích thật, sổ quyết định hay Forward. Không đổi ngưỡng mặc định hoặc phiên bản chính sách live. Worker lưu kết quả gần nhất cho mỗi chế độ và cách chạy vào IndexedDB nếu khả dụng, kiểm tra đầu vào trước khi đọc lại. Bộ nhớ đệm không phải lịch sử quyết định. Rổ, sàn theo cấu hình và ngành đang dùng có thể khác quá khứ. Bảng theo mã có thiên lệch sống sót. Rủi ro khớp và chi phí là ước tính.

## Cần kiểm tra tiếp

- Đánh giá các phương án trên giai đoạn mới, nhiều nhịp hồi và các pha tăng. So cả các lệnh tránh lỗ. Đo tiếp rủi ro chạm SL trước T+3 và kiểm tra hai cách khớp trên dữ liệu mới.
- Phân biệt kết quả mô tả T+10 với hiệu quả danh mục, kiểm định theo cụm và rủi ro trước ngày bán. Chưa tự đổi luật cấp vé thật. Chạy `tests/opportunities.test.ts`, `tests/radar.test.ts`, `tests/policy-series.test.ts`, kiểm tra quyết định và Playwright desktop khi sửa.
