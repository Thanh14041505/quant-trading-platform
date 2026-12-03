# v1.7.0 — Universe352 mã và bộ Ưu tiên theo dõi

## Cập nhật danh sách

Đã đối chiếu20 ảnh người dùng gửi25/10/2026 và83 mã gõ thêm với251 mã cũ. Kết quả hợp nhất có352 mã duy nhất, bổ sung101 mã; giữ thứ tự251 mã ban đầu rồi nối mã mới, không xóa mã cũ.

- `src/quant/watchlist-additions.ts`: bản chép mã theo từng ảnh và danh sách gõ tay, để kiểm tra nguồn. Đây không phải mapping phân ngành chính thức.
- `docs/watchlist-v1.7.txt`: toàn bộ352 mã, cách bằng dấu phẩy.
- `docs/watchlist-audit-v1.7.json`: mã cũ, mới, hợp nhất và nguồn theo từng ảnh.
- Bỏ ký hiệu đánh dấu/giá/KL bên cạnh mã trong ảnh. Các hàng bị cắt chỉ được đưa vào khi đọc được ở ảnh liền kề.
- Giữ nguyên các chuỗi mã lạ như CK8 (ảnh), HIO/VDV (gõ tay), không tự đổi thành mã tương tự. Đây là cập nhật watchlist theo yêu cầu, **chưa xác minh trạng thái niêm yết/được giao dịch hoặc thanh khoản hiện tại của mọi mã**. Mã nguồn giá không nhận sẽ báo lỗi, không giả dữ liệu.

### Áp dụng vào danh sách đang lưu

Sau khi chạy bản mới, vào **Cài đặt & danh sách → Bổ sung danh sách rộng352 mã → Lưu cài đặt**. Nút này hợp nhất với draft hiện tại, giữ các mã người dùng tự thêm và bỏ trùng. Danh sách cá nhân/profiles cũ không bị tự ghi đè. Danh sách mặc định20 mã vẫn tồn tại để thử nhanh.

Giới hạn nhập tăng từ300 lên1.000 mã; không âm thầm cắt bớt khi vượt giới hạn. Batch giá vẫn tuần tự4 mã/request, API vẫn giới hạn6 mã/request; không tăng concurrency upstream. Tổng hợp universe không tự quét hoặc gọi fundamental cho352 mã.

## Bộ lọc Ưu tiên theo dõi

Nút mới đặt cạnh tab T+ hiện có. Bấm sẽ xóa tìm kiếm, trade setup filter và bộ lọc research trước đó, rồi hiển thị tối đa10 mã theo thứ tự ưu tiên. Các bộ lọc chọn thêm sau đó vẫn kết hợp AND. Sắp xếp thủ công tắt trong chế độ ưu tiên để giữ rank; chuyển về các tab cũ để dùng như trước.

Có hai góc nhìn trong panel:

- **Top10 theo dõi · mua mới**: sẵn sàng xem xét mua, thăm dò hoặc còn chờ giá/kích hoạt.
- **Nếu đang giữ · cần bảo vệ**: những mã có cảnh báo giảm rủi ro/bảo vệ vị thế, không giới hạn10 và không tự nhận người dùng đang sở hữu chúng.

Một mã nền đẹp có thể vào watchlist khi chưa có ticket, nhưng sẽ ghi WAIT/chưa mua. Có thể không có mã nào đạt; không tự hạ tiêu chuẩn cho đủ10. Không chuyển score thành xác suất tăng hoặc kết quả backtest. Không thay đổi engine/ticket T+ hoặc các module Hold/Market Map.

### Điểm và điều kiện

| Nhóm | Điểm | Quy tắc |
|---|---:|---|
| MA |20|Giá≥MA20 và MA9≥MA20|
| Nền / test hỗ trợ / playbook |tối đa25|Nền MA9+BB nén25; nếu không có, test DG hoặc SMC bull+retest20; nếu không có, BB nén hoặc playbook breakout/pullback candidate15; không cộng trùng|
| CMF20 |15|CMF≥0; proxy giá–volume|
| Phân kỳ D |10|Có dương đã xác nhận và không có âm xung đột; chỉ lấy sự kiện mới nhất từng oscillator|
| Thực thi T+ |20 hoặc10|BUY_NOW/PROBE20; WAIT_PRICE/WAIT_BREAKOUT/WAIT_CONFIRMATION10; còn lại0|
| RS20 |10|Lợi suất tương đối20 phiên so VNINDEX>0, đủ21 ngày chung|

Cần điểm≥60, độ phủ≥80%, nhóm setup≥15. Phần thiếu không nhận điểm hoặc tự chia lại trọng số. Chỉ tiêu MA/BB/DG/SMC/phân kỳ tái sử dụng kết quả đã phân tích, không gọi thêm API giá. W/M Dao Găm chỉ là bối cảnh có thể đang hình thành, không tuyên bố nến đã đóng.

