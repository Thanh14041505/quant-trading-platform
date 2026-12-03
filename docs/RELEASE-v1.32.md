# T+ Lab 1.32.0 — Bộ lọc, ngày tín hiệu và liên kết backtest

## Thay đổi chính

- Backtest Lab mặc định theo ảnh người dùng: ADAPTIVE, giữ tối thiểu5 nến theo khung, gia hạn bật, risk1%, tỷ trọng20%, SL4%, TP12%, trailing0, maxHold25 phiên ngày. Phí mua/bán0.15%, thuế0.1%, trượt mỗi chiều0.1%, bán từ phiên thứ3, tiền bán khả dụng sau2 phiên, entry tối đa5% volume phiên trước, mốc mẫu20, train70%. Vốn lấy Settings. Đây là lựa chọn mặc định, chưa là tham số tối ưu. Nút gợi ý D cũng nạp bộ này; gợi ý W/M chỉ đổi khi người dùng bấm.
- Strategy Lab giữ chính sách riêng LEGACY + stop SIGNAL, TP0/maxHold20. Không lén áp adaptive vào rule test.
- Bộ lọc thông minh có33 rule:23 hiện có +10 wrapper BASE_* của toàn bộ FAMILIES trong Backtest Lab. Không gọi các biến thể có tên tương tự là cùng chiến thuật.
- Đủ4 bộ PK riêng: BASE_RSI, BASE_MACD, BASE_MFI, BASE_CMF; mỗi bộ gọi nguyên `ruleAt`, có thể bao gồm PK thường/ẩn theo rule gốc, chỉ tại nến xác nhận pivot đã có3 nến phải và phục hồi. Không lùi tín hiệu về ngày tạo đáy.
- Mỗi dòng có nút Strategy Lab đúng mã/rule/khung; nút chung truyền toàn danh sách đang hiển thị sau các điều kiện bổ sung. BASE_* có thêm nút mở đúng mã/family/khung trong Backtest Lab. Không tự chạy hoặc tự chọn winner.

## Bản đồ rule

| Bộ lọc mới | Rule gốc Backtest Lab | Khác với các bộ hiện có |
|---|---|---|
| BASE_MA | MA | Không phải MA_FAST hay MA_SLOW |
| BASE_BB | BB | Không phải BB_BREAK/SQUEEZE_RS |
| BASE_ICHIMOKU | ICHIMOKU | Không phải DG_D/W/M hay ICHI_PULLBACK |
| BASE_RSI | RSI | PK RSI; không phải RSI_PULLBACK |
| BASE_MACD | MACD | PK MACD; không phải MACD_TREND |
| BASE_MFI | MFI | PK MFI độc lập |
| BASE_CMF | CMF | PK CMF; không phải CMF>0 |
| BASE_WYCKOFF | WYCKOFF | SOS range; không phải WD-1/RB-1 |
| BASE_SMC | SMC | Test HL ZigZag8%; không phải Quorum SMC tổng hợp |
| BASE_CONFLUENCE | CONFLUENCE | MA + Ichimoku + CMF theo rule gốc |

D/W có lựa chọn trực tiếp trong bộ lọc và Strategy Lab. Backtest Lab vẫn hỗ trợ M riêng; không âm thầm ánh xạ M sang W. S1–S9 ở phần Under the Hood là các góc nhìn tổng hợp Scanner, không được giả danh là10 family độc lập trên. Money Flow/định giá/exit cảnh báo không được biến thành long-entry khi chưa có rule thích hợp.

BASE_* chỉ mở rộng lọc và nghiên cứu, không thêm10 ticket vào engine Scanner. Các bộ chuẩn bị hiện có dùng đúng anchor/SL của trigger khi nó thực sự xảy ra, thay vì lấy lại anchor của membership ở ngày khác. Điều này đồng bộ luận điểm với Strategy Lab. Quyết định mua vẫn đi qua ticket, cản, phí/R:R và điều kiện thị trường.

## Phân biệt ngày đánh giá, tín hiệu và lệnh

