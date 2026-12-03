# v1.6.0 — T+ Market Map

## Mục tiêu và luồng sử dụng

Thêm một workspace **T+ Market Map** trong sidebar. Giữ nguyên bảng scan, engine T+, điều kiện mua, Entry/SL/TP và tất cả công thức Hold1.5. Chỉ thêm navigation/route trong App, module Market Map riêng và worker tính toán.

1. Quét danh sách ở T+ Scanner như bình thường, hoặc dùng Demo có nhãn rõ để thử.
2. Mở **T+ Market Map**, bấm **Đồng bộ phân ngành**. Dùng chung cache industry-catalog/IndexedDB với Hold. Không cần gọi fundamental hoặc BCTC.
3. **Ma trận ngành**: chọn RS20/60/120, cấp phân ngành, số mã tối thiểu. Mặc định3 mã, độ phủ≥70% trong mẫu đang quét. Với danh sách ít mã, chọn cấp rộng hơn hoặc tối thiểu2; không biến nhóm thiếu mẫu thành “ngành mạnh”.
4. Bấm bong bóng ngành để mở **Ma trận cổ phiếu** lọc theo ngành đó. Có thể chọn toàn bộ danh sách, tìm mã, lọc bốn vùng, lọc nền kỹ thuật.
5. Chọn một mã để đọc số đo/lý do, rồi **Mở chart & kế hoạch T+**. Bản đồ không tự phát hành thêm lệnh mua hay sửa ticket scanner.
6. **Tương quan lợi suất**: Pearson20/60/120 phiên, VNINDEX + tối đa24 mã theo GTGD20. Có thể nhập tối đa30 mã để chọn mẫu; vẫn giới hạn24 mã hiển thị và báo rõ. Danh sách nhập tay được giao với ngành đang lọc.
7. Xuất audit JSON để giữ snapshot: nguồn, phiên, scope, tọa độ/trail, cohort ngành, độ phủ và ma trận tương quan.

## Các ý tưởng học từ ảnh

- Tách sector overview, stock matrix và detail để không nhét vào bảng T+ đã ổn.
- Bong bóng có nhãn chọn lọc, hover/focus để xem số đo; kích thước theo thanh khoản; đuôi5 phiên giúp thấy sự dịch chuyển thật.
- Bốn vùng sức mạnh/dòng tiền và bốn vùng luân chuyển riêng, không dùng một điểm tổng để che mất sự bất đồng.
- Xếp hạng ngành, breadth, sparkline20 phiên, leaders theo RS và đường sang chart hiện có.
- Không sao chép các số Maker/Score/SLong, forecast hoặc xác suất trong ảnh khi chưa có công thức gốc/kiểm chứng. Không dùng tên Maker cho CMF.

## Công thức cổ phiếu

- RSn = [(Close / Close n phiên trước) / (VNINDEX / VNINDEX n phiên trước) −1]×100, n=20/60/120. Đường0 là ngang benchmark, không phải median của mẫu.
- Đà RS5 = RSn hiện tại − RSn5 phiên trước, đơn vị điểm phần trăm.
- CMF20 = Σ[((2C−H−L)/(H−L))×V] / ΣV trong20 nến. H=L đóng góp0; tổng volume0 là N/A.
- GTGD20 = mean(close×volume) trong20 nến, đơn vị VND/ngày. Radius bong bóng =4+13×sqrt(GTGD/maxGTGD của điểm đang hiển thị); kích thước tăng theo giá trị giao dịch, không phải số tiền tạo lập.
- Nền kỹ thuật = CMF20>0 + BB squeeze + close≥98%MA20. BB dùng bandRead của engine cũ:20 nến,±2SD; width percentile≤20 và ratio/median≤0.75, hoặc width≤4% và≤median. Lịch sử so sánh tối đa120 điểm trước và ít nhất20 điểm. Đây là ứng viên nền, không xác nhận tổ chức gom hoặc chắc chắn “sắp nổ”.
- Dấu hiệu áp lực bán = CMF20<0 và close<MA20; không đồng nghĩa phân phối đã xác nhận.

### Hai chế độ scatter

| Chế độ | X | Y | Bốn vùng |
|---|---|---|---|
| Dòng tiền / sức mạnh | CMF20 | RSn | RS mạnh/CMF dương; RS mạnh/CMF âm; RS yếu/CMF dương; RS yếu/CMF âm |
| Luân chuyển | RSn | ΔRS5 | Dẫn dắt; đang cải thiện; đang suy yếu; yếu tương đối |

Luân chuyển dùng RS tự tính, **không phải** JdK RS-Ratio/RS-Momentum hay RRG chuẩn. Đuôi gồm6 tọa độ từ5 phiên trước đến hiện tại, được tính từ OHLCV thật theo từng thời điểm, không nội suy hoặc dựng lịch sử từ snapshot hiện tại. Không có mũi tên dự báo tương lai. Mặc định chỉ gắn nhãn top15 theo RS + điểm hover/chọn để giảm chồng chữ.

## Ngành và giới hạn đại diện

