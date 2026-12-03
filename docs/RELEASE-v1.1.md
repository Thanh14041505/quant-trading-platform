# T+ Lab v1.1 — Setup trước, lệnh mua sau

## Nâng cấp từ v1.0

Bản 1.0 chủ yếu dùng Quorum cho cả consensus và decision, lọc “chờ” bằng chuỗi chữ và ưu tiên SMC ngay cả entry pullback. Bản 1.1 thay lớp quyết định bằng `src/execution.ts`: bốn playbook độc lập, mỗi playbook có điều kiện dẫn dắt, xác nhận, bối cảnh, kế hoạch và lý do chờ riêng. Không dùng quy tắc >=4/6 BUY để phát hành quyết định T+.

### Kế thừa cụ thể

| Nguồn đã đọc | Dấu ấn trong logic v1.1 | Khác biệt có chủ đích |
|---|---|---|
| Web ChatGPT `detectBreakout` / `detectPullback` | Breakout dùng đỉnh các phiên trước, volume và MA50; pullback dùng EMA20 và nến phục hồi | Dùng đỉnh 20 phiên trước; dải entry có đệm ATR; target độc lập theo kháng cự |
| Web Grok `tplusSetups.ts` | Tách breakout, pullback, reversal; đánh giá vị trí/RSI reset, strength thay vì một score chung | Checklist có vai trò lead/confirm/context; không gom mean reversion quá bán thành lệnh mua tự động |
| Stock Scanner wrappers/SMC/chart và family Ichimoku–VSA–VP–divergence | Kijun/POC/VAL cho vùng pullback, Kijun/Kumo/VAH cho kháng cự, phân kỳ dương thường/ẩn theo pivot xác nhận | Kết hợp triển khai TypeScript của Quorum; chưa phải port nguyên văn sáu notebook Python; S7 không chạy |
| Live Stock Scan `VSAEngine` | Dùng lookback 20, chuẩn hóa volume/spread/vị trí close, phân biệt cầu với phân phối; CMF là xác nhận dòng tiền | Breakout dùng volume chia trung bình 20 phiên TRƯỚC để tránh tự pha loãng volume phiên kích hoạt |
| Quorum `smc.ts`, `divergence.ts`, chỉ báo | Giữ bản đồ SMC lớn, W/M, OTE, retest, phân kỳ xác nhận; SMC Longs giữ fresh BUY | Entry pullback không tự thay bằng SMC; SMC + phân kỳ là một bộ lọc riêng, không đồng nghĩa có thể mua ngay |

Các nguồn này được ADAPT và phối hợp, không tuyên bố kết quả giống hệt từng repo. Bản đồ revision/link nguồn ở `RESEARCH.md`.

### Bốn playbook

1. **Breakout/tiếp diễn:** MA50 đang tăng; đóng vượt high của 20 phiên trước; RVOL >=1.3, close ở >=65% biên nến; CMF dương hoặc RS60 vượt VNINDEX. Nền hẹp/co biên/cạn cung cộng evidence bối cảnh. Nếu chưa vượt đỉnh thì chờ breakout. Entry quanh đỉnh trước; SL dưới vùng/đáy 5 phiên trước. TP lấy swing high phía trên; nếu không có, cho measured move độ rộng nền 20D, gắn nhãn dự phóng, không tự tạo TP2.
2. **Pullback:** MA50 còn tăng, hỗ trợ EMA20/Kijun/POC/VAL/swing gần giá, cung co lại hoặc có cầu/CMF dương. Nến xanh đóng khỏe, phục hồi so phiên trước hoặc có hidden divergence/Tenkan cross. Entry theo hỗ trợ riêng, SL dưới cấu trúc có đệm. Mây/phân kỳ ẩn bổ sung bối cảnh. Không lấy OTE SMC thay cho vùng MA/Ichimoku/VP.
3. **Nhịp hồi:** MA50 còn giảm; ít nhất hai trong ba dấu hiệu regular bullish divergence, VSA spring, demand bar; đóng vượt đỉnh phản ứng 3 phiên trước, CMF >−0.1. Ichimoku bearish là bối cảnh của nhịp hồi, không phủ quyết tự động. Chặn nếu phân phối/phân kỳ âm hoặc VNINDEX STRONG_BEAR. Phải bật thăm dò, dùng 50% risk budget.
4. **Đảo chiều lớn:** regular bullish divergence đã chốt; SMC có discount/nền hoặc chuyển cấu trúc. Lead cần phân kỳ + BOS/CHoCH lên hoặc retest giữ đáy; confirmation cần nến phục hồi và demand/spring/CMF dương. Dùng 50% risk budget và phải bật thăm dò.

Các setup thuận xu hướng bị chặn khi VNINDEX BEAR/STRONG_BEAR. Mọi setup bị chặn khi dữ liệu không đủ/stale, thiếu VNINDEX, thanh khoản thấp hoặc cung phân phối hiện tại. SMC bearish không tự phủ quyết tất cả các kiểu trade T+.

