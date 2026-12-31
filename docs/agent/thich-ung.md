# Kiểm định phương pháp theo mã và trạng thái thị trường

Xác minh lần cuối 31/12/2026 trên desktop. Mở **Tổng quan → Tín hiệu theo thị trường → Kiểm định**. Xem [tín hiệu gốc](tin-hieu.md) để biết cách gom 88 quy tắc, năm trạng thái, cụm thời gian và rổ hiện tại. Các bảng mới dùng chung nến đã chốt, mô phỏng và cache radar phiên bản 4 cùng [bảng ngành và mã theo pha](nganh-theo-pha.md). Chỉ mở sau khi worker xử lý hết rổ. Nếu có lỗi ở mã, dừng xếp hạng nghiên cứu. Mã thiếu 61 nến liên tục được báo riêng.

## Từ tín hiệu đến phương pháp

| Câu hỏi | Bảng | Cách đọc |
|---|---|---|
| Trong số mã đang báo, nên đọc hồ sơ nào trước? | Tín hiệu vào | Tối đa năm mã, tối đa hai mã mỗi ngành. Có thể trống. Kết quả kiểm định cạnh thẻ luôn là cả rổ. |
| Mã nào hợp một cách đánh trong pha này? | Phương pháp từng mã | Chọn pha, ngành hoặc tìm mã. Xem các quy tắc có lệnh và nguyên nhân loại. Chọn mã để mở đối chứng mã và ngành bên dưới. |
| Quy tắc đã chọn có báo hôm nay? | Báo đúng phương pháp | Cần trùng cả mã, quy tắc và pha. Kiểm tra thanh khoản và cảnh báo. Tín hiệu không tự cấp vé. |
| Hiệu quả gần đây xấu đi? | Hiệu quả suy giảm | Xem mức trước và sau của từng mã, quy tắc, pha. |
| Chọn ít mã có cải thiện kết quả? | Kiểm định Top 5 | Xem từng đoạn, từng pha, mở từng ngày để thấy mã, quy tắc và ròng. |
| Nên thử thay cách bán nào? | Bán theo họ | Mở tên họ để xem lần lượt ba lựa chọn trong quá khứ và phương án cho kỳ tới. |
| Tín hiệu cùng loại giá từng ra sao? | Đặc tính giá | Nhập mã để lấy đặc tính hiện tại, so với các tín hiệu có cùng đặc tính ngay ngày báo. |
| Mã có thể nghiên cứu dài hạn? | Tích sản × tín hiệu | Đọc chất lượng và vùng định giá trước. Xem điều kiện về giá còn thiếu và tín hiệu xác nhận sau. |

**Phương pháp từng mã** khóa một quy tắc cho mỗi mã và pha trước khi xem tín hiệu. Mức chính thử nghiệm cần ít nhất 10 lệnh ngoài mẫu, 5 cụm, 2 đoạn dương, lãi ròng, hơn VNINDEX, chịu phí đôi, bỏ lệnh tốt nhất vẫn lãi và trung bình ngành trừ mã dương với ít nhất 3 mã khác. Mức bổ trợ giữ các kiểm tra lợi nhuận và ngành nhưng chỉ cần 5 lệnh, 3 cụm. Trong cùng mức ưu tiên quy tắc riêng đã chọn, bằng chứng nhóm, số lệnh rồi ròng. Không lấy phương pháp khác thay thế vì hôm nay phương pháp đó báo.

Đối chứng **Chọn trước rồi mới đo** vẫn chọn riêng mã và riêng ngành theo cách cũ để giữ mốc so sánh. **Mã phù hợp hiện tại** vẫn cho phép nhiều quy tắc và cả ứng viên mẫu mỏng hơn. Do đó số lượng khác bảng chỉ chọn một quy tắc. Khi có từ 10 lệnh ngoài mẫu trong một pha, nếu ròng trước 5 lệnh cuối dương, 5 lệnh cuối trung bình không dương và ít nhất 3 lệnh lỗ thì quy tắc bị hạ khỏi ưu tiên. Vẫn thấy trong danh sách gốc. Đây là cảnh báo theo số lệnh, có thể cách nhau nhiều tháng.

## Cách kiểm tra

