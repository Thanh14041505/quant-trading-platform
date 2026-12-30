# Đối chứng và nghiên cứu trên desktop

## 01–04 · Nguồn dữ liệu và rổ chốt

Tổng quan → Bổ sung cơ bản, cổ tức và giao dịch → Độ phủ từng chỉ tiêu. `field-health.mjs` tách gói có số, báo cáo đã đến hạn và giá gốc cùng cơ sở. Không suy ra ROE = 0 khi thiếu. Chọn lô chỉ điền tối đa 50 mã và đánh dấu tải lại. Kiểm tra đúng nguồn trước khi bấm tải. Có chỉ tiêu không áp dụng cho ngành.

Chỉ cổng T+ và quyết định cuối có quyền cho mua. `marketState` lưu thêm độ rộng và chế độ 5 nhóm của Lab để giải thích. Rổ hiện tại có thể khác rổ lịch sử.

`PickRecorder` lưu COHORT cùng JOURNAL sau 15h đúng ngày, mỗi mã có giá đủ điều kiện một dòng. `appendFirstBatch` khóa cả rổ đầu tiên trong cùng giao dịch IndexedDB. Không ghi bù, bỏ demo. PASS, NEAR, REJECT tách từ cùng nhóm trên cơ sở kế hoạch T+ lúc chốt. REJECT có cả mã thiếu kế hoạch. Không suy diễn hiệu quả danh mục từ trung bình các quan sát chồng nhau. Dùng Nhập / Xuất JSON trong Kết quả theo nguồn để chuyển máy.

`scorePick` so giá mở phiên sau tới đóng phiên 3/5/10/20/60/126/252/504, lùi bán và mốc VNINDEX nếu khóa sàn. Bỏ mua khóa trần. Thuế, phí và trượt giá theo cấu hình ghi nhận của rổ. Nến đã điều chỉnh hoặc thiếu giá tham chiếu chính thức chỉ mô phỏng gần đúng bước giá và biên độ. Không ghi nhận SL/TP ở bảng này. Dòng cũ thiếu sàn giữ giá liên tục. Bản Scanner cũ dùng phí hiện tại.

## 05–17 · Chiến thuật theo mã và ngành

Tổng quan → Nghiên cứu → Kiểm định chiến thuật. Chạy worker theo yêu cầu, hủy được, lưu đệm từng mã ở IndexedDB, khóa theo OHLCV, rổ, thị trường, cấu hình và phiên bản. Khi đổi phương pháp tăng VERSION ở `src/edge/fit-store.mjs`. Ma trận dùng 56 quy tắc D của Family Lab và 24 biến thể đối chứng. Không ghi đè báo cáo Family Lab. Có thể chọn rổ lịch sử đã lưu thay rổ hiện tại, không giả định ngành hôm nay là ngành trong quá khứ. Rổ lưu thường thưa. Mã có lịch gián đoạn được tách đoạn.

