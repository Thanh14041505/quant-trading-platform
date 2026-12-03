# T+ Lab1.34.0 — Xác nhận đỉnh/đáy gần đây

## Mục đích và tài liệu

Thêm bộ lọc nhận biết swing mới được xác nhận, không xây chiến thuật tự mua đáy/bán đỉnh. Tài liệu đã đọc27/10/2026:

- Fidelity Pivot Points High/Low: https://www.fidelity.com/learning-center/trading-investing/technical-analysis/technical-indicator-guide/pivot-points-high-low — cực trị cần các nến cao/thấp hơn ở hai phía; tăng số nến làm thay đổi quy mô và độ trễ.
- TradingView Pivot High Low: https://www.tradingview.com/support/solutions/43000589195-pivot-points-high-low/ — pivot theo số nến hai phía. Đây không phải Pivot Points Standard tính từ H/L/C phiên trước.
- TradingView ZigZag: https://vn.tradingview.com/support/solutions/43000591664/ — quy mô phần trăm và điểm dự phóng có thể đổi khi dữ liệu mới đến.
- TradingView Repainting: https://tradingview.com/pine-script-docs/concepts/repainting/ — vẽ nhãn ở ngày cực trị có thể tạo cảm giác đã biết sớm; cần ghi riêng thời điểm phát hiện.

Không coi những tài liệu này là bằng chứng có thể xác nhận đỉnh/đáy cuối cùng của thị trường. Bộ mới ghi “xác nhận theo rule swing”, có thể bị phủ định về sau; không sinh xác suất đảo chiều.

## Hai quy mô

1. **Swing lớn ZigZag8% (mặc định):** tái dùng `significantZigZag`, đúng quy mô đường vàng SMC trên chart hiện có. Low được chốt khi một nến D sau đó có high hồi≥8% từ low theo thuật toán; high được chốt khi một nến D sau đó có low giảm≥8% từ high. Theo dõi cực trị khi nó còn thay đổi, chỉ nhận điểm đã xuất ra cùng `confirmedI`. Không dùng điểm cuối đang chạy. Rule dùng high/low, không yêu cầu close đảo chiều đủ8%.8% là quy mô có sẵn, chưa phải tham số tối ưu mọi mã.
2. **Pivot ngắn3/3:** tái dùng chính hàm `confirmedPivots` của Scanner, chuyển nguyên logic sang module độc lập. High lớn hơn các high bên phải3 nến và không thấp hơn bên trái3 nến; low đối xứng. Nếu bằng nhau, chọn điểm mới nhất theo quy tắc tie hiện có. Xác nhận sau nến phải thứ3 đã đóng. Không sinh tín hiệu ngược về ngày tạo pivot.

Với ZigZag, nếu cực trị và xác nhận nằm cùng một nến D, bảng mới loại sự kiện vì chưa biết thứ tự high/low intraday. Chart SMC cũ không bị viết lại; tooltip ghi rõ trường hợp này. Thuật toán ZigZag cần8 nến khởi tạo: sự kiện khởi tạo không được ghi ngày khả dụng sớm hơn nến thứ8. Pivot và nến xác nhận cần volume>0.

## Tuổi và hiệu lực

- Chỉ D, theo số phiên có trong chuỗi OHLCV, không phải ngày lịch. Tuổi = index phiên chốt cuối − index xác nhận. Bộ lọc lấy tuổi≤10; tuổi0 là xác nhận ở phiên chốt cuối snapshot.
- Có thể chọn0/1/3/5/10. Các mức khác nhau không cho phép vượt10. Ngày tạo cực trị có thể cũ hơn10 phiên nếu xác nhận mới xảy ra gần đây.
- Luôn hiện giá pivot, ngày tạo, ngày xác nhận, độ trễ và tuổi. Hiện close lúc xác nhận, close cuối snapshot, % thay đổi và khoảng cách so pivot; không gọi đó là lợi nhuận lệnh.
- Low bị phủ định nếu có close sau xác nhận thấp hơn low đó. High bị phủ định nếu có close cao hơn high đó. Giá quay lại không hồi sinh mốc; đợi sự kiện mới. Quy tắc close này chỉ theo dõi hiệu lực, không thay SL cứng.
- Mỗi phía chỉ lấy mốc mới nhất; không lùi về mốc cũ hơn để tăng số kết quả. Mốc ngoài10 phiên vẫn có thể hiện trong chi tiết làm tham chiếu, nhưng không lọc thành tín hiệu mới.
- Dữ liệu D lấy theo `fetchedAt` qua `closedDaily`: response tải trước16h không tự thành EOD vào ngày hôm sau. Tuổi0 có thể là một ngày trước nếu snapshot chưa có nến mới. Dữ liệu cũ>3 ngày lịch/không qua gate Scanner bị loại mặc định khỏi bảng/bộ lọc; có tùy chọn xem thêm và cảnh báo.

