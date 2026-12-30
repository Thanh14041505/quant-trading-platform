
## Lưu dữ liệu theo phiên và kiểm định cả rổ desktop

Tổng quan → Chốt và kiểm định gọi lại luồng bổ sung, rồi deep-close.mjs cập nhật phân ngành trống, kỳ báo cáo thiếu, lịch sử định giá và Worker 80 quy tắc. Dừng giữ phần đã lưu, chạy lại sẽ kiểm tra cache. Cần quyền nguồn, có thể mất nhiều phút. Trong Bổ sung → Độ phủ → Kiểm tra theo mã xem lỗi từng trường và kho. Chỉ lưu lần đầu của từng run.id trong ngày sau chốt ở quantlens-close-v1. Giữ tham chiếu về quyết định, ngành, sàn, giá chốt, báo cáo đã công bố, P/E, P/B hợp lệ và lịch quyền đã biết. Kho bắt đầu từ ngày bật, không suy ngược thành phần thị trường.

Chạy node --use-env-proxy --import tsx scripts/ro-thuc.mjs /thu-muc-rieng trên Node 24 để tải tối đa 1.200 nến VNINDEX và 358 mã rồi tính ngoài mẫu. Thêm --offline khi dùng lại bộ nến đã tải. Kiểm tra ket-qua.json trước khi đọc ma-tran.csv. Đây là rổ hiện tại, không có danh mục ngành lịch sử, có thiên lệch sống sót. Không commit dữ liệu gốc.

## Đối chứng bộ lọc, cấu trúc và rủi ro chờ bán theo mã

Tổng quan → Nghiên cứu → Ma trận → Kiểm tra tín hiệu. Mục 5–10, 17–20 ở mức nghiên cứu. Giữ 80 quy tắc. Tính riêng trên ba đoạn ngoài mẫu, lọc từng yếu tố EMA20, hiển thị giao trên hợp tín hiệu. Đỉnh đáy cần hai nến xác nhận, mẫu Spring/SOS/LPS là xấp xỉ theo OHLCV. Mua hỗ trợ MA20, mở với điều kiện gap hoặc tách hai nửa cùng phiên. Khối lượng chia lô trong tài khoản, bảng ròng tính trên phần đã khớp. P95 ba phiên chờ bán là kịch bản, chưa gồm phí và khóa sàn kéo dài.

Vai trò chính cần qua kiểm định, đúng chế độ đang lọc, đồng ngành dương và chưa mất đáy. FitNote cho so với vé gốc nếu đã được cấp. Cặp đối chứng giữ lựa chọn đầu tiên trong kho phiên, chỉ chấm trên giá và cấu hình khớp. So cách vào và thoát trên cùng tín hiệu, không đo lợi thế lựa chọn cổ phiếu. Chưa tự áp dụng vào lệnh. Kiểm tra tests/edge-matrix.test.ts và e2e/overview.spec.ts.

## Mở rộng luận điểm tích sản và so sánh dòng tiền sau phí

Tổng quan → Nghiên cứu → Tích sản. Mục 11–16 và 21–24. value.mjs và ValuePanel.jsx đo cùng kỳ 5 năm, ưu tiên chỉ tiêu của 10 nhóm ngành, cảnh báo, ý kiến cho vị thế sổ tay, so DCF, FCFE, DDM, thu nhập thặng dư, P/B và EV/EBITDA khi đủ đầu vào. Tiền trên một cổ phần, ROE ổn định cho mô hình sổ sách, giai đoạn 5 năm rồi tăng trưởng dài hạn. Hai cách suy từ ROE tương đương, không cộng điểm. Các trường thiếu nguồn nhập tay chỉ áp dụng cho màn hiện tại. CAGR 3 và 5 năm là kịch bản, không phải mức hứa hẹn. Kế hoạch tháng theo tiền góp mới, không thay đổi tỷ trọng thật. Sửa lỗi CFO_TO_SALES_TR theo đúng tỷ lệ nhân doanh thu TTM rồi mới so với lợi nhuận. Hiện thêm XIRR, CAGR, thời gian dưới đỉnh và chuẩn ngành cùng dòng tiền. Không cộng cổ tức lần nữa vào giá điều chỉnh.

CLI ro-thuc.mjs thêm --industry tải phân ngành hiện tại cùng rổ hoặc đọc industries.json khi chạy --offline. Tham chiếu nganh.json có thiên lệch sống sót. Xem tests/long-desk.test.ts và e2e/overview.spec.ts.

Đối chứng [30/12/2026](results/2026-12-30.json) với 358/358 mã có ngành, tối đa 1.200 nến VNDirect/VPS qua loadOne, mở phiên sau, 2 ATR và 10 phiên. Trong 28.640 cặp có 22.945 thiếu mẫu, 4.749 loại, 940 tham khảo, 6 bổ trợ, 0 chính. SJS, DRI, AAS, NAF, SAS với EMA9 và NAF với SMA9 đạt bổ trợ. ACB–EMA20 âm 1,57% ròng bình quân 12 lệnh ngoài mẫu. Ba lượt chọn trước theo ngành đều âm bình quân tài khoản. Chưa có bằng chứng để đổi luật giao dịch. Rổ và ngành hiện tại có thiên lệch sống sót.

## Ưu tiên phiên, giải thích hồ sơ và đối chiếu sổ giao dịch

Mục 25–32 trên desktop. Tổng quan → Cần xem trước chọn tối đa ba mã mỗi nhóm. Mở hồ sơ để xem thêm bốn tab, nguồn, điều kiện và chiến thuật. Tách nhóm sidebar, giữ liên kết. So vé T+ xét R:R, lô, phí, tiền mặt và trần rủi ro của desktop, bỏ qua mã đang giữ, thiếu ngành hay ngoài vùng, chỉ mô phỏng khi sổ đủ dữ liệu. Hiệu quả thực hiện dùng giá vốn bình quân sau phí, không cộng cổ tức. Chỉ ghép vé đúng revision của phiên liền trước đã lưu trước giờ mở. Không suy ra người dùng thực sự theo vé. Bán thấp hơn SL hay trước TP1 chỉ là dấu hiệu cần kiểm tra, chưa biết giờ khớp. Xem tests/desktop-coach.test.ts và e2e/overview.spec.ts.