- `signals.mjs` đọc W đã đóng và D tới ngày i. Hai mây dùng độ dịch 26. AVWAP neo đáy gần nhất trong 60 nến trước, phân bổ khối lượng theo giá điển hình vào 20 khoảng. Đây chỉ là xấp xỉ. Tương quan ngành dùng lợi suất 60 phiên của ít nhất 2 mã khác.
- `replay.mjs` đo phản ứng 3/5/10/20/60 phiên từ mở phiên kế, độc lập với quản trị lệnh. Mô phỏng mua mở, vượt đỉnh, kiểm định lại hoặc trễ, các lệnh điều kiện chỉ hiệu lực một phiên. Chọn riêng thoát theo thời gian, ATR, đáy, trailing, MA, cản hoặc chốt nửa. Phí theo cấu hình, khớp bất lợi theo bước sàn. Nến ngày không cho biết giao dịch trong chiều T+2. Từ T+3 mới xét thoát. Xuyên SL trước đó là cảnh báo. Cực trị giá là ước tính, không hứa khớp được. Lợi suất vượt chỉ số của lệnh dùng mốc mở cửa hai ngày, kể cả với lệnh bán trong phiên. Không phải danh mục có hạn mức vốn.
- `matrix.mjs` tách ba đoạn ngoài mẫu của nửa sau lịch VNINDEX, bỏ lệnh vượt ranh giới. Đối chiếu từng đoạn với tất cả lệnh đã thoát trước đó. Chỉ lệnh ngoài mẫu tham gia xếp vai trò. Kiểm tra cả đổi thời điểm mua, nhân đôi chi phí, bỏ lệnh tốt nhất, 10 lệnh cuối và độ bền theo cụm 20 phiên. Biên dưới là trung bình cụm trừ sai số chuẩn nhân căn của 2 ln(số phép thử / 0,05), dự phòng 6 lựa chọn chế độ trên mỗi mã và quy tắc. Không phải kiểm định độc lập hay bảo đảm thống kê khi thử lại nhiều lần. Mẫu nhỏ kéo về ngành trừ chính mã, thiếu hai mã thì kéo về 0. Xem hàm role để biết ngưỡng.
- Chỉ lượt rổ hiện tại chạy đủ, đúng revision, mới đưa tóm tắt vào hồ sơ chung. Thông số lệnh chỉ để đối chiếu. Nếu đổi phiên, chạy lại. Xuất JSON giữ toàn ma trận, bộ nhớ đệm có thể tái tạo.

Tái lập bằng `node --import tsx scripts/kiem-dinh-ma.mjs > ket-qua.csv`. Mẫu cố định 12 mã không có ngành lịch sử, chưa xác minh điều chỉnh quyền và không đại diện rổ cá nhân. So sánh mở cửa kế, 2 ATR, 10 phiên với phí cấu hình mặc định. Không dùng để tự chọn chiến thuật giao dịch.

## 18–23 · Luận điểm tích sản

Trong Nghiên cứu, `src/capital/LongDesk.jsx` dùng lại kết luận, vùng và mốc sai của hồ sơ chung. Xếp 5 phong cách có thể giao nhau, không cộng điểm vì xuất hiện nhiều lần. Phải có chất lượng theo ngành, quý còn hạn và qua bộ lọc bẫy chu kỳ nếu áp dụng. Dữ liệu doanh nghiệp chỉ dùng trong phiên thật. Có thể chủ động tải khoảng 5 năm Finfo cho đúng một mã qua nhóm longquarter. Kỳ gần nhất có thể đã được điều chỉnh, không dùng lịch sử truy vấn hôm nay trong backtest.

- `thesis.mjs` dùng P/B × BVPS hoặc P/E × EPS chuẩn hóa theo chính sách ngành. Không suy ra giá gốc từ nến đã điều chỉnh. Dùng P25/50/75 của mẫu 5 năm hoặc 3 năm đủ chuẩn. Mức cơ sở sau biên an toàn là một giới hạn bổ sung. Hỗ trợ MA, đáy xác nhận và VWAP chỉ để đối chiếu vùng chung. Lợi suất loại khoản đặc biệt khi mô phỏng cắt tiền. Rà chi trả / EPS và tỷ lệ CFO / lợi nhuận khi phù hợp. Kế hoạch thử 30/30/40 dừng nếu thiếu xác nhận.
- `dca.mjs` chia cùng số tiền có từ đầu, mua một lần hoặc đầu mỗi tháng, không dồn tiền tháng bị bỏ qua. Dùng W/M đã đóng, chỉ nhận bản ghi HOLD_VALUE được quan sát sau chốt và trước giờ mở phiên mua. Thiếu một kỳ thì ẩn hiệu quả của nhánh đó. Bảng hiển thị số lần khớp, tiền mặt, lợi suất và drawdown theo giá thanh lý giả định sau phí. Chỉ số theo số tiền mua cùng thời điểm. Không cộng lại tiền cổ tức trên nến điều chỉnh. So sánh 3, 6, 12, 24, 36 tháng tính tới phiên đã có, kể cả tháng cuối chưa hết. Không tuyên bố có thể thoát ngay ở giá đánh dấu.

## 24–28 · Tổng quan cá nhân