## UI

- Bốn nút trong **Bảng Scanner → Bộ lọc nâng cao**: đỉnh/đáy ZigZag8% xác nhận≤10 phiên, và đỉnh/đáy xác nhận chính phiên chốt cuối scan. Đáy xanh/đỉnh đỏ biểu thị loại sự kiện, không là bằng chứng nên mua/bán.
- Tab riêng **Đỉnh / đáy mới**: chọn quy mô, loại, tuổi, mã, dữ liệu đủ gate, gồm mốc đã bị phá; sort ngày xác nhận mới nhất hoặc GTGD20. Phân trang50 dòng. Có chart/ticket và thêm watchlist20 mã dùng chung.
- Trong chi tiết mã, bảng đỉnh/đáy của cả hai quy mô nằm trước chart, kể cả mốc cũ có ghi ngoài10 phiên. Tooltip điểm vàng chart có ngày xác nhận; không chỉ ngày gắn nhãn tại cực trị.
- Lọc xong trong Bảng Scanner có nút đi thẳng sang bảng ngày xác nhận.
- Không gắn signal này vào Strategy Lab như một entry đã đủ điều kiện. Awareness không có mô hình thoát, SL hay R:R riêng để hứa win rate. Không thêm ticket, không tự mua/bán, không tự short.

## Đối chiếu POW

Dữ liệu nguồn VNDirect snapshot26/10/2026, close12.55, không đọc OHLCV từ ảnh:

| Quy mô/mốc | Giá | Ngày tạo | Ngày xác nhận | Tuổi tại26/10 | Trong lọc≤10? |
|---|---:|---|---|---:|---|
| ZigZag high |13.30|30/09|15/10|7|Có, mốc còn giữ|
| ZigZag low |12.05|14/09|30/09|18|Không; tham chiếu cũ|
| Pivot3/3 low |12.10|16/10|21/10|3|Có ở quy mô ngắn|

Vì vậy không thể gắn cả13.30 và12.05 thành hai tín hiệu mới hôm scan. Đáy ngắn mới là12.10 theo rule3/3, không phải sửa lại giá đáy lớn12.05 để khớp ví dụ.

## Kiến trúc/file

- `src/quant/pivots.ts`: giữ nguyên Scanner pivot3/3; `model.ts` tái export để tương thích.
- `src/turns.ts`: tính hai quy mô trên nến đã đóng, xác nhận/tuổi/hiệu lực; chỉ lưu high/low mới nhất mỗi quy mô.
- `src/model.ts`: worker trả `turns` cùng kết quả phân tích, không thêm API.
- `src/workspace/TurnBoard.tsx`, `ScanWorkspace.tsx`, `workspace.css`: tab/bảng/chi tiết responsive, watchlist dùng chung.
- `src/views.ts`, `ui-semantics.ts`, `App.tsx`: bộ lọc và liên kết, nhãn semantic.
- `src/quant/types.ts`, `engine.ts`, `Chart.tsx`: giữ metadata confirmedI cho tooltip; không đổi giá pivot hay rule SMC.
- `src/diagnostics.ts`, package/version/README; `tests/turns-v134.test.tsx`, `scripts/audit-turns.ts`, `docs/turns/*`.

App1.34.0; TURN-1. SMART-2.4/DESK-6 giữ nguyên vì logic giao dịch không đổi; nhãn journal1.33–1.34. Không dùng việc thêm trường dữ liệu để giả thành thay đổi thị trường.

## Chạy

```powershell
npm ci
npm run dev -- --port 8081
```

Mở http://localhost:8081, Ctrl+F5, phân tích lại dữ liệu đã tải hoặc scan mới. Không cần xóa cache giá/nhật ký/watchlist. Vào tab Đỉnh / đáy mới, mặc định swing8% và tuổi≤10; chọn tuổi0 để thấy xác nhận ngay phiên chốt của scan.

```powershell
npm test
npm run build
npm run audit:turns -- C:\path\TPlus-Lab-v1.33.0.zip
```

Audit cần Python3 mở baseline ZIP; mặc định thử `../release133/TPlus-Lab-v1.33.0.zip`. Xem `docs/turns/VALIDATION.md` và dữ liệu báo cáo đi kèm.
