# Ngành và mã theo pha

Xác minh lần cuối 01/01/2027 trên desktop. Vào **Tổng quan → Tín hiệu theo thị trường → Ngành và mã theo pha**. Đây là phép đo độc lập với điều kiện kích hoạt của [88 quy tắc](tin-hieu.md). Worker trả tín hiệu mới nhất, tính bảng theo pha rồi mới chạy kiểm định các quy tắc. Cache radar v5 bao gồm cả hai. Cache pha riêng dùng đúng dấu vân tay của nến, cấu hình và chế độ, khóa trình duyệt khi có hỗ trợ.

## Cách dùng

1. Chọn giữ 5, 10, 20, 60, 126, 189, 252, 504 hoặc 756 phiên. Chọn Bull mạnh, Bull, Trung tính, Bear hay Bear mạnh. Mặc định là pha ngày chốt và 10 phiên. Năm thẻ tóm tắt toàn rổ qua lọc theo tiêu chí đang chọn.
2. **Xếp ngành** và **Xếp mã** có bốn cách xếp. Dễ tăng dùng tỷ lệ kỳ ròng dương. Tăng mạnh dùng ròng trung bình. Hơn VNINDEX dùng chênh lệch điểm phần trăm trên cùng ngày mua và bán. Bền qua nhiều đợt ưu tiên nhóm đạt tiêu chí rồi xếp theo ròng khi bỏ đợt tốt nhất. Mẫu ít xếp sau mẫu đủ. Có thể không có ngành đạt.
3. Bấm một ngành để xem toàn bộ mã trong ngành, kể cả mã chưa đạt. **So đồng thời 5 pha** giữ mã hoặc ngành trên một hàng. Bấm tên cột để đổi pha dùng khi xếp và lọc. **Chi tiết** tách những kỳ thị trường đổi pha trước khi bán và những kỳ còn giữ nguyên pha.
4. Khi xem đúng phiên còn hiệu lực, danh sách theo dõi lấy giao giữa các mã qua lọc lịch sử, có ít nhất một tín hiệu vào hôm nay, đủ giá và thanh khoản, không có cảnh báo. Thẻ hiển thị tối đa năm mã theo độ bền. Chọn Xếp mã → Có mã đang theo dõi để xem tất cả. Vé Scanner hiển thị riêng. Mã có thể mạnh dù trung bình ngành không mạnh.
5. Mở **Chọn trước** để xem ba đoạn kiểm tra, danh sách đã khóa, số ngày, số đợt và chênh lệch với rổ cùng cấp. Đây là đối chứng cho cách xếp bền, không bao gồm phần lọc tín hiệu hôm nay. Bộ lọc tìm kiếm, tiêu chí xếp khác và quy mô bảng không thay đổi đối chứng.

## Mẫu và phương pháp

- Dùng cùng lịch giá điều chỉnh khớp đuôi VNINDEX với radar. `regimeSeries` sử dụng VNINDEX, MA50/200, dốc MA50 và độ rộng rổ. Sau khi khởi tạo phải duy trì nhãn mới ba phiên mới chuyển. Một đợt là một dãy phiên liên tiếp cùng nhãn trên chỉ số. Lấy nhãn vào cuối ngày xét, kể cả khi thị trường đổi pha ngay ngày mai.
- Xét mã có ít nhất 61 nến, phiên có khối lượng, đạt giá tối thiểu và GTGD20 ước tính từ đóng cửa nhân khối lượng tới phiên đó. Ngưỡng vào tối thiểu 5 tỷ đồng hoặc cao hơn theo cấu hình. Mua ở mở cửa kế. Bán mở cửa T+h tính từ phiên mua, không đặt SL để tách tác động môi trường. Bỏ lượt khóa trần mua, hoãn khi khóa sàn bán và bỏ cửa sổ chưa có giá thoát. Mô phỏng theo sàn từng ngày, bước giá, phí, thuế và trượt giá của dự án. So VNINDEX chưa trừ chi phí chỉ số.
- Mỗi ngày, mỗi ngành cần ít nhất ba mã có kết quả, mỗi mã một phần bằng nhau. Các mã thiếu ngành chỉ có trong bảng mã. Số mã có thể thay đổi theo ngày. Tính trung bình các ngày trong từng đợt rồi bình quân đều các đợt. Tỷ lệ kỳ lãi là trung bình tỷ lệ ngày lãi trong từng đợt. Trung vị, đợt xấu nhất và bỏ đợt tốt nhất dùng ròng của từng đợt. Cửa sổ giữ chồng nhau, số ngày không phải số mẫu độc lập.
- Cần ít nhất 5 đợt và 20 ngày. Qua lọc khi trên 50% kỳ có lãi, trung vị đợt dương, hơn VNINDEX, còn lãi khi tăng gấp đôi chi phí và khi bỏ đợt tốt nhất. Những ngưỡng này là quy ước nghiên cứu. Chưa hiệu chỉnh thống kê cho nhiều phép thử.
- Chia lịch tại 1/2, 2/3 và 5/6. Ở đầu mỗi đoạn, chỉ lấy lượt đã bán trước mốc. Chốt tối đa ba ngành hoặc năm mã đã qua lọc, riêng cho từng pha và kỳ giữ. Với kỳ dưới 60 phiên, đo lượt vào và đã thoát trong đoạn kế. Từ 60 phiên, tính theo đoạn phát tín hiệu, có thể thoát ở đoạn sau nhưng đã đóng tới ngày chốt. Lượt còn mở ở mốc huấn luyện kế tiếp không được dùng để chọn lại. Bình quân các lựa chọn có khớp trong ngày, so rổ ngành hoặc rổ mã có kết quả cùng ngày rồi bình quân theo đợt. Không đổi lựa chọn theo kết quả tương lai. Tách đổi pha chỉ để giải thích sau khi đo, tuyệt đối không dùng nhãn tương lai khi chọn.
- Sử dụng rổ và ngành hiện tại nên có thiên lệch sống sót. Kết quả là điều kiện lịch sử khi bắt đầu kỳ, không phải dự đoán pha sẽ kéo dài hay lợi nhuận tài khoản. Không đổi Scanner, mặc định mua bán hoặc cờ alpha.

