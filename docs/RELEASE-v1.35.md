# T+ Lab1.35.0 — Nền đáy và chuỗi RVOL thấp QB-1

## Ý tưởng và phạm vi kết luận

Bổ sung hai bộ chuẩn bị, giữ WD-1 hiện tại. WD-1 đo Vol5/5 trước và Vol5/20 trước, không đếm chuỗi RVOL từng phiên. QB-1 thêm chuỗi liên tiếp≤0.8, biến động RVOL và vị trí vùng đáy.35 preset thay vì33.

Tài liệu đã đọc27/10/2026:
- https://www.wyckoffanalytics.com/wyckoff-method/ — xem volume cùng spread, hỗ trợ và phản ứng sau test; không đồng nhất giảm volume với đã hoàn tất tích lũy.
- https://www.wyckoffanalytics.com/accumulation-as-an-expression-of-supply-and-demand/ — biến động giá thể hiện tương quan cung/cầu; một yếu tố riêng chưa đủ gắn pha tích lũy.

Hai nguồn là ý tưởng chuyên môn, không xác nhận các ngưỡng QB-1 đã có lợi thế ở VN. App chỉ ghi “nền yên/cung giao dịch co lại”; OHLCV không định danh tổ chức/cá nhân. Volume thấp có thể là cầu yếu hoặc thanh khoản cạn. Các số0.8/5 phiên theo hướng người dùng; các ngưỡng giá/trigger khác là giả thuyết đặt trước audit, không tối ưu theo kết quả.

## Công thức chung · chỉ D

RVOL tại t = volume[t] / mean(volume[t−20…t−1]). Không bao gồm t trong mẫu số. Phải có ít nhất120 nến cho phép tính; gate Scanner/Strategy lịch sử vẫn cần250 phiên và giá/GTGD/volume theo Settings.

- Đếm từ phiên đã chốt cuối ngược lại đến phiên đầu tiên RVOL>0.8 hoặc volume không hợp lệ/≤0. Cần ít nhất5 phiên liên tiếp. Đếm tối đa60;60+ nghĩa ít nhất60, không bịa ngày chính xác xa hơn.
- Nền xét n=max(6, số phiên RVOL thấp), tối đa60. Close max/min trong nền≤6%; high/low≤10%; không nến nào có high/low>5%. Close cuối không thấp hơn close đầu quá3%;5 phiên gần nhất không giảm quá1%. MA9 đổi5 phiên không quá±2.5% để tránh gọi nhịp rơi là nền.
- Mọi close của nền nằm trong vùng cấu trúc L…biên trên. Low phải giữ trên mốc vô hiệu L−max(0.25ATR14 hiện tại,0.5%L). Giá không được nằm dưới đáy chỉ vì volume nhỏ.
- Cấu trúc được xác định **trước ngày bắt đầu nền**. Không lấy một pivot vừa xác nhận về sau để redraw nền ở quá khứ.
- Volume thấp khi giá nằm dưới MA20 vẫn có thể là chuẩn bị. Paper entry sẽ không kích hoạt khi có2 close liên tiếp dưới MA20; exit MA20 là lớp khác với việc ghi nhận chuẩn bị.

### QUIET_RANGE — Wyckoff đáy range + RVOL thấp dài

Cần trading range swing MEDIUM/SHORT từ `rangeAt` trước nền: các biên có swing/touch xác nhận, không dùng khung xám tham chiếu. Giá/nền ở vùng L…L+0.35(H−L). Close hiện thấp hơn đỉnh cao nhất120 phiên **trước nền** ít nhất15%. Không tự gắn pha A–E/SC/Spring/LPS chỉ vì đủ bộ này.

Bộ range chấp nhận RVOL thấp nhưng chưa giảm dần. Điều đó cho phép theo dõi một nền có thanh khoản thấp đều, trong khi bộ Fib dưới yêu cầu nhịp co rõ hơn.

### QUIET_FIB — SMC/Fib nền đáy + RVOL thấp dần

Dùng high H và low L của swing ZigZag8% đã xác nhận trước nền, H>L, bỏ cùng-nến chưa rõ thứ tự. Hai biên được đóng băng. Không có swing đủ dữ liệu thì N/A, không tự sinh Fib.

Biên trên = **H−0.618(H−L) = L+0.382(H−L)**. Đây là cách Fib0.618 hiện có trong app tính từ đỉnh xuống; vùng đáy đến đường này bằng38.2% chiều cao từ L. Ví dụ L10/H15 cho biên11.91, không phải13.09. Vùng này là hình học của swing, chưa là trading range Wyckoff đã xác nhận.

Thêm điều kiện co dần: median RVOL3 cuối / median RVOL3 đầu của chuỗi≤0.90, và ít nhất3/4 bước của5 RVOL cuối không tăng. Không ép giảm đều mọi phiên. Không dùng các phép đo volume tương quan thành nhiều phiếu bằng chứng độc lập.

## Cách đọc “càng lâu/càng gần đáy”

