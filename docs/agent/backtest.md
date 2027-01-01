# Backtest, kiểm định, sổ tín hiệu

Báo riêng tập cơ hội kỹ thuật, quyền mua theo chính sách và kết quả khớp. Xem [nhu cầu người dùng](nhu-cau.md) và [đối chiếu cơ hội trong pha giảm](doi-chieu-co-hoi.md).

Liên quan: [tổng quan](tong-quan.md) · [quyết định T+](scanner.md) · [phòng thí nghiệm](phong-thi-nghiem.md)

## Các bộ mô phỏng

Giả định **khác nhau**, đừng so số giữa chúng.

| Bộ | File | Trả lời | Phí |
| --- | --- | --- | --- |
| Theo trạng thái (3 chiến thuật, 10 họ) | `overview/regime-lab.ts` | Chiến thuật nào hợp trạng thái nào | cố định 0,4% |
| "Nên xem trước" | `overview/shortlist-replay.ts` | Danh sách ưu tiên có hơn rổ không | theo Settings |
| Sổ Forward | `signal-events/forward.ts` | Vé đã phát có lãi không | đóng băng theo lúc phát |
| Sổ theo dõi tín hiệu | `journal/` | Cổng chặn đúng hay sai | không tính phí |
| Backtest Lab, Strategy Lab, danh mục | xem [phòng thí nghiệm](phong-thi-nghiem.md) | | theo Settings |

Phí mặc định của app khứ hồi khoảng 0,6%, nên R ở bộ đầu lạc quan hơn.

## Backtest theo trạng thái thị trường

**Ba chiến thuật gốc** (`signal`, cần ≥ 50 nến):

| | Điều kiện tại phiên tín hiệu |
| --- | --- |
| `breakout` | đóng > đỉnh 20 phiên trước, KL > 1,5× trung bình 20 |
| `pullback` | MA20 > MA50, thấp ≤ MA20 × 1,01, đóng > MA20, nến xanh |
| `reversal` | đóng phiên trước < đóng 10 phiên trước đó × 0,88, hôm nay đóng > đỉnh phiên trước |

**Mô phỏng** (`simulateSignals`, dùng chung cả Family Lab):

1. Nhãn trạng thái lấy tại phiên tín hiệu.
2. Vào giá **mở** phiên sau. Bỏ nếu mở ≥ đóng tín hiệu × 1,065 hoặc khóa trần.
3. Rủi ro = 2 × ATR14; SL = vào − 2×ATR.
4. Từ phiên thứ 3 sau khi vào: đóng ≤ SL thì bán **mở cửa phiên sau**. Phiên thứ 10 thì bán mở cửa. Khóa sàn thì hoãn.
5. Không có chốt lời.
6. `net` = (ra / vào × (1 − 0,4%) − 1) × 100; `r` = net / rủi ro %.
7. Không chồng lệnh cùng mã cùng chiến thuật. Lệnh chưa thoát đếm vào `pending`, không tính.

`lockedSide` không truyền sàn, nên dùng biên 7% cho cả HNX, UPCOM.

**Thống kê** (`stat`): số lệnh, % thắng, R trung bình, R gần đây (tín hiệu trong 30% phiên cuối), sụt giảm, khoảng 95%.

- `sessionInterval`: gom lệnh theo **phiên vào** (nhiều mã chịu chung cú sốc), hệ số 2,262; cần ≥ 10 phiên khác nhau.
- `sleeveDrawdown`: mỗi mã một phần vốn bằng nhau, định giá theo đóng cửa từng phiên.

**Walk-forward** (`regime-validation.ts`):
- Bắt đầu sau 60 phiên có nhãn; mỗi đoạn 20 phiên.
- Chọn **một** chiến thuật/họ tốt nhất cho trạng thái đó, chỉ từ lệnh **đã thoát** trước đoạn (≥ 30 lệnh, R > 0).
- Chấm lệnh có tín hiệu trong đoạn.

