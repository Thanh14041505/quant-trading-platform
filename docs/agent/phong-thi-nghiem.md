# Backtest Lab, Strategy Lab, kiểm định, danh mục

Liên quan: [backtest](backtest.md) (backtest theo trạng thái, sổ tín hiệu) · [quyết định T+](scanner.md) · [cấu trúc](cau-truc.md)

Tất cả là **nghiên cứu**: không kết quả nào ở đây tự đổi luật live.

## Rule dùng chung (`research.ts`)

`prepareFrame(bars, frame, settings)` tính chỉ báo một lần; `ruleAt(pack, i, family, settings)` trả `RuleSignal {ready, buy, sell, reason, anchor, stop, oscillator}` tại nến đóng `i`. `ready` sai nghĩa là chưa đủ dữ liệu, khác với "không mua".

## Backtest Lab (`backtest.ts`, `lab/`)

Một mã, một họ chỉ báo, khung D/W/M. Khung W/M: tín hiệu ánh xạ về phiên ngày nó **khả dụng**, khớp mở cửa phiên sau.

### Cấu hình mặc định trên UI (`backtestLabDefaults`)

| Tham số | Giá trị |
| --- | --- |
| `exitPolicy` | `ADAPTIVE` |
| `minHoldBars` / `maxHold` | 5 / 25 nến |
| `riskPct` / `maxPositionPct` | 1% / 20% |
| `stopPct` / `takeProfitPct` / `trailingPct` | 4% / 12% / 0 |
| Phí mua / bán / thuế / trượt giá | 0,15 / 0,15 / 0,1 / 0,1 (%) |
| `minSellSessions` / `cashSettlementSessions` | 3 / 2 |
| `participationPct` | 5% KL phiên tín hiệu |
| `minTrades` / `splitPct` | 20 / 70 |

`backtestDefaults` (nền cho Strategy Lab) khác: SL 6%, TP 15%, trailing 8%, giữ tối đa 120.

### Một phiên được mô phỏng thế nào (`simulate`)

1. Nhận tiền bán đã về.
2. Lệnh bán chờ: bán giá mở nếu đã đủ `minSellSessions` và không khóa sàn.
3. Lệnh mua chờ: mua giá mở; số cp = nhỏ nhất của tiền, trần tỷ trọng, ngân sách rủi ro, % khối lượng phiên trước; làm tròn lô 100. Không mua được thì ghi lý do.
4. SL/TP của hôm trước chạm trong ngày: cùng chạm thì **SL trước**; chưa đủ T+ thì ghi nợ, bán khi được.
5. Cập nhật MAE, MFE, đỉnh, trailing (hiệu lực từ sau).
6. Tín hiệu đóng cửa hôm nay tạo lệnh cho phiên sau.
7. Ghi đường vốn (tiền + phải thu + giá trị vị thế).

Không ép đóng vị thế cuối kỳ; win rate chỉ tính lệnh đã đóng. Đối chứng là mua và giữ chính mã đó.

Lý do không khớp (`execution`): `LOCKED_CEILING`, `NO_TRADE_VOLUME`, `GAP_OR_STOP_INVALID`, `CASH_LT_LOT`, `CASH_UNSETTLED`, `POSITION_LT_LOT`, `RISK_LT_LOT`, `LIQUIDITY_LT_LOT`, `BUY_WHILE_HELD`, `NO_NEXT_OPEN`, `LOCKED_FLOOR`, `NO_SELL_VOLUME`, `PARTIAL_BLOCKED_SETTLEMENT`. Dùng khi hỏi "sao có tín hiệu mà không có lệnh".

`Metrics`: số lệnh, win rate, cận dưới Wilson, lãi ròng, CAGR (khi ≥ 365 ngày), sụt giảm, profit factor, Sharpe, Sortino, tỷ lệ thời gian nắm giữ...

### Kế hoạch thoát (`exit-engine.ts`, `EXIT-1`)

Khi truyền `exitPlan`: chốt một phần tại bội số R, nâng SL kiểu Chandelier theo ATR, hoặc thoát kỹ thuật. SL tính từ giá đóng chỉ hiệu lực phiên sau, không bao giờ hạ; SL gốc luôn ưu tiên. `adaptive-exits.ts` là chế độ `ADAPTIVE` (thoát tại cản hoặc khi xu hướng yếu, có gia hạn). `position-policy.ts` quy tắc số lượng bán một phần.

### Chạy hàng loạt (`lab/`)

