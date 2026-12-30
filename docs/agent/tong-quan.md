# Tổng quan, trạng thái thị trường, thẻ mã, Family Lab

Liên quan: [backtest](backtest.md) · [quyết định T+](scanner.md). Code: `src/overview/`.

Mọi thứ trong file này là **bối cảnh và nghiên cứu**, không đổi cổng mua.

## Bố cục (`Overview.tsx`)

Bốn tab: **Hôm nay làm gì** (`today`), **Thị trường** (`market`), **Nghiên cứu** (`research`), **Xem toàn bộ** (`all`).

| Khối | File |
| --- | --- |
| Lượt cuối phiên | `DailyDashboard.tsx`, `use-close-job.ts`, `close-job.ts`, `close-coverage.ts` |
| Hồ sơ theo phiên | `InvestmentBrief.tsx`, `decision/action-plan.ts`, `decision/InvestmentRead.tsx` |
| Toàn cảnh | `HorizonBoard.tsx`, `horizons.ts`, `SectorHeatmap.tsx` |
| Cảnh báo mã giữ | `PositionAlerts.tsx` → `research/HoldingsToday.tsx` |
| Kết luận cuối ngày | `decision/DailyConclusion.tsx` (kèm Sổ theo dõi tín hiệu) |
| So phiên trước | `SessionDigest.tsx`, `session-digest.ts`, `SessionChanges.tsx` |
| Ba rổ mục tiêu | `Baskets.tsx`, `IncomeBasket.tsx` |
| Nghiên cứu | `FamilyLab.tsx`, `RegimeLab.tsx`, `ShortlistReplay.tsx`, `Insights.tsx` |

### Đọc ngay sau khi mở app

**Hôm nay làm gì** mở bằng xu hướng ba khung, độ rộng, ngành hút tiền, nhận định từ Focus, hai danh sách tối đa ba mã và ô tra theo mã. Chỉ hiển thị kế hoạch khi báo cáo đã chốt, cùng phiên và còn hiệu lực. Bấm một mã để xem [hồ sơ hai kỳ hạn](ho-so-theo-phien.md). Hai nút cạnh tiêu đề dẫn tới bảng đầy đủ. Khi T+ bị chặn, vẫn có thể nghiên cứu doanh nghiệp và xem điều kiện cần chờ.

Khối thay đổi chỉ mở sẵn năm dòng gãy hỗ trợ và năm ngành đổi hạng. Phần còn lại mở tại chỗ. Giao dịch ngoại và tự doanh trong bảng kế hoạch cần đủ đúng năm ngày của VNINDEX. Thiếu một ngày hoặc lặp ngày sẽ hiện thiếu. Trung vị ROE cần ít nhất ba mã và 70% phạm vi, luôn in cỡ mẫu.

## Dữ liệu đầu vào (`market.ts` → `overviewMarket`)

- `daily()`: chỉ nến đã chốt, đúng Live/Demo, khung ngày.
- `Quote.sessions`: đoạn nến **khớp liên tục với đuôi lịch VNINDEX**. Thiếu một phiên thì cắt từ đó, không nối.
- Mã phải có giá đúng phiên VNINDEX và phiên liền trước, nếu không vào `excluded`.
- `breadth50 {above, covered}`: % mã trên MA50, chỉ đếm mã đủ 50 phiên khớp lịch và phiên cuối có khối lượng.

## Ba định nghĩa trạng thái thị trường

| | `detectRegime` | `marketStance` | `regimeSeries` |
| --- | --- | --- | --- |
| File | `quant/regime.ts` | `overview/horizons.ts` | `overview/regime-lab.ts` |
| Dùng cho | **Quyết định mua**, Khuyến nghị, Desk | Lời khuyên ở Toàn cảnh, Family Lab | Gắn nhãn backtest |
| Đầu vào | VNINDEX | VNINDEX + độ rộng MA50 | VNINDEX + độ rộng MA50 của rổ, từng phiên |
| Tối thiểu | hơn 200 phiên | 55 phiên | 205 phiên |

**`detectRegime`:** điểm 0–100: trên MA20 (20), MA50 (20), MA200 (30), MA20 dốc lên (10), MA50 dốc lên (10), CMF20 dương (10). ≥75 `STRONG_BULL`, ≥60 `BULL`, ≥45 `SIDEWAYS`, ≥30 `BEAR`, còn lại `STRONG_BEAR`; có vùng đệm ở 30 và 60.