### Chọn setup dẫn dắt

Mỗi playbook chạy độc lập. Chỉ các playbook đã nhận diện candidate mới được chọn. Ưu tiên: có thể mua > thăm dò > chờ giá > chờ breakout > chờ xác nhận > R:R thấp > thăm dò tắt > đã qua TP > thiếu kế hoạch > chưa có setup > bị chặn. Trong cùng trạng thái, chọn Evidence cao hơn. Người dùng thấy cả bốn playbook trong chi tiết, kể cả các lựa chọn không được chọn.

**Evidence 0–100** = tổng trọng số checklist đạt / tổng trọng số ×100. Lead/confirm phải đạt đầy đủ để vào lệnh; context bổ sung điểm nhưng không thay điều kiện bắt buộc. Đây không phải xác suất thắng. Score S1 cũ và raw consensus vẫn còn trong card chiến thuật để đối chiếu.

### Long-only ở tất cả các lớp

- Mọi plan mới phải thỏa `0 < SL < entryLow <= entryHigh < TP1`, nếu có TP2 thì `TP2 > TP1`.
- Không có kháng cự hợp lệ thì trả thiếu kế hoạch; không đẩy TP cho đủ R:R.
- TP tham chiếu cũ sai thứ tự được ẩn và có cảnh báo. TP2 sai bị loại; không hoán đổi hai target để che nguyên nhân.
- SMC range được kiểm tra theo entryHigh. Giữ tín hiệu cấu trúc fresh BUY để bám Quorum, nhưng xóa các mức thực thi sai; SMC Longs vì vậy không đồng nghĩa có ticket giao dịch hợp lệ.
- Giá đã tới/vượt TP1 thì không mua đuổi. Giá xuyên SL thì bỏ qua kế hoạch.
- Sizing dùng entryHigh và đủ phí/trượt giá hai chiều, giới hạn vốn gồm phí. Ngân sách không đủ 100 cp thì không đưa vào “Có thể mua”.
- EXIT/SELL ở raw strategy có nghĩa quản trị/thoát cổ phiếu đang nắm giữ, không phát hành short ticket.

### Các thẻ và tab

13 thẻ: Thị trường, Đã phân tích, Có thể mua, Thăm dò, Chờ vùng mua, Chờ breakout, Chờ xác nhận, Chờ setup, SMC Longs, SMC + phân kỳ, R:R chưa đủ, Không mua đuổi, Cần xem lại. Các thẻ trạng thái bấm được; tab dùng cùng bộ lọc theo mã trạng thái, không tìm chuỗi chữ trong nhãn.

- “Chờ vùng mua”: có candidate và ticket hợp lệ, R:R dự kiến đủ, giá trên entry nhưng chưa tới TP; phải đánh giá lại nến xác nhận khi giá retest.
- “Chờ setup”: chưa nhận diện setup rõ, không có lệnh mua.
- “Cần xem lại”: veto/dữ liệu, thiếu kế hoạch, hoặc thăm dò đang tắt; dòng lý do chỉ rõ nhóm nào.
- SMC/Discount là bộ lọc bối cảnh có thể giao nhau với trạng thái thực thi T+; không cộng các thẻ này để suy ra tổng mã.

CSV có mã quyết định, playbook dẫn dắt, lý do và R:R ròng tại giá D1. Không đánh đồng “có thể mua theo D1” với giá tick realtime/broker.

## Cập nhật trên máy Windows

Dừng app cũ bằng Ctrl+C. Giải nén bản mới ra thư mục riêng để giữ bản cũ dự phòng, rồi sao chép `.env.local` nếu có. Trong thư mục mới:

```powershell
npm ci
npm run dev -- --port 8081
```

Mở http://localhost:8081. Danh sách/Settings của trình duyệt vẫn giữ nếu dùng cùng hostname + port; đổi port sẽ tạo vùng localStorage riêng. Có thể lấy lại danh sách bằng copy từ bản cũ. Không cần chép `node_modules` hoặc `dist` cũ. Settings cũ được đọc tương thích.

Khi cổng bận, server hiện gợi ý đổi `--port` thay vì crash bằng stack trace.

## Xác minh

32 tests offline pass và TypeScript/Vite production build pass. Tests bổ sung kiểm tra TP dưới entry, TP2 đảo thứ tự, SMC range, phí theo worst fill, trạng thái chờ riêng, opt-in thăm dò, budget dưới một lô, source pullback và tất cả plan/raw levels long-only. Browser QA xác nhận 13 thẻ, lọc Chờ setup và SMC Longs đúng số lượng, trang chi tiết có bốn checklist. API adapter không thay đổi logic nguồn. Chưa có backtest lợi nhuận hoặc calibration xác suất.