Dùng một cấp phân ngành VNDirect tại một thời điểm; codeList trùng ngành trong cùng cấp bị loại khỏi nhóm. Chưa xác minh phiên bản ICB. Không gọi universe thị trường hoặc fundamental từ module này. Mã chưa có phân ngành vẫn xem được trong ma trận cổ phiếu toàn danh sách, chưa được gán ngành giả.

Mẫu gốc mỗi ngành là tất cả mã được gán ngành trong **watchlist T+ đang chọn**, kể cả mã thiếu giá. Chỉ thành viên đủ toàn bộ cửa sổ chung với VNINDEX vào cohort. Cần≥số mã tối thiểu và cohort/mẫu gốc≥70% để vẽ điểm ngành.

Chỉ số ngành mẫu =100×tích lũy(1+mean(lợi suất từng thành viên mỗi ngày)), tương đương chỉ số giá bình quân đều tái cân bằng mỗi phiên trên cohort cố định. Từ chỉ số này tính RSn, ΔRS5 và trail; không lấy trung bình tọa độ riêng rồi gọi là chỉ số ngành. Rank tăng dần theo RS ngành giảm dần; top3 mã trong nhóm cũng xếp theo RS, chưa mặc định là ba mã có điểm mua.

CMF ngành =mean(CMF20 hợp lệ) khi có≥số mã tối thiểu và≥70% cohort có volume; thiếu thì N/A. Hiển thị số mã có CMF. Breadth MA20/50/200 có denominator đủ chỉ báo riêng. GTGD ngành = tổng GTGD20 cohort. Nền kỹ thuật ngành hiển thị số ứng viên/mẫu, không kết luận cả ngành đang được gom.

Membership là phân loại **hiện tại**, chưa có thành viên ngành point-in-time, điều chỉnh hủy niêm yết hay kiểm định survivorship. Kết quả không phải chỉ số ngành chính thức hoặc backtest ngành. Không tự nhận danh sách20/300 mã đại diện toàn bộ HOSE/HNX/UPCOM.

## Tương quan

Pearson tính trên lợi suất close/close trước−1, không tính trên mức giá. Tất cả cặp hiển thị dùng cùng20/60/120 phiên ngày của VNINDEX và có đủ ngày trước đầu cửa sổ để tính return. Thiếu một ngày thì loại mã khỏi bảng, không forward-fill hoặc lấy các mảng lệch ngày ghép với nhau. Phương sai0 → r=N/A, kể cả diagonal. Có sẵn beta so VNINDEX =cov(stock return,index return)/var(index return) trong audit; không gắn ý nghĩa dự báo cho beta.

r gần+1: thường cùng chiều trong mẫu; r gần−1: thường ngược chiều; r thấp không bảo đảm đa dạng hóa hoặc phi rủi ro. Pearson không cho biết mã nào đang gom, leader hay thời điểm mua.

## Dữ liệu, hiệu năng và xác minh

- Tái dùng feeds T+ trong bộ nhớ/dữ liệu đã lưu, không gọi lại OHLCV hoặc fundamental để vẽ chart. Chỉ button Đồng bộ phân ngành gọi metadata qua adapter/cache/limiter cũ.
- Dữ liệu live không nhận feed DEMO. Benchmark phải hợp lệ, không tương lai hoặc cũ hơn10 ngày lịch. Cổ phiếu phải cùng phiên cuối và đủ toàn bộ n+11 phiên chung để tính RS, đà và trail. Giữ lỗi/mã loại trong audit.
- Có thể chứa nến D đang trong phiên theo provider; đây là snapshot gần nhất, không tự coi là nến xác nhận đóng. Kiểm tra chart/kế hoạch T+ khi giao dịch. Dữ liệu điều chỉnh và cổ tức phụ thuộc nguồn; không khẳng định là total-return.
- Phân tích chạy trong worker riêng, có job id bỏ kết quả cũ và debounce150ms khi đổi bộ lọc. Bảng chia40 dòng/trang; correlation giới hạn24 mã để tránh lưới quá lớn.
-101/101 test đã qua và npm run build thành công. Test mới: công thức RS/CMF/Pearson, zero variance, ngày chung/thiếu mẫu, stale/demo rejection, cohort/coverage ngành, không double count, BB nền, prefix/trail invariance, giới hạn correlation, CMF ngành không suy từ một mã.
- Đã tính trên snapshot provider FPT3.000 nến/VNINDEX2.286 nến thu25/10/2026, ra RS/CMF/ΔRS và correlation60 phiên hợp lệ; không dùng fixture để thay dữ liệu live trong UI.
- Chưa xác nhận tương tác end-to-end trên trình duyệt ở môi trường này. Chưa kiểm định hiệu quả đầu tư của nhóm “nền”, chưa benchmark toàn thị trường. Không có giả lập tỷ lệ thắng hoặc forecast để làm đẹp.

Chạy dự án như cũ: `npm ci`, `npm run dev -- --port 8081`. Route module mới: `#market-map`. T+ Scanner, Hold và Backtest giữ các route cũ.
