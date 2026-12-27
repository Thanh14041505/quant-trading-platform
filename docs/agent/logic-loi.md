# Logic lõi

## Cổng mua Scanner

`src/execution.ts` (`buildPlaybooks`, `decide`, `selectPlaybook`), dữ liệu vào từ `src/model.ts`.

- Trạng thái: `BUY_NOW`, `PROBE`, `WAIT_PRICE`, `WAIT_BREAKOUT`, `WAIT_CONFIRMATION`, `WAIT_SETUP`, `LOW_RR`, `LOW_REWARD`, `EXTENDED`, `BLOCKED`, `NO_PLAN`, `COUNTERTREND_OFF`.
- Chặn dữ liệu trước: lịch sử giá, giá tối thiểu, thanh khoản 20 phiên (`scanGates`).
- Sau đó xét: veto, đuổi giá, có ticket hợp lệ, thủng SL, đã tới TP1, đủ xác nhận, vùng giá, cản, R:R ròng, đủ một lô 100 cp.
- Mặc định đáng nhớ: `minRR` 1,3; `risk` 1%; vốn 100 triệu; `allowEarlyProbe` bật; `allowCountertrend` tắt.
- Cuối cùng Focus, cấu trúc và tỷ trọng mới ra `finalStatus` (`READY`, `PROBE`, `WAIT`, `UNKNOWN`...) trong `decision/`.

## Trạng thái thị trường

Có **3 định nghĩa khác nhau**, đừng nhầm:

| Hàm | Kết quả | Ai dùng |
| --- | --- | --- |
| `quant/regime.ts` `detectRegime` | `STRONG_BULL`, `BULL`, `SIDEWAYS`, `BEAR`, `STRONG_BEAR`, `UNKNOWN`; chấm điểm theo MA20/50/200, độ dốc, CMF20 | Scanner, Khuyến nghị, Bàn giao dịch |
| `overview/horizons.ts` `marketStance` | "Mở mua có chọn lọc", "Thăm dò tỷ trọng nhỏ", "Hạn chế mua mới", "Chưa đủ dữ liệu"; theo xu hướng và độ rộng MA50 | Toàn cảnh, lời khuyên ở RegimeLab và Family Lab |
| `overview/regime-lab.ts` `regimeSeries` | 5 nhãn có `NEUTRAL`; theo MA50/200 và độ rộng rổ; nhãn mới phải giữ 3 phiên | Backtest 3 chiến thuật, Family Lab, shortlist-replay |

Hệ quả: `marketStance` báo "Hạn chế mua mới" **không** khóa Scanner. Scanner chỉ dừng mở mua khi `detectRegime` là `STRONG_BEAR` (ngoại lệ: mã dẫn dắt yếu tố riêng, khi bật `allowCountertrend` hoặc cấu hình thử nghiệm); ở `BEAR` thì siết các kế hoạch thuận xu hướng.

## Họ chiến thuật (Family Lab)

- `overview/families.ts`: 56 rule khung ngày, gom 10 họ: VSA (8), Wyckoff (4), Nền (7), Vượt đỉnh (4), Nén biến động (7), Hồi theo xu hướng (8), Ichimoku (7), Dao Găm (3), Phân kỳ (7), Hồi về trung bình (1).
- Họ có tín hiệu khi bất kỳ rule thành viên nào báo mua; không chồng lệnh trong họ.
- "Ổn định" (`rule-detail.ts`): đủ 30 lệnh, R dương cả toàn kỳ lẫn 30% thời gian cuối. Đây **chưa phải** ngoài mẫu.
- Kiểm định ngoài mẫu (`regime-validation.ts`) chỉ áp dụng cho **họ**: chọn sau 60 phiên, xét lại mỗi 20 phiên, khoảng 95% cần ít nhất 10 phiên vào.
- Lượt đã lưu bị bỏ khi đổi nến, rổ, ngành, cấu hình, chế độ hoặc `METHOD` (`family-store.ts`). Đổi cách mô phỏng thì tăng `METHOD`.

## Giả định backtest theo trạng thái (`regime-lab.ts`)

Dùng chung cho 3 chiến thuật (breakout, pullback, reversal) và Family Lab:

- Vào giá mở phiên sau tín hiệu; bỏ nếu mở sát trần (từ +6,5%) hoặc khóa trần.
- Cắt lỗ 2×ATR14 (xét theo giá đóng), bán ở mở cửa phiên sau.
- Bán sớm nhất sau 3 phiên (T+2.5 làm tròn); thoát dự kiến sau 10 phiên; hoãn khi khóa sàn.
- Phí khứ hồi cố định **0,4%**.
- Gọi `lockedSide` không truyền sàn, nên dùng biên 7% cho mọi mã.

## Phí và giá khớp

- `trading-costs.ts`: mặc định mua 0,15%, bán 0,15%, thuế 0,1%, trượt giá 0,1% mỗi chiều, tức khứ hồi **khoảng 0,6%**. Scanner và shortlist-replay dùng theo cấu hình.
- Vì vậy R của RegimeLab và Family Lab (0,4%) lạc quan hơn một chút so với phí đang cài.
- `quant/fills.ts`: bước giá, trần sàn theo sàn. `risk-sizing.ts`: số cổ phiếu, làm tròn lô 100.

## Chuyển sàn HNX sang HOSE

`quant/hnx-transfer.ts` ghi danh sách mã chuyển sàn theo QĐ 122/QĐ-SGDVN, hiệu lực từ **28/12/2026** (đổi biên độ, bước giá). `entry-pricing.ts`, `portfolio/engine.ts` đọc qua đó. Chưa xác minh danh sách với văn bản gốc.

## Toàn cảnh và "Nên xem trước"

- `horizonView`: khung 1/5/20/60 phiên; mã dẫn dắt = tăng, mạnh hơn VNINDEX, GTGD không giảm so nền.
- `connectDots`: số khung 5/20/60 đạt + 1 nếu ngành dẫn dắt + 2 nếu Scanner cho hành động; lấy 10 mã đầu.
- `shortlist-replay.ts`: tối đa 20 đợt, giữ 5 phiên, cắt dữ liệu trước khi chọn để không nhìn trước.
