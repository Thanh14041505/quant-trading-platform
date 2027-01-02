# Backlog và vấn đề mở

Xác minh lần cuối 02/01/2027 · [Hồi sau bán tháo và 88 quy tắc](hoi-va-88-quy-tac.md). Đã có thử nghiệm hồi, kiểm tra R:R, 88 quy tắc theo kỳ, lọc chiết khấu và sổ nhịp hồi. Tiếp tục kiểm tra giới hạn lỗ và thanh khoản, chờ đủ quan sát mới. Vẫn hoãn mô phỏng danh mục chung.

Xác minh lần cuối 02/01/2027 · [Kỳ thoát và chuyển giữ](ky-thoat-va-chuyen-giu.md). Đã nối kiểm tra chuyển kỳ, chất lượng theo quý, đối chứng pha yếu và chấm quan sát mới. Theo dõi thêm các phiên sau khi đưa vào sử dụng. Chưa đủ bằng chứng thay quyền mua hoặc kỳ bán thật.

Xác minh lần cuối 01/01/2027 · [Điểm vào cuối phiên](diem-vao-cuoi-phien.md). Đã làm hai họ theo đà, xác nhận thêm một phiên, đo xuyên SL trước T+3 và đối chứng giữ dài trên cùng lần mua. Tiếp tục thu mẫu độc lập ở phiên mới, đo độ ổn định theo pha và kiểm tra chi phí thực tế trước khi cân nhắc thay cổng vé. Bỏ mô phỏng danh mục chung theo yêu cầu.

Xác minh lần cuối 01/01/2027 · [Tổng quan → Cơ hội mọi pha](co-hoi-moi-pha.md) đã tách tín hiệu gốc khỏi pha và điểm Focus, có phát lại bốn cách xét vé và mô phỏng tài khoản. Quyền mua thật vẫn theo chính sách Scanner. Đã có [kế hoạch đảo chiều](ke-hoach-dao-chieu.md) với 5 họ, 2 cách khớp và 3 đoạn kiểm tra. Cả hai cách còn âm sau phí. Cần đo rủi ro trước khi hàng về và kiểm chứng trên đợt mới.

## Thứ tự hiện tại · 01/01/2027

Đọc [nhu cầu và tiêu chí nghiệm thu](nhu-cau.md) trước khi chọn việc. Ưu tiên dưới đây thay cho thứ tự cũ P0.2.

1. **P0.** Cùng một tập cơ hội cho phiên thật và backtest trước khi xét pha và điểm tổng. Đo riêng từng ảnh hưởng, kể cả trong Bear mạnh. [Đối chiếu tháng 7](doi-chieu-co-hoi.md) đã xác nhận tắt một cổng còn vướng các điều kiện khác. Chưa đổi quyền mua.
2. **P0.** Kiểm định 88 quy tắc với kỳ giữ dài, cách thoát theo họ, chọn T+ hoặc Hold, so danh mục cùng vốn và tái đầu tư.
3. **P1.** Ngành dẫn sau đảo pha, định giá và tín hiệu, điều kiện giữ, giảm và thoát vị thế.
4. **P2.** Chấm dự báo đã phát bằng sổ có sẵn. Hoãn hiệu quả cá nhân và đồng bộ đa thiết bị. Không ưu tiên mobile, phục dựng rổ ngành và mã hủy niêm yết. Tiếp tục tự tải dữ liệu cơ bản và ngành qua API.

## Đối chiếu cũ để tra cứu

Các trạng thái bên dưới thuộc mốc 27/12. Khi chọn việc hãy đối chiếu thêm [kiểm định desktop](kiem-chung.md), [Radar 88 quy tắc](tin-hieu.md), [kiểm định thích ứng](thich-ung.md) và [kỳ giữ dài](nganh-theo-pha.md).

Trạng thái đối chiếu với code ngày 27/12/2026. "Một phần" nghĩa là đã có nền để tái dùng.

