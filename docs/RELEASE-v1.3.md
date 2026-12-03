# T+ Lab v1.3 — Independent Research & Backtest Lab

## Dùng bản mới

Giải nén vào thư mục mới, giữ lại `.env.local` của bạn nếu có. Chạy `npm ci`, `npm run dev -- --port 8081`, mở URL terminal trả về. Vercel vẫn dùng `npm run build` / output `dist`; API `/api/market` không đổi.

Scanner: bộ lọc nâng cao cũ giữ DG ngày/tuần/tháng và BB nén D/W/M riêng. Bộ lọc độc lập mới chọn khung, chiến thuật, trạng thái riêng, phân kỳ và Wyckoff; kết hợp AND với tab T+. Muốn xem riêng Ichimoku mà không bị MA phủ quyết, chọn tab **Tất cả** và chiến thuật Ichimoku. Không lấy “điểm mua kỹ thuật” làm lệnh mua T+ khi chưa có ticket, rủi ro, dữ liệu và vốn hợp lệ.

Chi tiết mã: chart có D/W/M, MA9/20/50/200, BB, Kumo lịch sử, DG D/W/M riêng, Wyckoff và phân kỳ. MA10/MA12 đã bỏ khỏi bộ MA giao dịch; EMA12/26 vẫn tồn tại bên trong công thức MACD. DG65/129 là midpoint high-low, không phải MA. W/M cuối là nến tạm, có thể thay đổi. MA200 tháng cần 200 tháng; không bịa số khi nguồn không đủ.

## Các quy tắc độc lập

D/W/M đều áp dụng trên nến của khung được chọn; D phục vụ ngắn hạn, W trung hạn, M dài hạn theo bối cảnh. Khung lớn không tự động có xác suất thắng cao hơn. Dung sai test đường lấy cài đặt 1.5–2%.

| Family | Điều kiện mua | Điều kiện thoát theo chiến thuật |
|---|---|---|
| MA | MA20 > MA50, close > MA50, nến xanh test MA9 hoặc MA20 trong dung sai | Hai nến đóng dưới MA9 hoặc mất MA50; MA200 dùng bối cảnh, chưa phải veto |
| Ichimoku | Test DG65/129 hoặc Kijun; đóng lại trên đường, nến xanh, CMF20 không âm | Giá mất đồng thời Kijun và đáy mây hiện tại |
| BB | BB nến trước nén; vượt đỉnh 5 nến trước với RVOL20 ≥1.2, nến xanh | Hai nến mất MA9 |
| RSI / MACD / MFI / CMF | Phân kỳ dương thường hoặc ẩn được xác nhận tại nến hiện tại; nến xanh, close > close trước | Phân kỳ âm được xác nhận; stop / trailing chung vẫn ưu tiên |
| Wyckoff | Spring hoặc SOS so với biên 40 nến trước, close location + RVOL ≥1.2 xác nhận | UTAD hoặc SOW |
| SMC causal | Major ZigZag 8% đã xác nhận, HH/HL, test đáy mới nhất trong dung sai, nến xanh | Mất đáy lớn gần nhất |
| Confluence | MA trend + Ichimoku test + CMF dương | MA9 exit hoặc Ichimoku exit |

SMC backtest là rule độc lập minh bạch 8%, **không phải replay đầy đủ engine Quorum đa khung**. Các ticket scanner kế thừa S1–S6/Tape/Quorum và sáu playbook vẫn giữ riêng. Backtest không khẳng định tái tạo chính xác mọi lệnh scanner trước đây.

Phân kỳ: dùng cùng hai pivot giá và oscillator tại pivot, left/right = 3/3, khoảng cách 5–60 nến. Xác nhận tại pivot thứ hai +3 nến; không lùi tín hiệu về ngày pivot. RSI14, MACD line EMA12−EMA26, MFI14, CMF20. Dương/âm **thường** hướng đảo chiều; **ẩn** hướng tiếp diễn, không gộp hai khái niệm. Bộ lọc hiển thị sự kiện xác nhận trong 10 nến gần nhất. Entry backtest chỉ kích hoạt tại nến xác nhận, không mua lặp lại suốt 10 nến.

Wyckoff là giả thuyết định lượng từ range, vị trí đóng cửa, volume và flow proxy. Không xác nhận hành vi tổ chức hay tự gắn pha A–E. Chart vẽ biên 40 nến và sự kiện để người dùng kiểm tra.

Chấm test MA/DG/Kumo xét mức tại thời điểm lịch sử; chấm nhỏ chưa phải pivot, chấm lớn cần 3 nến phải. Chạm hỗ trợ không mặc nhiên thành swing low. Các đường DG ngang và Fib là bản đồ hiện tại, không dùng chúng làm lịch sử điểm mua. Các đường MA, Kumo là lịch sử.

## Backtest một mã

Mở **Backtest Lab** trên sidebar, hoặc **Backtest riêng [mã]** trong chi tiết. Chọn mã, D/W/M, family, ngày bắt đầu/kết thúc, vốn và các giả định. Chạy được bằng dữ liệu demo hoặc OHLCV thật. Dữ liệu demo luôn mang nhãn tổng hợp và không dùng để đánh giá hiệu quả thực.

Có thể chọn nguồn OHLCV thật hoặc demo ngay trong module, không cần quét toàn danh sách. Nút nạp gợi ý theo khung đặt SL/TP/trailing/maxHold: D =6/15/8%,120 phiên; W=10/25/12%,250 phiên; M=15/40/18%,750 phiên ngày. Đây là giả thuyết khởi đầu chưa tối ưu; thay khung không tự sửa tham số của bạn.