**`marketStance`:** `trendOf(n)` = tăng khi giá trên MA(n) và MA đang dốc lên so 5 phiên trước; giảm khi ngược cả hai; còn lại đi ngang. Ngắn n=10, trung n=20, dài n=50. Theo thứ tự:
1. Thiếu dữ liệu → "Chưa đủ dữ liệu".
2. Trung hạn giảm **hoặc** độ rộng < 35% → "Hạn chế mua mới".
3. Ngắn và trung tăng, độ rộng ≥ 50% → "Mở mua có chọn lọc".
4. Còn lại → "Thăm dò tỷ trọng nhỏ".

**`regimeSeries`** (x = giá đóng, b = % mã trên MA50), xét lần lượt:

| Nhãn | Điều kiện |
| --- | --- |
| `STRONG_BEAR` | x < MA50 và < MA200, MA50 dốc xuống, b < 20 |
| `STRONG_BULL` | x > MA50 và > MA200, MA50 dốc lên, b > 65 |
| `BEAR` | x < MA50, b < 35 |
| `BULL` | x > MA50, b ≥ 50 |
| `NEUTRAL` | còn lại |

Nhãn mới phải giữ 3 phiên mới đổi. Vì độ rộng tính từ rổ, **đổi rổ là đổi nhãn quá khứ**.

Ba cái có thể không khớp nhau. "Hạn chế mua mới" của `marketStance` không khóa Scanner. `decision/market-unlock.ts` phản chiếu `classifyRegime` của `detectRegime`; đổi một bên phải đổi bên kia.

## Toàn cảnh đa khung (`horizons.ts`)

- Khung 1, 5, 20, 60 phiên. Nền so sánh: `max(20, h)` phiên liền trước. Mã thiếu lịch sử bị loại khỏi khung đó.
- Giá trị = đóng × khối lượng, chỉ dùng tính tỷ lệ.
- Ngành: ≥ 3 mã, biến động dùng **trung vị**, kèm độ rộng, tỷ trọng GTGD và thay đổi tỷ trọng.
- Mã dẫn dắt: tăng, mạnh hơn VNINDEX, GTGD trung bình không thấp hơn nền.
- **Nên xem trước** (`connectDots`): với khung 5, 20, 60, lấy 20 mã dẫn dắt đầu. Điểm = số khung có mặt + 1 nếu thuộc 3 ngành nổi bật (tỷ trọng ≥ 0,5%, tăng, tỷ trọng tăng) + 2 nếu quyết định cuối là hành động được. Lấy 10, hòa thì theo tên mã.
- `pickChanges`: tính lại danh sách khi cắt phiên cuối để ra mã mới vào và mã rớt; không dùng điểm Scanner.

## Thẻ mã (`StockCard.tsx`, `profile.ts`)

Gom kết quả đã tính sẵn thành tín hiệu `support` / `against` / `neutral` / `missing`. **Chỉ đếm (`countSignals`), không cộng điểm.**

| Nguồn | `support` khi | `against` khi |
| --- | --- | --- |
| Ngoại và tự doanh | cả hai mua ròng đủ kỳ | cả hai bán ròng |
| Cơ bản, Cổ tức | hồ sơ kỳ hạn `HOLD_VALUE` / `INCOME` là `IN_RANGE` | |
| Ngành | ngành đang dẫn | |
| Backtest | có chiến thuật đã kiểm định cho mã | |
| Scanner | quyết định cuối hành động được | |
| Money Flow | ngành hút tiền | CMF ngành âm |

`workspaceSignals` thêm Money Flow, Hộp/Kênh, Bàn giao dịch, chỉ khi cùng phiên. `blocker.ts` nêu lý do chưa mua: tối đa 2 `scanGates`, không có thì lý do của Scanner; chưa chốt thì ghi "Sơ bộ".

**Dòng Backtest** đọc `regimeReport().fits` qua `regime-store.ts`: chỉ trong bộ nhớ (mất khi tải lại), chỉ 3 chiến thuật cũ. Chưa đọc Family Lab.

## Family Lab

### Các họ (`families.ts`)

| Key | Họ | Số rule |
| --- | --- | --- |
| `vsa` | VSA: test cung, cạn cung | 8 |
| `wyckoff` | Spring, đảo chiều đáy | 4 |
| `base` | Nền tích lũy, siết biên | 7 |
| `breakout` | Vượt đỉnh, sức mạnh dẫn dắt | 4 |
| `squeeze` | Nén biến động rồi bung | 7 |
| `trend` | Hồi theo xu hướng | 8 |
| `ichimoku` | Ichimoku | 7 |
| `daogam` | Dao Găm D/W/M | 3 |
| `divergence` | Phân kỳ | 7 |
| `meanrev` | Hồi về trung bình | 1 |