- `asOf/knownAt`: nến được đánh giá và ngày dữ liệu khả dụng; không tự là ngày bắt đầu một tín hiệu.
- `timing.signalDate/signalClose`: ngày khả dụng/close của lần rule kỹ thuật khớp gần nhất, không phải giá khớp lệnh.
- `episodeDate/episodeClose`: lần đầu của chuỗi rule kích hoạt liên tục hiện tại. Tìm ngược tối đa60 nến; nếu chuỗi dài hơn thì ghi “ít nhất”, không bịa ngày bắt đầu chính xác.
- Rule ngày có thể đúng nhiều nến liền. “Mới kích hoạt” chỉ khi rule trước đó không đúng và ngày khả dụng là chính phiên đóng cuối snapshot; không đổi quy tắc backtest sang edge-only.
- Rule tuần chỉ có ngày signal khi tuần đã khả dụng; không phát lại thành “mới” mỗi thứ Hai. DG_W/M vẫn là nến D test đường của khung có trong tên.
- Tuổi tính theo phiên D đã có dữ liệu. Giá thay đổi = (giá snapshot / close tại mốc −1)×100%; so cả lần khớp mới nhất và đầu chuỗi. Không phải return của lệnh, chưa trừ phí.
- Nến tải trước16h bị loại khỏi phần xác nhận. Giá snapshot có thể là nến đang chạy, vì vậy ngày dữ liệu và ghi chú provisional vẫn hiện riêng.
- Mặc định độ mới = mới kích hoạt phiên chốt của scan. Có thể chọn chuỗi bắt đầu trong3 phiên gần nhất (tuổi0/1/2), hoặc tất cả điều kiện còn khớp. Các bộ chuẩn bị vẫn để theo dõi, không biến thành tín hiệu mua. Lọc độ mới chỉ chọn cohort hiện tại; lịch sử backtest vẫn chạy nguyên rule.

Cả Backtest Lab và chi tiết Strategy Lab có bảng tín hiệu gần nhất, gồm chưa có phiên sau, đang giữ nên bỏ lệnh mới, đã mua chưa bán, đã đóng và không khớp. Tối đa30 tín hiệu lưu trong kết quả mỗi đoạn, UI hiển thị12 gần nhất. Đoạn test/train/fold khởi tạo riêng; bảng chi tiết Strategy Lab là tập test và ghi rõ trạng thái vị thế mở. Không tự tạo giá phiên kế tiếp. Bảng lệnh đã đóng được giữ nguyên và không được coi là toàn bộ nhật ký tín hiệu.

## BSR26/10/2026

OHLCV VPS mới tải và VNINDEX từ VNDirect,800 nến, đã chốt theo fetchedAt trong `docs/signals/provider-bsr.json`. MA_SLOW khớp19/10 (close28.85), không khớp20–23/10, rồi khớp mới26/10 (close29.40). Lệnh signal19/10 mua20/10, bán23/10 là lệnh lịch sử cũ. Signal26/10 chưa có open phiên tiếp theo trong dữ liệu: bảng tín hiệu ghi chờ phiên sau, không phát sinh lệnh đóng. Không phải kết luận rằng giá29.40 hiện đủ mua; xem ticket hiện hành.

## Vì sao hai Lab vẫn có thể ra số lệnh khác nhau?

Cùng BASE_* chia sẻ hàm quy tắc đầu vào/đầu ra kỹ thuật, nhưng Backtest Lab mặc định adaptive + fixed SL/TP, còn Strategy Lab dùng rule exit + stop SIGNAL. Strategy Lab còn áp điều kiện giá/volume/GTGD lịch sử và250 phiên warm-up; Backtest Lab gốc không có gate Scanner giống hệt. Giữ cùng config, universe, thời gian, gate và cách thực thi khi muốn so kết quả có kiểm soát. Không gắn win rate của một biến thể sang bộ khác.

## Điểm tích hợp và file thay đổi

- `src/backtest.ts`, `src/BacktestLab.tsx`: mặc định UI, nhật ký kỹ thuật của simulator, mở đúng family.
- `src/smart-filters.ts`, `src/SmartFilters.tsx`: registry33, bộ lọc độ mới, ngày/giá so sánh, nút liên kết.
- `src/strategy-lab/rules.ts`: dùng chung rule, ngày khả dụng, chuỗi liên tục và giá tham chiếu.
- `src/strategy-lab/backtest.ts`, `StrategyLab.tsx`, `src/SignalHistory.tsx`: nhật ký và vị thế chưa đóng, giá tham chiếu đúng snapshot kết quả.
- `src/App.tsx`: state/liên kết, CSV có ngày signal, close, episode, % thay đổi và chế độ độ mới.
- `src/execution.ts`: ngăn BASE_* tự thêm ticket; dùng trigger anchor/SL như trên.
- `src/desk/engine.ts`, `Desk.tsx`: DESK-5/nhãn1.32, đọc backup DESK-1…4 nhưng không so chuyển trạng thái giữa phiên bản. SMART-2.3 làm cache nghiên cứu cũ mất hiệu lực.
- `src/ui-polish.css`, package/version labels, README, audit script và kiểm thử.

## Chạy

```powershell
npm ci
npm run dev -- --port 8081
```

Mở http://localhost:8081 rồi Ctrl+F5. Không cần xóa nhật ký/watchlist/cache giá. Quét hoặc phân tích lại snapshot đã lưu để có registry/ngày mới. Chạy lại backtest cũ khi muốn xem nhật ký signal mới; không ghép ngày hiện tại vào báo cáo cũ.

```powershell
npm test
npm run build
npm run audit:signals
```

Audit dùng response đã đóng băng trong gói, không gọi lại API. Xem `docs/signals/VALIDATION.md` để biết giới hạn.
