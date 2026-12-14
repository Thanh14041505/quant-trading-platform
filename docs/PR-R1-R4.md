# T+ Lab v1.100.0 · Thống nhất tín hiệu T+, tách train/test và kiểm chứng ticket

**Nhánh đích** `main` · **Nhánh đề nghị** `feat/quant-reliability` · **Commit gốc** `60ec48eb6c8c1e5a066ec8a8791382a4a3f436d0`

## Mục tiêu

Thực hiện R1–R4 của kế hoạch nâng cấp. Dùng một kết luận T+ cho cùng mã và cùng lượt quét. Chỉ dùng tập huấn luyện để chọn chiến thuật, cố định thông tin khi phát tín hiệu và đánh giá lệnh theo điều kiện giao dịch có thể quan sát được. Giữ R5 ở mức đề xuất.

## Thay đổi cần review

| Nhóm tệp | Nội dung |
|---|---|
| `src/backtest*.ts`, `src/bulk-backtest*`, `src/Backtest*.tsx`, `src/BulkBacktest.tsx`, `src/strategy-lab/` | Xếp hạng theo train, số cấu hình đã thử, bộ lọc thanh khoản cuối train, sàn giao dịch và phiên bản cache |
| `src/quant/`, `src/portfolio/`, `src/execution.ts`, `src/trading-costs.ts` | Dùng chung chi phí, bước giá, nến khóa và thứ tự chạm rào. Tách checklist khỏi bối cảnh. Bỏ neo theo volume profile và hạ veto VSA |
| `src/model.ts`, `src/strength.ts`, `src/liquidity.ts`, `src/scanner-sort.ts`, `src/focus.ts`, `src/recommend/` | GTGD20 và nguồn, trạng thái thực thi, trọng số T+, Hold và Gom, bảng tiêu chí, bốn nhãn loại thông tin |
| `src/App.tsx`, `src/Chart.tsx`, `src/FocusPanel.tsx`, `src/workspace/`, `src/ui-semantics.ts`, `src/overview/`, `src/market-map/` | Phản ánh cùng ticket và lý do, biểu đồ vùng khối lượng, độ rộng, biến động và độ phủ ngành |
| `src/desk/`, `src/signal-events/`, `src/validation/` | Thêm bản ghi bất biến theo phiên vào IndexedDB, theo dõi 5/10/20 phiên và báo cáo ba rào cản theo phân đoạn |
| `server/finfo.mjs`, `src/hold/`, `src/cycle/sector.mjs` | Giữ ngày công bố khi nguồn có dữ liệu, chặn kỳ chưa đến hạn, R:R Hold sau phí |
| `tests/`, `e2e/overview.spec.ts`, `scripts/replay-reliability.ts` | Hồi quy, mô phỏng ngẫu nhiên, kết quả ở hai kích thước màn hình, cạnh tranh ghi dữ liệu giữa hai tab và replay nguồn thật |
| `README.md`, `docs/RELEASE-v1.100.md`, `package*.json` | Cách dùng, thay đổi từng đợt, changelog và phiên bản. Không thêm phụ thuộc runtime |

Thay đổi 102 tệp, gồm 78 tệp trong `src/`, 16 tệp trong `tests/` và 8 tệp về kiểm thử giao diện, máy chủ, replay, cấu hình và tài liệu.

## Đối chiếu trước và sau

- Tại NAB ngày 22/10/2026, cùng dữ liệu `docs/entry-audit/provider-sample.json`, bản gốc ghi BEAR và COUNTERTREND_OFF. Vùng đệm tại 30 điểm giữ STRONG_BEAR nên bản mới trả BLOCKED cho cả hai đường. Biến thể Scanner chuyển từ Kijun ngày sang Tenkan tuần, phần nghiên cứu vẫn đọc Kijun tháng. Test `method-fit` kiểm tra riêng hai mục này.
- Trên fixture mô phỏng ba phiên sàn liên tiếp, mua 20.000 đồng, SL 18.800 đồng, giá bán khả thi đầu tiên 16.000 đồng, lỗ 20% trước phí. Backtest và chấm ticket khớp đúng cùng giá và ngày. Nến trần bị khóa khi mua không tạo lệnh.
- Trên dữ liệu Finfo mẫu, kỳ 30/09/2026 chưa có ngày công bố được giữ ngoài phép tính tại 25/10/2026 và được xét từ 29/11/2026 theo giả định 60 ngày.
- Trên 96 seed bước ngẫu nhiên trung bình bằng 0, mỗi seed chọn một trong sáu cấu hình theo train. 11.520 lệnh test có lợi suất ròng trung bình −0,6473% mỗi lệnh. Kiểm tra bao gồm phí, thuế, trượt giá và bước giá. Đây là kiểm tra sai lệch chọn mẫu trên dữ liệu tổng hợp.

