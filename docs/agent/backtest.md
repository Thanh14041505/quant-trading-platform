# Backtest, kiểm định, sổ tín hiệu, mô phỏng danh mục

Liên quan: [tổng quan](tong-quan.md) · [quyết định T+](scanner.md)

Repo có nhiều bộ mô phỏng với giả định **khác nhau**. Đừng so số giữa chúng mà không kiểm giả định.

| Bộ | File chính | Câu hỏi nó trả lời |
| --- | --- | --- |
| Backtest Lab | `backtest.ts`, `lab/`, `BacktestLab.tsx`, `BulkBacktest.tsx` | Một mã / nhiều mã với họ chỉ báo, khung D/W/M |
| Strategy Lab | `strategy-lab/` | Rule SMART cụ thể, walk-forward |
| Theo trạng thái | `overview/regime-lab.ts`, `regime-validation.ts` | 3 chiến thuật và 10 họ theo 5 trạng thái |
| "Nên xem trước" | `overview/shortlist-replay.ts` | Danh sách ưu tiên có hơn rổ, VNINDEX không |
| Kiểm định setup | `validation/`, `scripts/study-*` | Bằng chứng theo setup, thống kê |
| Danh mục | `portfolio/` | Một tài khoản tiền, nhiều lệnh, T+ |
| Chính sách T+ | `decision/policy*.ts` | Nếu đổi luật thì khác gì |
| Lọc T+ nhanh | `recommend/fast-replay.ts` | D tín hiệu, D+1 khớp, D+3 bán |
| Replay | `replay/` | Xem lại từng phiên, ghim kế hoạch |

## Backtest Lab (`backtest.ts`)

Mô phỏng ngày; tín hiệu khung W/M ánh xạ về phiên nó khả dụng, khớp mở cửa phiên sau. Mặc định UI (`backtestLabDefaults`): thoát `ADAPTIVE`, giữ tối thiểu 5 nến, rủi ro 1%, tỷ trọng 20%, SL 4%. Kế hoạch thoát chi tiết ở `exit-engine.ts` (`EXIT-1`): chỉ dùng nến đã đóng, đổi SL hiệu lực từ phiên sau. So cách thoát: `exit-study.ts` (cùng điểm vào, không chọn người thắng).

## Backtest theo trạng thái thị trường

Ba chiến thuật gốc:
- `breakout`: đóng > đỉnh 20 phiên, KL > 1,5× trung bình.
- `pullback`: MA20 > MA50, thấp chạm MA20 (≤ 1%), đóng trên MA20, nến xanh.
- `reversal`: đóng phiên trước giảm > 12% so 10 phiên trước đó, hôm nay đóng trên đỉnh phiên trước.

Giả định chung (cả Family Lab):
- Vào mở cửa phiên sau; bỏ nếu mở ≥ +6,5% hoặc khóa trần.
- SL = vào − 2×ATR14, xét giá đóng, bán mở cửa phiên sau.
- Bán sớm nhất sau 3 phiên; hết 10 phiên thì thoát; khóa sàn thì hoãn.
- Phí khứ hồi cố định `COST = 0,4%`.
- `R = lãi ròng / rủi ro ban đầu`. Lệnh cùng mã, cùng chiến thuật không chồng.
- `lockedSide` không truyền sàn nên dùng biên 7% cho mọi mã.

Kiểm định (`regime-validation.ts`):
- `walkForward`: bắt đầu sau 60 phiên, mỗi 20 phiên chọn **một** chiến thuật tốt nhất từ lệnh đã thoát (≥ 30 lệnh, R > 0), chấm trên đoạn sau.
- `sessionInterval`: khoảng 95% gom theo phiên vào (nhiều mã chịu chung cú sốc); cần ≥ 10 phiên.
- `sleeveDrawdown`: mỗi mã một phần vốn bằng nhau.
- Chiến thuật được gợi ý khi: ≥ 30 lệnh ngoài mẫu, cận dưới khoảng > 0, R toàn kỳ và 30% cuối > 0. R < 0,15 ghi "lợi thế mỏng".

## Sổ tín hiệu thật (đã có hai)

| | Sổ Forward | Sổ theo dõi tín hiệu |
| --- | --- | --- |
| File | `signal-events/forward.ts`, `ForwardBook.tsx` | `journal/journal.ts`, `observations.ts`, `JournalPanel.tsx` |
| Lưu gì | Vé `READY`/`PROBE` đã phát: vùng vào, SL, TP, phí, trạng thái thị trường, nguồn | Cả mã mua, chờ, bị khóa |
| Khi nào ghi | Tự động khi Khuyến nghị có báo cáo Live, đúng ngày hôm nay, sau 16:00, giá điều chỉnh | Suy ra từ các revision `tplus-decision-runs-v1` |
| Chấm | Mô phỏng khớp lệnh (không khớp, SL, TP, phí, R) sau 5/10/20 phiên | Biến động giá đóng so VNINDEX và trung vị rổ sau 3/5/10/15/20 phiên |
| Lưu ở | `tplus-forward-tickets-v1` | Không ghi bản riêng |

Cả hai giữ quan sát đầu tiên theo mã + phiên. Cả hai chỉ có nguồn từ quyết định T+; chưa theo dõi "Nên xem trước", Family Lab, rổ dài hạn.

Liên quan: `signal-events/rank-study.ts` (đối chiếu thứ hạng), `filter-study.ts`, `exit-horizons.ts`, `validation/strategy-evidence.ts`.

## "Nên xem trước" (`shortlist-replay.ts`)

Tối đa 20 đợt, giữ 5 phiên. Cắt dữ liệu tại phiên chọn để không nhìn trước; dùng quyết định đã lưu sớm nhất của phiên đó làm điểm thưởng. So với rổ chia đều, VNINDEX, và hạng Scanner. Một mã không có giá khớp thì **bỏ cả đợt** (xem backlog).

## Mô phỏng danh mục và T+

- `portfolio/settlement.ts`: phiên mua = 0, phiên bán đầu tiên = **T+3** (quy ước nến ngày, không suy quyền bán chiều T+2).
- `portfolio/engine.ts`: một tài khoản tiền, thứ tự biết trước từ phiên trước, không ký quỹ, ngân sách đóng băng trước khi biết khớp.
- `portfolio/allocation.ts`: phân bổ vốn cho một decisionRun; cần giá thô đã quan sát.
- `portfolio/lot-ledger.ts`: đối soát lô, không ghi đè sổ.
