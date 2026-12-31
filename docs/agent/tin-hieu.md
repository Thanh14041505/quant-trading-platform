# Tín hiệu theo mã, ngành và thị trường

Xác minh lần cuối 31/12/2026. Vào **Tổng quan → Tín hiệu theo thị trường** hoặc mở từ khu Nghiên cứu gần Family Lab. Đổi tab góc nhìn sẽ dừng worker. Lần đầu có thể mất vài phút. Xem nhanh trả mã trước, đợi xong để đọc hiệu quả. Lưu một lượt trong IndexedDB cho từng chế độ, so dấu vân tay của toàn bộ chuỗi, ngành, cấu hình và chế độ. Tăng khóa radar khi sửa phương pháp. Không dùng cache khác rổ hoặc khác phiên.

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
