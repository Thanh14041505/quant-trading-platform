# QuantLens: tài liệu cho AI agent

> Xác minh lần cuối: 02/01/2027 ([hồi sau bán tháo và kỳ thoát 88 quy tắc](docs/agent/hoi-va-88-quy-tac.md)). Trước đó 02/01/2027 ([kỳ thoát và chuyển giữ](docs/agent/ky-thoat-va-chuyen-giu.md)). Trước đó 01/01/2027 ([điểm vào T+ và tích sản](docs/agent/diem-vao-cuoi-phien.md)). Trước đó 01/01/2027 ([kế hoạch đảo chiều trong mọi pha](docs/agent/ke-hoach-dao-chieu.md)). Trước đó 01/01/2027 ([cơ hội mọi pha và 4 cách xét vé](docs/agent/co-hoi-moi-pha.md)). Trước đó 01/01/2027 ([nhu cầu người dùng và đối chiếu cơ hội trong pha giảm](docs/agent/nhu-cau.md)). Trước đó 01/01/2027 ([kỳ giữ dài, đổi pha và đối chiếu vé](docs/agent/nganh-theo-pha.md)). Trước đó 31/12/2026 ([khung desktop, đi nhanh, tóm tắt phiên và bảng gọn](docs/agent/giao-dien.md)). Trước đó 31/12/2026 ([ngành và mã theo pha, tham chiếu định giá trễ](docs/agent/nganh-theo-pha.md)). Trước đó 31/12/2026 ([kiểm định Top 5, cách bán theo họ và tích sản](docs/agent/thich-ung.md)). Trước đó 31/12/2026 ([ưu tiên tín hiệu, ma trận cả rổ và kiểm tra theo cụm](docs/agent/tin-hieu.md)). Trước đó 31/12/2026 ([tự tải cơ bản và định giá](docs/agent/tu-dong-co-ban.md)). Trước đó 31/12/2026 ([tín hiệu 88 quy tắc theo mã, ngành và thị trường](docs/agent/tin-hieu.md)). Trước đó 30/12/2026 (sửa import Coach trên Windows, [lịch chạy nền, cảnh báo, chuyển máy](docs/agent/roadmap-desktop.md)). Trước đó 30/12/2026 ([hồ sơ và hiệu quả thực hiện](docs/agent/roadmap-desktop.md)). Trước đó 30/12/2026 ([luận điểm, định giá và phân bổ](docs/agent/roadmap-desktop.md)). Trước đó 30/12/2026 ([đối chứng T+](docs/agent/roadmap-desktop.md)). Trước đó 30/12/2026 ([kho phiên và kiểm định](docs/agent/roadmap-desktop.md)). Trước đó 30/12/2026 ([đối chứng chọn trước, ưu tiên và nhật ký cá nhân, tích sản và giải ngân, ma trận 80 chiến thuật, độ phủ, rổ đối chứng](docs/agent/kiem-chung.md)). Trước đó 30/12/2026 (hồ sơ T+ và tích sản theo phiên, lịch quyền và ngày định giá). Trước đó 30/12/2026 (cơ bản được trễ tối đa 2 phiên). Trước đó 30/12/2026 (mã lọc vì thanh khoản/giá không còn bị tính là thiếu dữ liệu). Trước đó 29/12/2026 (mốc D1 15:00, chuyển sàn theo QĐ 122, cách chấm mã không khớp của “Nên xem trước”; kết quả theo nguồn P0.1). Trước đó 28/12/2026, đối chiếu giao diện 7 workspace desktop trên nền `bd9247b`. Đã đối chiếu thêm cấu hình rổ 24/358 mã và rổ Backtest 204 mã khi bổ sung L14, THD, HTN và VCP.

Đọc hết file này và [nhu cầu người dùng](docs/agent/nhu-cau.md) để hiểu mục tiêu, các vướng mắc và phần đã hoãn. Sau đó chỉ mở tài liệu liên quan đến việc đang làm.

## 0. Luật bắt buộc

