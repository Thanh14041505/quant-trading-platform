# v1.14 — Nền từ6 phiên, ưu tiên MA9; MA20 là bổ sung

Thay đổi theo phản hồi PET: bộ v1.13 bắt buộc ít nhất15 phiên, MA20 ổn định và vùng Fib discount nên bỏ sót các nền ngắn sau một nhịp tăng mạnh. Bộ mới nhận diện nền MA9 độc lập, không tạo ngoại lệ cho PET và không đổi điều kiện mua T+.

## Quy tắc đang áp dụng

- Cửa sổ **6–120 phiên**. 6–14 phiên gắn nhãn **Nền ngắn**; từ15 phiên là **Nền dài**. Đây là nhãn thời lượng, không phải cấp xác suất thắng.
- Close cách SMA9 không quá±3.5% ở ít nhất80% số phiên và ít nhất **6 phiên thực sự đạt**. Do đó cửa sổ6 phiên cần cả6, cửa sổ7 cần ít nhất6. Năm phiên đạt không được trình bày thành nền6 phiên.
- SMA9 tại cuối cửa sổ thay đổi không quá±2.5% so với5 phiên trước; thay đổi đầu-cuối cửa sổ không quá3.5%; biên max/min của chính SMA9 trong cửa sổ không quá5%.
- Close cuối cửa sổ vẫn trong±3.5% SMA9, tránh coi nến bật mạnh xa MA là đang đi ngang.
- Biên close cao nhất / thấp nhất không quá10% cho nền ngắn,12% cho nền dài. Chọn cửa sổ dài nhất đủ điều kiện; tối đa120 là giới hạn đo, không suy đoán nền dài hơn phần đã kiểm tra.
- Giữ yêu cầu60 nến lịch sử của module để tính bối cảnh;6 phiên là **độ dài nền**, không phải tổng số nến tối thiểu cho scanner.

**Không còn bắt MA20 hội tụ/phẳng trong toàn bộ quá trình làm điều kiện cứng.** Thay vào đó:

- `ma20Flat=true` khi MA20 cuối nền đổi≤2% trong10 phiên, MA9/MA20 cách≤2.5%, và close cách MA20≤3.5%.
- Đạt thì nhãn cơ sở `MA9_MA20`; chưa đạt vẫn có thể là nền `MA9`. Không cộng thêm điểm vào quyết định BUY/PROBE.
- MA9 được đánh giá bằng biến động **trong chính cửa sổ nền** và độ dốc cuối nền; không bắt tất cả biến động5 phiên của từng ngày phải phẳng, vì các ngày đầu có thể còn chịu ảnh hưởng của cú tăng trước nền.

## Fibonacci là bối cảnh, không phủ quyết nền MA9

PET cũng cho thấy một nền sau tăng có thể nằm trên vùng Fib discount. Bộ mới giữ tỷ lệ giá trong đáy–Fib0.618 nhưng không bắt tỷ lệ này≥80% để nhận diện nền MA9.

- `DISCOUNT`: ≥80% close trong vùng đáy–F618±1.5%, close cuối cũng nằm trong vùng.
- `OUTSIDE_ZONE`: có đủ Fib nhưng nền nằm ngoài vùng đó; vẫn nhận diện theo MA9.
- `UNKNOWN`: chưa có cấu trúc Fib đủ tin cậy; hiển thị N/A, không tự tạo high/low.

Anchor và Fib của nền vừa rời vẫn tính bằng dữ liệu có sẵn **tại cuối nền**. Chúng có thể khác chart SMC mới nhất sau khi một swing low vừa được cú bật xác nhận. Ví dụ PET: đáy46.50 nhìn thấy trên chart23/10 chưa nhất thiết là pivot đã xác nhận vào ngày kết thúc nền. Không lấy thông tin xác nhận sau đó gắn lùi vào nền trước.

## Vừa rời nền và chống hiểu nhầm

Giữ logic tìm nền kết thúc trong5 phiên gần nhất; xác nhận rời nền khi close vượt đỉnh nền hơn0.5%, hiện vẫn ở trên và chưa mất đáy nền. Close cao hơn đỉnh nền trên5% có nhãn tránh đuổi. Ngày đếm rời nền bắt đầu từ lần vượt **đạt dung sai0.5%**, có thể muộn hơn một nến tăng nhẹ chớm vượt.

Nền mất đáy vẫn bị loại. Bộ lọc vẫn ở hai vị trí cũ, ưu tiên đang giữ nền trước / nền lâu trước. Chi tiết thêm nhãn nền ngắn/dài, MA20 có đồng thuận không; CSV thêm `Base_tier`, `Base_basis`, `Base_MA20_flat`, `Base_fib_context`. `ma9DriftPct` trong dữ liệu v1.14 là thay đổi5 phiên; `ma20DriftPct` vẫn là10 phiên và UI ghi rõ.

## Kiểm chứng PET

Đã lấy lại2,999 nến PET qua adapter VNDirect hiện có, phiên cuối **23/10/2026**, close56.70 nghìn VND; không giả lập nến thứ3,000 còn thiếu. Fixture: `tests/fixtures/pet-base-2026-10-23.json`.

Theo quy tắc chung, PET có nền MA9 **13 phiên**, MA20 chưa phẳng, ngoài vùng Fib discount. Trước hai nến tăng cuối: `BASE`, `SHORT`, `MA9`; sau cú bật: `RECENT_BREAKOUT`, nền cũ vẫn được đóng băng, có cảnh báo đã tăng trên5% khỏi đỉnh nền. Đây là mô tả cấu trúc theo giá phiên đã chụp, không phải khuyến nghị mua PET tại56.70 và không phải giá realtime26/10.

VSC/ORS vẫn qua regression test là nền trước cú bật / vừa rời nền sau đó. Số phiên có thể khác v1.13 vì định nghĩa mới không còn bắt MA20/Fib đồng thuận; các mô tả của release trước là lịch sử, không phải công thức hiện tại.

## Validation và tương thích

159 tests pass; production build pass. Bổ sung kiểm tra6 phiên được nhận /5 phiên không đủ, thiếu Fib vẫn nhận nền MA9 mà không bịa Fib, PET thật trước-sau cú bật, MA20 không phủ quyết, và giữ kiểm tra VSC/ORS/mất nền/không mua đuổi. Tests là kiểm tra tính toán, không chứng minh lợi nhuận hoặc tỷ lệ thành công.

Chưa backtest riêng pattern, chưa chạy lại toàn bộ stress352 mã hay kiểm thử tương tác trình duyệt cho bản này. Giữ worker single-flight, snapshot và toàn bộ điều kiện Entry/SL/TP/R:R/khối lượng của engine mua. Không tăng điểm Focus hoặc tự cấp lệnh mua chỉ vì một mã có nền6 phiên.

Nâng cấp như các bản trước: giữ `.env.local`, `npm ci`, chạy đúng localhost/port cũ; giá snapshot sẽ được phân tích lại, không cần tải giá chỉ để nhận logic mới.