## Kiểm chứng

- Commit gốc chạy thành công `npm test` với 928/928 test và `npm run build`.
- Nhánh đề nghị chạy `npm test` với 945/945 test, không bỏ qua test nào. `npm run build` và `npm run check:size` đạt. `npm run test:ui` đạt 24/24 ca Chromium trên desktop và mobile, gồm kiểm tra hai tab ghi trùng và nhãn trên thẻ.
- Gói khởi động sau gzip gồm 311.945 byte JavaScript và 22.097 byte CSS, trong ngân sách 320.000 và 38.000 byte. `npm run package:release` đã tạo gói và kiểm tra SHA-256 thành công.
- Kiểm tra nguồn trực tiếp ngày 14/12/2026 đọc 1.000 nến mỗi mã FPT, HPG và VNINDEX, cache FPT hoạt động. Lượt replay trước 16 giờ dùng 999 nến đã đóng của từng chuỗi, loại nến 14/12 còn tạm tính. Độ dài lịch sử mỗi lần phân tích là 400 nến. Khoảng kiểm định 100 phiên từ 21/07 đến 11/12/2026, xác thực từ 16/10 và kiểm tra cuối từ 13/11. Có 202 quan sát sự kiện theo kỳ hạn, 128 trường hợp bị loại, 0 ticket T+ READY/PROBE. Quan sát sự kiện không tương đương số lệnh.
- Sau 16 giờ, chạy lại với 1.000 nến đã chốt, cùng hai mã và cùng tham số. Cửa sổ 100 phiên dịch tới 22/07–14/12/2026, xác thực từ 19/10 và kiểm tra cuối từ 16/11. Kết quả có 201 quan sát sự kiện theo kỳ hạn, 134 trường hợp bị loại, 0 ticket READY/PROBE. Hai cửa sổ chồng lấn, không cộng số quan sát.
- Ca hồi quy khối lượng 0 giữ lệnh bảo vệ khi xuyên SL, hoãn khớp đến phiên bán được và bỏ qua TP1 chưa giao dịch. Với mô phỏng tài khoản, trần khối lượng tham gia có thể làm lệnh chờ thêm một phiên.

| Cảnh báo khi phát | Ticket đã phát trong replay | Đóng kỳ 5 / 10 / 20 phiên | Tỷ lệ có lãi |
|---|---:|---:|---|
| Có phân phối VSA | 0 | 0 / 0 / 0 | Chưa đủ dữ liệu |
| Không có phân phối VSA | 0 | 0 / 0 / 0 | Chưa đủ dữ liệu |

Chưa có cơ sở để kết luận hiệu quả giao dịch hoặc tác động của veto VSA. Không hiệu chỉnh trọng số theo hai mã này. Sổ forward trong trình duyệt bắt đầu trống và chỉ nhận tín hiệu thật đủ điều kiện.

## Rủi ro và triển khai

- Thứ hạng, điểm và quyết định giao dịch có thể đổi, đặc biệt quanh biên regime, ngưỡng R:R và vùng thanh khoản. So sánh các bản với cùng dữ liệu, cài đặt và ngày chia mẫu.
- Giá tham chiếu là xấp xỉ từ phiên trước, mặc định sàn HOSE nếu thiếu. OHLCV không tái dựng hàng chờ hoặc giao dịch nội phiên. Sai lệch do mã hủy niêm yết và điều chỉnh giá còn tồn tại.
- Độ trễ báo cáo 60 ngày và ngưỡng Hold 47/100 là lựa chọn triển khai cần rà soát. Chưa có lịch sử từng phiên bản BCTC để kiểm định Hold cơ bản.
- Không cần migration máy chủ. Sổ forward lưu tại trình duyệt, riêng với nhật ký hiện có. Có thể quay lại phiên bản cũ mà không xóa bản ghi mới. Không nhập bản ghi replay vào sổ thật.

Xem [công thức, cách dùng và lệnh chạy lại](RELEASE-v1.100.md).
