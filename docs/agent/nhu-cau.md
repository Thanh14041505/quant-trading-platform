# QuantLens giúp người dùng quyết định điều gì?

Xác minh lần cuối 02/01/2027 · [Hồi sau bán tháo và 88 quy tắc](hoi-va-88-quy-tac.md). Cần phân biệt cơ hội bị mất do chờ hồi, thiếu dư địa, giới hạn lỗ, R:R hay cổng chung. Đã có ba cách xác nhận, ba cách khớp và kiểm tra từng quy tắc theo mã, ngành và pha. Không tự mua vì mã từng tăng mạnh.

Xác minh lần cuối 02/01/2027 · [Kỳ thoát và chuyển giữ](ky-thoat-va-chuyen-giu.md). Thanh cần biết khi nào có thể chuyển từ T+ sang giữ thêm, liệu lợi thế còn sau chi phí, nhịp hồi nào đủ xác nhận và cơ bản tại ngày báo có quan sát được hay chỉ ước tính.

Xác minh lần cuối 01/01/2027 · [Điểm vào cuối phiên](diem-vao-cuoi-phien.md). Sau mỗi lần quét, cần chỉ thẳng mã chạm vùng T+ hoặc tích sản ở cả Tổng quan và Khuyến nghị tổng hợp. Loại mô phỏng danh mục chung khỏi đợt phát triển này.

Xác minh lần cuối 01/01/2027 · [Tổng quan → Cơ hội mọi pha](co-hoi-moi-pha.md) đã tách tín hiệu gốc khỏi pha và điểm Focus, có phát lại bốn cách xét vé và mô phỏng tài khoản. Quyền mua thật vẫn theo chính sách Scanner. Đã có [kế hoạch đảo chiều](ke-hoach-dao-chieu.md) với 5 họ, 2 cách khớp và 3 đoạn kiểm tra. Cả hai cách còn âm sau phí. Cần đo rủi ro trước khi hàng về và kiểm chứng trên đợt mới.

