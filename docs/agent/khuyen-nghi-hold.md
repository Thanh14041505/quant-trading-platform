# Khuyến nghị tổng hợp, Hold và cổ tức

Liên quan: [quyết định T+](scanner.md) · [dữ liệu](du-lieu.md)

## Báo cáo dùng chung

`recommend/use-report.ts` → `buildRecommendations` (`recommend/engine.ts`) → `RecommendReport`, dùng cho Khuyến nghị và Tổng quan.

| Trường | Nội dung | Điều kiện chính |
| --- | --- | --- |
| `tplus` | READY/PROBE | Quyết định cuối |
| `watch` | Chờ T+ | Điểm ≥ 55 hoặc nguồn cấu trúc |
| `technicalHold` | Hold theo kỹ thuật tuần/tháng | `TECH_HOLD_WEIGHTS` |
| `hold` | Kỹ thuật + cơ bản + định giá | Chất lượng đạt, multiple ≤ tham chiếu, điểm ≥ 47 |
| `holdWatch` | Đạt nhưng giá hơi cao (≤ 6% trên tham chiếu) | |
| `accumulate` | Vùng gom | Đang nền, giá gần nền, điểm ≥ 55 |
| `reversal` | Hồi kỹ thuật từ đáy (rủi ro cao) | Điểm ≥ 45 |
| `byStrategy`, `sectorFlow`, `decisions`, `holdReview`, `summary` | Gom nhóm, ngành, lý do | |

Mỗi nhóm tối đa 12 mã (`RECOMMEND_CONFIG`).

## Trọng số (`recommend/config.ts`, `RANK-1`)

| Bộ | Thành phần |
| --- | --- |
| T+ | strength 16/28, pattern 12/28 |
| Hold | valuation 1/3, technical 2/3 |
| Hold kỹ thuật | tuần .35, tháng .30, tương đối .15, dòng tiền .10, mẫu hình .10 |
| Gom | nền .30, gần hỗ trợ .25, cạn cung .20, cấu trúc .15, dòng tiền .10 |
| Đảo chiều | vị thế thấp .25, lực giảm yếu .25, mẫu hình .30, dòng tiền .10, hỗ trợ .10 |

Khi bật `alphaRank` dùng `TPLUS_RANK`, `HOLD_RANK`. Yếu tố thiếu dữ liệu bị loại và trọng số được chia lại (`scoreGroup`). **Điểm không phải xác suất** và không cấp quyền mua.

## Cơ bản và định giá

- `recommend/fundamentals.mjs` → `holdEvidence`: chỉ so khi giá finfo cùng phiên và lệch ≤ 3%.
- `hold/sector-evidence.mjs` + `cycle/sector.mjs`: mỗi ngành một bộ luật và một thước đo (`pe` hoặc `pb`). Ngân hàng, chứng khoán, bảo hiểm xét riêng.
- Ngành chu kỳ (thép, dầu khí, hóa chất, vật liệu, cao su, vận tải biển, xuất khẩu, hàng không) dùng **P25** thay trung vị và kiểm biên lợi nhuận, tránh bẫy P/E thấp ở đỉnh chu kỳ.
- Tham chiếu định giá: trung vị lịch sử 5 hoặc 3 năm; không có thì trung vị ≥ 3 mã cùng ngành.
- `hold/engine.mjs` → `buildHold` (màn hình Fundamental & Hold): trọng số mặc định cơ bản 35, kỹ thuật 65, ngành 0. Trạng thái: `Overvalued / High Risk` (phân vị ≥ 85), `Insufficient Data`, `Undervalued & Accumulating`, `Quality & Trend Candidate`...

## Cổ tức

- `hold/dividends.mjs`: lịch quyền; phân biệt công bố lại với đợt mới; quy đổi cổ tức tiền theo số cổ phiếu sau chia.
- `recommend/hold-data.ts`, `income.ts`: thu nhập cổ tức sau thuế, thông báo GDKHQ (ước tính theo 5 ngày làm việc, phải kiểm tra lịch Sở).
- `recommend/cash-structure.ts`: sàng tỷ suất cổ tức; gãy hỗ trợ thì không thành điểm mua dù tỷ suất tăng.

## Rổ dài hạn (`overview/long-basket.ts`)

Lấy hồ sơ kỳ hạn `INCOME` trạng thái `WATCH`/`IN_RANGE`, rồi lọc: chất lượng đạt; cổ tức đều; tỷ suất 4–10%; multiple ≤ tham chiếu; không cảnh báo thu nhập.

- Ngân hàng: ROE ≥ 12%, đo bằng P/B, NPL < 3%, bao phủ ≥ 60%.
- Khác: ROE ≥ 15%, có nợ vay/vốn.

Sắp theo định giá, tỷ suất, ROE; lấy 10 mã.

## Hồ sơ kỳ hạn

`decision/horizons.ts`: mỗi mã một quan sát cho mỗi kỳ hạn (gồm `HOLD_VALUE`, `INCOME`), kể cả khi thiếu dữ liệu. Chỉ nghiên cứu. Lưu ở `tplus-horizon-runs-v1`.

## Các khối khác trong `recommend/`

Sóng ngành và luân chuyển (`sector-rotation`, `sector-grade`), sức mạnh tương đối (`relative-leaders`), Wyckoff theo dõi, radar ngắn (`short-radar`), lọc T+ nhanh (`fast*`, phiên D tín hiệu, D+1 khớp, D+3 bán), tin và chú ý (`attention-*`), công bố doanh nghiệp (`disclosure-*` và `sector-participants.ts` hiện **app không chạy tới**, xem [giao diện](giao-dien.md#code-app-không-chạy-tới)), kế hoạch vùng (`range-plan`), cách thoát Stage 2 (`hold-stage2`, sau cờ `alphaHold`).