- `src/capital/PersonalDesk.jsx` mở sau khi đã có hồ sơ đúng phiên. Ưu tiên việc ở vị thế đang giữ, cảnh báo theo mốc đã lưu, sau đó đến mã còn đúng một cổng chặn T+ cuối. Không đếm điều kiện chẩn đoán và không nâng quyền mua.
- Bảng luân chuyển dùng `horizonView` 1/5/20/60, so trung vị rổ và ngành với VNINDEX, tỷ lệ mã tăng và thay đổi tỷ trọng giá trị giao dịch. Cần 3 mã. Chỉ dùng để kiểm tra bối cảnh.
- Đọc sổ giao dịch và SL đang quản lý. Tách theo số CP T+ người dùng khai, còn lại là tích sản. Mã chưa khai hoặc thay đổi ngày mua / số lượng thuộc phần chưa chia. Ngưỡng tập trung tính trên phần cổ phiếu đủ dữ liệu. Xem cả tương quan, beta, thời gian thoát ước tính theo 5% giá trị giao dịch và kịch bản giảm hai phiên sàn hoặc nhóm lớn nhất mất 10%. Bỏ mã thiếu giá hoặc có thưởng cần đối soát, ẩn thống kê chung khi thiếu.
- Ghi chú cá nhân và phân bổ nằm ở localStorage `quantlens.personal.1.live` hoặc `.demo`, không phải sổ tín hiệu. Ghi nhận mới nối vào lịch sử, lấy bản cuối theo mã để kiểm tra lúc mở app. Xuất và nhập JSON cùng chế độ, hợp nhất ghi chú, giữ phân bổ hiện có. Không có thông báo nền. Kết quả theo nguồn đọc lại sổ gợi ý, so hai nhóm 10 ngày có kết quả sau 10 phiên. Không xem các mẫu chồng lấn là lệnh độc lập.

## Đối chứng cách chọn chiến thuật

Trong ma trận, mở **Chọn trước rồi kiểm tra**. Phần này trả lời câu hỏi khác với việc sắp hạng sau khi đã biết kết quả. `src/edge/selection.mjs` chọn phương pháp tại đầu từng đoạn từ lệnh đã đóng trước mốc, sau đó mới đo hiệu quả theo tài khoản mô phỏng trên đoạn đó. Mỗi mã một tài khoản độc lập có cùng vốn ban đầu, giới hạn vị thế và rủi ro trong Cài đặt. Không cộng các tài khoản thành NAV cá nhân.

So BASE_MA cố định, một quy tắc cho toàn rổ, quy tắc ngành loại chính mã và lựa chọn theo mã. Chọn chung cần ít nhất 30 lệnh từ 2 mã, kỳ vọng dương, vượt VNINDEX và vẫn dương khi nhân đôi chi phí. Riêng từng mã cần ít nhất 8 lệnh, chịu được cả khi bỏ lệnh tốt nhất và điều chỉnh về nhóm cùng ngành. Đây là đối chứng nghiên cứu có ngưỡng thấp hơn vai trò chính. Mã không có lựa chọn giữ tiền. Từ chối vào lệnh nếu thời hạn dự kiến vượt cuối đoạn, ẩn lợi suất nếu khóa bán thực tế kéo qua mốc. Khi chọn rổ đã lưu có thể giới hạn tất cả cách chọn vào phiên đã cấp vé READY/PROBE và so với mọi vé đủ điều kiện trong chính mẫu đó. Không suy ngược quyền mua từ dữ liệu hôm nay. Cách khớp chung không tái tạo lời lỗ thực tế của từng vé.

Tái lập từ repo bằng `node --import tsx scripts/kiem-dinh-ma.mjs --chon-truoc > ket-qua.csv 2> chon-truoc.jsonl`. 12 mã cố định, ngành và vé lịch sử không có trong tệp mẫu. Khoảng 25/06/2025–26/10/2026, cấu hình mặc định cho lợi suất tài khoản trung bình −0,21% với BASE_MA, −0,38% khi chọn chung và −1,17% khi chọn theo mã. Các đoạn trước khác nhau. Chưa có bằng chứng để tự đổi cổng. Đừng tối ưu trên chính các đoạn này.