1. Đọc file này trước mọi việc.
2. Đổi hành vi, kiến trúc, lệnh, cấu hình hoặc backlog thì sửa tài liệu **trong cùng PR**, cập nhật dòng "Xác minh lần cuối".
3. Code và tài liệu khác nhau: **tin code**, sửa tài liệu.
4. Trao đổi, comment, README, tài liệu viết **tiếng Việt**; giải thích **vì sao** làm vậy.
5. Một tính năng lớn: nhiều commit được, nhưng **một PR riêng**. Theo `.github/pull_request_template.md`.
6. Trước khi viết mới, tìm code tái dùng trong [bản đồ file](docs/agent/ban-do-file.md). Repo có nhiều thứ đã làm một phần.
7. Không tự đổi luật mua/bán, mặc định cấu hình hay cờ `alpha*` nếu chủ dự án chưa duyệt kèm đối chứng.

## 1. Dự án

QuantLens là app web để Thanh (developer, chủ dự án) tự nghiên cứu cổ phiếu Việt Nam (HOSE, UPCOM và lịch sử HNX): tìm cơ hội **cân nhắc** mua đánh T+ (T+2.5), hoặc giữ trung và dài hạn, ăn cổ tức. App không đặt lệnh, không kết nối công ty chứng khoán, không có backend lưu dữ liệu người dùng.

**Kết quả mong muốn:** cuối ngày quét một lần, app trả lời được:

1. Thị trường ra sao ở ngắn, trung, dài hạn; có nên mở mua không.
2. Dòng tiền ở đâu; ngành và mã nào dẫn dắt ở phiên này, 5, 20, 60 phiên.
3. Mã nào đáng theo dõi mua, theo mục tiêu nào, vì sao, điểm vào và điểm sai.
4. Trạng thái thị trường hiện tại hợp chiến thuật nào, mã nào.
5. Mã đang giữ cần làm gì.

**Nhu cầu cốt lõi.** Sau một lần quét, người dùng muốn biết mã nào đáng xem, tín hiệu nào vừa báo, hợp ngành và pha nào, vào và thoát ra sao, còn thiếu gì. Hỗ trợ cả T+ và tích sản. Ưu tiên mới nhất là tìm cơ hội kể cả trong Bear mạnh, tách điểm tổng và cổng chung khỏi phép tìm tín hiệu và backtest gốc. Cần giải thích được chênh lệch giữa cơ hội, vé Scanner và kết quả khớp. Xem [toàn bộ vướng mắc, màn hình, việc còn thiếu và tiêu chí nghiệm thu](docs/agent/nhu-cau.md).

## 2. Mô hình trong đầu

```
Nguồn giá → /api/market → feeds (App giữ) → worker analyze() mỗi mã → Analysis
                                                 │
          VNINDEX → detectRegime ──────────────► prepareSignals (admission + Focus + cấu trúc)
                                                 │  = quyết định cuối: READY / PROBE / WAIT / BLOCKED
                         ┌───────────────────────┼─────────────────────────┐
                   decisionRun               useReport → RecommendReport    Bàn giao dịch
                (sổ revision, Scanner)     (Khuyến nghị, rổ, Forward book)
                         └──────────────► Tổng quan (kết luận cuối ngày)
```

Ba "đường" độc lập, đừng trộn:

| Đường | Vai trò | Được cấp quyền mua? |
| --- | --- | --- |
| Quyết định T+ (`model` → `execution` → `focus` → `recommend/engine`) | Nguồn duy nhất của "Có thể mua / Thăm dò" | Có |
| Nghiên cứu (Family Lab, RegimeLab, Strategy Lab, Backtest, "Nên xem trước", thẻ mã) | Bằng chứng tham khảo | **Không** |
| Cơ bản và cổ tức (`hold/`, `recommend/fundamentals`) | Nhóm Hold và thu nhập | Không đổi cổng T+ |

## 3. Vì sao hay "không có mã mua" (hiểu trước khi sửa)

Với cấu hình mặc định, khi VNINDEX được chấm `BEAR` hoặc `STRONG_BEAR` thì **không có mã nào ra READY/PROBE**. Đây là hành vi hiện tại của đường cấp vé. Người dùng muốn thay đổi cách tìm và đánh giá cơ hội. Không dừng phân tích cổ phiếu khi gặp pha yếu. Xem [đối chiếu tháng 7](docs/agent/doi-chieu-co-hoi.md).