Tổng 56. Họ báo mua khi **bất kỳ** rule thành viên báo mua.

### Luồng chạy

```
FamilyLab.tsx: chọn rổ ─ "hiện tại" hoặc "đã lưu từng phiên" (family-history.savedUniverse)
  → families-run.ts: regimeSeries trên TOÀN rổ, chia mã xen kẽ cho tối đa 6 worker (chừa 1 nhân)
  → families-core.runSymbol: mỗi (rule, phiên) tính một lần; mô phỏng theo họ và theo rule; lấy tín hiệu phiên cuối
  → worker gộp: buildReport → familyReport (họ) + rule-detail (rule, mã)
  → family-store.saveRun
```

- Một mã lỗi chỉ vào `failed`. Mã không giao dịch phiên cuối không có tín hiệu "hôm nay".
- "Rổ đã lưu từng phiên" dùng phạm vi của revision quyết định đã lưu (nhận bản ghi sau chốt và trước 9:00 phiên sau), bỏ phiên thiếu rổ, không co theo ngành. Giảm thiên lệch sống sót.

### Lưu (`family-store.ts`)

Khóa `quantlens.family-lab.v1`, cấu trúc `SavedRun {stamp, asOf, report, detail, today, failed}`. `stamp` băm `METHOD = 5`, danh sách họ, Live/Demo, toàn bộ Settings, nến VNINDEX và từng mã. **Lệch bất cứ thứ gì** (kể cả đổi một cấu hình không liên quan) thì không hiện số cũ.

### Thống kê rule và mã (`rule-detail.ts`)

- `stats[key][regime]`: số lệnh, % thắng, R trung bình, R "gần đây" (30% thời gian cuối), 5 mã nhiều lệnh nhất (chọn theo số lệnh, không theo lãi).
- `solid`: ≥ 30 lệnh, R > 0 toàn kỳ và gần đây. **Trong mẫu.**
- `fits`: mã có ≥ 5 lệnh ở trạng thái hiện tại; `score` = R co về trung bình ngành (k = 30); chỉ giữ score > 0.
- `solid` của một `fit` là `solid` **của chiến thuật**, không phải của riêng mã.
- `provenFit` = chiến thuật `solid` + mã ≥ 5 lệnh + R > 0 + score > 0.
- `today-picks.ts`: giữ mã có tín hiệu phiên cuối đúng với chiến thuật trong `fits`; mặc định chỉ `provenFit`.

**Hai tiêu chuẩn khác nhau:** `fits` của `regimeReport` (thẻ mã đang dùng) chỉ tính trên chiến thuật đã **qua walk-forward**; `fits` của Family Lab không đòi walk-forward. Khi làm P0.2, nối thẳng Family Lab vào thẻ là **hạ chuẩn bằng chứng**: phải ghi rõ hoặc lọc thêm theo `report.qualified`.

## Cảnh báo mã đang giữ

`research/holding-warnings.ts`: dưới MA20; yếu hơn VNINDEX ≥ 5% trong 20 phiên; ngoại và tự doanh cùng bán ròng 5 phiên; ngành suy yếu; sắp GDKHQ. Chỉ nhắc rà.

`research/holding-verdict.ts` ra hành động theo mốc người dùng đã lưu: `BÁN` (chạm SL Chandelier), `CHỐT MỘT PHẦN`, `GIỮ`, `CẦN KHAI SL`, `KIỂM TRA DỮ LIỆU`.

### Hiển thị sau khi lọc

Hai bảng so với VNINDEX hiện tối đa 15 mã ban đầu và cho mở hết kết quả. Số bên tiêu đề là tổng số đạt điều kiện. Không bổ sung mã yếu khi thiếu ứng viên. Ma trận ngành xếp theo tên hoặc theo giá trị của thước đo đang chọn, mặc định giảm dần theo 20 phiên. Bấm lại để đảo chiều. Sắp xếp trước khi thu gọn còn 8 ngành để luôn thấy đúng hai đầu bảng, giữ ô thiếu ở cuối.

Thẻ mã tách ngành và kết luận, giữ mốc vô hiệu bên vùng giá. Mở phần xác nhận để đọc đủ từng điều kiện dài. Có thể tìm ứng viên theo mã, ngành hoặc lý do. Thẻ dòng tiền đặt RS, CMF và các mã dẫn dắt cùng ngành cạnh nhau để tránh nhầm nhóm.
