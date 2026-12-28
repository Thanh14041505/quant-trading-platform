# Backtest Lab, Strategy Lab, kiểm định, danh mục

Liên quan: [backtest](backtest.md) (bảng so các bộ mô phỏng, sổ tín hiệu) · [cấu trúc](cau-truc.md)

## Rule dùng chung

`research.ts` → `ruleAt(pack, i, family, config)` trả `RuleSignal {ready, buy, sell, reason, anchor, stop}` tại nến đóng `i`. Cả phân tích live lẫn backtest dùng nó. `strategy-lab/rules.ts` định nghĩa rule SMART cụ thể (`EXACT_SMART_PRESETS`), khung nào hỗ trợ (`supportsSmartFrame`), `STRATEGY_VERSION`.

## Strategy Lab (`strategy-lab/`)

- `backtest.ts` → `runStrategySymbol(symbol, feed, benchmark, settings, options)`: mỗi rule × khung D/W ra ba đoạn `full`, `train`, `test`.
- `sampleMode: 'EXPLORE'` thì train và test **bằng full**: không được coi là ngoài mẫu. `'SPLIT'` mới chia.
- `rankStrategies` xếp **theo train**, mặc định theo cận dưới Wilson, tối thiểu 20 lệnh.
- `evidenceCode`: ít lệnh ở test là `SMALL`; test không dương là `NEGATIVE`...
- `runAblation`: thêm cổng `CMF`, `RS`, `CMF_RS` để so với `BASE`.
- `trial-diagnostics.ts`: Deflated Sharpe, CSCV, nhằm phạt việc thử nhiều.
- `profiles.ts`, `profile-storage.ts`: lưu rule đã chọn theo mã.
- Các file rule chuyên đề: `vsa-*`, `wyckoff-*`, `ichimoku-alpha`, `quiet-base`, `rising-base`, `candle-state`, `technical-states`, `indicator-alpha`.

## Backtest Lab (`lab/`)

`jobs.ts` điều phối tải giá và worker; `matrix.ts` chạy lưới mã × rule × khung, `schema` gắn `STRATEGY_VERSION` và `EXIT_VERSION`; mỗi kết quả có chữ ký gồm cấu hình và dấu vân tay feed để không tái dùng sai; `store.ts` lưu; `Report.tsx`, `Results.tsx`, `Diagnostics.tsx` hiển thị.

## Kiểm định (`validation/`)

| File | Việc |
| --- | --- |
| `study.ts` | Chạy lại Scanner và Khuyến nghị theo lịch sử, chia nhóm, ghi loại trừ |
| `walk-forward.ts` (`WF-1`) | Cuốn chiếu train 120 / test 40 phiên; chọn ngưỡng R:R và quản lý vị thế trên train; giữ 20% cuối làm dự phòng |
| `setup-evidence.ts`, `setup-config.ts` | Bằng chứng theo setup với quy ước đóng băng |
| `strategy-evidence.ts` | Bằng chứng theo ticket, chia fold có loại chồng lấn |
| `regime.ts`, `scanner-regime.ts`, `phase-history.ts` | Theo trạng thái và pha |
| `frozen-replay.ts`, `desktop-policy.ts` | Đối chứng các lô đã khớp |
| `rank-ablation.ts`, `statistics.ts` | Thử bỏ thành phần xếp hạng, thống kê |

## Mô phỏng danh mục (`portfolio/engine.ts`)

- Một tài khoản tiền, không ký quỹ; thứ tự ưu tiên lấy từ tín hiệu đóng phiên trước; khớp mở cửa.
- Mặc định đọc được: tổng rủi ro mở ≤ 4%, ≤ 5 vị thế, ≤ 40% mỗi ngành, tiền bán về sau 2 phiên.
- `simulatePortfolio` tính cả tiền chờ về; SL không thực hiện được khi chưa đủ T+.
- `scanner.ts` chạy danh mục theo đúng ticket Scanner; `allocation.ts` phân bổ cho một decisionRun; `lot-ledger.ts` đối soát lô.

## Lịch sử và replay

`replay/engine.ts` cắt chuỗi theo ngày để xem lại như lúc đó; `pinned-plan.ts` ghim kế hoạch. `ranking/history.ts` dựng lại thứ hạng. `signal-events/engine.ts` liệt kê sự kiện tín hiệu lịch sử, `quality.ts` là bảng đăng ký mọi rule.

## Quy tắc khi thêm nghiên cứu

Cắt dữ liệu trước khi tính; tín hiệu khớp từ phiên sau; tính phí và T+; ghi cỡ mẫu và khoảng tin cậy; không lấy kết quả để tự đổi luật live.