**Được gợi ý (`qualified`)** khi ở trạng thái hiện tại: ≥ 30 lệnh ngoài mẫu, cận dưới khoảng > 0, R toàn kỳ > 0 và R gần đây > 0. `regimeAdvice`: `marketStance` đang hạn chế thì khuyên đứng ngoài dù có chiến thuật; R < 0,15 ghi "lợi thế mỏng".

**Chưa có:** walk-forward cho từng rule (P1.2); cách thoát riêng theo họ (P1.1).

## "Nên xem trước" (`shortlist-replay.ts`)

- Tối đa 20 đợt không chồng nhau, mỗi đợt giữ 5 phiên. Cắt dữ liệu tại phiên chọn rồi mới lọc thanh khoản và xếp hạng.
- Kết quả một mã = đóng phiên 5 (sau phí bán) / mở phiên 1 (sau phí mua).
- So: rổ chia đều, VNINDEX, "có thưởng Scanner" (dùng revision quyết định sớm nhất, ghi trước 9:00 phiên sau), hạng STRENGTH-1 từ nhật ký Desk.
- Mã không khớp (chấm như nhau cho danh sách và rổ):
  - KL = 0 ở phiên mua: giữ tiền mặt, 0% và không phí. Không loại mã khỏi rổ vì lúc chọn chưa biết trước (tránh nhìn tương lai).
  - KL = 0 ở phiên thứ 5: bán ở giá đóng phiên có khớp đầu tiên sau đó. VNINDEX vẫn đo đúng 5 phiên nên cột so VNINDEX lệch kỳ ở các lượt này.
  - Chưa bán được tới hết dữ liệu, hoặc KL > 0 mà giá mở/đóng không hợp lệ: bỏ cả đợt (`skipped`).
- Chưa mô phỏng: khớp trần/sàn không mua/bán được dù KL > 0. Rổ chỉ gồm mã còn giao dịch ở hai phiên mới nhất (thiên lệch sống sót).

## Sổ Forward (`signal-events/forward.ts`)

**Ghi** tự động (`ForwardBook.tsx`) vào `tplus-forward-tickets-v1`, từ `report.issued` (toàn bộ `ready`, trước giới hạn hiển thị). Chỉ ghi khi **đủ hết**:
- Live, regime khác `UNKNOWN`, phiên của báo cáo là **hôm nay**;
- mã và VNINDEX tải từ 15:00, nến đã chốt;
- giá `ADJUSTED_OHLC`, đơn vị VND (nguồn VPS `UNVERIFIED` **không được ghi**);
- phân tích đúng Settings hiện tại;
- `READY`/`PROBE` có vùng mua, SL, TP thỏa SL < đáy ≤ giá ≤ đỉnh < TP.

`id = phiên/mã`: bản đầu được giữ.

**Chấm** (`settleTicket`) sau 5, 10, 20 phiên:
- Vào giá mở phiên sau; ngoài vùng hoặc khóa trần thì `NO_FILL`.
- Bán sớm nhất sau 3 phiên; chạm SL, TP1 hoặc hết hạn (`SL`, `TP1`, `TIME`).
- Trạng thái: `CLOSED`, `NO_FILL`, `PENDING`, `LOCKED`, `MISSING` (đổi nguồn hoặc giá quá khứ đã bị điều chỉnh).
- `compareScenarios`: `OPEN` (chính), `MANAGED`, `RETEST`, `SPLIT`, `STRESS` (trượt giá gấp đôi).
- `calibration` nhóm theo setup, điểm, trạng thái, cảnh báo VSA; tỷ lệ thắng chỉ hiện khi ≥ 30 lệnh.

## Sổ theo dõi tín hiệu (`journal/`)

- **Không lưu bản riêng.** `observations.ts` suy ra từ revision `tplus-decision-runs-v1`: chỉ Live, ghi cùng ngày và sau mốc chốt.
- Khóa = phiên + mã + kỳ hạn + `policyVersion` + **settingsKey**. Đổi cấu hình rồi quét lại trong ngày sẽ sinh thêm một dòng.
- Nhóm: `buy` (READY/PROBE), `pending` (WAIT), `locked` (còn lại). Bỏ `UNKNOWN` và `DATA`.
- `scoreJournal` sau 3, 5, 10, 15, 20 phiên: biến động giá đóng, so VNINDEX và trung vị rổ cùng ngày (mã ≥ 5 tỷ). **Không phải lãi lỗ lệnh.** Đếm riêng dòng vắt qua 28/12/2026.
- `journal.ts` còn `captureEntries` và hằng `tplus-signal-journal-v1`, UI hiện không gọi.

