# v1.13 — Bộ lọc Nền tích lũy

## Vị trí và cách đọc

Thêm **Nền tích lũy** ở cả hai vị trí người dùng yêu cầu: thẻ lớn bên cạnh Có thể mua / Thăm dò / Chờ vùng mua và hàng nút trong bảng T+ Scan. Không thêm cột hoặc thay bố cục bảng.

Chọn nút sẽ xóa tìm kiếm/setup/research filters trước đó để không vô tình che mất kết quả. Các bộ lọc được chọn thêm sau đó vẫn kết hợp AND. Bảng ưu tiên:

1. Đang giữ nền.
2. Vừa rời nền, chưa tăng quá5% so với đỉnh nền.
3. Vừa rời nền nhưng đã tăng trên5%, có cảnh báo tránh đuổi.

Trong mỗi nhóm, nền dài hơn xếp trước, tối đa120 phiên đo được; hòa thì tên mã. Độ dài không phải xác suất thắng hoặc bằng chứng có tổ chức gom hàng. Đây là một góc nhìn độc lập với các trạng thái mua và có thể giao nhau với SMC/BB/DG.

## Công thức khung D

Mỗi cửa sổ nền có15–120 phiên, kết thúc ở hiện tại hoặc trong5 phiên gần nhất. Cần ít nhất60 nến lịch sử và cấu trúc Fibonacci SMC hợp lệ. Không giả lập high/low nếu thiếu cấu trúc.

Ngày đủ điều kiện phẳng/hội tụ khi:

- MA9 thay đổi không quá±2.5% so với10 phiên trước.
- Khoảng cách MA9/MA20 không quá2.5%.
- Close cách MA20 không quá3.5%.

Một cửa sổ nền cần đồng thời:

- ≥80% phiên thỏa kiểm tra phẳng/hội tụ trên.
- MA20 tại cuối cửa sổ thay đổi không quá±2% trong10 phiên: MA20 có thể còn giảm đầu nền nhưng đã ổn định cuối nền, tránh loại nhầm vì độ trễ sau nhịp giảm.
- MA9 cuối cửa sổ cách MA9 đầu cửa sổ không quá3.5%, tránh coi một xu hướng trôi đều là đi ngang chỉ vì thay đổi mỗi phiên nhỏ.
- Biên giữa close cao nhất / thấp nhất không quá12%.
- ≥80% close nằm từ đáy Fibonacci tới **Fibo retracement0.618**, có dung sai±1.5%; close cuối cửa sổ cũng phải trong vùng này.

Fib dùng đúng phép tính Quorum: `F618 = H −0.618×(H−L)`, không phải `L +0.618×(H−L)`. Hai anchor H/L của Fib có thể khác swing high/low gần nhất; engine gốc chọn anchor lớn hơn khi cần. Module mới khôi phục đúng chúng từ F500/F618: `span=(F500−F618)/0.118`, H=F500+span/2, L=F500−span/2. Đây là phép đảo công thức từ dữ liệu có sẵn, không tạo thêm giá dự phóng.

Đáy/đỉnh **nền quan sát** là min low / max high của cửa sổ, được hiển thị riêng với anchor SMC. Không bắt buộc BB nén, CMF dương hoặc MA50/200 tăng: nền có thể là giai đoạn phục hồi đầu tiên sau giảm. Các điều kiện mua T+ vẫn quyết định quyền mở lệnh.

Các ngưỡng là quy tắc nhận diện minh bạch, không phải tham số đã tối ưu hay được chứng minh bằng backtest. 80% có nghĩa là một cửa sổ đủ điều kiện, không khẳng định mọi phiên trong đó đều phẳng hoàn toàn.

## Đang giữ nền / vừa rời nền / mất nền

- **Đang giữ nền (BASE):** cửa sổ kết thúc ở nến mới nhất và còn thỏa điều kiện.
- **Vừa rời nền (RECENT_BREAKOUT):** có nền kết thúc trong5 phiên gần nhất; sau đó có close vượt đỉnh nền×1.005, close mới nhất vẫn trên mức đó và không có close thủng đáy nền×0.985. Số phiên bung nền tính từ lần vượt đầu tiên tới hiện tại.
- Nếu close hiện tại cao hơn đỉnh nền trên5% thì gắn `extended`, xếp cuối và ghi rõ tránh mua đuổi. Pattern không tạo BUY hoặc ticket mới.
- **Mất nền (BROKEN):** close mới nhất dưới đáy nền×0.985; loại khỏi filter.
- Mã không qua row status/độ mới≤3 ngày lịch không được tính vào nút dù phần mô tả pattern vẫn có thể hiện trong chi tiết.