Khi chọn bộ QB-1, mặc định sort chuỗi RVOL thấp dài nhất → vị trí gần đáy hơn trong vùng của chính bộ đã chọn → GTGD20. Các metric được hiển thị trực tiếp, không ghép thành điểm dự báo hoặc xác suất. Giá gần đáy cũng gần nguy cơ thủng hỗ trợ; duration dài có thể là cổ phiếu thiếu cầu.

TB20 là rolling: sau nhiều phiên volume thấp, mẫu số cũng hạ xuống. Volume tuyệt đối đi ngang thấp có thể tạo RVOL tăng, rồi vượt0.8 và ngắt chuỗi. Điều đó không tự chứng minh có dòng tiền mới hoặc phân phối. Test đơn vị có trường hợp này; range vẫn có thể khớp trước khi ngắt chuỗi nhưng Fib co dần sẽ không khớp.

## Chuẩn bị, paper entry và Scanner

QB-1 hiện là bộ theo dõi/nghiên cứu. Chuẩn bị không phải lệnh mua. Trong Strategy Lab/portfolio mô phỏng, entry chỉ sau một phiên trong10 phiên tiếp theo:

- Close vượt high của chính nền đã ghi nhận; trước đó chưa có close vượt mốc đó.
- RVOL tính từ20 phiên trước≥1.3; nến xanh và close tăng so phiên trước; close ở≥65% biên nến.
- Close không cao hơn đỉnh nền quá3%; chưa có low chạm/thủng mốc phủ định đã lưu; không có2 close liên tiếp dưới MA20.
- Khớp ở open phiên D kế tiếp, có gate thanh khoản, phí, slippage, lô100 và settlement của engine hiện có. SL gốc dưới min(L, low nền)−max(0.25ATR,0.5%L), không redraw sau trigger. Rule exit2 nến mấtMA20 hoặc SL/maxHold, mặc định Strategy Lab stop SIGNAL/TP0/maxHold20. Tham số người dùng chọn khác phải được đọc riêng.

Hai preset được nối cùng `smartExecutionAt` cho scanner snapshot/Strategy Lab/portfolio; **không tự thêm hai ticket vào quyết định T+ Scanner**. Ticket hiện hành vẫn xét theo engine cũ. Không ép forecast, TP hay BUY chỉ vì mã khớp QB-1. Trong bảng nếu đã trigger, các metric RVOL thấp ghi rõ là dữ liệu lúc chuẩn bị, không mô tả volume phiên breakout.

Hai bộ chỉ dùng D để TB20 đúng20 phiên. Card W bị khóa; đổi W khi đang lọc QB-1 sẽ tắt bộ đó. Strategy Lab loại bộ D-only khi đổi W; không backtest20 tuần rồi gọi là20 phiên.

## UI và module

- `src/strategy-lab/quiet-base.ts`: QB-1 membership/execution, WeakMap cache theo FramePack/index; tái dùng cache RVOL giữa hai bộ.
- `src/smart-filters.ts`, `SmartFilters.tsx`: hai card trong Nền đáy/Wyckoff, metric duration/RVOL/median/nhịp co/vị trí, sort đúng bộ và link test đúng rule/mã/khung.
- `src/scanner-sort.ts`, `App.tsx`: sort Chuỗi RVOL thấp dài nhất, ưu tiên tự động khi chọn QB-1.
- `src/strategy-lab/QuietBaseDetail.tsx`: phần đóng/mở riêng trong chi tiết mã, đọc cả hai bộ và lý do không đạt. Không nhồi thêm cột vào bảng T+ chính.
- `src/research.ts`, `strategy-lab/rules.ts`, `backtest.ts`, `StrategyLab.tsx`: metadata, registry35 và quy tắc dùng chung/D-only. `execution.ts` giữ hai bộ mới ở chế độ research, không thêm ticket.
- Package/App/CSV/diagnostics1.35.0; SMART-2.5; DESK-7. Backup DESK-1…6 vẫn đọc được; không so phiên bản mới với cũ thành biến động thị trường. Các rule WD-1, RB-1 và DIV-STRICT-1 giữ nguyên.
- `tests/quiet-base-v135.test.ts`, `scripts/audit-quiet.ts`, `docs/quiet/*` chứa kiểm tra và báo cáo.

## Chạy

```powershell
npm ci
npm run dev -- --port 8081
```

Ctrl+F5 rồi phân tích lại dữ liệu/scan. Vào Bộ lọc tự động → Nền đáy/Wyckoff, khung D. Không cần xóa cache giá/watchlist/nhật ký. Chạy lại backtest để dùng SMART-2.5; báo cáo cũ giữ ý nghĩa rule cũ.

```powershell
npm test
npm run build
npm run audit:quiet -- C:\path\TPlus-Lab-v1.34.0.zip
```

Audit cần Python3 mở baseline, mặc định thử `../release134/TPlus-Lab-v1.34.0.zip`. Không gọi lại API; cần đúng ZIP1.34 để đối chiếu. Đọc `docs/quiet/VALIDATION.md` trước khi diễn giải kết quả.