Cập nhật 01/01/2027, đối chiếu nền [PR 137](https://github.com/Thanh14041505/quant-trading-platform/pull/137). Đọc cùng [AGENT.md](../../AGENT.md). Đây là nơi giữ nhu cầu qua các cuộc trò chuyện. Khi sửa một tính năng, cập nhật cả hành vi hiện tại, phần còn thiếu và cách kiểm tra. Đừng xóa lý do ban đầu khi đã làm xong một phần.

## Người dùng và một phiên sử dụng tốt

Người dùng là nhà đầu tư cá nhân trong năm đầu tham gia thị trường Việt Nam, đồng thời tự phát triển ứng dụng trên desktop. Một người phải tự làm cả việc lọc rổ, nghiên cứu doanh nghiệp, tìm điểm vào và quản trị vốn. Những nhịp giảm sâu rồi hồi nhanh làm lộ hai rủi ro cùng lúc. Mở mua quá sớm có thể mắc kẹt khi hàng chưa về. Chờ chỉ số và điểm tổng hợp đẹp trở lại có thể bỏ qua phần lớn nhịp hồi. Ứng dụng cần cho phép cân nhắc cả hai bằng số liệu và giải thích dễ hiểu.

Có hai mục tiêu song song. Với **T+ và giao dịch theo sóng**, cần biết tín hiệu nào vừa xác nhận, mua được ở đâu, sai khi nào, còn bao nhiêu dư địa sau chi phí và có thể bán lúc nào. Với **tích sản**, cần hiểu chất lượng doanh nghiệp, giá có hợp lý, dòng tiền và cổ tức có bền, nên giải ngân từng phần ra sao, khi nào luận điểm không còn đúng. Cùng mã có thể có hai kết luận khác nhau. Phải ghi rõ mục tiêu và thời hạn của từng kết luận.

Sau khi quét cuối ngày, người dùng muốn đọc được ngay năm câu trả lời.

1. Phiên nào đã chốt? Còn thiếu giá, ngành, báo cáo hay dòng tiền nào ảnh hưởng kết luận?
2. Hôm nay có gì mới? Mã nào cần rà soát trước nếu đang giữ?
3. Trong cả rổ, vài mã nào đáng mở trước, vì sao, còn chờ gì? Có thể mở hết danh sách và tra một mã mình quan tâm không?
4. Với mã vừa chọn, phương pháp nào thực sự từng có lợi thế, trong pha nào, với cách vào và thoát nào? Ngành còn ủng hộ không?
5. Mã này có tín hiệu, đã có kế hoạch, hay có vé Scanner? Nếu chưa có vé, do đâu? Nếu đang giữ thì điều kiện giữ, giảm hoặc thoát là gì?

## Ưu tiên cao nhất · Đừng để pha thị trường hoặc điểm số làm biến mất cơ hội

**Nguyên tắc cần giữ khi phát triển tiếp.** Tìm cơ hội mở mua ở mọi pha, gồm cả Bear và Bear mạnh. Tính tín hiệu của mã trước khi xét điểm tổng hoặc quyền mua. Cùng bộ quy tắc phải tạo cùng tập cơ hội khi quét phiên thật và khi phát lại đúng dữ liệu đã biết tại phiên ấy. Dùng pha và điểm để giải thích, phân nhóm, đo hiệu quả và so chính sách riêng. Không dùng chúng làm điều kiện ẩn loại cơ hội trước khi đo. Không ép mỗi phiên phải có lệnh.

**Tình huống cần nhớ.** Người dùng nhớ nhịp bán tháo tháng 7 rồi hồi mạnh, đặc biệt DGW và GEL. Người dùng cũng nêu FTS, NKG, nhóm ngân hàng NVB, ABB, MSB và các ví dụ trước đó như MSR, PVT. Đây là danh sách kiểm tra, chưa phải danh sách các lệnh chắc chắn có thể mua. Không mặc định cả chín mã cùng tăng trong một tuần, hoặc mọi cú giảm đều do giải chấp. Dữ liệu giá và khối lượng không đủ xác nhận nguyên nhân bán. Cần tìm cả những mã cùng báo rồi giảm, kể cả mã không có trong danh sách người dùng nhớ.

**Hành vi hiện tại.** [Radar](tin-hieu.md) có thể thấy tín hiệu và mô phỏng giao dịch trong một pha yếu. [Scanner](scanner.md) mặc định hạn chế vé mới ở Bear và Bear mạnh. Ngoài cổng chung còn có đánh giá ngược xu hướng, yêu cầu mã dẫn, điều kiện Focus và đường cấu trúc. Hai nơi còn có [cách xác định pha khác nhau](tong-quan.md#ba-định-nghĩa-trạng-thái-thị-trường). Tắt riêng một cổng chưa loại hết tác động của thị trường. Một vé bị chặn có thể đồng thời thiếu vùng, thiếu xác nhận, thiếu lô hoặc R:R ròng quá thấp. Xem [đối chiếu tháng 7](doi-chieu-co-hoi.md).

| Khi người dùng hỏi | Ứng dụng cần trả lời | Điều cần kiểm tra |
| --- | --- | --- |
| “Hôm nay có cơ hội gì dù VNINDEX đang giảm?” | Hiển thị mọi tín hiệu đã xác nhận và các ứng viên sắp đủ điều kiện. Mã bị chặn vẫn tra được. Ưu tiên vài mã kèm lý do, không trừ khỏi tổng vì không có vé. | Thay riêng nhãn pha hoặc điểm tổng, giữ nguyên nến và điều kiện gốc, tập mã × ngày × quy tắc không đổi. So cả trước và sau giới hạn hiển thị. |
| “Vì sao backtest mua mà app không cho mua?” | Đặt tín hiệu, điều kiện khớp, quyết định Scanner và kết quả mô phỏng cạnh nhau. Nêu phiên, mã, quy tắc, phiên bản, dữ liệu, cả hai nhãn pha, điểm, từng lý do chặn và ngưỡng thực. | Phát lại tới đúng nến đã chốt. Kết quả phiên đó không đổi khi thêm nến tương lai. Ghi riêng thiếu dữ liệu, chưa khớp, hết hạn và chưa đủ ngày thoát. |
| “Mình đã bỏ lỡ bao nhiêu, tránh được bao nhiêu lỗ?” | So bốn phương án trên cùng tập ứng viên. Giữ chính sách cũ, bỏ riêng tác động pha, bỏ riêng điểm tổng, bỏ cả hai. Báo lệnh phát sinh, lệnh mất, lãi và lỗ, sụt giảm, ngày trùng nhau và vốn bận. | Giữ cùng đầu vào, điểm mua, cơ chế bán, chi phí và hạn mức vốn. Khi có nhiều trở ngại, không gán hết chênh lệch cho một cổng. Kiểm tra ngoài mẫu và từng đợt phục hồi. |
| “Tín hiệu này có thể hành động được chưa?” | Tách tín hiệu nghiên cứu, cơ hội đủ điều kiện kỹ thuật, vé được phép và lệnh có thể khớp. Cho biết vùng mua, giá vô hiệu, SL, TP, R:R ròng, rủi ro trước ngày bán được và điều kiện cần chờ. | Vẫn kiểm tra dữ liệu, giá, thanh khoản, xác nhận, bước giá, lô, ngân sách, biên độ và khả năng bán. Thử logic mới có đối chứng, không biến tín hiệu nghiên cứu thành vé thật bằng cách đổi nhãn. |

Ví dụ, một quy tắc dùng sức mạnh tương đối so VNINDEX vẫn cần chuỗi chỉ số để tính đúng công thức. Điều phải tách là quyền phủ quyết của **nhãn thị trường chung và tổng điểm**. Nếu muốn dùng pha làm điều kiện riêng cho một biến thể, đặt tên biến thể, giữ kết quả gốc và báo phần chênh. Kiểm tra cả các chỗ lọc sớm trong tạo ứng viên, chọn kế hoạch, chấm điểm, xếp hạng, giới hạn số dòng và mô phỏng danh mục. Không thay mọi nhãn thành Bull để giả lập.

## Những vướng mắc khác và nơi tiếp tục

Các số trong ảnh như 94/355 hay 89/355 là ví dụ từ các phiên khác nhau. Dùng đúng ngày và rổ khi kiểm tra. “Đã có” chỉ nói đến công cụ, chưa xác nhận lợi nhuận tương lai.

### Từ hàng chục tín hiệu đến vài mã đáng xem

| Vướng mắc thực tế | Đã có trên desktop | Phần cần bảo toàn hoặc làm tiếp |
| --- | --- | --- |
| **01. Quá nhiều tín hiệu.** 94 mã báo vào vẫn khiến người dùng phải tự đọc hết. Phiên khác có 89 mã báo, 40 mã cần rà soát và 0 vé. | Tổng quan → Tín hiệu theo thị trường → Tín hiệu vào, danh sách ưu tiên và Kiểm định Top 5. | Tóm tắt số mã khác số quy tắc. Giải thích từng mã được ưu tiên, lý do bị hạ, mã nào mới vào hoặc rời danh sách. Cho xem hết các mã, cả mã thiếu mẫu. |
| **02. Tín hiệu trùng lặp.** MA, EMA, Ichimoku, phân kỳ, Wyckoff, VSA và các biến thể có thể mô tả cùng một nhịp. | Họ tín hiệu, lọc quy tắc, mở lý do, kiểm tra giao nhau trong ma trận. | Một mã một dòng, mở ra thấy mọi tín hiệu, vai trò và điều kiện xác nhận. Kiểm tra bỏ từng bộ lọc để biết phần nào thật sự giúp. Tránh cộng nhiều lần cùng một bằng chứng. |
| **03. Có lịch sử tốt nhưng hôm nay không báo, hoặc đang báo quy tắc khác.** | Mã phù hợp hiện tại, Phù hợp và đang báo, Lịch sử từng mã, Cảnh báo vị thế. | Đối chiếu đúng mã × quy tắc đang kích hoạt × pha × kỳ giữ. Ghi rõ lịch sử của pha, của chiến thuật và của tín hiệu hôm nay. Không chuyển thành tích EMA cho Ichimoku chỉ vì cùng mã. |
| **04. Các màn rời nhau.** Phải tự ghép giá, dòng tiền, ngành, cơ bản, backtest và vé. | Tổng quan, Khuyến nghị tổng hợp, hồ sơ mã, T+ Scanner, Bàn giao dịch và Chu kỳ và kế hoạch giữ. | Từ một mã đi tới bằng chứng, lý do, vé, cảnh báo và kết quả sau này. Giữ phiên, bộ lọc và mã đang chọn khi điều hướng. Chỉ rõ dữ liệu lệch ngày. Không được có hai kết luận trái nhau mà không giải thích mục tiêu. |
| **05. Mất tín hiệu khi qua phiên.** Muốn được nhắc khi cơ hội đã nghiên cứu xuất hiện lại. | Bản lưu theo phiên, sổ tín hiệu, Forward, đối chiếu kỳ giữ giữa Tổng quan và Khuyến nghị. | Giữ bản đầu, truy ngược được điều kiện lúc báo. Bảng chu kỳ lưu cục bộ 10 phiên theo rổ và cấu hình, chỉ so phiên VNINDEX liền trước. Mất phiên, thay cấu hình hoặc đổi trình duyệt cần báo rõ. Chưa có đủ lịch sử để khẳng định lợi thế thực. |

### Chiến thuật nào có ích, cho mã nào, khi nào?

| Vướng mắc thực tế | Đã có trên desktop | Phần cần bảo toàn hoặc làm tiếp |
| --- | --- | --- |
| **06. Nhiều chiến thuật backtest yếu.** Người dùng muốn đào sâu phương pháp cũ và nghiên cứu phương pháp mới có căn cứ. | [Radar 88 quy tắc](tin-hieu.md), Backtest Lab, các họ chiến thuật và biến thể đối chứng. [Kế hoạch đảo chiều](ke-hoach-dao-chieu.md) giữ cả lần trượt vùng và lần chạm SL trước khi hàng về. | Ghi nguồn, giả thuyết, công thức, tín hiệu xác nhận, điểm sai và chi phí. So với quy tắc đơn giản, thêm từng yếu tố rồi kiểm tra ngoài mẫu. Ưu tiên cải thiện hiệu quả thay vì tăng số lượng. |
| **07. Không biết nên tin chỉ báo nào trên một mã.** Ví dụ ACB có thể hợp MA/EMA, Ichimoku chỉ tham khảo. | Phương pháp từng mã, hồ sơ chiến thuật, phân vai chính thử nghiệm, bổ trợ, tham khảo, thiếu mẫu hoặc loại. | ACB là ví dụ về cách đọc, không mặc định MA/EMA thắng. Chỉ gợi ý vùng vào và SL/TP theo phương pháp khi đủ bằng chứng. Nêu rõ nếu không có phương pháp đạt. |
| **08. Tra từng mã quá chậm.** Cần so nhiều phương pháp trong một mã và cả rổ theo phạm vi đã chọn. | Tổng quan → Nghiên cứu → Chiến thuật theo mã và ngành. Có bảng cả rổ, theo phương pháp và so nhiều phương pháp. | Hỗ trợ hai chiều “mã nào hợp cách này” và “mã này hợp cách nào”. Giữ bộ lọc ngành, họ, quy tắc, pha, kỳ giữ, tín hiệu hiện tại. Cho biết rổ và số mã đủ dữ liệu. |
| **09. Chọn một dòng mà phần kiểm chứng vẫn tính cả rổ.** | Lịch sử từng mã → Đối chiếu → Chọn trước rồi mới đo. | Hiện rõ mã và ngành đang chọn, đối chiếu ngành loại chính mã khi cần. Tách kết quả từng mã, ngành và toàn rổ. Có cách quay lại xem cả rổ. |
| **10. Dẫn đầu ngành thiếu tên mã.** Người dùng muốn biết phương pháp mạnh ở đâu và mã nào đóng góp. | Dẫn đầu từng ngành, So mã, ngành và thị trường, Ngành và mã theo pha. | Hiện đồng thời ngành, chiến thuật, mã dẫn, số đợt, độ phủ và mã còn báo đúng tín hiệu. Phân biệt mã dẫn lịch sử với mã kích hoạt hôm nay. |
| **11. Có lúc chỉ Bear mạnh trông có lãi vượt trội.** Nhiều mã hồi cùng ngày dễ bị tính thành nhiều lần thành công. | Thống kê theo cụm, ngoài mẫu, tỷ lệ lãi, ròng, chênh với VNINDEX, kiểm tra phí đôi và bỏ lượt tốt nhất. | Kiểm tra cùng ngày vào và bán, số đợt thực, kỳ tách rời, lệch nhãn pha và tác động một đợt đặc biệt. Đo cả độ sâu lỗ, suy giảm gần đây và kết quả khi chọn trước. Không chỉnh mô hình để ép Bull phải thắng. |
| **12. Dễ nhìn thấy kết quả tốt sau khi đã biết tương lai.** | [Kiểm định chọn trước](kiem-chung.md), [kiểm định Top 5 và suy giảm](thich-ung.md). | Chỉ học từ lệnh đã đóng tại mốc chọn. Tách tìm quy tắc và đo trên đoạn sau. So chi phí, độ ổn định, số cơ hội thực sự khớp, kết quả theo tiền và theo R. Thử nhiều mã, quy tắc và thời hạn làm tăng nguy cơ gặp may. |

### Chu kỳ thị trường, cách thoát và rủi ro vốn

| Vướng mắc thực tế | Đã có trên desktop | Phần cần bảo toàn hoặc làm tiếp |
| --- | --- | --- |
| **13. Muốn biết ngành và mã dễ tăng nhất trong từng môi trường.** Chứng khoán, BĐS nhà ở, ngân hàng, thép trong pha tăng là giả thuyết cần kiểm tra. | [Ngành và mã theo pha](nganh-theo-pha.md) với Bull mạnh, Bull, Trung tính, Bear, Bear mạnh. | Tách xác suất lãi, độ lớn lợi nhuận, khả năng vượt chỉ số và độ bền. Cùng một ngành có thể đứng đầu một tiêu chí và thấp ở tiêu chí khác. Cho xem mã trong nhóm và mã vượt trội ngoài nhóm. |
| **14. Pha bắt đầu và đảo chiều có ý nghĩa khác nhau.** Muốn kiểm tra thép, chứng khoán sau Bear mạnh hoặc ngành trụ được khi Bull mạnh suy yếu. | Đổi pha và cách thoát, chuyển trực tiếp hoặc qua pha trung gian từ cực gần nhất. | Phân biệt mọi ngày thuộc pha với lần đầu chuyển vào pha. Không dùng nhãn tương lai bắt đáy. Tách kết quả trước và sau đổi pha. Nêu số lần chuyển, nhóm dẫn và cả mã giảm. |
| **15. Đánh T+ có thể bán non trong Bull.** Cần cân nhắc giữ 3–12 tháng hoặc 2–3 năm. | Kỳ giữ 5, 10, 20, 60, 126, 189, 252, 504, 756 phiên. Từ 60 có lọc thêm theo kỳ tách rời. | Backtest riêng từng quy tắc ở kỳ dài. Hiện ròng cả kỳ, sụt giảm trong khi giữ, thời gian vốn bị chiếm, số kỳ đủ hạn. Mẫu 2–3 năm mỏng thì chỉ mô tả. Không kéo dài lệnh lỗ T+ bằng cách đổi tên thành tích sản. |
| **16. Một cách bán chung làm lệch đánh giá tín hiệu vào.** | Kịch bản thoát ở Lab, Bán theo họ, so T+10 SL 2 ATR, giữ hết hạn, bán khi đổi pha và khi yếu đi. | So trên cùng điểm mua với bám ATR, MA20/50/100, Ichimoku, mất cấu trúc, bán một phần và thoát theo pha. Chọn cách bán bằng quá khứ rồi thử trên đoạn sau theo họ, mã và ngành. |
| **17. Chiến thuật lãi trên giấy nhưng không mua bán được.** | Mô phỏng khớp, vùng, SL/TP, phí, thuế, trượt giá, bước giá, lô và rủi ro T+. | D1 chốt, vào từ phiên kế. Theo mô phỏng ngày, bán sớm nhất mở cửa T+3. Ghi trần không mua, sàn không bán, gap xuyên SL, thiếu thanh khoản, thiếu vốn, phiên chưa tới hạn. Phân biệt tín hiệu, khớp và lợi nhuận. |
| **18. Nhiều cơ hội cạnh tranh cùng số tiền.** Xoay vòng T+ khác giữ dài. | So vé T+, Bàn giao dịch, công cụ phân bổ và phòng thí nghiệm danh mục. | So cùng vốn, cùng khoảng lịch, tiền mặt, hàng chờ về, tái đầu tư, tập trung ngành và mức lỗ. Một lượt T+10 hoặc mua lại cơ học chưa đo hiệu quả danh mục dùng vé Scanner. |
| **19. Mua rồi không biết có nên tiếp tục giữ.** | Cảnh báo vị thế, hồ sơ theo mã, Bàn giao dịch và đánh giá lại luận điểm. | Chỉ rõ tín hiệu hôm nay tác động thế nào nếu chưa mua hoặc đã giữ. Phân biệt theo dõi, giữ, thêm, giảm, thoát và mốc vô hiệu. Một cảnh báo chưa đủ kết luận phải bán, một nghiên cứu giữ dài chưa tự dời SL. |

### Doanh nghiệp, tích sản và dữ liệu

| Vướng mắc thực tế | Đã có trên desktop | Phần cần bảo toàn hoặc làm tiếp |
| --- | --- | --- |
| **20. Quá nhiều nút tải, thao tác nhập tay và nguồn có ngày khác nhau.** | [Luồng API cơ bản và ngành](tu-dong-co-ban.md), chuẩn bị cuối phiên, độ phủ theo mã và chỉ tiêu. | Ưu tiên lấy tự động giá, phân ngành, BCTC, P/E, P/B, cổ tức, ngoại, tự doanh và tính lại khi có nguồn. Nêu ngày giá, ngày công bố, kỳ tài chính, nguồn và cách ước tính. Cho tải lại phần thiếu. Thiếu khác 0 và khác không đạt. |
| **21. Định giá rẻ nhưng doanh nghiệp đang xấu đi.** | Fundamental & Hold → Định giá × chu kỳ kinh doanh, so lịch sử và nhóm cùng ngành, chất lượng và điểm vào. | Giải thích vì sao dùng P/E hay P/B, lịch sử 3/5 năm, trung vị ngành, chất lượng lợi nhuận, dòng tiền, đòn bẩy và động lượng. Tách bẫy giá trị, dữ liệu thiếu và doanh nghiệp tốt nhưng chưa có biên an toàn. |
| **22. Một thước đo không phù hợp mọi ngành.** | Bộ tiêu chí theo ngành, bảng độ rộng, luân chuyển, sức mạnh tuần/tháng và định giá. | Ngân hàng cần NIM, nợ xấu, bao phủ. Doanh nghiệp sản xuất cần xem biên, tồn kho, CFO và chu kỳ. Nêu độ phủ ngành. Khi thiếu chỉ tiêu đặc thù phải nói giới hạn của nguồn. |
| **23. Khó nối định giá với thời điểm giải ngân.** | Xếp hạng 3–24 tháng, Tích sản × tín hiệu, hồ sơ luận điểm, kịch bản định giá và vùng gom. | Thể hiện cùng lúc giá trị ước tính, biên an toàn, điều kiện kinh doanh, tín hiệu kỹ thuật, pha thị trường, vùng giải ngân và mốc đánh giá lại. Giá trị ước tính phụ thuộc giả định, chiết khấu không bảo đảm lợi nhuận. |
| **24. Tích sản cần cả dòng tiền, cổ tức và phân bổ.** | Lịch cổ tức, kế hoạch góp vốn, đánh giá lại khoản đang giữ và mô phỏng theo dòng tiền. | So mua một lần với chia kỳ, hạn mức mã/ngành, tiền còn lại, cổ tức bền, pha loãng và tổng lợi suất. Tránh cộng cổ tức lần hai vào giá đã điều chỉnh. Phân biệt dự phóng, số liệu đã công bố và trường chưa có API. |
| **25. Khó biết dòng tiền đang vào đâu và ngành nào chuyển hướng.** | Tổng quan, Ngoại & tự doanh, Money Flow, T+ Market Map, cấu trúc giá và khối lượng. | Hiện thay đổi so phiên trước, 5/10/20/60 phiên, ngành lên/xuống hạng, độ rộng, dòng tiền bền hay đột biến và mã đóng góp. Nêu mức bao phủ để tránh suy diễn từ vài mã có số liệu. |

### Trải nghiệm và vận hành

| Vướng mắc thực tế | Đã có trên desktop | Phần cần bảo toàn hoặc làm tiếp |
| --- | --- | --- |
| **26. Nhiều màn và bảng dài, khó biết bắt đầu từ đâu.** | [Khung desktop](giao-dien.md), thanh bên theo nhóm, tìm Ctrl K, mục lục, bảng gọn và nút mở chi tiết. | Lấy Tổng quan làm chuẩn. Giữ bảng cuộn, tiêu đề rõ, màu kèm chữ, thẻ tóm tắt trên cùng, căn số và đơn vị thống nhất. Gom phần trùng, giữ đường tra cứu sâu. Ưu tiên desktop, không mở nhánh mobile. |
| **27. Có tính năng mới nhưng chưa biết dùng.** | Hướng dẫn theo workspace, giải thích cách tính, nút mở hồ sơ và lý do. | Bàn giao từng thay đổi bằng đường dẫn bấm, dữ liệu cần có, một ví dụ, cách đọc, trạng thái không có kết quả và bước tiếp theo. Báo rõ đã làm, còn thiếu và đã kiểm chứng tới đâu. |
| **28. Nhiều mã và nhiều phương pháp khiến người dùng chờ lâu.** | Worker, kết quả phiên cuối trả trước, cache nghiên cứu và lưu theo phiên. | Có tiến độ, lỗi và khả năng chạy lại. Không để kết quả của rổ, cấu hình, phiên hoặc chế độ Demo trước lẫn với lần hiện tại. Chỉ dùng lại dữ liệu trùng đầu vào. |
| **29. Cần thao tác cuối phiên đơn giản và tránh mất dữ liệu.** | [Lịch chạy desktop, cảnh báo, sao lưu và chuyển máy](roadmap-desktop.md), nhật ký và Bàn giao dịch. | Ghi rõ cái gì lưu trên trình duyệt, lúc nào cần mở máy, ngày nào bị thiếu. Không ghi đè lần quan sát đầu. Người dùng đã hoãn mở rộng hiệu quả cá nhân và đồng bộ nhiều máy. |
| **30. Chạy được ở môi trường phát triển nhưng build Windows từng lỗi.** | Đã xử lý trường hợp import `Coach.jsx` nhầm `coach.mjs`. | Ghi rõ phần mở rộng khi đường dẫn dễ trùng trên Windows. Kiểm tra build sản xuất, luồng desktop, kích thước tải và phần hành vi được tác động. Hướng dẫn chạy bằng PowerShell nếu giao bản đóng gói. |
| **31. Phải đọc quá nhiều thẻ mới biết mã nào chạm vùng.** | Điểm vào cuối phiên trên Tổng quan và Khuyến nghị tổng hợp, bản gọn trong Scanner. | Tách vé trong vùng, vùng thử, kiểm định đạt và điều kiện phải chờ. |
| **32. Khó biết T+ nên giữ bao lâu và dễ bán non.** | Đo 3/5/10/20, rủi ro trước T+3 và so giữ 3 tháng đến 3 năm trên cùng lần mua. | Không hứa kỳ tối ưu nếu chưa qua kiểm định chọn trước. |
| **33. Hold thiên về mã ở cao, dễ bỏ qua doanh nghiệp tốt đang giảm.** | Đo vị trí 2–3 năm, tách chất lượng gần đáy khỏi chạm vùng. Mã neo cao xét cả theo đà lẫn định giá và xu hướng dài. | MSB, ABB, AAS là ví dụ, không lập danh sách ưu ái hay loại cứng. |

## Thứ tự làm tiếp đã thống nhất

1. **P0 · Cơ hội và cổng mua.** Ưu tiên mới nhất. Dùng cùng hàm tạo cơ hội cho quét và phát lại. Đối chiếu theo phiên để đánh giá riêng ảnh hưởng của pha và điểm. Hiện cả cơ hội chưa được cấp vé, lý do và điều kiện cần kiểm tra lại. Kiểm tra tính nhất quán trên Tổng quan, Khuyến nghị, Scanner, hồ sơ và bảng nghiên cứu.
2. **P0 · Phương pháp và cách bán.** Đo từng quy tắc ở nhiều kỳ giữ, kiểm định cách bán theo họ, chọn T+, swing hay giữ dài bằng bằng chứng trước phiên. Đối chứng danh mục dùng cùng vốn và lịch tái đầu tư.
3. **P1 · Ngành dẫn và vị thế.** Phát hiện luân chuyển sau đảo pha. Kết hợp ngành, định giá, động lượng kinh doanh và tín hiệu. Nêu luận điểm giữ, giảm, thoát và điều kiện thay đổi kết luận.
4. **P2 · Theo dõi chất lượng dự báo.** Dùng tiếp sổ đã có để chấm các khuyến nghị được ghi trước. Tách kết quả của ứng dụng khỏi việc người dùng có thực sự khớp lệnh hay không.

**Chưa ưu tiên theo yêu cầu.** Không lập dự án khôi phục thành phần ngành theo lịch sử, mã hủy niêm yết hoặc toàn bộ dữ liệu đúng từng ngày trong quá khứ. Vẫn phải ghi giới hạn thiên lệch sống sót, chỉ dùng thông tin đã biết khi phát tín hiệu và lưu quan sát mới từ nay. Chưa đầu tư thêm vào thống kê hiệu quả cá nhân, đồng bộ đa thiết bị hay mobile. Tự lấy dữ liệu thị trường, cơ bản và ngành bằng API vẫn là nhu cầu chính.

## Câu hỏi nghiệm thu cho lần thay đổi sau

- Người mới có thể bắt đầu từ một lần quét và tìm được mã cần chú ý, kể cả phiên không có vé mua, mà không phải ghép nhiều màn không?
- Có thể chỉ ra chính xác cơ hội xuất hiện lúc nào, dữ liệu nào đã biết khi đó, vì sao bị loại và nếu giữ tới hạn thì ra sao không? Có cả ca thua, không khớp, thiếu mẫu và chưa đến hạn không?
- Khi cùng một mã có nhiều cách đánh, có biết phương pháp nào chỉ tham khảo, phương pháp nào được kiểm chứng, lợi nhuận sau phí, số đợt và chỗ nào còn chưa chắc không?
- Thay đổi có làm khác quyền mua, số cổ phiếu, SL/TP, quyết định giữ/bán, bản ghi cũ hay dữ liệu ở màn khác không? Nếu có, ghi rõ đối chứng và phiên bản chính sách.
