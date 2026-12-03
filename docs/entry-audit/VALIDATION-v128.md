# Kiểm tra1.28.0

## Kiểm tra đã chạy

- Build TypeScript/Vite: đạt. Còn cảnh báo chunk chính>500kB; chưa lazy-load các route trong đợt này.
- `npm test`:294/294 đạt,0 skip ở lượt cuối. Gồm regression cũ và các test mới: BEAR leader opt-in giảm risk, hard veto panic, support variants D/M, ticket economic ordering, unique playbook ID; shared cash, phí/cap/sector/settlement, deferred stop, partial fill, không dùng close/fill tương lai cấp vốn cùng open; replay prefix, source-mix guard, event availability, alert dedupe/expiry/baseline;4 ablation, warmup MA/BB, Wyckoff reference không sinh range giả, ACB fixture, GTGD sort, breadth mẫu số/BO censoring, chuyển trạng thái DATA, import cũ và reconstructed/observed separation; rank reconstruction thật.
- Chẩn đoán simulator giữ nguyên cách khớp; đếm riêng lệnh chờ/khớp, đã có vị thế, thiếu open kế, thiếu tiền/lô/risk/thanh khoản, tiền chưa về và gap/SL không hợp lệ. Các lý do có thể giao nhau. Cache chẩn đoán nâng phiên bản để chạy lại kết quả cũ.
- Smoke local8081: `/`, Chart, PortfolioLab, ranking worker, ActivityBoard, ExperimentPanel trả200; input bars999 trả400 trước gọi nguồn. Không dùng kết quả HTTP này để tuyên bố browser interaction đạt.
- Stress worker Scanner352 mã×3000 nến:352 hoàn tất,0 lỗi,1 message đang xử lý, batch≤4;144.99s, main peak heap225.5MiB, process RSS609.8MiB, worker old-space cap128MiB. **DEMO tổng hợp**, không là352 mã thật hay kết quả đầu tư. Đây đo pipeline Scanner, không đo render, nhiều năm journal hay ranking1200 phân tích.
- Node transport adapter chạy chính browser worker modules, không bản thuật toán giả thay thế. `npm run audit:128` không gọi thêm API, dùng response fixture đã lưu. Kết quả đầy đủ `validation-v128.json`.

## Thí nghiệm trên dữ liệu nguồn thật

Provider sample gồm12 mã được chọn có chủ đích và VNINDEX, phiên tới26/10/2026. Dữ liệu có fetchedAt/source từng mã. QNS timeout được giữ như lỗi, không điền giá. CEO thử2000 nến timeout, retry800 nến thành công. File `provider-sample.json` là phản hồi nguồn đã chuẩn hóa, không phải nến mô phỏng.

So engine gốc1.27 với1.28: `before-after.json`, dùng ZIP1.27 gốc có SHA256, cùng feed và cấu hình CSV (bars2000, minValue1000 triệu, minVol50k, minRR1.3, probeMinRR1, phí/slippage như CSV, bật allowCountertrend). Không phải tái lập cả347 mã từ CSV. Mẫu12 mã vẫn không sinh BUY/PROBE tại thời điểm đối chiếu; đây là sửa logic/lý do/phạm vi quan sát, chưa là bằng chứng tạo nhiều cơ hội có lợi hơn.

Audit worker thực tế:

| Phép thử | Phạm vi | Kết quả mô tả |
|---|---|---|
|Portfolio BASE |12 mã chọn hiện tại,300 phiên, BREAK_RETEST |9 lần bán, return2.3904%, DD−3.6253%, khoảng1.34s |
|Portfolio CONSERVATIVE |Cùng dữ liệu/quy tắc, slippage×2 và bỏ phiên khóa |9 lần bán, return2.1718%, DD−3.7137%, khoảng1.51s |
|Replay |12 mã, một ngày quá khứ |Worker khoảng3.73s, chart chỉ dùng prefix |
|Rank hồi cứu |12 mã;3 ngày22/07,29/07,05/08/2026, kỳ10 phiên |11 mã qua lọc/cohort; khoảng9.95s;3 checkpoint |
|ACB23/10 |Nguồn VNDirect đã lưu |40,992,200cp /6,885,120cp TB20 trước =5.9537379×; giá+3.9024% |
|CEO800 nến |SHORT/MEDIUM/LARGE |Không strict trading range; cả3 có display-only swing envelope, không tạo Spring/SOS giả |

Các số return trên là mô phỏng hồi cứu với mẫu nhỏ/current universe và giả định khớp, không là hiệu suất tương lai hoặc kết quả tài khoản của bạn. Chưa có queue/official daily price limits đầy đủ, intraday settlement, historical sector/universe, cổ tức tách khỏi adjusted prices. Nhãn ngành/sàn để trống trong phép thử được ghi rõ; không suy đoán board. Equity gồm unrealized; win rate nếu xem là theo các lần bán, có partial sales.

Rank sample: top group vượt bottom chỉ1/3 cohort. Trung bình return net top3.8129%, bottom3.9297%; các nhóm giữa không đơn điệu.3 cohort chồng kỳ và cùng mã quá ít để kết luận, nhưng đủ để không coi điểm checklist là xác suất. Không chỉnh lại trọng số Scanner theo mẫu này.

Ablation ACB development, MA_FAST/D: BASE31 lệnh, CMF23, RS23, CMF_RS14. Kết quả development tốt hơn ở một biến thể không đủ chứng minh chất lượng: số mẫu giảm và cần holdout. Trong script, BASE được xác định trước làm final variant; không chọn CMF_RS sau khi thấy development. UI chỉ trả development của4 biến thể và khóa một biến thể trước khi mở kết quả holdout. Nếu đoạn holdout đã được xem/dùng trước ở nơi khác, không còn là chưa sử dụng; lock localStorage không chứng minh điều ngược lại.

## Những giới hạn còn lại

- Chưa có browser visual/interaction QA trên Chrome thật vì môi trường không có executable Chromium. Build/SSR/HTTP/Node-worker tests không chứng minh toàn bộ DOM/IndexedDB/nhấn nút hoạt động. Cần đối chiếu layout, hover MA/BB, chọn quy mô/fit vùng, sort GTGD, start/cancel/cache/lock và import/export trên máy người dùng.
- Nguồn D1 chưa xác minh độ trễ tick realtime. Chỉ polling20 mã5 phút, nến chưa chốt được phân biệt.
- Chưa chứng minh lợi thế của leader exception,4 biến thể, score hay chiến thuật theo regime trên holdout chưa từng được dùng để lựa chọn. Cần tích lũy nhật ký tiến tới; không tự nới stop/giảm gate để làm đẹp số BUY.
- Rank reconstruction giới hạn20 mã×60 ngày/lượt; defaultstep5, bước1 chạy từng phiên. Nặng hơn scan một thời điểm; cần worker/cancel/checkpoint. Chưa benchmark tối đa1200 phân tích trên máy Windows người dùng.
- Calendar có nguồn do người dùng nhập; feed sự kiện tự động chưa được kiểm chứng. Không khẳng định lịch đầy đủ.
- Không có investor identity từ OHLCV, không đồng nhất khối ngoại/tự doanh với toàn bộ tổ chức; không bổ sung tỷ trọng tổ chức/cá nhân giả.
- Không xây Trung tâm chất lượng dữ liệu. Các module vẫn giữ source/timestamp, kiểm tra đầu vào và lỗi từng mã cần thiết để tránh kết luận sai.
