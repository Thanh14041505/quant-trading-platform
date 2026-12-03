# v1.8.0 — Cầu/cung Market Map và snapshot bền qua reload

## Cách dùng

```powershell
npm ci
npm run dev -- --port 8081
```

1. Giữ cùng URL/cổng localhost. Quét T+ như cũ; cứ16 mã tiến độ app ghi checkpoint, cuối lượt hoặc khi dừng/lỗi sẽ chờ commit snapshot. Xem thanh **Snapshot local** xác nhận “Đã lưu”.
2. Chuyển T+ Scanner ↔ Market Map hoặc tải lại trang: app đọc snapshot trực tiếp, giữ ngày giá và nguồn, không tự gọi lại OHLCV. Không cần scan lại chỉ vì cache nguồn90 giây hết hạn.
3. **Lưu ngay / Khôi phục** thao tác thủ công. **Tải bản sao JSON** để giữ file riêng; **Nạp bản sao** dùng khi đổi cổng localhost/trình duyệt. Import đổi danh sách mã theo snapshot nhưng không nhập API key, ngân sách hoặc các cài đặt rủi ro.
4. Market Map → Hai trục → **Cầu–cung × giá/MA20 · Leading / Gom / Test / Xả**. Hai chế độ cũ vẫn tồn tại. App giữ tab, tổ hợp trục, cửa sổ RS, cấp phân ngành và sector đang xem trong localStorage để quay lại không mất lựa chọn chính.

Danh sách352 mã và bộ Ưu tiên theo dõi v1.7 được giữ. Danh sách đã lưu cá nhân không bị ghi đè; muốn bổ sung mã mới dùng nút trong Settings như bản trước. Ảnh báo251 mã có thể là danh sách đã lưu trước cập nhật; con số này không tự chứng minh lỗi phiên bản.

## Trục mới

X là cầu/cung tổng hợp20 phiên:

- CMF20 =Σ[((2C−H−L)/(H−L))×V]/ΣV; H=L đóng góp0.
- Signed-volume balance20 =Σ[sign(C−C trước)×V]/ΣV.
- X =0.6×CMF20 +0.4×signed-volume balance20. Cần20 nến và close trước chúng; volume tổng0 là N/A. X thuộc[−1,1], không phải tiền mua/bán chủ động hoặc dữ liệu tổ chức.

Y là vị trí giá so MA20 đã chuẩn hóa biên độ:

- TrueRange =max(H−L, |H−C trước|, |L−C trước|).
- TR14 =bình quân số học14 TrueRange, **không gọi là Wilder ATR14**.
- Y =(C−SMA20)/TR14; biên độ0 hoặc thiếu dữ liệu thì N/A. Giá trên MA20 có Y dương, dưới có Y âm; số đo cho phép so các mã khác mức giá và biên độ.

| Vùng | Dữ liệu quan sát | Nhãn giao diện |
|---|---|---|
| Phải trên | Cầu dương, giá trên MA20 | Leading · giá/cầu thuận |
| Phải dưới | Cầu dương, giá dưới MA20 | Gom? · ứng viên, chờ xác nhận |
| Trái trên | Cầu âm, giá vẫn trên MA20 | Kéo / test cung? · cầu chưa xác nhận |
| Trái dưới | Cầu âm, giá dưới MA20 | Áp lực xả |

|X|<0.03 hoặc |Y|<0.1 đánh dấu **Sát trục · chưa rõ**, không ép thành Leading. Các ngưỡng/trọng số là giả thuyết sàng lọc do tác giả đề xuất, chưa tối ưu hoặc kiểm định xác suất. Đây là Leading theo giá/cầu, không mặc nhiên là RS leader; dùng hai tổ hợp cũ để so VNINDEX.

“Gom / kéo / test cung / xả” là cách đọc OHLCV, không kết luận người tạo lập đang làm gì. Cùng vùng trái trên có thể là cầu yếu/chốt lời/phân phối, không nhất thiết là test cung. Giá>3TR trên MA20 có thể đã giãn, không đồng nghĩa điểm mua. Đối chiếu BB/MA/DG/SMC, nến xác nhận và ticket/R:R T+.

