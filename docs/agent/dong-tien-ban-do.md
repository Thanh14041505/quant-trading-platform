# Dòng tiền, bản đồ thị trường, ngoại và tự doanh

Liên quan: [dữ liệu](du-lieu.md) · [tổng quan](tong-quan.md)

Phân biệt hai loại: **proxy** tính từ giá và khối lượng (CMF, OBV, MFI) và **số thật** của khối ngoại, tự doanh. UI và code không được gọi proxy là tiền tổ chức.

## Money Flow (`src/money-flow/`)

- `engine.ts` → `flowAt(candles, bench, horizon, scale)` trả `FlowRead`: nhãn, bằng chứng ủng hộ/ngược chia họ `STRUCTURE`, `REACTION`, `RELATIVE`, `FLOW`, `RISK`, câu xác nhận và vô hiệu. Cần ≥ 60 nến.
- Nhãn: `LEADING` (trên MA, RS > 0, CMF > 0,05), `RESTING` (nghỉ < 4%, khối lượng < 75%), `ABSORPTION` (≥ 2/5 nến hấp thụ tại đáy vùng), `SHAKEOUT`, `BREAKOUT`, `WEAKENING`, `DISTRIBUTION`, `HIGH_RISK` (kéo > 3 ATR, ATR/giá > 6%, GTGD < 0,5 tỷ).
- `range.ts` → `rangeAt`: vùng tích lũy chỉ dùng pivot đã xác nhận trước nến đang xét; cần ≥ 2 lần chạm mỗi biên, ≥ 85% nến đóng trong biên. Ba quy mô `SHORT` (15–90 nến), `MEDIUM` (40–220), `LARGE` (80–500). `rangeEvent`: spring, upthrust, SOS, SOW. File này được cấu trúc mua dùng lại.
- `flow-persistence.ts`: cửa sổ 5/10/20 phiên trên `đóng × khối lượng` có dấu theo vị trí đóng; thiếu một phiên là không tính điểm; đo cả độ lệ thuộc vào một phiên lớn nhất. Ngưỡng ở `FLOW_PERSISTENCE_RULES`.
- `intelligence.ts` trạng thái và luân chuyển; `continuity.ts` nối bằng chứng cùng phiên; `real-flow.ts` số ngoại/tự doanh; `trade-tape.ts` khớp lệnh và thỏa thuận; `study.ts` event study.

## Market Map (`src/market-map/`)

- `engine.mjs` → `buildMarketMap(feeds, symbols, industryMap, {horizon: 20|60|120})`.
- Mỗi mã: RS so VNINDEX, đà RS 5 phiên, CMF20, cầu (`0,6×CMF + 0,4×khối lượng có dấu`), độ căng (khoảng cách MA20 theo ATR).
- Góc phần tư: `LEADING` (x≥0, y≥0), `WEAKENING` (x≥0, y<0), `IMPROVING` (x<0, y≥0), `LAGGING`.
- Ngành cần ≥ 3 mã và phủ ≥ 70%. Thiếu phiên so với VNINDEX thì loại mã; lịch VNINDEX thiếu phiên thì chặn cả bản đồ.
- `presets.mjs`, `research-filters.mjs` công thức lọc; `groups.mjs` nhóm tương quan; `market-carpet.ts`, `cap-lanes.ts` cách vẽ.

## Điểm quay dòng tiền (`flow-turns.mjs`)

So CMF, MFI, RS20 của phiên nay và phiên trước: `earlyUp`, `earlyDown`, `strong`, `weak`. Sự kiện chỉ phát khi trạng thái đổi. `turn-journal.mjs` lưu; `realized` chỉ chấm sự kiện được ghi sau 16:00 phiên đó và giá gốc không bị đổi.

## Ngoại và tự doanh (`src/institutional/`)

`client.ts` tải và lưu; `engine.mjs` gộp; `participant-history.ts` xếp theo lịch phiên; `Dashboard.jsx`, `ParticipantMatrix.jsx`, `ParticipantSummary.tsx` hiển thị. Số ròng kỳ chỉ có khi đủ mọi phiên. Xem nguồn ở [dữ liệu](du-lieu.md#ngoại-và-tự-doanh).

## Xếp hạng toàn rổ (`src/alpha/`)

`universe.ts` tính RS rating, ngành, thanh khoản, dòng ngoại cho cả rổ; `exposure.ts` đọc tỷ trọng thị trường; `trend-matrix.ts` xu hướng D/W/M. Kết quả chỉ tác động quyết định khi bật cờ `alpha*` tương ứng.

## Phân ngành

`workspace/industries.ts` (nhóm và ICB), `sector-refinements.ts`, `property-classification.ts`, `sector-context.ts`. Nhiều khối đọc chung; đổi nhãn ngành ảnh hưởng Tổng quan, Money Flow, Map, định giá Hold.

## Phân loại dòng tiền (`money-flow/intelligence.ts`)

Xét theo thứ tự, lấy nhãn đầu tiên khớp:

| Nhãn | Điều kiện |
| --- | --- |
| `UNKNOWN` | thiếu lịch sử |
| `FRAGILE` | phụ thuộc một phiên đỉnh (bỏ phiên đó thì thị phần không tăng) |
| `DIVERGING` | giá 5 phiên tăng nhưng điểm dòng tiền ≤ −0,10 |
| `SUPPLY` | giai đoạn phân phối |
| `EARLY` | cầu mới hoặc bền mà giá chưa tăng |
| `CONFIRMED` | cầu mới hoặc bền, thị phần khớp tăng, giá, RS và ngành cùng dương |
| `WATCH` | còn lại |

`actorConflict`: proxy nói có cầu nhưng khối ngoại và tự doanh cùng bán (hoặc ngược lại).

`sectorRotation` so hai cửa sổ 5 hoặc 10 phiên rời nhau, **cùng tập mã và cùng mẫu số thị trường**, dùng giá trị khớp thật. Nhãn: `Mẫu mỏng` (< 3 mã hoặc phủ < 70%), `Phụ thuộc đỉnh`, `Tăng diện rộng`, `Tăng tập trung`, `Giảm tỷ trọng`, `Đi ngang`.
