# Kế hoạch đảo chiều trong mọi pha

Xác minh lần cuối 01/01/2027 · [Điểm vào cuối phiên](diem-vao-cuoi-phien.md). DIEM-1 dùng lại năm họ và hai cách vào của HOI-1, bổ sung hai họ theo đà, cách chờ một nến, đo SL trước T+3 và so kỳ bán. Bảng HOI-1 vẫn giữ giả thuyết cũ để đối chiếu.

Xác minh lần cuối 01/01/2027 trên nền PR 139. Thanh cần thấy cơ hội hồi ngay trong Bear mạnh, kể cả khi Scanner không có vé. [Bốn cách xét vé](co-hoi-moi-pha.md) cho biết điều gì chặn một thiết lập có sẵn. Một tín hiệu chưa có thiết lập riêng vẫn có thể không có vùng mua khi bỏ cả hai cổng. Vì vậy HOI-1 thử lập kế hoạch trực tiếp từ tín hiệu, độc lập với VNINDEX và Focus. Pha chỉ dùng để chia kết quả và tra bằng chứng.

## Dùng trên desktop

1. Quét giá sau khi chốt nến ngày. Mở **Tổng quan → Cơ hội mọi pha → Kế hoạch đảo chiều**. Phiên chốt tự chạy, có thể lọc nhiều mã cách nhau bằng khoảng trắng hoặc dấu phẩy. Con số lượt theo họ có thể lớn hơn số mã.
2. Bật **Chỉ kế hoạch hợp lệ** để đọc vùng, số cổ phiếu thử, SL, TP, tỷ lệ lãi/lỗ ròng ở biên trên và cảnh báo. Tắt để kiểm tra vì sao bỏ lỡ. Mở **Điều kiện và mốc giá** để biết quy tắc và cách đặt mốc. Cột Scanner chỉ đối chiếu bản quét thật cùng phiên. Chỉ Scanner cấp vé thật.
3. Bấm **Kiểm định cả rổ** để chạy trong worker. Có thể dừng. Kết quả đầy đủ gần nhất lưu trong IndexedDB nếu ghi thành công, tách Demo và dữ liệu thật. Đổi giá, rổ, ngành, cấu hình hoặc phiên bản thì chạy lại. Muốn giữ nhiều lần đo hãy xuất JSON. Bản lưu này không thay sổ quyết định hay tự đặt cảnh báo ở phiên sau.
4. Chọn **Hiệu quả ngoài mẫu**. Đổi giữa hai cách mua, xem từng họ, quy tắc, ngành hoặc mã. Lọc pha VNINDEX ở trên. Bật **Chỉ xét họ qua lọc trước mỗi đoạn** để đo việc chọn trước. Bảng xếp sau khi biết kết quả có thể đẹp hơn rất nhiều. Nút ở cột đầu mở **Lịch tín hiệu** với đúng nhóm, pha và điều kiện đang xem.
5. Trong **Lịch tín hiệu**, thử 20/07 đến 14/08/2026 và `DGW GEL FTS NKG NVB ABB MSB MSR PVT`. Lọc theo ngày báo. Xem cả các lần không mua được. Hai thẻ so sánh phía trên chỉ đo ngoài mẫu, còn bảng lịch sử cho phép xem cả đoạn đầu. **Xóa bộ lọc** để về cả rổ.

## Từ tín hiệu đến lệnh thử

Gộp các quy tắc cùng họ trong một mã một phiên. Dùng 16 quy tắc hồi của Radar và thêm SHOCK_RECLAIM. Giả thuyết mới kiểm tra nhịp hồi sau bán mạnh. Phiên trước giảm ít nhất 8% so với 5 phiên trước đó, khối lượng ≥1,6 lần trung bình 20 phiên liền trước và chạm hoặc xuyên đáy 20 phiên trước. Phiên báo đóng xanh, trên giá đóng trước và trên trung điểm biên nến trước. OHLCV không đủ để kết luận giải chấp.

| Họ | Xác nhận thêm và mốc dưới | SL dưới đáy kể cả ngày báo | TP | Hạn sau mua |
| --- | --- | --- | --- | --- |
| Hồi sau bán tháo | Trung điểm biên phiên trước | 2 phiên − 0,25 ATR | MA20 | 10 phiên |
| Rũ bỏ rồi lấy lại hỗ trợ | Đóng trên đáy 10 phiên trước và ở nửa trên biên ngày | 5 phiên − 0,20 ATR | Đỉnh 20 phiên trước | 15 phiên |
| Hấp thụ cung | Đóng vượt đỉnh nến rút chân trước | 2 phiên − 0,15 ATR | Đỉnh 10 phiên trước | 10 phiên |
| Hồi về trung bình | Đóng tăng và trên hoặc bằng dải Bollinger dưới | 3 phiên − 0,15 ATR | MA20 | 7 phiên |
| Phân kỳ có dòng tiền | Đóng trên giá đóng trước, CMF20 cải thiện sau 5 phiên | 5 phiên − 0,25 ATR | Đỉnh 30 phiên trước | 15 phiên |

Lấy biên dưới cao nhất giữa mốc của họ, giá đóng trừ 0,65 ATR14 và trên SL một bước giá. Biên trên tối đa bằng giá đóng cộng 0,25 ATR14. Dùng `solveEntry` với cấu hình PROBE để giới hạn giá theo bước giá, chi phí, R:R, biên lợi nhuận và rủi ro. Không kéo SL hoặc nâng TP để qua lọc. Kiểm tra giá, GTGD20 ước tính từ đóng cửa nhân khối lượng, lô 100 và nửa ngân sách rủi ro mỗi lệnh tại biên trên. Cảnh báo Radar vẫn hiển thị.

