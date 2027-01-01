# QuantLens desktop · Hướng dẫn quy trình và kiểm định

Phạm vi dưới đây là những mốc đã triển khai. Đọc thứ tự ưu tiên hiện tại trước khi làm tiếp. Xem [nhu cầu người dùng](nhu-cau.md) và [đối chiếu cơ hội trong pha giảm](doi-chieu-co-hoi.md).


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

## Chốt phiên theo lịch, cảnh báo và chuyển kho cá nhân trên desktop

Mục 33–35. Tổng quan → Cảnh báo và chuyển máy. Quy tắc giá, P/E, P/B, kỳ báo cáo mới so với ảnh trước, ngày GDKHQ sắp tới và vé cuối. Bấm Kiểm tra cảnh báo hoặc Báo trên máy khi có ảnh Chốt và kiểm định. Trình duyệt có thể hỏi quyền báo. Không tự gửi ra ngoài. Dữ liệu nguồn thiếu có thể làm mất cảnh báo.

Chạy bằng Node 24 ở thư mục dự án trên máy cá nhân.

```sh
npm ci
npx playwright install chromium
npm run build
node scripts/chot-desktop.mjs --check
node scripts/chot-desktop.mjs --setup
node scripts/chot-desktop.mjs --once
node scripts/chot-desktop.mjs --watch
```

Bản tar có sẵn dist, dùng npm install kèm devDependencies nếu không có công cụ. --check mở thử hồ sơ tạm không quét. --setup mở Chromium với hồ sơ RIÊNG trong ~/.quantlens-desktop/profile tại 127.0.0.1:4179. Đặt rổ, cài đặt và quy tắc rồi đóng trình duyệt. Có thể nhập gói từ trình duyệt cũ. --once chạy một lần khi đủ điều kiện. --watch giữ tiến trình tại máy, thứ Hai đến thứ Sáu từ 15:00 ICT, một lần thử mỗi ngày, cần máy thức. Ngày nghỉ hoặc nguồn chưa cập nhật không nhận phiên cũ. Nếu lỗi kiểm tra nguồn và chạy --once để thử lại. Không cài dịch vụ hệ điều hành. Không chạy hai hồ sơ cùng lúc. Lệnh dùng lại server cục bộ chỉ nghe loopback, profile độc lập. Không mở cổng mạng LAN. File JSON và tệp cảnh báo trong ~/.quantlens-desktop. Nếu dùng Chromium hệ thống có thể đặt PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH.

Gói chuyển qua tệp hoặc thư mục người dùng chọn. Bao gồm sổ, quan sát, ghi chú và phân bổ cá nhân, cảnh báo, ảnh phiên và cặp mô phỏng. Gói chữ rõ có dữ liệu riêng tư. Chỉ nhập từ nguồn tin cậy. Kiểm tra đối soát và dấu kiểm tra để phát hiện thay đổi, không xác thực người gửi. Dữ liệu lịch sử nhập vào kho riêng quantlens-transferred-v1, không trộn với vé thật. Sổ, ghi chú và cảnh báo có xung đột sẽ từ chối. Thiết lập lại danh sách và cấu hình ở máy đích. Chưa có đồng bộ thay đổi hai chiều hay quản lý phiên bản trên đám mây.

Thử thật ACB và FPT, 400 nến, đã kiểm tra ảnh và cảnh báo. Phát hiện cần đọc lại revision sau khi bổ sung giao dịch tổ chức, đã sửa ở closingRevision. Từ chối nếu khác giá, cấu hình, rổ hoặc phiên. Xem tests/routine.test.ts, tests/desktop-vault.test.ts, e2e/overview.spec.ts.

Kiểm tra cơ sở giá trước ma trận cuối phiên và CLI. Báo cáo lưu trong repo phản ánh lần tải đầu, ALC chuyển sang VPS do VNDirect hết thời gian. Giá dự phòng không xác minh điều chỉnh có thể tạo tín hiệu giả. Từ bản này hai luồng tự động chỉ dùng ADJUSTED_OHLC cho cổ phiếu, báo tên mã bỏ qua trong unverified hoặc thông báo chốt. Không thay đổi rổ Scanner.

## Build trên Windows

PersonalDesk.jsx cần nhập từ `./Coach.jsx` với đầy đủ đuôi. Trên hệ thống tệp không phân biệt chữ hoa và chữ thường, Vite thử .mjs trước .jsx nên `./Coach` có thể trỏ vào coach.mjs chứa hàm tính toán. Chạy `node --import tsx --test tests/windows-imports.test.ts` để rà các import tương đối mơ hồ ngay cả trên Linux.