## Kiểm tra phiên 31/12/2026

Chạy `node --use-env-proxy --import tsx scripts/ro-thuc.mjs /thu-muc-rieng --bars=3000 --phase` với Node 24. Thêm `--offline` nếu thư mục có sẵn giá và ngành. Lệnh lưu `phase.json`. Chạy riêng `--radar --offline` với cùng thư mục để đối chiếu tín hiệu mới nhất. Không đưa dữ liệu API vào Git.

Rổ 358 mã, 2.334 phiên VNINDEX. QTP chưa xác minh giá điều chỉnh, DSH/GDA/HIO thiếu lịch liên tục. Còn 354 mã, 91 mã báo vào và 40 mã có cảnh báo. Phiên chốt thuộc Bear mạnh từ 28/12. Ở kỳ 10 phiên có 13 mã phù hợp để theo dõi, chưa đối chiếu vé Scanner trong phép thử dòng lệnh.

| Pha khi bắt đầu | Ngành qua lọc | Mã qua lọc | Hai mã đầu theo độ bền lịch sử | Ròng chọn trước 5 mã | So rổ mã cùng ngày |
|---|---:|---:|---|---:|---:|
| Bull mạnh | 0 | 5 | DGW, MWG | −0,28% | +1,05 đpt |
| Bull | 0 | 8 | KSV, MSR | −1,17% | +0,48 đpt |
| Trung tính | 1 | 11 | APG, HVH | −1,62% | −0,61 đpt |
| Bear | 2 | 18 | VPL, DL1 | −0,42% | −0,77 đpt |
| Bear mạnh | 7 | 57 | VGC, CEO | +5,89% | +1,93 đpt |

Đối chứng chọn trước ở Bear mạnh chỉ có **một đợt** có khớp cho cả mã và ngành, chưa đủ kết luận. Trong sáu đợt quan sát toàn lịch, Phân bón có tỷ lệ kỳ lãi cao nhất trong các ngành đủ mẫu, 71,2%. Dịch vụ bán lẻ ròng cao nhất, +3,89%. BĐS khu công nghiệp bền nhất theo tiêu chí bỏ đợt tốt nhất, ròng toàn mẫu +3,04% nhưng −3,54% khi vẫn giữ pha đến trước lúc thoát và +6,17% khi có đổi pha. Hai nhóm con có thể gồm những đợt khác nhau. Không cộng các trung bình này theo số ngày.

## Giữ dài và đổi pha · 01/01/2027

Các mốc 60, 126, 189, 252, 504, 756 phiên tương ứng xấp xỉ 3, 6, 9, 12 tháng, 2 và 3 năm. Ròng cả kỳ, chưa quy đổi năm. Từ 60 phiên, bộ lọc còn yêu cầu ít nhất 5 kỳ tách rời, bình quân ròng dương và hơn VNINDEX trong các kỳ này. Duyệt từ cũ đến mới, chỉ nhận tín hiệu tiếp theo từ ngày đã bán xong lượt trước. Với ngành tính theo lần thoát muộn nhất của nhóm. Đây là kiểm tra độ nhạy theo ngày lấy mẫu. Các kỳ tách rời vẫn có thể cùng chu kỳ kinh tế. Ở bảng chọn trước, so với rổ cùng cấp.