1. Mốc ngoài mẫu ở 1/2, 2/3 và 5/6 lịch VNINDEX. Tại mỗi mốc chỉ dùng lệnh đã hoàn tất trước đó. Dùng nửa sau lịch đã qua chia ba để tái tạo bằng chứng riêng mã, ngành trừ mã, nhóm, suy giảm. Giữ cố định suốt đoạn kế. Các mốc kiểm tra không chọn theo kết quả.
2. Mỗi ngày có tín hiệu tính tối đa một lượt mỗi mã. Bỏ các ngày cuối đoạn không đủ 10 phiên sau khi mua. Xếp trước khi biết ngày mai có khớp. Lưu cả lượt trượt mua, chưa thoát và mã đã chọn. Giả định mua mở cửa kế, SL 2 ATR, bán sớm nhất T+3 vì không biết thứ tự trong chiều T+2. Hết hạn 10 phiên hoặc hoãn khi khóa sàn. Dùng chung bước giá, trượt giá, phí và thuế với ma trận.
3. So Top 5 cũ, Top 5 hạ hạng và mọi mã báo đúng quy tắc chọn trước. Hai nhóm đối chứng là toàn bộ mã báo, và tập đủ giá, thanh khoản vào, không cảnh báo. So **đúng ngày cả hai có khớp**. Bình quân mã trong ngày rồi bình quân các ngày. GTGD20 lịch sử ước bằng đóng cửa nhân khối lượng. Không dùng vé Scanner hoặc BCTC hiện tại cho quá khứ. So sánh hai bộ chọn khác ngày phải xem lại số ngày và mẫu ghép.
4. Với cách bán, gom tín hiệu trùng họ trên một mã, giữ lần đầu rồi chờ ít nhất 22 phiên giữa hai điểm báo. Chỉ lấy lượt có thể so cả SL gốc, chốt nửa 1R rồi bám đỉnh 3 ATR, mất MA20 kèm SL và ba mốc thời gian 5/10/20 không SL. So trên cùng giá mua, cùng đoạn và trừ chi phí. Mỗi cụm 20 phiên có trọng số như nhau khi chọn. Từ 30 lượt và 5 cụm, chỉ thay SL gốc khi lãi, hơn chỉ số, còn lãi phí đôi, thắng đa số cụm và còn hơn gốc khi bỏ cụm chênh cao nhất. Ưu tiên chênh sau khi bỏ cụm này. Đánh giá lựa chọn trên đoạn kế. Chênh so VNINDEX dùng giá mở ngày mua đến mở ngày thoát cuối, gần đúng khi bán từng phần hoặc trong phiên.
5. Đặc tính tại ngày báo ưu tiên ATR14 từ 4% giá. Sau đó xét ADX14 và tỷ số trị tuyệt đối thay đổi 60 phiên trên tổng trị tuyệt đối từng bước. Xu hướng khi ADX từ 25 và tỷ số từ 0,25. Đi ngang khi ADX dưới 20 và tỷ số dưới 0,20. Còn lại là chuyển tiếp. Bảng đo SL gốc trên các điểm đủ cả sáu cách bán.

Đây là hiệu quả tín hiệu. Các vị thế có thể chồng nhau, không mô phỏng giới hạn vốn. Thử nhiều cách trên cùng lịch có nguy cơ chọn nhầm. Rổ và ngành hiện tại có thiên lệch sống sót. Dữ liệu mới có thể đổi nhãn, các mốc chia và kết quả. Chưa có cơ sở đổi mặc định Scanner hoặc cờ alpha.

## Tích sản chỉ xét phiên hiện tại

Dùng dữ liệu tự tải từ [VNDirect](tu-dong-co-ban.md), điều kiện chất lượng của Hold theo ngành và động lượng kinh doanh dương. Kiểm tra quý đã công bố, giá khớp hệ số, độ trễ tối đa hai phiên theo Hold. Ưu tiên lịch sử 5 năm rồi 3 năm. Yêu cầu P/E hoặc P/B từ P10 đến dưới ngưỡng ngành. Với ngành chu kỳ còn cần đánh giá chu kỳ và không vượt P25. Dưới P10 phải kiểm tra rủi ro bất thường. Trạng thái thiếu hồ sơ tách khỏi chưa đạt.

Để đủ điều kiện nghiên cứu còn cần đủ 252 phiên, giá ở nửa dưới biên nhưng giữ MA100, đạt ngưỡng giá và thanh khoản danh sách, có tín hiệu và không có cảnh báo. MA200 là mốc tham khảo. Demo và phiên cũ không chấm cơ bản. Chưa kiểm định lợi nhuận tích sản, không áp dụng ngược hồ sơ hôm nay.

## Đối chiếu phiên 30/12/2026

Dùng Node 24 và thư mục riêng ngoài repo. Lần đầu bỏ `--offline` để lấy giá và ngành qua API. Khi chạy lại cùng dữ liệu, dùng `node --import tsx scripts/ro-thuc.mjs /thu-muc-rieng --bars=3000 --radar --offline`. Lệnh ghi `radar.json` với `walk.days` và `walk.families`, in ba đối chứng. Phần cơ bản chạy riêng trong ứng dụng.

Rổ 358 mã, 355 đủ lịch trên 2.333 phiên VNINDEX, 94 mã báo vào và 35 có cảnh báo. DSH, GDA, HIO thiếu lịch liên tục. Các mốc kiểm tra là 28/04/2022, 15/11/2023 và 12/06/2025. Không có vé lịch sử trong phép thử này.

| Chọn | Ngày khớp | Lượt khớp | Ròng | Chênh với nhóm qua lọc cùng ngày | Ròng gốc → bán theo họ trên cùng lượt ghép |
|---|---:|---:|---:|---:|---:|
| Top 5 cũ | 981 | 4.539 | −1,00% | −0,028 đpt | −0,975% → −0,796% |
| Top 5 hạ hạng | 981 | 4.538 | −1,01% | −0,044 đpt | −0,991% → −0,856% |
| Quy tắc chọn trước | 725 | 2.578 | −1,22% | −0,052 đpt | −1,240% → −1,207% |

Top 5 hạ hạng có 4.436 lượt ghép trên 960 ngày. Bán theo họ cải thiện ở Bull mạnh từ −0,285% lên +0,338% nhưng xấu đi ở Bull từ −1,14% xuống −1,36%. Bear mạnh chỉ có 18 ngày Top 5 khớp, +0,834% so với +3,04% ở nhóm qua lọc cùng ngày. Chưa thấy lợi thế ổn định của việc rút gọn hoặc hạ hạng. Không nâng thành tín hiệu mua.

Phiên này 5 mã có phương pháp chính thử nghiệm hoặc bổ trợ, riêng VTO đang báo đúng quy tắc nhưng GTGD20 chỉ 0,91 tỷ. Trong 355 mã, 92 thiếu hồ sơ, 259 chưa đạt, LPB và SIP dưới MA100 và chưa báo, QNS ở nửa trên biên, CTD đủ điều kiện nghiên cứu. Những tên này là kết quả theo phiên, không cài vào bộ lọc.
