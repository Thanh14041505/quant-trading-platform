# T+ Lab 1.29.0 — Wyckoff: nền đáy và volume co lại

## Cách dùng

```powershell
npm ci
npm run dev -- --port 8081
```

1. Scan như trước, ưu tiên tải lại sau 16h để nguồn D1 đã chốt được engine nhận vào. Dữ liệu tải trước giờ chốt không tự trở thành EOD khi đồng hồ đi qua 16h.
2. Bộ lọc tự động → **Nền đáy / Wyckoff → Wyckoff · nền đáy + vol co**. D/W đều dùng nến đã chốt. Thẻ màu theo dõi, có giải thích chuẩn bị/kích hoạt từng mã. Bộ lọc nhận cả mã đang chuẩn bị lẫn mã vừa xác nhận.
3. Chiến thuật độc lập → Wyckoff có hai lựa chọn riêng: **nền đáy + vol co · chuẩn bị D/W**, **đã kích hoạt D/W**. Điều kiện bổ sung trong bộ lọc độc lập kết hợp AND như trước. Chưa có bộ này trên M.
4. Chi tiết mã → Kế hoạch ngắn, trung và dài hạn: thẻ riêng trên D/W, không thay thế hoặc ép pha Wyckoff cũ. Thẻ này không tự tạo entry/TP.
5. **Strategy Lab**: chọn cùng bộ hoặc nút “Backtest đúng bộ lọc”. Membership chuẩn bị không là lệnh; Lab kiểm định trigger xác nhận được mô tả dưới đây. Danh sách lấy từ bộ lọc hôm nay có selection bias; để kiểm tra rộng hơn hãy chọn toàn danh sách đã scan và giữ nguyên universe qua các lần thử.
6. Bàn giao dịch → backtest danh mục: chọn cùng bộ để mô phỏng chung vốn. Trigger D cũng đi vào ticket Scanner và nhật ký/chuyển trạng thái. Ticket vẫn xét giá hiện tại, cản gần, phí, risk, regime và opt-in countertrend; không hứa bộ mới sẽ tạo BUY hôm nay.

## Luận điểm và giới hạn

Volume co tại hỗ trợ có thể phù hợp với cung đang giảm. Nó cũng có thể phản ánh cầu biến mất, thị trường mất quan tâm hoặc thiếu thanh khoản. Không có dữ liệu định danh nên **không gọi đây là “tổ chức mua gom”**. Việc mua gom cũng không nhất thiết chỉ diễn ra ở đáy; re-accumulation trong xu hướng tăng là bối cảnh khác, đã có nhóm leader nghỉ. Bộ mới chỉ nhắm một giả thuyết nền thấp sau mức giảm đáng kể.

Tài liệu tham khảo:

- [Wyckoff Analytics — Wyckoff Method](https://www.wyckoffanalytics.com/wyckoff-method/): secondary test và supply/demand phải được đọc cùng giá, spread và bối cảnh trading range. Không lấy mô tả định tính thành xác suất hoặc chứng minh hiệu quả ở VN.
- [StockCharts ChartSchool — Wyckoff tutorial](https://chartschool.stockcharts.com/table-of-contents/market-analysis/wyckoff-analysis-articles/the-wyckoff-method-a-tutorial): test hỗ trợ có volume/spread giảm là một thành phần trong cấu trúc; không phải mọi volume thấp đều là test thành công.
- [Cont, Kukanov & Stoikov — The Price Impact of Order Book Events](https://arxiv.org/abs/1011.6402): nghiên cứu trên 50 cổ phiếu NYSE thấy order-flow imbalance liên quan tới biến động ngắn hạn rõ hơn trade volume. App chỉ có OHLCV D/W, không có order book để tái lập kết luận đó hoặc xác định nhóm người mua. Không chuyển hệ số/kết quả thị trường Mỹ sang VN.

## Quy tắc cố định WD-1

Các ngưỡng sau là **giả thuyết kỹ thuật do dự án định nghĩa**, không phải công thức Wyckoff chuẩn hoặc tham số đã tối ưu. Đóng băng trước lượt audit; không thay ngưỡng để có thêm mã khớp. Không cộng các tỷ lệ volume/biên tương quan thành nhiều phiếu xác suất.

`i` là nến cuối đã chốt của khung chọn. Trên W, tất cả cửa sổ sau tính bằng nến tuần, không phải ngày.

| Thành phần | Điều kiện |
|---|---|
| Bối cảnh thấp | Có ít nhất 120 nến; close hiện tại thấp hơn high cao nhất 120 nến ít nhất 15%. Đây không là đáy tuyệt đối. |
| Nền có cấu trúc | Gọi `rangeAt` hiện có lần lượt SHORT rồi MEDIUM; chỉ nhận trading range có ít nhất hai swing test mỗi biên, pivot đã xác nhận trước nến i. SHORT: 15–90 nến, pivot phải có 3 nến phải; MEDIUM: 40–220 nến, 5 nến phải. Giữ các điều kiện containment/tolerance của engine cũ. Không dùng hộp swing màu xám. |
| Vị trí | Width/low ≤35%; close nằm trong phần 0–35% dưới của range. Không nới range để lọc trúng. |
| Volume giảm theo cụm | `V5 = mean(volume[i−4..i])`; `V5a = mean(volume[i−9..i−5])`; `V20a = mean(volume[i−24..i−5])`. Cần V5/V5a ≤0.8 và V5/V20a ≤0.7. Không đòi từng phiên giảm đều. Các cửa sổ so sánh không chứa 5 nến hiện tại. |
| Biên co và giá giữ | Spread là `(high−low)/close`; mean spread5 ≤0.85×mean spread20 trước. Close hiện tại ≥0.99×close[i−5], nằm ít nhất 35% từ low lên high của nến. Cả 5 nến phải close ≥range.low, low ≥range.low−0.3×tolerance. |
| Chất lượng quan sát | Toàn bộ 25 nến volume hữu hạn và >0; snapshot và backtest còn qua minPrice/minVol/minValue/historicalEligible hiện có. Dùng cấu hình người dùng, không hạ ngưỡng thanh khoản riêng cho bộ này. |
| Mốc chuẩn bị | Đỉnh phản ứng = high cao nhất 3 nến cuối tại lúc chuẩn bị. Mốc phủ định = range.low−0.3×tolerance. SL gốc = min(range.low, low của 5 nến chuẩn bị)−max(0.5×tolerance, 0.5%×range.low). |
| Trigger | Trong 1–10 nến sau chuẩn bị: lần đầu close vượt đỉnh phản ứng gốc, nến xanh và tăng so với close trước, đóng ở ≥65% biên, volume/mean20 nến trước ≥1.2. Giá vẫn dưới giữa range gốc; toàn bộ low từ chuẩn bị đến trigger giữ mốc phủ định. |
| Hủy setup trước entry | Low thủng mốc phủ định, đã có close vượt đỉnh phản ứng trước đó mà thiếu xác nhận, quá 10 nến, hoặc giá đến giữa nền: không dùng lại setup đó. Một nền mới đủ điều kiện được đánh giá riêng. Không vẽ lại đáy thấp hơn để cứu setup cũ. Sau khi đã khớp, simulator dùng SL gốc và rule exit/maxHold, không giả định bán được ngay ở biên phủ định. |
| Khớp/thoát | Lab: signal close → open ngày giao dịch kế tiếp, SL SIGNAL gốc (hoặc FIXED nếu người dùng chọn rõ), rule exit khi close mất low nhỏ nhất 10 nến trước; maxHold, phí, slippage, lô100, thanh khoản và settlement dùng simulator hiện có. W chỉ phát tín hiệu khi tuần khả dụng; khớp trên D, maxHold vẫn theo số phiên D. |

Độ trễ: ít nhất 120 nến warm-up, range cần pivot phải xác nhận, cộng ít nhất 1 nến phản ứng sau chuẩn bị; có thể bỏ lỡ nhịp tăng nhanh. Không khẳng định SC/ST/Spring/LPS/SOS hay pha C/D từ bộ này. Một nền đạt WD-1 vẫn có thể là tái phân phối và thất bại.

Người chưa có hàng: đưa vào watchlist khi chuẩn bị, đợi trigger và ticket hợp lệ; không mua chỉ vì volume thấp. Người đang giữ: quan sát biên phủ định/SL gốc và khả năng bán thực tế, không tự tăng tỷ trọng hay bình quân xuống từ nhãn chuẩn bị.

## Bản đồ file và tương thích

| File | Vai trò |
|---|---|
| `src/strategy-lab/wyckoff-dryup.ts` | Một engine WD-1 thuần cho membership/trigger; cache WeakMap theo lịch sử bất biến và chỉ số; lọc volume/giá rẻ trước khi dựng swing. |
| `src/money-flow/range.ts` | Tái sử dụng range/pivot; **không sửa** tiêu chuẩn range hay chart để tạo tín hiệu. |
| `src/smart-filters.ts` | Preset thứ22, nhóm chuẩn bị, matching gồm prepare/trigger. |
| `src/strategy-lab/rules.ts` | SMART-2.1; D/W dùng chung WD-1, snapshot lấy đúng anchor/SL của trigger thay vì anchor chuẩn bị. |
| `src/strategy-lab/backtest.ts` | Cùng engine historical, mô tả trigger riêng; cache tự đổi theo SMART-2.1. |
| `src/ResearchPanel.tsx`, `src/SmartFilters.tsx` | Lọc độc lập và thẻ giải thích; dùng snapshot, không viết lại công thức UI. |
| `src/execution.ts` | Tái sử dụng lớp ticket long có sẵn khi WD-1 trigger; tên bối cảnh pullback/rebound phù hợp, không gọi tự động major reversal. |
| `src/desk/engine.ts` | DESK-3 để không trộn thay đổi rule với nhật ký trước; vẫn đọc/khôi phục DESK-1/2, xem riêng phiên bản. |
| `src/portfolio/engine.ts` | Không cần thêm thuật toán; registry/`smartExecutionAt` tự nhận bộ mới. |
| `tests/wyckoff-dryup.test.ts`, `scripts/audit-wyckoff-dryup.ts` | Kiểm thử nhân quả, weekly availability, invalidate/expiry, tích hợp, và audit dữ liệu nguồn đã lưu. |

Không đổi consensus của các chiến thuật S1–S6. Không phát sinh API mới, không thêm dependency; không đổi chart Wyckoff cũ hay cache giá của người dùng. Trước nâng cấp nên xuất backup nhật ký JSON; dùng cùng localhost:8081 để giữ origin.

## Kết quả kiểm tra

Xem `wyckoff-dryup/VALIDATION.md` và `actual-audit.json`. Dữ liệu 12 mã thật được chọn ở lượt trước không đại diện universe đầy đủ. Tín hiệu ít và test chưa có lệnh đóng, **chưa thể kết luận có lợi thế**; không tự chọn chiến thuật theo win rate từ mẫu này.
