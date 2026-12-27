# Tổng quan, trạng thái thị trường, thẻ mã, Family Lab

Liên quan: [backtest](backtest.md) · [quyết định T+](scanner.md)

## Bố cục (`overview/Overview.tsx`)

Bốn tab: **Hôm nay làm gì** (`today`), **Thị trường** (`market`), **Nghiên cứu** (`research`), **Xem toàn bộ** (`all`).

| Khối | File |
| --- | --- |
| Chạy lượt cuối phiên | `DailyDashboard.tsx` (`DailyControl`, `DailyPlan`), `use-close-job.ts`, `close-job.ts`, `close-coverage.ts` |
| Toàn cảnh | `HorizonBoard.tsx`, `horizons.ts`, `SectorHeatmap.tsx` |
| Cảnh báo mã giữ | `PositionAlerts.tsx` → `research/HoldingsToday.tsx` |
| Kết luận cuối ngày | `decision/DailyConclusion.tsx` (kèm Sổ theo dõi tín hiệu) |
| So phiên trước | `SessionDigest.tsx`, `session-digest.ts`, `SessionChanges.tsx` |
| Ba rổ | `Baskets.tsx`, `IncomeBasket.tsx` |
| Nghiên cứu | `FamilyLab.tsx`, `RegimeLab.tsx`, `ShortlistReplay.tsx`, `Insights.tsx` (heatmap, nổi bật, Hold) |
| Đọc thị trường | `MarketRead.tsx`, `SentimentCard.tsx`, `impact.ts`, `IndexChart.tsx` |

## Ba định nghĩa trạng thái thị trường

**1. `quant/regime.ts` → `detectRegime`** (dùng cho quyết định mua, Khuyến nghị, Desk). Điểm 0–100 từ 6 yếu tố của VNINDEX: trên MA20 (20), MA50 (20), MA200 (30), MA20 dốc lên (10), MA50 dốc lên (10), CMF20 dương (10). ≥75 `STRONG_BULL`, ≥60 `BULL`, ≥45 `SIDEWAYS`, ≥30 `BEAR`, còn lại `STRONG_BEAR`. Có vùng đệm ở mốc 30 và 60. Cần hơn 200 phiên.

**2. `overview/horizons.ts` → `marketStance`** (lời khuyên ở Tổng quan). Xu hướng theo MA10/20/50 (giá trên MA và MA dốc lên = tăng) và độ rộng MA50.
- Xu hướng trung hạn giảm hoặc độ rộng < 35%: "Hạn chế mua mới".
- Ngắn và trung cùng tăng, độ rộng ≥ 50%: "Mở mua có chọn lọc".
- Còn lại: "Thăm dò tỷ trọng nhỏ". Thiếu dữ liệu: "Chưa đủ dữ liệu".

**3. `overview/regime-lab.ts` → `regimeSeries`** (backtest theo trạng thái). Theo MA50, MA200 của VNINDEX và % mã trong rổ trên MA50: `STRONG_BULL`, `BULL`, `NEUTRAL`, `BEAR`, `STRONG_BEAR`. Nhãn mới phải giữ 3 phiên.

Ba cái **có thể không khớp nhau**. "Hạn chế mua mới" của (2) không tự khóa Scanner; Scanner dùng (1).

`decision/market-unlock.ts` trả lời VNINDEX còn thiếu gì để hết bị khóa; nó phản chiếu `classifyRegime`, đổi một bên phải đổi bên kia.

## Toàn cảnh đa khung (`horizons.ts`)

- Khung 1, 5, 20, 60 phiên; nền so sánh là các phiên liền trước, tối thiểu 20.
- Ngành cần ≥ 3 mã; dùng trung vị; "nổi bật" khi tỷ trọng ≥ 0,5%, tăng và tỷ trọng GTGD tăng.
- Mã dẫn dắt: tăng, mạnh hơn VNINDEX, GTGD không giảm so nền.
- **Nên xem trước** (`connectDots`): số khung trong 5/20/60 mã lọt top 20, +1 nếu ngành dẫn dắt, +2 nếu quyết định cuối cho hành động. Lấy 10.
- `pickChanges`: mã mới vào, mã rớt so phiên trước (không dùng điểm Scanner vì không dựng lại được).

## Thẻ mã (`StockCard.tsx`, `profile.ts`)

Gom kết quả **đã tính sẵn** thành các dòng `support` / `against` / `neutral` / `missing`: Giá, Ngành, Ngoại và tự doanh, Cơ bản và định giá, Cổ tức, Backtest, Scanner; thêm Money Flow, Hộp/Kênh, Bàn giao dịch (`workspaceSignals`, chỉ khi cùng phiên). **Chỉ đếm, không cộng thành điểm.**

- `blocker.ts`: lý do chưa mua được, lấy nguyên từ Scanner, tối đa 2 ý.
- Dòng Backtest đọc 3 chiến thuật cũ qua `regime-store.ts` (chỉ trong bộ nhớ, mất khi tải lại). **Chưa đọc Family Lab.**

## Family Lab

- `families.ts`: 56 rule khung ngày, 10 họ: VSA (8), Wyckoff (4), Nền (7), Vượt đỉnh (4), Nén biến động (7), Hồi theo xu hướng (8), Ichimoku (7), Dao Găm (3), Phân kỳ (7), Hồi về trung bình (1).
- Họ có tín hiệu khi bất kỳ rule thành viên báo mua; không chồng lệnh trong họ.
- `family-history.ts`: dựng chuỗi theo lịch VNINDEX, không nối giá qua phiên thiếu; dùng rổ đã lưu theo ngày nếu có, để giảm thiên lệch.
- `families-run.ts` chia mã cho các worker; `families-core.ts` phần tính thuần; `family-store.ts` lưu lượt gần nhất (`METHOD = 5`), bỏ khi đổi nến, rổ, ngành, cấu hình, chế độ.
- `rule-detail.ts`: thống kê từng rule và từng mã. **Ổn định** (`solid`): ≥ 30 lệnh, R trung bình > 0 toàn kỳ và 30% cuối. **Đủ bằng chứng cho mã** (`provenFit`): ổn định, ≥ 5 lệnh, R > 0. Mã ít lệnh co về trung bình ngành (k = 30).
- `today-picks.ts`: nối "mã hợp chiến thuật nào" với "phiên cuối chiến thuật đó có báo mua không".
- UI: `FamilyExplorer.tsx`, `FamilyDetail.tsx`.

Cách mô phỏng và kiểm định: [backtest.md](backtest.md#backtest-theo-trạng-thái-thị-trường).

## Cảnh báo mã đang giữ

`research/holding-warnings.ts`: giá dưới MA20; yếu hơn VNINDEX ≥ 5% trong 20 phiên; ngoại và tự doanh cùng bán ròng 5 phiên; ngành suy yếu; sắp GDKHQ. **Chỉ nhắc rà lại.**

`research/holding-verdict.ts` mới ra hành động, theo mốc người dùng đã lưu: `BÁN` (chạm SL Chandelier), `CHỐT MỘT PHẦN`, `GIỮ`, `CẦN KHAI SL`, `KIỂM TRA DỮ LIỆU`.