| Mã | Việc | Trạng thái | Đã có | Còn thiếu | Xong khi |
| --- | --- | --- | --- | --- | --- |
| P0.1 | Sổ theo dõi tín hiệu thật | Đã làm, chờ tích dữ liệu | `journal/picks.ts`, xem [backtest](backtest.md) | Phải mở app sau 15:00; chưa xét SL/TP | Có bảng kết quả theo nguồn gợi ý; chạy lại không sửa bản cũ |
| P0.2 | Nối 56 rule vào thẻ mã | Chưa làm | `loadRun()` trong `family-store.ts` | Thẻ vẫn đọc 3 chiến thuật qua `regime-store.ts` (mất khi tải lại trang) | Thẻ và Family Lab cùng số, ghi ngày và số lệnh |
| P1.1 | Cách thoát theo họ | Chưa làm | `exit-engine.ts`, `exit-study.ts` cho Scanner | Family Lab dùng một cách thoát | Có so sánh ngoài mẫu với cách thoát chung |
| P1.2 | Ngoài mẫu cho 56 rule | Một phần | `walkForward`, khoảng tin cậy cho **họ** | Từng rule chưa có; "ổn định" còn trong mẫu | Dấu "ổn định" dựa trên ngoài mẫu |
| P1.3 | Cải tiến "Nên xem trước" | Chưa làm | `shortlist-replay.ts` (so rổ, VNINDEX, thưởng Scanner, hạng Scanner) | Bật tắt từng yếu tố | Biết yếu tố nào giúp |
| P1.4 | Màn hình "Cuối ngày" | Một phần | Tab "Hôm nay làm gì" trong `Overview.tsx` | Chưa đo có vừa một màn hình laptop | Đọc hết trong một màn hình |
| P2.1 | Chỉ cập nhật tín hiệu phiên mới | Chưa làm | Worker chia theo mã | Đổi dữ liệu là chạy lại toàn bộ | Tín hiệu giống chạy toàn bộ |
| P2.2 | "Gần có tín hiệu" | Chưa thấy | `blocker.ts`, các trạng thái chờ | Danh sách mã thiếu một điều kiện (chưa xác minh hết repo) | Nêu rõ còn thiếu gì |
| P2.3 | Kế hoạch lệnh | Một phần | Ticket (vào, SL, TP, số cp), `sizing-hint.ts`, `risk-sizing.ts` | Gom một chỗ | Không gợi ý mua khi cổng đóng |
| P2.4 | Lịch cổ tức và vùng mua | Một phần | `hold/dividends.mjs`, `DividendBoard.jsx`, `IncomeBasket.tsx` | Danh sách 10 mã chất lượng và báo khi về vùng | Ghi rõ nguồn, ngày |
| P2.5 | Kiểm chứng rổ dài hạn | Chưa thấy | `long-basket.ts` | Kỳ 3/6/12 tháng, cổ tức, dữ liệu theo ngày công bố | Có so VNINDEX |

## Vấn đề đã xác nhận bằng cách đọc code

- Backtest 3 chiến thuật chạy trên luồng chính (`RegimeLab.tsx`).
- Phí 0,4% ở RegimeLab/Family Lab khác mặc định khoảng 0,6% của Scanner.
- 3 định nghĩa trạng thái thị trường có thể cho kết luận khác nhau trên cùng màn hình.
- JS tải đầu còn khoảng 4,7 KB trước trần.
- `execution.ts`, `structure-confluence.ts`: chặn "cung áp đảo" bỏ qua nến VSA `DISTRIBUTION`. **Đã kiểm: cố ý** (ME6, `docs/RELEASE-v1.100.md`), giữ nguyên. Hệ quả chưa được kiểm chứng: nến biên rộng hơn (bị gắn `DISTRIBUTION`) chỉ cảnh báo, nến hẹp hơn lại bị chặn; nếu muốn đổi phải đối chứng trước.

- `journal.ts` đếm riêng kết quả vắt qua mốc 28/12/2026 (chuyển sàn).
- Sổ chỉ ghi khi app được mở và quét trong ngày; không quét là mất phiên đó.

- 10 file trong `src/` app không chạy tới ([danh sách](giao-dien.md#code-app-không-chạy-tới)); ứng viên tinh gọn theo pain point của chủ dự án, cần hỏi trước khi xóa.

## Chưa xác minh tại mốc 27/12/2026

- Playwright (`npm run test:ui`) chưa chạy khi viết tài liệu này.
- Nguồn dữ liệu thật (VNDirect, VPS, CafeF, CRQuant) chưa gọi thử.
- Thẻ mã thiếu dữ liệu ngoại/tự doanh: code chỉ hiện số ròng khi đủ toàn bộ phiên, nhưng chưa đối chiếu bằng dữ liệu thật.
- Thời gian chạy Family Lab sau khi chia worker, và con số 0,9 giây của backtest 3 chiến thuật: chưa đo lại.
- Số liệu kiểm chứng "Nên xem trước" 19 đợt và trạng thái thị trường ngày 25–26/12: lấy từ bàn giao, không tái lập được.
