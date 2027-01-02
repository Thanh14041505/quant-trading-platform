# Tín hiệu theo mã, ngành và thị trường

Xác minh lần cuối 02/01/2027 · [Hồi sau bán tháo và 88 quy tắc](hoi-va-88-quy-tac.md). Trong Điểm vào cuối phiên, chạy so tám cách bán cùng tín hiệu gốc của Radar. Nhãn pha theo VNINDEX của Scanner. Không thay đổi Radar hoặc vé.

Xác minh lần cuối 01/01/2027 · [Tổng quan → Cơ hội mọi pha](co-hoi-moi-pha.md) đã tách tín hiệu gốc khỏi pha và điểm Focus, có phát lại bốn cách xét vé và mô phỏng tài khoản. Quyền mua thật vẫn theo chính sách Scanner. Còn kiểm định ngoài mẫu và kế hoạch vào riêng cho các tín hiệu hồi.

So đúng ngày, đúng quy tắc và đúng định nghĩa pha khi đối chiếu với Scanner. Xem [nhu cầu người dùng](nhu-cau.md) và [đối chiếu cơ hội trong pha giảm](doi-chieu-co-hoi.md).

Xác minh lần cuối 31/12/2026. Xem [ngành và mã theo pha](nganh-theo-pha.md) và [kiểm định Top 5, phương pháp từng mã, suy giảm, cách bán theo họ và tích sản](thich-ung.md). Vào **Tổng quan → Tín hiệu theo thị trường** hoặc mở từ khu Nghiên cứu gần Family Lab. Đổi tab góc nhìn sẽ dừng worker. Lần đầu có thể mất vài phút. Xem nhanh trả mã trước, đợi xong để đọc hiệu quả. Lưu một lượt trong IndexedDB cho từng chế độ, so dấu vân tay của toàn bộ chuỗi, ngành, cấu hình và chế độ. Tăng khóa radar khi sửa phương pháp. Không dùng cache khác rổ hoặc khác phiên.

- Tín hiệu vào gom các quy tắc thành một dòng mỗi mã, dù chưa đủ mẫu. Mở lý do để thấy từng quy tắc. Cảnh báo nếu đang giữ gồm mất EMA20, thủng đáy 10 phiên, RSI14 từ ≥70 xuống dưới 70, thủng biên Keltner dưới. Đây là sự kiện kỹ thuật độc lập, chưa kiểm định như lệnh bán. Một mã có thể vừa báo vào vừa có cảnh báo.
- Lịch sử từng mã cho phép đổi trạng thái và chọn họ hoặc quy tắc. Thứ tự ưu tiên qua lọc riêng mã, lựa chọn cho kỳ kế tiếp, căn cứ nhóm, số lệnh rồi ròng. Cột ngành bỏ chính mã đang xem. So mã, ngành và thị trường xem tất cả 5 cột. Nhập chính xác mã hoặc chọn một ngành. Dẫn đầu từng ngành lọc nhóm rồi xếp theo ròng. Ô trống nghĩa là không đạt trong tập đang lọc.
- Chỉ dùng D1 đã chốt khớp đuôi lịch VNINDEX, giá điều chỉnh đã xác minh ở Live, mã có ít nhất 61 nến. Lấy nhãn 5 trạng thái từ regimeSeries của Family Lab trước khi lọc, giữ 3 phiên mới đổi. Vé Scanner hiển thị riêng theo hồ sơ khớp ngày. Giữ nguyên các cổng READY/PROBE, bán/giữ, sổ quyết định và 56 quy tắc gốc.

## Giả thuyết và căn cứ

Dùng 80 phương pháp hiện có cùng 8 biến thể riêng để không đổi chuẩn đối chiếu cũ. Cặp đầu tiên tách tác động lọc xu hướng, cặp thứ hai kiểm tra dòng tiền sau nén, cặp thứ ba kiểm tra RSI và hai biến thể cuối kiểm tra sức mạnh ngành. Các ngưỡng dưới đây là giả thuyết thực nghiệm, không phải mức tối ưu đã chứng minh cho Việt Nam.