Ngành dùng mean X và mean Y trên **cùng cohort** đủ cả hai trục, cần≥số mã tối thiểu đã chọn và≥70% cohort giá hợp lệ. Không gọi mean Y là ATR của chỉ số ngành. Đuôi5 phiên tính lại các số đo bằng dữ liệu đến chính thời điểm đó, không dùng nến tương lai. Bộ chọn RS20/60/120 vẫn phục vụ RS/rank; trục cầu/cung và MA/TR giữ20/14 phiên cố định.

## Vì sao sửa lại persistence

Bản1.7 đã có IndexedDB, nhưng store dùng chung có thể rơi về memory khi lỗi, khiến caller không phân biệt ghi bền hay chỉ giữ RAM. Restore v2 còn phụ thuộc pointer localStorage khớp. Chỉ lưu cuối lượt cũng dễ mất phần đang quét nếu đóng/reload sớm. Đây là các điểm yếu xác định từ code; chưa kết luận được máy người dùng đã gặp nguyên nhân nào.

Bản1.8 dùng kho `tplus-snapshots` riêng:

- Metadata latest-live và feed theo từng mã; một transaction read/write commit cả metadata và các feed thay đổi. Chỉ báo “Đã lưu” sau transaction oncomplete.
- Một writer queue, chỉ giữ checkpoint chờ mới nhất để tránh dồn nhiều bản ghi lớn. Kho lỗi/quota/blocked/không có IndexedDB sẽ báo **CHƯA LƯU**, không coi memory fallback là thành công.
- Restore metadata và toàn bộ feed trong cùng read-only transaction, không phụ thuộc localStorage pointer. Có kiểm tra lỗi/thiếu bản ghi. Dữ liệu nguồn/fetchedAt/sessionDate giữ nguyên.
- Revision guard: khi tab khác vừa ghi, transaction ghi lại đầy đủ snapshot hiện tại thay vì trộn các feed hai tab. Với nhiều tab ghi, snapshot commit sau cùng là bản latest.
- Checkpoint có scope/mã đã nhận/lỗi/trạng thái partial. Refresh lúc scan dở sẽ khôi phục checkpoint đã commit, không hứa giữ được request chưa xong hoặc batch chưa checkpoint.
- Lượt quét mới lỗi/không có giá hợp lệ không ghi đè bản lưu tốt bằng snapshot rỗng. Có thể bấm Khôi phục để lấy bản trước.
- Khôi phục/nạp JSON chậm không được ghi đè lượt scan/demo mới người dùng vừa bắt đầu; dùng generation guard.
- Đọc được snapshot cũ v1 localStorage hoặc v2 store Hold để chuyển tiếp; không thay đổi timestamp thành dữ liệu mới. Lần lưu mới dùng kho v3 nghiêm ngặt.
- Demo không ghi đè snapshot live. Snapshot JSON có schema, scope, các feed, dữ liệu OHLCV và nguồn; không có API key. Import kiểm tra mã, kiểu dữ liệu, thứ tự/đơn vị nến theo feed, ngày phiên, thiếu benchmark/record và từ chối demo; không thực thi nội dung file.

## Giới hạn cần biết

IndexedDB là dữ liệu theo origin: localhost:8080, localhost:8081, 127.0.0.1:8081 là ba nơi khác nhau. Chế độ riêng tư, xóa site data hoặc trình duyệt thu hồi dung lượng vẫn có thể làm mất cache. Bản sao JSON do người dùng tải về giúp chủ động giữ riêng; app không tự ghi file vào ổ đĩa máy.

Không có cron tự scan hoặc refresh giá. Snapshot cũ vẫn xem được, nhưng engine T+/Market Map giữ các kiểm tra độ mới; bộ lọc có thể không cho mua/vẽ điểm với dữ liệu quá cũ. Đây khác với tự xóa kết quả scan.

120 test qua và production build qua: restore sau tạo lại repository, checkpoint/complete, quota lỗi giữ bản cũ, queue coalescing, nhiều writer, JSON corruption/demo/missing data, trục cầu/TR và tính nhân quả trail ngành/cổ phiếu. Các test repository dùng adapter lưu trữ kiểm soát được; chưa xác nhận browser-native IndexedDB/quota hoặc giao diện end-to-end trong môi trường này. Không công bố hiệu quả đầu tư của bốn nhãn mới.