- Focus không cấp READY khi thị trường yếu; thăm dò sớm tại hỗ trợ bị tắt ở BEAR; thăm dò ngược xu hướng cần `allowCountertrend` (mặc định tắt).
- Đường cấu trúc (mẫu hình) cũng bị gắn cổng `policy` ở BEAR.

Ngoài ra một mã phải qua nhiều tầng: ≥250 nến, GTGD20 ≥ 0,5 tỷ (quét), ≥ 3 tỷ (vào Khuyến nghị), ≥ 5 tỷ (ưu tiên mua), Focus ≥ 60 điểm, có setup, giá trong vùng, R:R sau phí, đủ 1 lô. Chi tiết: [quyết định T+](docs/agent/scanner.md).

## 4. Chạy nhanh

Node ≥ 22.9 (CI dùng 24). React 19, TypeScript, Vite 7. Không có ESLint/Prettier trong script.

```sh
npm ci
npm run dev -- --port 8081     # API + Vite
npm test                       # khoảng 3 phút
npm run build                  # tsc --noEmit && vite build
npm run check:size             # trần gzip tải đầu
npm run audit:decision-parity -- --verify
```

Lần đo ngày 27/12/2026: 1207/1207 test đạt; JS tải đầu 315.266 / 320.000 byte gzip (**còn khoảng 4,7 KB**, code mới phải `lazy()`); CSS 26.014 / 38.000. Thêm chi tiết: [vận hành](docs/agent/van-hanh.md).

## 5. Đọc tài liệu nào

Người mới: đọc [hướng dẫn](docs/agent/huong-dan.md) trước, nó chỉ thứ tự đọc và cách xử lý từng tình huống.

| Việc | Tài liệu |
| --- | --- |
| Mục đích, vướng mắc, ưu tiên và phần hoãn | [nhu-cau.md](docs/agent/nhu-cau.md) |
| Đối chiếu tín hiệu hồi với quyết định Scanner | [doi-chieu-co-hoi.md](docs/agent/doi-chieu-co-hoi.md) |
| Hướng dẫn theo tình huống, làm từng mục backlog | [huong-dan.md](docs/agent/huong-dan.md) |
| Cấu trúc, state, worker, điều hướng | [kien-truc.md](docs/agent/kien-truc.md) |
| Kiểu dữ liệu lõi | [mo-hinh-du-lieu.md](docs/agent/mo-hinh-du-lieu.md) |
| Nguồn giá, cache, API, tổ chức, cơ bản | [du-lieu.md](docs/agent/du-lieu.md) |
| Tín hiệu mua T+, cổng, Focus, ticket | [scanner.md](docs/agent/scanner.md) |
| Hồ sơ theo mã, cách đọc vùng giá và kiểm chứng | [ho-so-theo-phien.md](docs/agent/ho-so-theo-phien.md) |
| Khuyến nghị, Hold, cổ tức, rổ dài hạn | [khuyen-nghi-hold.md](docs/agent/khuyen-nghi-hold.md) |
| Tổng quan, trạng thái thị trường, thẻ mã, Family Lab | [tong-quan.md](docs/agent/tong-quan.md) |
| Bàn giao dịch, nhật ký, cảnh báo | [ban-giao-dich.md](docs/agent/ban-giao-dich.md) |
| Money Flow, Market Map, ngoại/tự doanh, ngành | [dong-tien-ban-do.md](docs/agent/dong-tien-ban-do.md) |
| So các bộ mô phỏng, sổ tín hiệu | [backtest.md](docs/agent/backtest.md) |
| Backtest Lab, Strategy Lab, kiểm định, danh mục | [phong-thi-nghiem.md](docs/agent/phong-thi-nghiem.md) |
| Hộp/Kênh/Mẫu hình, Hold kỹ thuật | [cau-truc.md](docs/agent/cau-truc.md) |
| Từng màn hình vào gì ra gì | [workspace.md](docs/agent/workspace.md) |
| Màn nào dựng từ file nào, code app không chạy tới | [giao-dien.md](docs/agent/giao-dien.md) |
| IndexedDB, localStorage, phiên bản | [luu-tru.md](docs/agent/luu-tru.md) |
| Settings, ngưỡng, hằng số | [cau-hinh.md](docs/agent/cau-hinh.md) |
| Thuật ngữ | [thuat-ngu.md](docs/agent/thuat-ngu.md) |
| Chạy, deploy, công thức sửa code | [van-hanh.md](docs/agent/van-hanh.md) |
| Test nào canh phần nào | [test.md](docs/agent/test.md) |
| File nào làm gì | [ban-do-file.md](docs/agent/ban-do-file.md) |
| Việc cần làm, vấn đề đã biết | [backlog.md](docs/agent/backlog.md) |