Module chạy trong worker, có hủy, xuất lệnh CSV và báo cáo JSON. Thống kê: NAV, net return, CAGR (chỉ khi ≥1 năm), max drawdown, win rate, Wilson 95% lower bound, profit factor, expectancy VNĐ/lệnh, payoff, Sharpe/Sortino (daily, RF=0, annualization252), exposure, phí, số entry bỏ qua và số exit trì hoãn do cổ phiếu chưa về. Có đường vốn vs buy-and-hold, drawdown, giá + dấu mua bán, lợi nhuận tháng và lịch sử lệnh gồm MAE/MFE.

### Execution model

- Chỉ mua/đóng vị thế long, một vị thế trên mã, không leverage/short/pyramiding trong simulator.
- Tín hiệu từ nến đóng, khớp tại open phiên ngày tiếp theo với slippage bất lợi. Tín hiệu W/M map về phiên ngày cuối bucket đã hoàn tất. Luôn bỏ bucket W/M cuối để tránh dùng nến chưa đóng; bảo thủ nên có thể bỏ cả bucket cuối đã hoàn tất thực tế.
- SL% cố định từ giá khớp, TP% tùy chọn (0=tắt), trailing% tùy chọn. Đây là overlay chung để so sánh rule, khác SL/TP cấu trúc của ticket scanner. SL/TP không được tối ưu bằng dữ liệu tương lai. Trailing cập nhật sau khi kiểm tra SL/TP của phiên hiện tại.
- Cùng nến chạm SL và TP thì stop trước; gap xuống stop khớp theo open xấu hơn; gap lên TP lấy target bảo thủ, không hưởng giá gap thuận lợi. Đây vẫn là xấp xỉ OHLC.
- Mặc định cổ phiếu chỉ bán từ **3 phiên ngày sau phiên mua**: xấp xỉ bảo thủ cho dữ liệu D1, **không phải tuyên bố thị trường có chu kỳ T+3**. Không mô phỏng được phiên chiều T+2 bằng OHLC ngày. Stop/signal phát sinh khi chưa được bán sẽ đợi phiên đủ điều kiện, có thể lỗ quá mức SL.
- Cash bán mặc định chờ 2 phiên để tái sử dụng; chỉnh được, không mô hình dịch vụ ứng trước tiền bán.
- Sizing theo cash khả dụng, risk%, max position% vốn ban đầu, chi phí hai chiều và tối đa % volume phiên trước, làm tròn lô100. Volume=0 không khớp entry/exit. Không mô hình giới hạn volume từng phần cho exit, giá trần/sàn bị khóa, hàng đợi hoặc không có đối ứng.
- Không ép bán cuối kỳ. Equity bao gồm cash, tiền chờ thanh toán và vị thế đánh dấu theo close; win rate chỉ dùng lệnh đã đóng. MAE/MFE không biết thứ tự tick trong nến thoát nên chỉ gồm nến trước và giá thoát. Không dùng chúng để khẳng định excursion intraday chính xác.
- Benchmark mua và giữ toàn vốn với lô100/phí mua/slippage; chưa thanh lý cuối kỳ. Chiến thuật mặc định max position thấp hơn 100%, vì vậy hai đường có exposure khác nhau; không diễn giải chênh lệch return là alpha đã chuẩn hóa rủi ro.
- Dữ liệu nguồn điều chỉnh corporate action có thể sửa lịch sử; chưa có cổ tức tiền, delisted universe, intraday, phí riêng từng tài khoản hoặc đồng bộ giá giao dịch thực tế. Nguồn trả ít bar thì không bù bằng dữ liệu bịa.

### Xếp hạng

Tick so sánh để chạy 10 family trên **cùng mã và khung**, cùng tham số execution. Split theo thời gian (mặc định70% train /30% test). Train/test mở vốn mới riêng, không chuyển vị thế; vẫn cho indicator dùng lịch sử trước cửa sổ để warm-up. Đây là so sánh fixed rules, không optimizer.

Chỉ xếp hạng khi test có ≥20 lệnh đóng (chỉnh được) **và expectancy ròng dương**. Ưu tiên cận dưới Wilson của win rate, tie-break bằng net return test. Không đủ mẫu thì ghi “Chưa đủ bằng chứng”, không gán chiến thuật tốt nhất. Win rate đơn độc có thể đánh lừa nên cần xem PF, payoff, DD, exposure và benchmark. Chọn family sau khi so sánh nhiều family trên cùng holdout vẫn có selection bias; cần kiểm chứng tiếp trên giai đoạn khác và paper trading.

## Validation

Đã kiểm tra giao diện demo: so sánh D, backtest M với preset dài hạn, chart M với MA/DG/Wyckoff/pivot, và các input theo khung. API preview trả `fetch failed` từ cả upstream trong môi trường kiểm thử này; chưa xác nhận tải mới qua mạng ở đây. Dữ liệu OCB nguồn VNDirect lưu trong fixture dùng kiểm thử hồi quy, không được giả làm lượt tải live mới.

Test suite gồm hồi quy OCB, long-only ticket, DG, MA/BB, dữ liệu/API và simulator: next-open, phí/thuế, stop-first/gap, stock/cash settlement, volume0, sizing, trailing causal, incomplete W/M, divergence confirmation/prefix stability, no fabricated ranking, monthly compounding. `npm test`; `npm run build`.

Tham chiếu phương pháp khớp nến: TradingView official strategy documentation https://www.tradingview.com/pine-script-docs/concepts/strategies/ . Tham chiếu T+2 và cổ phiếu khả dụng trước 13h ngày T+2: VSDC https://vsdc.vn/vi/ad/152750 . Simulator dùng giả định nêu trên, không thay thế thông tin giao dịch từ công ty chứng khoán.
