# Finlens v1.132.0 — Đối chứng, hồ sơ kỳ hạn, cấp vốn và evidence

Tiếp nối quyết định cuối v1.131.0. Không nới ngưỡng mua để chạy theo chỉ tiêu số lệnh. Scanner, Focus, hợp lưu cấu trúc, Recommendation và Desk dùng revision T+ hiện hành; BCTC/cổ tức đến sau tạo revision nghiên cứu riêng, không ghi đè lệnh T+.

## Sau phiên

1. Quét giá như trước. Đọc phễu **Quyết định cuối T+**: phân biệt raw / final, ứng viên / READY / PROBE, lỗi đồng thời và điều kiện tiếp theo. Không dùng điểm xếp hạng làm quyền mua.
2. Khuyến nghị tổng hợp → **Kiểm định chính sách T+**: chạy đối chứng lúc cần, trong worker, có thể dừng. CURRENT giữ cấu hình thật; A tắt hai trục; B chỉ sizing; C chỉ mở ngoại lệ strong-bear leader; D cả hai. Điều kiện leader độc lập tại mức 25%, veto, liquidity, countertrend, giá, R:R vẫn giữ. FREEZE_DIAGNOSTIC chỉ bỏ các blocker freeze rõ ràng, không bỏ veto độc lập. JSON có trạng thái từng mã, số vé, lý do và chuyển trạng thái. Không ghi forward hoặc cấp vé từ mô phỏng.
3. **Hồ sơ đầu tư theo kỳ hạn**: toàn rổ, gồm gom/tích lũy, Hold PTKT, Hold chất lượng/định giá và thu nhập cổ tức. IN_RANGE vẫn chỉ là trạng thái nghiên cứu. Đồng bộ Fundamental và lịch cổ tức để có nhiều dữ liệu hơn; nếu bộ dữ liệu thiếu, không diễn giải UNKNOWN thành điểm thấp. Income vẫn có WATCH khi MA20/Stage 2 không đạt. Chỉ nhãn đạt incomePlan là đủ điều kiện nghiêm ngặt hiện hành (yield từ 4% đến dưới 10% và các ràng buộc khác). Tìm chính xác mã để đọc số trường PIT trước 16:00 ICT của phiên; chưa quan sát hoặc thiếu ngày công bố thì không hồi tố. Xuất JSON để kiểm tra revision.
4. Desk → Công cụ nghiên cứu / bổ sung → **Vốn & rủi ro**: cấp vốn mô phỏng từ snapshot tài khoản do người dùng xác nhận. Không dùng capital mặc định của Scanner làm tiền thật; điền mẫu JSON với số dư, tiền chờ, lô, risk limit, sàn và ngành. Tiền/giá là VNĐ (khác giá chart nghìn VNĐ); số cổ phiếu là số nguyên; hạn mức dùng % (25 nghĩa 25%). Số dư settledCash bao gồm tiền giữ chỗ; khai riêng reservations để tránh dùng lại. NAV bao gồm khoản chờ về nhưng khoản đó không phải cash khả dụng. Gross gồm lô hiện có và notional lệnh chờ. Ưu tiên READY trước PROBE, sau đó mã; làm tròn lô 100, phí/slippage/gap risk, giới hạn tổng/ngành/mã, không co sizing lần hai. Giữ nguyên SL gốc; ngày bán D1 T+3 và confirmedSellable là giới hạn bảo thủ, không đoán khả dụng T+2 intraday. Giá gốc cùng phiên, board xác nhận, settings/source revision khớp; dữ liệu không rõ thì không cấp vốn. Không đặt lệnh thật, không ghi sổ lệnh thực tế.
5. Research/Walk-forward: thống kê E(R) theo setup tại mã, ngành loại mã đó, thị trường loại ngành đó. Trung bình theo cụm ngày, n_eff bảo thủ theo các cửa sổ không chồng lấn; không phải số quan sát độc lập đã chứng minh. Trọng số n_eff/(n_eff+k); k chọn trong train, fallback k=20 khi thưa. Chia expanding theo ngày, purge label bán trễ qua biên, gap 10 phiên, giữ 20% cuối không dùng chọn k. Chỉ báo lỗi dự báo ngoài train; không tự chọn chiến thuật live. Báo cáo legacy nguyên vẹn.

## Reproduce

```sh
npm ci
npm test
npm run build
npm run check:size
npx playwright install --with-deps chromium
npm run test:ui
npm run audit:decision-parity
npm run study:policy -- docs/entry-audit/provider-sample.json 2026-01-13,2026-06-15,2026-10-23
```

Audit parity dùng cùng file provider đã lưu trên hai phiên bản; 72 tổ hợp mã, phiên và alphaExposure, raw/final status, source, raw/final ticket, entry/sl/tp/shares, issued giống nhau. CLI study:policy nhận dữ liệu đã xuất, dùng prefix đến ngày có VNINDEX, không phát lệnh/ghi forward. Manifest giữ hash file, settings, nguồn, thời gian quan sát gốc và ngày thiếu. Prefix là hồi cứu RECONSTRUCTED; không phải PIT lịch sử. Trên mẫu 12 mã × 3 ngày trên, cả sáu chính sách đều không cấp vé; không có bằng chứng rằng bỏ freeze làm tăng số cơ hội khả thi. Mẫu nhỏ, chưa đủ để kết luận.

## Test và giới hạn

- 1.079 unit/integration/regression tests pass; build và initial bundle budget pass (JS gzip 319.720/320.000, CSS 24.224/38.000 bytes).
- Playwright: regex heading cũ `T+` hiểu dấu + là lượng từ. Escape `T\+`, điều hướng thật, mở Scanner audit, kiểm tra revision, số READY/PROBE, Desk và ledger. Môi trường thực thi không có Chromium khả dụng; cần CI cài Chromium để xác nhận 25 UI tests.
- B02 chạy lại engine khi bỏ freeze, không chỉ trừ nhãn; C02 archive lần quan sát thực, 429 có retry giới hạn theo Retry-After; C03 nghiên cứu income độc lập; D02 kiểm room và tiền thực; E02 purge theo knownOn và cùng ngày; E04 parity. Các test A, B01/B03/B04, D01/D03/D04/D05 và E01 hiện hữu vẫn chạy.
- PIT chỉ dần hình thành từ các lần sync; không thể chứng minh dữ liệu trước ngày quan sát. Nguồn cung cấp thiếu publicationDate hoặc có xung đột sẽ bị loại khỏi PIT. Legacy Hold vẫn có giả định ngày công bố và được ghi nhãn riêng. Không có strict backtest BCTC/hold lịch sử từ các snapshot hiện tại.
- Chưa có lịch sử membership PIT và corporate action đầy đủ, lịch giao dịch bất thường hoặc dữ liệu khớp lệnh tick/intraday. Không suy rộng từ mẫu hiện tại ra toàn thị trường.
- Cấp vốn chỉ mô phỏng snapshot xác nhận, chưa liên kết API CTCK hoặc mô phỏng phân bổ nhiều phiên với từng chính sách, chưa đo turnover/NAV/drawdown A–D đầy đủ. Không tự giải ngân.
- Chưa có nghiên cứu MFE TP, tín hiệu ngược, IC theo ngành và actor/hold ablation mở rộng với dữ liệu PIT đáng tin cậy; chưa đánh giá Holm hay benchmark hiệu năng p50/p95 trên 354 mã. Evidence không đủ để tự động đưa ngưỡng mới vào production. Bundle còn ít dư địa, kiểm tra kích thước ở CI.
