# v1.10 — Entry/SL theo chiến thuật, vùng TP và biên lợi nhuận

## Vấn đề đã sửa

Engine T+ trước đây trộn các mức MA/DG/Kumo/swing/VP thành một mảng số rồi dùng cản gần nhất làm TP1. Một MA ngắn sát giá vì thế có thể trở thành TP; TP2 đôi khi chỉ cách TP1 vài bước. Entry test DG dùng dải đối xứng ±2% quanh một đường, SL đặt dưới cả dải thay vì gắn trực tiếp với cụm DG thực sự đỡ giá.

Bản này nâng cấp ticket chính của sáu playbook T+, không viết lại Hold/backtest hoặc thay lịch sử giá. Toàn bộ thay đổi v1.9, bao gồm thăm dò hỗ trợ và filter PK dương D/W/M, được giữ lại. Snapshot và Market Map v1.8 cũng được giữ.

## 1. Đừng coi mọi đường là TP

Danh mục cản giờ có giá, nguồn, loại và khung, thay cho danh sách số không nhãn.

- MA9/MA20 **ngày**: mốc quản trị trung gian. Không tự động làm TP của một nhịp swing.
- MA50/200 ngày và các MA tuần/tháng: vẫn là cản quan trọng, không bỏ qua để làm đẹp lợi nhuận.
- DG, Kumo, Kijun tuần, VAH và swing high SMC: cản quan trọng.
- Swing high D đã xác nhận: quan trọng nếu độ nhô trên đáy trong cửa sổ ±3 nến đạt ít nhất 1.5 ATR14 hiện tại; swing nhỏ hơn là mốc trung gian. Chỉ dùng pivot đã xác nhận, không dùng đỉnh tương lai.
- Kijun D: mốc phụ cho MA/DG/pullback/breakout, nhưng là cản quan trọng của playbook hồi/đảo chiều, nơi lấy lại đường cân bằng có ý nghĩa trực tiếp.

Các mốc phụ vẫn có thể làm giá quay đầu. Chúng được giữ trong ticket, chi tiết, CSV và chart (chart tối đa ba mốc để tránh rối), không bị xóa khỏi quản trị. Không khẳng định đường nào chắc chắn bị vượt.

## 2. Gom cản thành vùng và chọn TP

Các mức phía trên cả anchor của chiến thuật và entry thấp được xếp tăng dần; đường đã nằm dưới anchor là hỗ trợ, không biến thành TP chỉ vì nó nằm trong phần dưới dải entry. Các mức này được gom khi toàn bộ độ rộng cụm không vượt `max(0.75% × entryHigh, 0.5 ATR14)`. Kiểm tra từ đáy cụm, không nối chuỗi khoảng cách để gom cả một xu hướng. Một cụm chứa cản quan trọng sẽ được xem là vùng cản quan trọng.

- TP1 là **mép dưới vùng cản quan trọng gần nhất** tính từ vùng vào. Không nhảy qua vùng này vì R:R thấp. Nếu giá hiện tại đã đạt/vượt TP1, kế hoạch hết hiệu lực và ticket bị ẩn; không xóa cản đã vượt rồi gán một TP xa hơn cho cùng vùng entry cũ.
- TP2 cần cách mép trên vùng TP1 ít nhất `max(2% × entryHigh, 1 ATR14)`. Không có vùng đủ xa thì TP2 là N/A.
- Nếu giữa TP1 và TP2 có một cản quan trọng khác quá gần để làm TP2, cản đó vẫn hiển thị. TP2 được đánh dấu **có điều kiện**: chỉ theo dõi giữ phần còn lại sau khi vượt và retest cản, không giả định giá đi thẳng tới TP2.
- R:R luôn dùng mép dưới TP1, không lấy mép xa của vùng để cải thiện tỷ lệ.
- Không có mục tiêu cấu trúc thì không tự bịa mục tiêu. Fallback measured move chỉ giữ ở các nhánh breakout vốn đã có nó, gắn nhãn DỰ PHÓNG và vẫn chịu điều kiện biên giá/rủi ro. Không có vùng xác nhận thì không vẽ một vùng giá giả quanh dự phóng.

Các mức W/M lấy từ bản đồ kỹ thuật hiện tại; nến khung lớn đang hình thành có thể làm các mức này thay đổi. Đây không phải những mốc đã được đóng băng cho một vị thế mua cũ.

## 3. DG65/129 sát nhau: một cụm reclaim, không phải Entry và TP nhỏ

Sau khi chọn DG theo ưu tiên M > W > D và vị trí test, tìm DG65/129 **cùng khung** cách đường đã chọn không quá 1.5% (không vượt dung sai cấu hình). Không gom đường tuần ở rất xa vào SL của lệnh ngày.

Với đáy cụm B, đỉnh cụm U:

- Entry = `[U × 0.995, U × (1 + min(1%, dungSai/2))]`.
- Cần test trong dung sai, đóng lại **trên U**, đóng ở nửa trên nến và có xác nhận dòng tiền/cạn cung như playbook hiện tại.
- Nếu DG129 ngay phía trên DG65 trong cùng cụm, phải reclaim cả hai trước; DG129 không trở thành TP bé ngay trên Entry.
- SL = `B − max(0.25 ATR14, 0.3% × B)`.
- Bản chất SL là mất vùng đỡ của cả cụm có đệm nhiễu. Mất đường trên có thể là cảnh báo sớm; SL cứng nằm dưới đáy cụm. Không tự kéo SL sát giá chỉ để tạo R:R đẹp.
- Các DG thuộc cụm Entry được loại khỏi danh mục TP của chính playbook DG; các cản khác vẫn được xét bình thường.