Bị loại khỏi Top10 nếu dữ liệu/status/benchmark không hợp lệ, không cùng phiên hoặc quá3 ngày lịch, thiếu21 phiên chung, giá không hợp lệ, volume phiên cuối0, GTGD20<max(5 tỷ VND, ngưỡng Settings), hai phiên mất MA9, gãy DG ngày, có phân kỳ âm D hoặc decision EXTENDED. Mã ngoài Top10 vẫn còn trong các tab scanner cũ.

Rank ưu tiên READY, PROBE, WAIT/NO_NEW; sau đó score, RS20, GTGD20 và tên mã. Bộ lọc này thiên về nền/retest và breakout có cấu trúc, không nhằm bắt mọi cổ phiếu tăng mạnh. Chưa tối ưu/kiểm chứng thống kê ngưỡng điểm, chưa chứng minh bộ này có tỷ lệ thắng cao nhất.

### Mua mới

- READY chỉ khi engine gốc cấp BUY_NOW, primary candidate và trigger đã đạt, ticket long đúng thứ tự SL<entry<TP1<TP2, giá trong vùng và dưới maxBuyPrice, ít nhất100 cp, R:R sau phí đạt cài đặt, không có blocker. Không tăng TP hoặc tạo ticket từ điểm.
- PROBE chỉ khi engine gốc cấp PROBE, người dùng đã cho phép thăm dò, ticket còn thực thi được. Giữ nguyên risk multiplier/playbook đã tính; không tự tăng vốn.
- BEAR hạn chế mua mới, chỉ xét PROBE được phép; STRONG_BEAR dừng mua mới ở bộ ưu tiên. UNKNOWN chưa mở mua. Shortlist vẫn có thể là watchlist trong thị trường yếu, nhưng số READY=0.
- WAIT_PRICE ghi vùng giá chỉ khi có vùng hợp lệ; các trường hợp khác nhắc chờ breakout/retest/trigger và lập ticket. Giá đã chạy xa không được mua đuổi.

Tín hiệu D có thể đang trong phiên. Người dùng phải kiểm tra nến đã đóng, giá đặt lệnh, volume, tổng ngân sách và quy định bán T+. Đây không phải basket cần mua cả10 mã.

### Nếu đang giữ

- Dữ liệu thiếu/cũ/filtered: REVIEW, kiểm tra lại trước khi quyết định.
- Hai phiên mất MA9, SMC held CUT, hoặc phân kỳ âm kèm CMF âm: REDUCE, ưu tiên xem xét giảm phần T+ khi có thể bán.
- Sát cản, phân kỳ âm hoặc thị trường yếu: PROTECT, cân nhắc bảo vệ vốn/lãi, chốt từng phần nếu yếu và không tự gia tăng.
- Giữ MA20 với CMF≥0, chưa có các cảnh báo trên: HOLD theo dõi, vẫn bám hỗ trợ/SL gốc.

App chưa biết vị thế/giá vốn/SL gốc của người dùng. Không lấy SL của một ticket mua mới áp ngược cho vị thế đang giữ, không khẳng định có thể bán khi cổ phiếu chưa về, không mở short.

## Lưu snapshot lớn

Snapshot352 mã×lịch sử dài có thể vượt localStorage. Bản mới lưu OHLCV qua IndexedDB dùng store hiện có; localStorage chỉ giữ pointer nhỏ. Snapshot v1 cũ vẫn đọc được. Pointer phải khớp thời điểm snapshot để không lôi dữ liệu cũ thay bản mới. Khôi phục async không ghi đè lượt scan/demo người dùng vừa chủ động bắt đầu.

Nếu trình duyệt chặn/xóa storage, private mode hoặc quota IndexedDB không đủ thì việc giữ dữ liệu qua reload vẫn có giới hạn. Chưa load-test persistence352×3.000 trên trình duyệt thật; test xác minh logic pointer/khôi phục, không thay thế kiểm thử quota và transaction thực.

CSV thêm Focus_rank, Focus_score, Focus_new_buy, Focus_if_held; giữ nguyên các cột cũ. Điểm ưu tiên độc lập với Evidence của playbook.

## Chạy và kiểm chứng

```powershell
npm ci
npm run dev -- --port 8081
```

Bản này có112 test: union/mã cũ/mới/dedupe/giới hạn1.000; positive/negative focus gates, thiếu target, R:R sai, missing sessions, zero volume, phân kỳ, MA loss, policy BEAR/STRONG_BEAR, breakout sau BB bung, Top10 deterministic/empty, pointer lớn/legacy và OCB thực đã vượt vùng mua cũ. Build production qua. Chưa xác nhận UI/browser end-to-end hoặc scan đủ352 mã trong môi trường này; chưa công bố hiệu quả đầu tư hoặc benchmark tốc độ full-list. Các giới hạn dữ liệu/provider/backtest từ các bản trước vẫn áp dụng.
