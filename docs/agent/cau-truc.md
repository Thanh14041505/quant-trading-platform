# Cấu trúc giá và Hold kỹ thuật

Liên quan: [quyết định T+](scanner.md#10-đường-cấu-trúc) · [khuyến nghị](khuyen-nghi-hold.md)

## Hộp, kênh, mẫu hình (`src/structure/`)

- `engine.mjs`: `inspect(feed, frame, scale, ...)` là điểm vào; `channel`, `formations` (đảo chiều cổ điển, cốc tay cầm, tam giác hội tụ, VCP, cờ, kim cương), `candlePatterns`, `impulse`, `bullishFvgOb`.
- Mỗi mẫu hình có `sign` tăng/giảm, `level` (mốc xác nhận), `stop` (vô hiệu), `height`, `target`.
- `boxes.mjs`: hộp Darvas (`darvasAt`), cũng được điểm quay dòng tiền dùng.
- `scan.worker.js` quét cả rổ; `StructurePanel.jsx` hiển thị; `FormationOverlay.tsx` vẽ.

## Vùng và cấu trúc trong `quant/`

`chart-structure.ts` (xu hướng, vùng khối lượng), `chart-zones.ts` (FVG/OB), `smc.ts` (ZigZag theo `smcSwingPct`), `pivots.ts` (chỉ pivot đã xác nhận).

## Hold kỹ thuật (`hold/technical.mjs`)

- `holdFrameAnalysis` chạy `ruleAt` trên khung tuần/tháng **đã đóng** cho 10 họ: MA, ICHIMOKU, SMC, BB, RSI, MACD, MFI, CMF, WYCKOFF, CONFLUENCE.
- Ichimoku 9-17-26-26 (`HOLD_ICHI`); dung sai 2%.
- `holdPlan`: "Ưu tiên quản trị rủi ro", "Theo dõi test hỗ trợ" hoặc "Chờ pullback / breakout".
- `HOLD_FAMILIES` khác với 10 họ của Family Lab (`overview/families.ts`). Đừng nhầm.

## Hold và cổ tức trên giao diện

`hold/HoldWorkspace.jsx` là màn chính; `ValuationMap`, `DividendBoard`, `FundamentalCoverage`, `PositionBoard`, `Opportunities`. Đồng bộ theo lô: `fundamental-batch.mjs`, `valuation-batch.mjs`, giãn nhịp `rate-limit.mjs`.

## Chi tiết bộ nhận dạng (`structure/engine.mjs`)

**Pivot** (`quant/pivots.ts`): fractal 3/3, mỗi pivot có `confirmedI = i + 3`; chỉ được dùng sau nến đó. `significantZigZag` lọc theo biên `smcSwingPct`.

**Danh sách mẫu hình:** Hai/Ba đáy, Hai/Ba đỉnh, Vai đầu vai (và ngược), Lấy lại đáy, Cốc tay cầm, VCP, Cờ và cờ đuôi nheo, Tam giác cân/tăng/giảm, Nêm tăng/giảm, Kim cương đỉnh/đáy.

**Trạng thái một mẫu hình:**

| `phase` | `state` | Nghĩa |
| --- | --- | --- |
| `FORMING` | Đang tạo | chưa vượt mốc `level` |
| `BREAKOUT_UNCONFIRMED` | Đang tạo | đã vượt nhưng RVOL < 1,1 |
| `CONFIRMED` | Vừa xác nhận | vượt ở nến cuối với RVOL ≥ 1,1 |

Mẫu bị bỏ nếu từ lúc biết được đã đóng cửa xuyên `stop`, hoặc đã vượt mốc ở nến trước (không báo lại mẫu cũ). `target = level ± height`, chỉ là dự phóng. Hai mức giá "bằng nhau" khi lệch ≤ 3,5%.

**Hộp Darvas** (`boxes.mjs`): đỉnh giữ ít nhất 3 nến, đáy giữ 3 nến, nhìn lại 40 nến, còn giữ hộp tối đa 3 phiên sau khi thủng. Trạng thái: `Trong hộp`, `Sát đáy` (≤ 15%), `Lấy lại đáy`, `Dưới đáy`, `Retest đáy từ dưới`, `Trên đỉnh`.

**Kênh** (`channel`): đường xu hướng gần nhất đã xác nhận, bề rộng theo độ lệch lớn nhất trước khi xác nhận; không tính nến cuối khi dựng đường.

**Động lượng** (`impulse`): đếm trong 4 chỉ báo (RSI, MFI, CMF, MACD histogram) số cái đang hồi từ dưới đường giữa (`up`) hoặc yếu đi từ trên (`down`).

**Vùng FVG/OB** (`quant/chart-zones.ts`): FVG cần khoảng trống ≥ 1,2%; vùng bị xóa khi giá lấp hết (FVG) hoặc đóng xuyên (OB); `touched` khi đã được thử.