**Độ sâu của tài liệu:** dữ liệu, quyết định mua, trạng thái thị trường và backtest theo trạng thái dựa trên đọc code trực tiếp. Desk, dòng tiền, bản đồ, phòng thí nghiệm, cấu trúc đã mô tả phần tính toán chính; phần giao diện mô tả ít. Bản đồ file lập từ tên, comment và export. Tài liệu không thay được việc mở code trước khi sửa.

## 6. Bất biến không được phá

1. Nghiên cứu (backtest, Family Lab, thẻ mã, "Nên xem trước") **không đổi cổng mua, không đổi logic BÁN/GIỮ**.
2. Tách phát hiện cơ hội và mô phỏng gốc khỏi quyết định cấp vé. Pha và điểm là thông tin để đối chiếu, không được âm thầm loại cơ hội gốc. Vé hiện hành vẫn theo chính sách Scanner tới khi thay đổi có đối chứng.
3. Thiếu dữ liệu ghi là thiếu; không coi là xấu, không điền 0, không nội suy, không kéo giá phiên trước.
4. Không nhìn trước tương lai: chỉ dùng nến đã chốt (15:00 giờ VN), pivot chỉ dùng sau nến xác nhận, tuần/tháng chỉ dùng kỳ đã đóng, tín hiệu khớp từ phiên sau.
5. Có tính phí, thuế, trượt giá, bước giá, trần sàn và T+.
6. Không trộn giá điều chỉnh với giá thô; không trộn giá trị khớp thật với ước lượng trong một cửa sổ; không trộn Demo với Live.
7. Không dời SL/TP để đạt R:R.
8. Sổ quan sát (quyết định, Forward, nhật ký Desk, sổ tín hiệu) giữ bản ghi đầu, không ghi đè.
9. Không cộng tín hiệu thành điểm tổng khi chưa có số liệu đặt trọng số. Ngoại lệ đang có: Focus, điểm Khuyến nghị, thứ tự "Nên xem trước".

## 7. Bẫy thường gặp

- Có file trông như đang chạy nhưng app không nạp; kiểm [danh sách](docs/agent/giao-dien.md#code-app-không-chạy-tới) trước khi sửa.
- Breakout đỉnh mới thường ra `NO_PLAN` vì chưa có cản thật làm TP1 ([scanner.md](docs/agent/scanner.md#5-định-giá-sau-phí-priceticket-khi-planmode--classic)).
- Có **3 định nghĩa trạng thái thị trường** khác nhau ([tong-quan.md](docs/agent/tong-quan.md#ba-định-nghĩa-trạng-thái-thị-trường)).
- Có **2 sổ tín hiệu thật** đã tồn tại (Forward và Sổ theo dõi tín hiệu). Đừng viết sổ thứ ba.
- Phí của RegimeLab/Family Lab (0,4%) khác phí mặc định của app (khoảng 0,6%).
- Giá lưu bằng **VND**, UI hiện **nghìn đồng**. `minValue` trong Settings tính bằng **triệu đồng**.
- `risk`, `maxPosition`, phí trong Settings là **phần trăm**.
- Khóa lưu trữ tên `tplus-*` là tên cũ của app; đổi tên là mất dữ liệu người dùng.
- Đổi cách mô phỏng Family Lab phải tăng `METHOD`; đổi luật quyết định phải xét `POLICY_VERSION`.
- Đổi `classifyRegime` phải đổi `decision/market-unlock.ts`.
- `api/*.mjs` chỉ re-export; logic nằm ở `server/`.