**Tổng quan hoặc Khuyến nghị tổng hợp → Chu kỳ và kế hoạch giữ → Đổi pha và cách thoát**. Chọn pha đích và kỳ giữ. Mặc định mọi pha trước, mỗi lần mới vào pha đích chỉ lấy ngày đầu xác nhận. Chọn pha nguồn để xét bước liền kề. Nếu nguồn là Bull mạnh hoặc Bear mạnh, bật **Qua pha trung gian** để lấy lần đầu chạm đích từ cực gần nhất. Quay lại cực, tới cực đối diện hay đứt dữ liệu sẽ bắt đầu lại. Nút tắt cho ba tình huống mẫu tự bật lựa chọn này.

Chỉ dùng cặp mã và ngày khớp được cả bốn cách bán. T+10 với SL 2 ATR dùng trình mô phỏng của Radar. Ba cách kia giữ tới hạn, bán khi có bất kỳ chuyển pha nào hoặc bán khi yếu đi (hạ bậc trừ Bull mạnh về Bull). Hai cách động giới hạn bởi kỳ giữ. Dùng nhãn đóng cửa, thoát từ mở cửa tiếp theo và từ T+3, hoãn khi khóa sàn. Giảm bất lợi dùng đáy từ mở mua đến trước phiên bán cuối kỳ và giá mở bán, so với giá mở mua. Không cộng tái đầu tư phần vốn nhàn rỗi của phương án ngắn. Đây là đối chiếu một lượt, chưa đo hiệu suất danh mục. Trên cùng là rổ đều mã rồi đều sự kiện, bên dưới là ngành hoặc mã. Mở chi tiết để đọc từng ngày. Kết quả đổi pha chỉ dùng nghiên cứu.

### Đối chiếu tín hiệu

- Khi có dữ liệu và mở một trong hai màn trên, máy tính tự lưu bản nghiên cứu đầu tiên của ngày trong IndexedDB. Giữ 10 ngày gần nhất mỗi rổ và cấu hình. Khóa `cycle:1` tách khỏi nhật ký giao dịch. Lưu các mã và kỳ dài qua lọc theo cả năm pha, chỉ số ròng, độ bền, trạng thái ngành và danh sách quy tắc khớp. Demo, dữ liệu tạm, quá hạn, lỗi tính không ghi mốc. Không hồi tố khi sửa giá cùng ngày. Đổi máy, cấu hình, thiếu phiên trước hoặc lỗi lưu thì chưa đối chiếu được.
- Chỉ so với ngày VNINDEX liền trước. Dấu ✓ yêu cầu cùng mã, ngành, pha và kỳ qua lọc cả hai ngày, có tín hiệu hiện tại, đủ giá và GTGD20, không có cảnh báo. Mới khớp khi có tín hiệu thêm so với nhóm đạt phiên trước. Mã từng khớp nay có cảnh báo, thiếu dữ liệu, đổi pha hoặc hết điều kiện được đưa vào rà soát một phiên. Chưa biết người dùng thực sự đang nắm giữ gì.
- Gộp theo mã. Ưu tiên có vé, không có rủi ro mới, mới khớp, còn khớp, còn theo dõi, chất lượng tích sản, ngành đạt và ròng khi bỏ đợt tốt nhất ở kỳ ngắn nhất đã xác nhận. Đối chiếu tín hiệu và trạng thái cơ bản với phiên chốt. Chỉ hiện vé giao dịch khi Scanner cùng ngày có vé cuối cùng READY hoặc PROBE và có khớp kỳ giữ. Không gia hạn SL, TP hoặc thời hạn vé. Bảng chưa chứng minh từng quy tắc có lãi khi giữ dài.
- Thử lại với Node 24 bằng `node --use-env-proxy --import tsx scripts/ro-thuc.mjs /thu-muc-rieng --bars=3000 --cycle`. Thêm `--offline` khi đã có dữ liệu. Tệp xuất gồm phase.json, cycle theo ngày và turns theo từng kỳ. Không đưa tệp dữ liệu vào Git.

### Kết quả mô tả đến 31/12/2026

Cùng rổ đã nêu trên. Trong 14 lần bắt đầu Bull mạnh, 11 kỳ tách rời ở mốc 60. Bình quân cả 14 lần, giữ 60 phiên đạt +5,58%, T+10 −0,27%, thoát khi đổi pha +2,83%, thoát khi yếu +3,25%. Giảm bất lợi trung bình khi giữ −14,36%. Từ Bear mạnh đi qua các pha trung gian tới Bull có 4 lần, giữ 60 phiên đạt −0,21% toàn rổ, Ngân hàng +9,30%, Chứng khoán +3,57%, Thép +1,89%. Mẫu quá ít để khẳng định ngành nào luôn dẫn đầu. Không có nhóm đủ 5 kỳ tách rời ở 2 hoặc 3 năm.