- [Keltner](https://www.tradingview.com/support/solutions/43000502266-keltner-channels-kc/) và [ADX](https://www.fidelity.com/learning-center/trading-investing/technical-analysis/technical-indicator-guide/adx). KC đóng cắt lên EMA20 + 2 ATR14. KC_DI thêm ADX14 ≥25 tăng, DI+ > DI− vì ADX đơn lẻ không cho biết hướng.
- [Bollinger Band Width](https://www.fidelity.com/learning-center/trading-investing/technical-analysis/technical-indicator-guide/bollinger-band-width). Co biên có thể bung cả hai phía. BAND yêu cầu hai dải BB20 nằm trong Keltner hôm qua và hôm nay đóng vượt cả hai biên trên. BAND_VOL đòi thêm RVOL so với 20 phiên trước ≥1,3 và CMF20 dương.
- [RSI](https://www.fidelity.com/learning-center/trading-investing/technical-analysis/technical-indicator-guide/RSI). RANGE50 thử sức mạnh ở vùng 40–50 trong xu hướng lên. Giữ RSI14 ≥40 trong 10 phiên, cắt lên 50, giá trên MA50 đang tăng so với 5 phiên trước. RANGE_FLOW đòi thêm CMF20 dương, giá vượt đỉnh hôm trước.
- [Moskowitz và Grinblatt](https://www.aqr.com/Insights/Research/Journal-Article/Do-Industries-Explain-Momentum) gợi ý tách hiệu ứng ngành. EMA_GROUP và HIGH_GROUP lấy nền EMA21 hoặc DC20, đòi mã vượt VNINDEX 20 phiên và ≥3 mã khác cùng ngành có giao dịch, mức tăng bình quân vượt VNINDEX, ≥60% trên MA20.
- [Momentum Crashes](https://www.nber.org/papers/w20439) và [nguy cơ thử quá nhiều nhân tố](https://www.nber.org/papers/w20592) là lý do tách pha thị trường, kiểm tra ngoài mẫu và giữ vé độc lập. Các nghiên cứu này không xác nhận các quy tắc trên.

## Kiểm định và cách diễn giải

Mở cửa phiên kế, SL cách 2 ATR14, thoát sớm nhất T+3 vì không có dữ liệu chiều T+2, hết hạn sau 10 phiên, áp dụng bước giá, khóa trần sàn và chi phí cấu hình. So cách thoát gốc với bán nửa ở 1R rồi bám đỉnh cách 3 ATR bằng cùng điểm vào. Hai phương án phải cùng kết thúc mới xét tiếp tín hiệu đó, không chồng lệnh cùng mã và quy tắc. Có thể chồng giữa quy tắc. Benchmark dùng VNINDEX mở cửa ngày vào đến mở cửa ngày ra, xấp xỉ khi bán trong phiên.

Nửa đầu là tập tìm hiểu. Ba đoạn sau dài xấp xỉ 1/6. Không mở mô phỏng nếu chưa còn đủ thời gian tới hạn trong đoạn, bỏ lệnh bị khóa kéo qua mốc. Chỉ tính lệnh hoàn tất. Ròng là trung bình phần trăm sau phí mỗi lệnh. Với nhóm, bình quân đều các mã có lệnh. Ô thống kê mô tả là phép đo trên các đoạn sau, vẫn có thiên lệch nếu chọn ô tốt nhất sau khi nhìn. Bộ lọc riêng mã cần ≥10 lệnh trên ≥5 cụm 20 phiên, ≥2 đoạn dương, hơn chỉ số, chịu phí đôi, bỏ lệnh tốt nhất vẫn dương và ít nhất 3 mã cùng ngành khác có ròng bình quân dương.

Kiểm tra chọn trước chạy độc lập từng mã × trạng thái và từng ngành × trạng thái. Trước mỗi đoạn chỉ lấy lệnh đã kết thúc ở các đoạn trước. Riêng mã cần 5 lệnh, 3 cụm, hơn chỉ số, chịu phí đôi, bỏ lệnh tốt nhất vẫn dương. Theo ngành cần 4 mã, 15 lệnh, 3 cụm, đa số mã lãi, hơn chỉ số, chịu phí đôi và bỏ mã tốt nhất vẫn dương. Chọn ròng cao nhất, có thể không chọn. Cộng kết quả theo lệnh trên đoạn tiếp theo. Cỡ mẫu và thời gian nắm giữ có thể khác, không phải lợi suất tài khoản hay bằng chứng có ý nghĩa thống kê. Dùng rổ và phân ngành hiện tại theo phạm vi chủ dự án.

Chạy lại bằng Node 24 với lệnh `node --use-env-proxy --import tsx scripts/ro-thuc.mjs /thu-muc-rieng --radar`. Thêm `--offline` khi có đủ tệp giá và industries.json. Đọc radar.json. Kiểm tra riêng bằng `node --import tsx --test tests/radar.test.ts`.

## Từ tín hiệu đến danh sách theo dõi trên desktop

Xác minh lần cuối 31/12/2026, sau PR #132. Tín hiệu nghiên cứu không cấp quyền mua. Mở **Tổng quan → Tín hiệu theo thị trường**. Đợi hết bước xem nhanh để xếp hạng.

- **Tín hiệu vào** gom mã, chỉ xét các quy tắc thực sự báo ở phiên chốt trong bộ lọc. Mỗi thẻ nêu phương pháp, số lệnh, ròng, ngành trừ mã, chênh VNINDEX, kết quả bỏ lệnh tốt nhất và thanh khoản. Dòng dưới thẻ đếm nguyên nhân loại đầu tiên. Không hiện ưu tiên khi rổ có lỗi, chưa chạy xong hoặc phiên đã cũ.
- Để vào danh sách ngắn, mã cần qua ngưỡng giá của người dùng, GTGD20 ≥ mức lớn hơn giữa 5 tỷ và cấu hình, không kèm cảnh báo vị thế. Lấy tối đa 5 mã, 2 mỗi ngành để hạn chế trùng rủi ro. Ưu tiên có vé Scanner cùng phiên rồi mức bằng chứng. Không tính số tín hiệu thành điểm. Không đủ điều kiện thì để trống.
- **Mã phù hợp hiện tại** dùng trạng thái phiên cuối, gồm mã qua bộ lọc riêng hoặc ứng viên kỳ tới theo cách chọn trước có ≥3 lệnh ngoài mẫu trên ≥2 cụm, hơn chỉ số, dương sau phí đôi và sau khi bỏ lệnh tốt nhất. **Phù hợp và đang báo** đòi chính quy tắc đó phát tín hiệu. Cả hai đều cho mở rộng để kiểm tra mẫu chưa đạt. Thanh khoản và vé nằm ở bước ưu tiên riêng.
- Nhóm quan sát mẫu mỏng chỉ để đọc thêm. Khi dưới 10 lệnh hoặc chưa có 2 đoạn, cần ≥3 lệnh trên ≥3 cụm, dương sau phí đôi và ít nhất hai dấu hiệu trong ba dấu hiệu gồm vượt VNINDEX, ngành trừ mã dương và bỏ lệnh tốt nhất vẫn lãi. Đây là lựa chọn hiển thị được thiết kế sau khi xem mẫu, chưa có kiểm chứng tiến cứu cho danh sách ngắn.
- **Lịch sử từng mã** cho chọn dòng hoặc nút đối chiếu. Nút tên mã vẫn mở hồ sơ. Xem **Chọn trước rồi mới đo** theo quy tắc riêng, cả ngành dùng quy tắc chung và chính mã dùng quy tắc ngành. Mỗi đoạn ghi quy tắc chốt từ quá khứ, phân biệt bỏ qua và đã chọn nhưng không khớp. Thiếu ngành thì chỉ có mã. Đổi bộ lọc không tái chọn từ kết quả.
- **Dẫn đầu từng ngành** cho xem quy tắc qua lọc gốc, độ bền theo cụm và mã có ròng dương đúng quy tắc, đúng ngành, đúng pha. Ưu tiên đạt bộ lọc riêng rồi mẫu từ 3 lệnh, sau đó theo ròng. Chọn quy tắc để so năm trạng thái hoặc mã để đối chiếu. Một lệnh lãi chưa chứng minh mã phù hợp.
- **Nghiên cứu → Chiến thuật theo mã và ngành** vẫn dùng 80 quy tắc, cách khớp và vai trò của ma trận. Chạy một lần rồi chọn cả rổ theo mã, mã theo phương pháp hoặc so nhiều phương pháp. Nhập mã chính xác cách nhau bằng dấu phẩy hay khoảng trắng, chọn nhiều phương pháp, lọc ngành, vai trò và tín hiệu phiên cuối. Bảng chéo giữ cột mã và tiêu đề khi cuộn, chia mỗi trang 8 phương pháp. Nhấn ô mở chi tiết. Các bảng xếp theo vai trò, ròng sau điều chỉnh rồi số lệnh. Nếu chưa có chính hoặc bổ trợ, bảng ghi rõ. Muốn tính lại trên một ngành, chọn phạm vi trước khi kiểm định. Bộ lọc sau kiểm định chỉ thay đổi phần hiển thị.

## Kiểm tra lợi nhuận bất thường theo trạng thái

Đọc cùng lúc ròng gốc, chênh VNINDEX, mức tập trung và kết quả chọn trước. Trạng thái lấy tại nến báo và có độ trễ xác nhận ba phiên, lệnh có thể đi qua pha hồi. Theo [Daniel và Moskowitz](https://www.nber.org/papers/w20439), sau các đợt hoảng loạn, cổ phiếu vừa giảm mạnh có thể bật lại đồng loạt. [Petersen](https://www.nber.org/papers/w11280) giải thích sự phụ thuộc theo thời gian và giữa các công ty. Đây là lý do thử độ nhạy khi thay trọng số, không phải chứng cứ xác nhận chiến thuật cụ thể.

- Ròng gốc cho mỗi mã có lệnh trọng số bằng nhau. Đối chứng mới gom theo vị trí ngày báo trong lịch VNINDEX chia nguyên cho 20, bình quân theo lệnh bên trong từng cụm rồi đều giữa các cụm có lệnh. Bỏ cụm có bình quân cao nhất rồi tính lại. Cụm biên có thể ngắn. Hiện số ngày, ngày nhiều lệnh nhất, số cụm dương. Đây là phép thử độ nhạy, chưa phải kiểm định ý nghĩa thống kê hay lợi nhuận danh mục.
- Nhãn bền theo cụm cần ≥10 lệnh, ≥5 cụm, ≥2 đoạn có ròng bình quân theo lệnh dương, ròng gốc và chênh VNINDEX dương, ròng phí đôi dương, ròng và chênh chỉ số tính đều cụm dương, bỏ cụm lời nhất còn dương, không quá nửa lệnh cùng ngày. Không thay tiêu chuẩn chọn trước. Cột hiện hành ưu tiên mẫu ≥10 và bền rồi mới xếp theo chỉ tiêu.
- **Xếp theo → cùng điểm mua** so riêng các điểm vào gốc ngoài mẫu còn đủ 20 phiên sau ngày mua trong đoạn, cả sáu lối thoát phải hoàn tất trước biên. T+5, 10, 20 bán mở cửa không SL, MA20 có SL 2 ATR và hạn 10, hai cách còn lại là SL gốc và chốt nửa. Khóa sàn có thể hoãn bán. Mỗi điểm mua có trọng số bằng nhau. Cửa sổ 20 phiên có thể chồng nhau. Chỉ số trong phần này theo thời gian giữ T+10. Không dùng kết quả ghép để chọn quy tắc lịch sử. Cache radar hiện ở phiên bản 4.
- Thử lại với Node 24 bằng `node --use-env-proxy --import tsx scripts/ro-thuc.mjs /thu-muc-rieng --radar --bars=3000`. Mặc định CLI 1.200 nến. Dùng `--offline` trên bộ tệp đã tải để giữ nguyên phiên. CLI không có vé Scanner. Kết quả phụ thuộc nguồn giá, phân ngành, phí, cấu hình, lịch bắt đầu và phiên chốt.

### Đối chiếu phiên 30/12/2026

358 mã tải qua API, 355 đủ lịch, 94 báo vào, 35 có cảnh báo. DSH, GDA và HIO thiếu 61 phiên liên tục. Ba đoạn bắt đầu 28/04/2022, 15/11/2023, 12/06/2025. Các hàng dưới là quy tắc ròng cao nhất với ≥10 lệnh, chọn sau khi xem số liệu. Hai cột cuối cho thấy ảnh hưởng khi thay trọng số thời gian.

| Pha | Quy tắc | Lệnh | Ròng đều mã | So VNINDEX (đpt) | Đều cụm | Bỏ cụm tốt nhất |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Bull mạnh | CLOUD26 | 523 | +1,56% | +0,33 | +0,52% | −0,07% |
| Bull | MA_FAST | 1.657 | +0,16% | +0,30 | −1,30% | −1,55% |
| Trung tính | BASE_RSI | 33 | +0,70% | −0,02 | −0,69% | −1,54% |
| Bear | BASE_MACD | 107 | +1,25% | −0,14 | +0,63% | +0,27% |
| Bear mạnh | ABSORB | 241 | +12,67% | +8,58 | −0,78% | −3,38% |

ABSORB có 106 lệnh cùng báo ngày 17/11/2022, tổng cộng 50 ngày, 10 cụm và 5 cụm dương. Cùng 235 điểm vào, ròng gốc đều lệnh +10,99%, chốt nửa +8,22%, T+5/10/20 lần lượt +2,16%, +11,30%, +13,26%, MA20 +4,97%. Các mức này đều phụ thuộc mẫu đợt hồi. Chọn trước theo ngành ở Bear mạnh chỉ có 14 lệnh, +1,26%, kém chỉ số 1,57 đpt. Theo mã có 4 lệnh, −2,08%. Hai cách chọn trước đều kém chỉ số ở cả năm pha. Theo bộ lọc cụm mới, BAND_VOL ở Bull mạnh qua lọc với ròng đều mã +1,45% nhưng chỉ hơn VNINDEX khoảng 0,00017 đpt. Không thay chiến thuật giao dịch mặc định.