- Cách A chỉ khớp nếu mở cửa ngày kế trong vùng. Cách B cũng chấp nhận mở cao hơn rồi lùi qua biên trên ít nhất một bước giá trong chính phiên đó. Cả hai bỏ qua mở dưới vùng hoặc khóa trần. Giá mua thử trước trượt giá ở cách B là biên trên khi chờ lùi. Nến ngày không cho biết độ sâu sổ lệnh.
- Sớm nhất bán mở cửa T+3. Chạm SL khi chưa bán được thì chờ bán ở lần mở cửa hợp lệ đầu tiên kể cả khi đã hồi. Bỏ qua TP xảy ra trước khi được bán. Hết hạn bán mở cửa, hoãn khi khóa sàn. Cùng nến chạm hai mốc thì ưu tiên SL, xuyên SL khi mở cửa thì lấy giá mở cửa xấu hơn. Tính bước giá, thuế, phí, trượt giá, lãi lỗ tiền thử và mức bất lợi. So với cách bán cũ SL 2 ATR và hết hạn T+10 trên cùng điểm mua, gồm cả khác biệt xử lý SL trước khi hàng về.
- Phân pha bằng VNINDEX ở ngày báo, cùng cửa sổ với Scanner. Radar ở bảng khác còn dùng độ rộng và thời gian xác nhận. Phiên thiếu pha vẫn hiện, không lấy làm bằng chứng. Lấy giá mở VNINDEX ngày mua và ngày bán để xấp xỉ đối chứng. Khớp giữa phiên có thể lệch giờ chỉ số.
- Dùng nửa đầu lịch để khởi tạo, nửa sau chia ba đoạn. Tại đầu mỗi đoạn, xét riêng từng cách khớp, ưu tiên đúng mã, rồi ngành hiện tại gồm cả mã, rồi toàn rổ cùng họ và pha. Cần ≥8 lệnh thuộc ≥4 cụm 20 phiên, trung bình hơn chỉ số và còn dương khi bỏ lệnh tốt nhất, khi gấp đôi chi phí. Phiên chốt tra riêng lệnh đã xong trước phiên. Đây là thống kê của họ, không suy thành kết quả riêng từng quy tắc.
- Chỉ tính lệnh đủ thời gian quan sát cả hai cách bán trong đoạn và đã đóng. Khóa sàn kéo qua mốc có thể làm thiếu lệnh xấu. Mỗi cách khớp bỏ lệnh trùng vị thế cùng mã, cùng họ. Mỗi lệnh có trọng số bằng nhau. Nhiều họ, mã cùng nhịp có thể phụ thuộc. Chưa mô phỏng vốn chung hoặc lợi suất tài khoản. Rổ, sàn và ngành hiện tại có thể lệch quá khứ. Kết quả nhiều phép thử có thể do may mắn.

## Lần đo với dữ liệu đến 31/12/2026

Dùng cấu hình mặc định, rổ 358, giá VNDirect xác minh 357 mã. DSH, GDA, HIO thiếu 61 nến, còn 354 mã để dò. Lịch chỉ số bắt đầu 24/08/2017. Đoạn kiểm tra bắt đầu 29/04/2022, 16/11/2023 và 13/06/2025. Có 26.394 lượt báo theo họ ngoài mẫu, 3.300 đủ vùng và ngân sách. Kết quả là trung bình ròng mỗi lệnh. Cách B là giả thuyết bổ sung sau khi đã xem lượt trượt của A, cần kiểm tra lại trên dữ liệu mới.

| Pha khi báo | A · số lệnh | A · ròng | B · số lệnh | B · ròng |
| --- | ---: | ---: | ---: | ---: |
| Bull mạnh | 140 | −1,64% | 464 | −1,63% |
| Bull | 60 | −2,98% | 173 | −1,44% |
| Trung tính | 43 | −0,21% | 106 | −1,07% |
| Bear | 137 | −0,42% | 296 | −0,02% |
| Bear mạnh | 277 | −0,99% | 588 | −1,70% |
| Tất cả | 657 | −1,14% | 1.627 | −1,31% |
| Chỉ họ qua lọc trước đoạn | 31 | −4,60% | 128 | −1,75% |

So với cách bán cũ trên cùng lệnh, A cải thiện 0,38 điểm phần trăm, B cải thiện 0,26. Số lần xuyên SL khi hàng chưa về lần lượt là 248 và 643. Trong chín mã minh họa có 28 lượt, 8 kế hoạch đủ điều kiện. A có 1 lệnh NKG −4,81%. B có 5 lệnh, trung bình −1,87%, gồm MSR +9,53%, FTS −14,04% rồi +5,66%, NKG −4,81% và PVT −5,67%. Phiên chốt có 35 mã, 38 lượt, duy nhất MST đủ vùng và ngân sách, chưa có bằng chứng qua lọc. Giữ nguyên Scanner. Cần đo tiếp khả năng giảm thiệt hại khi chưa về hàng và thử trên đợt mới với quy tắc đã khóa.

## Kiểm tra khi sửa

Xem `src/edge/reversal-model.mjs`, `reversal-study.mjs`, `reversal.worker.js`, `ReversalDesk.jsx`, `replay.mjs` và `opportunities.mjs`. Chạy `tests/reversal-plans.test.ts`, `tests/opportunities.test.ts`, `tests/radar.test.ts`, đối chiếu quyết định, build và Playwright desktop. Đổi công thức thì tăng phiên bản để loại bản lưu cũ.