`jobs.ts` điều phối, `matrix.ts` chạy lưới mã × rule, mỗi ô có chữ ký gồm cấu hình và dấu vân tay feed; `schema` gắn phiên bản rule và thoát. `store.ts` lưu IndexedDB `tplus-backtest`. `bulk-backtest.ts` quét rổ.

## Strategy Lab (`strategy-lab/`)

Kiểm một rule SMART cụ thể, khung D hoặc W.

- Mặc định: rule `MA_FAST`, thoát `LEGACY`, SL theo tín hiệu, giữ tối đa 20, không TP, không trailing; bắt buộc `minSellSessions ≥ 3`; không trộn thoát adaptive.
- Lịch sử: cần ≥ 180 phiên (`SPLIT`) hoặc ≥ 30 (`EXPLORE`).
- `SPLIT`: chia 70/30; mỗi đoạn bắt đầu không vị thế. `EXPLORE`: train = test = full, **không phải ngoài mẫu**.
- `folds` 2–5 giai đoạn; `stressCosts` nhân đôi phí và trượt giá; `gateVariant` thêm cổng CMF/RS.
- Mỗi đoạn có chia theo trạng thái VNINDEX (`regimes`), MAE/MFE, phễu từ setup đến lệnh (`diagnosis.ts`).
- Xếp hạng theo **train**, mặc định cận dưới Wilson, tối thiểu 20 lệnh.
- `trial-diagnostics.ts` phạt thử nhiều (Deflated Sharpe, CSCV).

## Kiểm định (`validation/`)

### Walk-forward (`walk-forward.ts`, `WF-1`)

- Mẫu: ticket lịch sử từ `study.ts`, kỳ giữ 10 phiên.
- Train 120, test 40 phiên; **20% cuối để dành, không mở**.
- Lưới: ngưỡng R:R ròng 0 / 1,8 / 2 / 2,5 × có/không quản lý vị thế. Chọn trên train theo `lãi + 0,5 × sụt giảm`, cần ≥ 30 lệnh và hơn phương án gốc.
- NAV nghiên cứu: mỗi ngày dành 1/10 vốn, ghi nhận khi hết kỳ, không định giá lại hằng ngày.
- Đầu ra chỉ là **đề xuất**.

Các file khác: `study.ts` (chạy lại lịch sử), `setup-evidence*` (quy ước đóng băng), `strategy-evidence.ts` (fold có loại chồng lấn), `regime.ts`, `scanner-regime.ts`, `frozen-replay.ts` và `rank-ablation.ts` (chỉ script, test dùng), `rank-ablation.ts`, `statistics.ts`.

## Danh mục (`portfolio/engine.ts`)

Một tài khoản tiền, không ký quỹ, 1–400 chuỗi.

| Mặc định | Giá trị |
| --- | --- |
| Rule | `BREAK_RETEST` |
| Rủi ro mỗi lệnh / tổng rủi ro mở | theo Settings / 4% |
| Số vị thế / trần mỗi ngành | 5 / 40% |
| Tương quan tối đa (60 phiên) | 0,8 |
| SL / giữ tối đa | 6% / 20 phiên |
| Trần gap mở cửa | 3% |
| % khối lượng | 1% |
| Kịch bản | `CONSERVATIVE` (nến không biên độ coi là không khớp) |

Ưu tiên lệnh theo RS20 biết từ phiên trước. Cần ≥ 250 nến mới phát tín hiệu. `scanner.ts` chạy theo ticket Scanner; `allocation.ts` phân vốn cho một decisionRun (cần giá thô đã quan sát); `lot-ledger.ts`, `lot-review.ts` đối soát lô; `slot-audit.ts` soát suất; `frozen-entry.ts` đóng băng điểm vào.

## Replay và lịch sử

`replay/engine.ts` cắt chuỗi tại ngày chọn; `pinned-plan.ts` ghim kế hoạch để xem diễn biến. `ranking/history.ts` dựng lại thứ hạng. `signal-events/` liệt kê sự kiện tín hiệu lịch sử (`engine.ts`), đăng ký chất lượng rule (`quality.ts`), thử bộ lọc và kỳ thoát.

## Quy tắc khi thêm nghiên cứu

Cắt dữ liệu trước khi tính; khớp từ phiên sau; tính phí, T+, khóa trần sàn; ghi cỡ mẫu và độ bất định; rổ hiện tại có thiên lệch sống sót, phải ghi ra.