## Việc liên quan

## Kết quả theo nguồn (`journal/picks.ts`, `SourceBoard.tsx`, P0.1)

- Bảng nằm ở Tổng quan, cạnh Sổ theo dõi. Năm nguồn: Scanner (dòng `buy` của Sổ theo dõi), vé Forward, “Nên xem trước”, Family Lab, rổ dài hạn.
- Không có sổ thứ ba: hai nguồn đầu đọc sổ cũ; ba nguồn sau ghi vào khoá `tplus-signal-journal-v1` (trước đây khai nhưng giao diện không dùng). Id = nguồn|phiên|mã, giữ bản đầu.
- Ghi khi: Live, đúng ngày của phiên, feed tải sau 15:00. “Nên xem trước” và rổ dài hạn do `overview/PickRecorder.tsx` ghi khi mở Tổng quan và đã có quyết định của phiên. Family Lab ghi khi chạy xong trên rổ hiện tại, chỉ mã có rule đạt chuẩn (`provenFit`).
- “Nên xem trước” và Family Lab giữ danh sách của lượt đầu; rổ dài hạn nhận thêm mã vào sau trong ngày (cơ bản về dần).
- Chấm: mua mở phiên sau, tính tới đóng phiên 3/10/20, trừ phí đóng băng lúc ghi (Scanner dùng Settings hiện tại), không SL/TP. VNINDEX mở phiên 1 đến đóng phiên h. KL = 0 phiên mua: cột “Không khớp”, không vào trung bình (khác “Nên xem trước” lịch sử tính 0%). KL = 0 phiên bán: bán phiên có khớp kế tiếp.
- Trạng thái: lưu cả ba định nghĩa, bảng nhóm theo `detectRegime`. Dòng Scanner cũ được tính lại từ VNINDEX tới đúng phiên.
- Sao lưu: nút Xuất/Nhập JSON riêng trong bảng, chỉ gồm ba nguồn mới; gói sao lưu cũ (schema 1) giữ nguyên.
- Giới hạn: không ghi bù; chưa xét trần/sàn; mã không còn trong dữ liệu đang tải hiện ở cột “Thiếu dữ liệu”.

## Phân biệt "lọc thanh khoản" với "thiếu dữ liệu"

`admissionGate` (recommend/engine.ts) giữ cổng `liquidity`/`priceFloor` của Scanner khi mã bị FILTERED chỉ vì các lý do đó; trước đây mọi mã FILTERED đều thành `data` nên phễu và bảng T+ báo nhầm "Thiếu dữ liệu". Trạng thái mua/bán không đổi.

## Cơ bản được trễ 2 phiên

`hold/fresh.mjs`: P/E, P/B cũ hơn phiên giá tối đa 2 phiên (đếm thứ Hai–Sáu) vẫn được dùng. `holdEvidence` định giá trọn tại ngày của P/E, P/B (`ratioDate`), kết quả vẫn gắn `day` là phiên đang xét. Peer phải cùng ngày multiple nên khi ngày lẫn lộn, số peer có thể ít đi. Độ phủ "Cơ bản" cũng theo ngưỡng này nên app không tải lại bản còn trong hạn. Có thể đối chiếu giá gốc từ `rawCloseVnd` đúng ngày trong dữ liệu VNDirect. Không dùng giá điều chỉnh thay giá gốc.

[Hồ sơ theo phiên](ho-so-theo-phien.md) có thể được bổ sung sau phiên. Khi đo hiệu quả phải kiểm tra `observedAt` của bản nghiên cứu và ngày có thể giao dịch sau đó. Rổ LONG của PickRecorder vẫn là rổ thu nhập riêng. Kết quả của rổ đó không đo bộ lọc tích sản trên Tổng quan.