Entry và SL của MA9–BB, pullback, breakout và đảo chiều vẫn đi theo nền/anchor/swing riêng của chúng. Chi tiết ghi rõ cơ sở SL từng playbook, không ép mọi giao dịch phải dùng SL Ichimoku.

## 4. R:R cao chưa chắc đáng giao dịch

Thêm `minProfitPct`, mặc định **3% trước phí**, chỉnh trong Settings. Ngoài ngưỡng R:R ròng hiện có, giá mua P phải thỏa cả:

`TP1 / P − 1 ≥ minProfitPct / 100`

`TP1 − P ≥ ATR14`

Suy ra:

`maxProfitBuyPrice = min(TP1/(1+minProfitPct/100), TP1−ATR14)`

`maxBuyPrice = min(maxBuyPriceTheoRRRòng, maxProfitBuyPrice)`

Không đạt thì trạng thái **BIÊN LỢI NHUẬN MỎNG** (`LOW_REWARD`), cùng nhóm filter R:R / biên mỏng. Nếu cả entry không có giá hợp lệ, chờ cấu trúc mới; nếu phần dưới entry còn hợp lệ, chi tiết ghi giá mua tối đa. Không mua dưới hỗ trợ chỉ để ép đủ tỷ lệ.

Áp dụng cho cả mua đầy đủ và thăm dò hỗ trợ. Việc giảm size ở v1.9 không được dùng để vượt qua biên lợi nhuận quá bé. Focus kiểm tra lại điều kiện này; không tự nâng một mã thành mua vì Evidence cao.

3%, ATR và ngưỡng phân loại cản là các giả thuyết thiết kế minh bạch, chưa được tối ưu hay chứng minh vượt trội bằng backtest. Mục tiêu là tránh ticket có lợi nhuận danh nghĩa quá bé, không bảo đảm lợi nhuận hoặc xác suất thắng.

## 5. Đọc ảnh DXP đúng bối cảnh

Ảnh có giá đóng cửa 15.00, entry cũ 14.31–14.89, TP1 15.27, TP2 15.50; DG65 D 14.60, DG129 D 14.45. Giá 15.00 đã ở ngoài vùng mua cũ. Từ 15.00 tới TP1 chỉ 1.8% trước phí, nhưng từ mép trên entry cũ là khoảng 2.55%; không được coi vùng entry cũ là quyền mua tại 15.00.

**Ví dụ số học để kiểm tra công thức, không phải kết quả scan DXP thật:** nếu dùng ATR14 giả định 0.30, hai DG trong ảnh tạo cụm 14.45–14.60, entry mới 14.527–14.746, SL 14.375. Một test riêng dùng 15.27 như mốc MA phụ và 15.50/16.00 như cản quan trọng để kiểm tra quản trị mốc trung gian. Chưa xác minh 15.27 thực tế xuất phát từ chỉ báo nào; nếu đó là cản quan trọng thì engine phải giữ nó làm TP1, không tự bỏ qua. Không dùng ví dụ này để khuyến nghị mua/bán DXP.

Muốn có output DXP thật cần chạy lại phân tích trên snapshot OHLCV của mã. Ảnh không đủ tái dựng ATR, swing, nguồn của mọi cản và toàn bộ điều kiện giao dịch.

## Giao diện, dữ liệu và kiểm tra

- Chart chính thêm vùng TP1/TP2 theo mức thực, mốc cản trung gian, dấu điều kiện TP2.
- Chi tiết luôn hiện cơ sở SL, nguồn vùng TP và lý do biên mỏng ngay cả khi chưa có giá mua hợp lệ.
- CSV thêm hai mép vùng TP, cản trung gian, cơ sở SL, ngưỡng biên và cờ điều kiện TP2.
- Không phát sinh API mới. Settings cũ được merge ngưỡng mới; snapshot chỉ lưu giá nên sẽ được engine mới phân tích lại khi mở.
- Test bổ sung cho bounded clustering, TP1/TP2/cản trung gian, không bỏ qua cản lớn, giá mua tối đa, biên % + ATR, DG reclaim/SL và ví dụ số học ảnh DXP. Giữ test OCB không dùng ticket/TP đã lỗi thời và các module cũ.
- Kiểm tra hoàn tất: **140 tests pass**, `npm run build` pass; gồm render tĩnh phần hướng dẫn/TP zones, chưa phải kiểm thử tương tác trình duyệt.
- Chưa có dữ liệu OHLCV DXP thật trong ảnh, chưa backtest hiệu quả riêng của nhánh mới, chưa kiểm thử giao diện toàn bộ bằng trình duyệt. Backtest kỹ thuật hiện có không tự trở thành bằng chứng cho chính sách target mới; các plan độc lập trong Research/Hold vẫn dùng quy tắc của chúng, không đổi theo ticket T+ chính.

## Chạy bản mới

Giải nén v1.10, `npm ci`, `npm run dev`. Có thể cập nhật thẳng từ v1.8, không cần cài v1.9 trước. Dùng đúng localhost/port cũ để đọc snapshot, hoặc xuất/nạp JSON. Dữ liệu cũ sẽ được phân tích lại; kiểm tra ngày phiên trước khi dùng. Giữ nguyên cấu hình riêng trong `.env.local` nếu có.