Mỗi cửa sổ được tính với prefix giá và SMC đã có tại **cuối chính cửa sổ đó**; không dùng cú bật tương lai để đặt anchor cho nền trước cú bật. Nền bung gần đây được đóng băng để MA9 tăng sau cú bật không xóa mất lịch sử nền. Tín hiệu chỉ được báo ở thời điểm quan sát hiện tại, không gắn lùi ngày mua vào đầu nền.

## Ví dụ VSC / ORS theo ảnh

Đã lấy lại OHLCV qua adapter VNDirect hiện có,3,000 nến/mã, phiên cuối23/10/2026. Fixture thực: `tests/fixtures/accumulation-2026-10-23.json`.

| Mã | Cửa sổ nền theo quy tắc | Đáy–đỉnh nền | Fibo0.618 | Hiện tại |
|---|---:|---:|---:|---|
| VSC |18 phiên|12.65–13.90|13.8533|Vừa rời nền3 phiên; giá15.10 đã >5% trên đỉnh nền|
| ORS |22 phiên|12.90–13.80|13.6095|Vừa rời nền3 phiên; giá16.00 đã >5% trên đỉnh nền|

Giá bảng trên tính bằng nghìn VND, là dữ liệu phiên đã chụp, không phải báo giá realtime ngày26/10. Các khoảng nền là kết quả của tiêu chí định lượng, không khẳng định toàn bộ đoạn đi ngang nhìn bằng mắt có đúng số phiên này. Hai mã được nhận diện bằng cùng công thức, không có ngoại lệ theo tên mã.

## UI, dữ liệu và tương thích

- Dưới Trade Setup trong bảng, chỉ khi mở filter này, hiện trạng thái nền / số phiên / cảnh báo đuổi.
- Chi tiết sau chart có thẻ Nền tích lũy: ngày bắt đầu/kết thúc, đáy/đỉnh nền, anchor SMC, Fib0.618, độ thay đổi MA9/20 và điều kiện theo dõi giữ nền/vượt đỉnh/retest. Không thay Entry/SL/TP hay khuyến nghị vị thế cũ.
- CSV thêm trạng thái, số phiên, ngày nền (Việt Nam), đáy/đỉnh, Fib, tỷ lệ phẳng/ở trong vùng và cờ chạy xa; JSON diagnostics cũng chứa pattern.
- Không thêm API vào quá trình scan. Chỉ tái dùng OHLCV; summary worker chỉ gửi các số đo nhỏ, không gửi thêm mảng nến/lịch sử. Giữ pipeline batch4/single flight của v1.11.
- Snapshot cũ lưu giá nên khi mở đúng localhost/port sẽ được phân tích lại tự động; không cần quét nguồn lại chỉ để thử filter.

## Validation và giới hạn

157 tests pass, production build pass. Test mới kiểm tra dữ liệu VSC/ORS trước và sau3 phiên bật, anchor Fibonacci, nền dài/ngắn, thiếu lịch sử, xu hướng giảm đều, mất đáy, filter độc lập mua, loại thanh khoản/stale và render thẻ chi tiết.

Chưa kiểm thử UI tương tác toàn bộ bằng trình duyệt, chưa lặp lại stress352 mã hoặc backtest hiệu quả riêng của pattern. Nhận diện đi ngang không phân biệt chắc chắn tích lũy với phân phối; phải xem thêm volume, cung/cầu, hỗ trợ/cản và ticket T+ trước khi giao dịch. Không tăng điểm Focus hoặc tạo xác suất chỉ để đưa mã vào shortlist.

## Cập nhật

Giải nén v1.13, giữ `.env.local` riêng nếu có, chạy `npm ci`, `npm run dev -- --port 8081` nếu đang dùng8081. Giữ đúng hostname/port/browser profile để dùng snapshot cũ; không xóa site data. Toàn bộ thay đổi v1.12 được giữ trong gói mới.
