# T+ Lab v1.96.1

### API có nến nhưng Scanner báo 0 mã đã phân tích

Khi API cũ thiếu `priceBasis`, Scanner và Backtest lấy lại lịch sử qua VNDirect Finfo để kiểm tra giá điều chỉnh và giá gốc. Với 3.000 phiên, bước này có thể cần tới 8 yêu cầu bổ sung cho mỗi mã bị ảnh hưởng. API đã trả đủ thông tin sẽ bỏ qua bước này.

Sau khi cập nhật mã nguồn, dừng tiến trình Node cũ bằng **Ctrl+C** và chạy lại `npm run dev -- --port 8081` (đổi 8081 thành cổng đang dùng). Nếu dùng bản production, chạy `npm run build` rồi `npm start -- --port 8081`. Mở lại đúng địa chỉ cũ và bấm **Quét**. Không cần xóa dữ liệu trình duyệt. Bản lưu cũ thiếu cơ sở giá vẫn bị chặn để tránh trộn hai loại giá.

## T+ Lab v1.96.0

Tải theo màn hình, kiểm thử trình duyệt và CI/CD. [Chi tiết v1.96](docs/RELEASE-v1.96.md) · [Ảnh giao diện máy tính, điện thoại và biểu đồ](docs/preview-v1.96/).

## T+ Lab v1.95.0

Tổng quan thị trường và trải nghiệm biểu đồ. [Chi tiết v1.95](docs/RELEASE-v1.95.md).

## T+ Lab v1.94.0

Backtest toàn bộ Scanner và danh mục chung vốn. [Chi tiết v1.94](docs/RELEASE-v1.94.md) · [Kết quả kiểm tra 12 mã qua 500 phiên](docs/REVIEW-v1.91-1.94.md).

## T+ Lab v1.93.0

Đánh giá chiến thuật theo Market Regime. [Chi tiết v1.93](docs/RELEASE-v1.93.md).

## T+ Lab v1.92.0

Money Flow Intelligence nâng cao. [Chi tiết v1.92](docs/RELEASE-v1.92.md).

## T+ Lab v1.91.0

Wyckoff và VSA theo từng phiên. [Chi tiết v1.91](docs/RELEASE-v1.91.md).

## T+ Lab v1.90.0

Kiểm định tín hiệu và trọng số trên giá lịch sử. [Chi tiết v1.90](docs/RELEASE-v1.90.md).

## T+ Lab v1.89.0

Đối chiếu quyết định và chi phí giao dịch. [Chi tiết v1.89](docs/RELEASE-v1.89.md).

## T+ Lab v1.88.0

Cơ sở giá và đồng hồ phiên. [Chi tiết v1.88](docs/RELEASE-v1.88.md).

## T+ Lab v1.87.0

Chart D giải nghĩa màu VSA và phản ứng giá của từng nến. **Chi tiết mã → Wyckoff** có timeline pha A–E, mốc giá và ngày đủ bằng chứng, kèm lớp vẽ trên chart. **T+ Scanner** và **Khuyến nghị tổng hợp → Wyckoff** dùng chung kết quả phân pha. [Phương pháp và kiểm chứng v1.87](docs/RELEASE-v1.87.md).

## T+ Lab v1.86.0

**Money Flow Intelligence** cho thấy mã nào có dấu hiệu cầu duy trì, cầu mới và mã nào phụ thuộc vào một phiên. Mở từng mã để so bằng chứng OHLCV với GTGD khớp lệnh, sức mạnh 5/10/20 so rổ và ngành, số ròng của khối ngoại/tự doanh và kế hoạch Scanner. [Phương pháp và kiểm chứng v1.86](docs/RELEASE-v1.86.md).

## T+ Lab v1.85.0

**Khuyến nghị tổng hợp** cho thấy R:R ròng tới cản và giá tối đa để vùng gom đáng xét. **T+ Scanner** và tab **Phân kỳ** dùng chung trạng thái xác nhận. **Chi tiết mã** có chart kéo và zoom được, nhóm lớp hiển thị và bảng phản ứng VSA. Các workspace đọc chung phân nhóm ngành chi tiết hơn. [Phương pháp và kiểm chứng v1.85](docs/RELEASE-v1.85.md).

## T+ Lab v1.84.0

**Khuyến nghị tổng hợp → Dòng tiền ngành** và **Market Map → Sóng ngành** dùng chung phân nhóm BĐS, lớp vốn hóa ngân hàng/chứng khoán và số liệu độ lan tỏa qua hai cửa sổ 5 phiên. Xem nhóm của từng mã ngay trong kịch bản T+ và biểu đồ. [Danh sách mã, phương pháp và kiểm chứng v1.84](docs/RELEASE-v1.84.md).

## T+ Lab v1.83.0

**Ngoại & tự doanh** đối chiếu CafeF với CRQuant để bổ sung lịch sử tự doanh có thể kiểm tra, ghi nguồn theo phiên và hiện mâu thuẫn. Đồng bộ rổ lưu từng đợt, giãn nhịp và tạm dừng khi nhận giới hạn từ nguồn. [Số liệu thật và cách điều tiết v1.83](docs/RELEASE-v1.83.md).

## T+ Lab v1.82.0

**Market Map** có đuôi 5 phiên bật sẵn cho các điểm và mục **MarketCarpets** để đọc độ rộng, sức mạnh tương đối và thanh khoản trong toàn bộ rổ quét. **Khuyến nghị tổng hợp → Mua T+** giữ lại lần phá biên đã xác nhận để theo dõi kiểm thử. Tam giác và cốc tay cầm vẽ rõ mốc cần vượt. [Cách dùng, mẫu kiểm chứng và bàn giao v1.82](docs/RELEASE-v1.82.md).

## T+ Lab v1.81.0

**Ngoại & tự doanh** tự lấy lịch sử theo mã từ VNDirect và CafeF, nạp lịch VNINDEX khi cần và so cùng 1/5/10/20 phiên. Ma trận và xếp hạng hiển thị độ phủ riêng từng khối. Dữ liệu đã tải dùng chung với Dòng tiền ngành, Kế hoạch phiên tới và Market Map. [Nguồn, số liệu thật và giới hạn v1.81](docs/RELEASE-v1.81.md).

## T+ Lab v1.80.0

**Khuyến nghị tổng hợp → Mua T+** nối mẫu hình, hộp và kênh với phân kỳ dương hoặc vùng FVG/OB tăng. Xem điều kiện còn thiếu, điểm vào sau phí và chênh lệch giữa Scanner và bộ ưu tiên. **Hộp · Kênh · Mẫu hình** và chart dùng chung cách vẽ cốc, cờ, nêm, VCP và các mẫu còn lại. [Phương pháp và kiểm chứng v1.80](docs/RELEASE-v1.80.md).

## T+ Lab v1.79.0

**Khuyến nghị tổng hợp → Phân kỳ** theo dõi phân kỳ dương và âm, thường và ẩn, trên RSI, MACD, MFI và CMF. Bảng ghi ngày có thể phát hiện, ngày xác nhận và mức giá cần giữ. **T+ Scanner → Phân kỳ sớm D** lọc các tín hiệu đang chờ đủ nến. [Quy tắc và replay FPT, CMG, ELC](docs/RELEASE-v1.79.md).

## T+ Lab v1.78.0

**Khuyến nghị tổng hợp → Dẫn đầu 5/10/20** hiển thị top 10 sức mạnh theo danh sách quét hoặc từng ngành. Có thể xem GTGD, khối lượng so nền và áp bộ lọc thanh khoản. Scanner và biểu đồ có thêm kỳ 20 phiên. [Cách tính và ví dụ KLB, CMG, PCB, NVB](docs/RELEASE-v1.78.md).

## T+ Lab v1.77.0

**Khuyến nghị tổng hợp → Kế hoạch phiên tới** có mục **Ít tin và cầu mới** và bảng **Sự kiện doanh nghiệp và phản ứng giá**. Bản local tự thu CafeF RSS khi server chạy. Lịch sử mới cần đủ độ phủ trước khi xếp hạng ít tin. **Bàn giao dịch → Hậu kiểm radar mới** đọc mẫu toàn rổ đã ghi. [Nguồn, quy tắc và số liệu replay](docs/RELEASE-v1.77.md).

## T+ Lab v1.76.0

Trong **Khuyến nghị tổng hợp → Kế hoạch phiên tới**, chọn mã và bấm **Bàn giao**. Bản đã bàn giao lưu ngày và rổ quét, hạng gốc, lý do theo dõi, ticket và các mốc giá đã chốt. Mở **Bàn giao dịch → Theo dõi trong phiên** để xem lại theo ngày sau khi đổi rổ hoặc tải lại trang. WATCH đang chờ ticket và ticket đã sẵn có được kiểm tra độc lập. [Phương pháp và ghi chú kiểm chứng](docs/RELEASE-v1.76.md).

## T+ Lab v1.75.0

**Khuyến nghị tổng hợp → Kế hoạch phiên tới** ưu tiên tối đa 5 mã T+ và 3 mã để tra Hold. Bảng phân biệt ticket đủ điều kiện, thăm dò, và setup giá–khối lượng cần theo dõi. Chọn **Theo dõi trong phiên** để đưa danh sách T+ sang Bàn giao dịch mà vẫn giữ watchlist cá nhân.

**T+ Scanner** và chart đọc chênh lệch sức mạnh 5/10 phiên so với rổ các mã còn lại trong mẫu quét. Bảng Scanner có thể sắp xếp theo cả hai cửa sổ. [Bảy ca thực, nguồn, cách kiểm chứng và vai trò từng workspace](docs/RELEASE-v1.75.md).

## T+ Lab v1.74.0

**Khuyến nghị tổng hợp → Dòng tiền ngành** so hai cửa sổ 5 phiên đã chốt trên cùng danh sách mã có dữ liệu. Bảng cho đọc thay đổi tỷ trọng, GTGD tuyệt đối, số phiên vượt mốc nền, độ rộng CMF20 và kết quả khi bỏ hai mã lớn. Bấm ngành để xem đóng góp từng mã, chiến thuật Scanner và số ròng CafeF cùng ngày.

Nếu chưa có phân ngành trong trình duyệt, chọn **Đồng bộ phân ngành**. Số liệu thể hiện mẫu quét, gồm những mã đủ dữ liệu ở cả hai cửa sổ. [Phương pháp, nguồn và ca đã kiểm tra](docs/RELEASE-v1.74.md).

## T+ Lab v1.73.0

Trong **T+ Scanner → Có thể mua** hoặc **Khuyến nghị tổng hợp → Mua T+**, mở bảng **Điều kiện xét mua**. Bảng lấy toàn bộ danh sách quét, đếm riêng mua và thăm dò, và cho mở từng mã để đọc vùng, R:R và các điều kiện đang vướng. Mua T+ xét thêm Focus và phiên đã chốt.

**Dòng tiền ngành** ghi tên và tỷ trọng GTGD khớp lệnh của hai mã lớn nhất. **Hold dài hạn → PTKT + cơ bản** cho đối chiếu P/E, P/B, ROE và ngày nguồn ở cùng tập mã đã đạt PTKT.

Chạy bản ZIP production bằng Node.js 22.9 trở lên với `npm start -- --port 8081`. Nếu clone mã nguồn, chạy `npm ci` và `npm run build` trước. [Ghi chú bàn giao v1.73.0](docs/RELEASE-v1.73.md).

## T+ Lab v1.72.0

Trong **Khuyến nghị tổng hợp → Ưu tiên sau phiên**, mở **Thay đổi** để xem mã mới đủ ticket, mới về vùng test, đổi trạng thái Hold hoặc mất nền. App so phiên gần nhất đã ghi dưới cùng cấu hình, trước giới hạn hiển thị top 12. Phạm vi quan sát thay đổi được ghi riêng. Xem ngày đối chiếu nếu đã bỏ qua một vài buổi quét.

**Tra tất cả mã** cho phép đánh dấu đang giữ, kể cả mã chưa vào shortlist. **Đang giữ** hiển thị luận điểm vị thế, điều kiện mua mới và ticket gia tăng. Các đánh dấu thuộc trình duyệt và chế độ dữ liệu đang dùng.

**Dòng tiền ngành** so sánh tỷ trọng GTGD khớp lệnh, số mã CMF20 dương và tỷ lệ GTGD của hai mã lớn nhất. Chỉ dùng mã có cùng 25 ngày VNINDEX và có GTGD ở cả hai đầu của khoảng 5 phiên. Tỷ trọng tính trên mẫu có dữ liệu. Giá trị ngoại/tự doanh lấy từ CafeF đã đồng bộ trong cùng phiên báo cáo, có số mã đóng góp riêng.

**Hậu kiểm** dùng IndexedDB theo ngày và cấu hình. Chạy app và quét dữ liệu thật sau phiên để tích lũy mẫu, kể cả khi ở màn Scanner. Trong một phiên, lần đầu quan sát mỗi nhóm/mã được giữ để hậu kiểm; bản so trạng thái cập nhật theo lần quan sát mới nhất. Demo và phiên chưa chốt không ghi vào lịch sử thật. Lượt quan sát sau giờ mở cửa phiên kế bị loại khỏi kết quả đầu tư giả lập. Giá, vùng và chi phí được đóng băng. Dữ liệu tương lai lấy từ các chuỗi hiện có khi xem lại. Khi thiếu giá, đổi cơ sở điều chỉnh hoặc nến ngày không xác định thứ tự TP/SL, app báo trạng thái riêng.

T+ xét open phiên sau trong vùng và thời hạn 5/10/20 phiên. Giả lập chỉ ghi thoát từ phiên thứ tư trở đi; chạm sớm được tách khỏi mẫu lợi suất. Gom đo chạm vùng và giữ đáy theo giá đóng trong 5/10/20 phiên. Hold dùng 21/63/126 phiên, đo lợi suất sau phí, chênh lệch với VNINDEX và drawdown theo đóng cửa. Bảng đối chiếu nhóm PTKT và nhóm có thêm cơ bản sử dụng các nhóm phiên/ngành cùng có quan sát. Các mẫu theo ngày có thể chồng lấn; đây là thống kê tín hiệu, chưa mô phỏng phân bổ vốn của cả danh mục.

## T+ Lab v1.71.0

Giải nén, mở terminal trong thư mục có package.json và chạy `npm start -- --port 8081` bằng Node.js 22.9 trở lên. Mở http://localhost:8081. Bản production đã được build sẵn. Để sửa mã nguồn, dùng `npm ci` rồi `npm run dev -- --port 8081`.

**Khuyến nghị tổng hợp** dùng kết quả của danh sách vừa quét. Mỗi nhóm hiển thị tối đa 12 mã, xếp theo mức đáp ứng tiêu chí.

- **Dòng tiền ngành** hiển thị CMF, RS, đà RS, độ rộng, các mã có CMF và RS dương, cùng các mã nén nền có CMF dương. Dùng nút đồng bộ phân ngành ngay trong tab khi cần. Độ phủ tính theo danh sách đã quét.
- **Mua T+** chỉ đưa vào danh sách chính khi Focus xác nhận READY hoặc PROBE, đủ vùng giá, rủi ro/lợi nhuận sau phí và ngân sách lô giao dịch. Giá chưa chốt phiên nằm ngoài danh sách mua. Danh sách chờ hiển thị lý do hoặc trigger.
- **Hold dài hạn → Chỉ PTKT** hoạt động cả khi thiếu toàn bộ dữ liệu tài chính. Cần tối thiểu 20 tháng đã đóng. Giá tuần và tháng cùng giữ MA20, giá hiện tại còn giữ hai mốc, điểm tối thiểu 55/100. Trọng số gồm tuần 35%, tháng 30%, RS60 15%, CMF20 10% và mẫu hình tuần 10%. Vùng test từ MA20 W/M gần giá nhất đến cao hơn mốc 2%. Mốc xem lại áp dụng theo giá đóng đúng khung.
- **Hold dài hạn → PTKT + cơ bản** xét toàn bộ mã đạt điều kiện PTKT trước khi giới hạn số mã trình bày. Để cập nhật, bấm **Đồng bộ cơ bản danh sách đang quét**. Điều kiện chất lượng gồm EPS và BVPS dương, ROE từ 15%, ROA từ 1% cho nhóm tài chính hoặc 5% cho nhóm khác. P/E hoặc P/B dùng theo ngành, ưu tiên median 5 năm rồi 3 năm nếu đã tải đủ lịch sử trong Fundamental & Hold, sau đó đến median ít nhất 3 mã cùng nhóm. Mã được xét khi multiple và giá cùng ngày, cùng cơ sở, với điểm tổng từ 60. Danh sách chính yêu cầu multiple bằng hoặc dưới median. Danh sách chờ định giá dùng khoảng cao hơn median đến 6%. Phần thiếu dữ liệu giải thích từng mã.
- **Vùng mua gom** yêu cầu nền đang giữ và giá nằm trong vùng hoặc cao hơn biên trên tối đa 6%. Xem nhãn trong vùng, còn chờ cầu hay cần chờ giá điều chỉnh. **Theo chiến thuật** tập hợp các mã đã xếp nhóm cùng trạng thái tương ứng.
- **Ngoại & tự doanh** tra CafeF trực tiếp qua server bằng mã hoặc danh sách đang quét. Nguồn khối ngoại dùng GDKhoiNgoai, nguồn tự doanh dùng GDTuDoanh. Lấy giá trị mua trừ bán theo mã/ngày, giữ ô thiếu và số 0 riêng. Nút Dừng giữ các mã đã xử lý. Hai nguồn có thể cập nhật khác ngày. Dùng GTGD cùng phạm vi khi đọc ma trận tỷ lệ. Các cửa sổ dài chỉ tính khi đã tích lũy đủ dữ liệu.
- Cơ sở tham khảo cho việc đọc riêng chất lượng, định giá và động lượng: [MSCI Core Multiple-Factor Indexes Methodology](https://www.msci.com/documents/10199/ecc2cfae-0766-fa4f-8ce5-0fc3028272f3). Công thức, trọng số và ngưỡng trong app là quy tắc sàng lọc của bản này. Chưa kiểm định hiệu suất ngoài mẫu cho hai danh sách Hold mới.

## T+ Lab v1.70.0

**Khuyến nghị tổng hợp (mới)** — màn ưu tiên trả lời "Hôm nay nên làm gì": dòng tiền vào ngành nào, mã nào đánh T+, mã nào hold dài hạn, mã nào về vùng gom, và chiến thuật nào hợp mã nào. Chấm điểm minh bạch 0–100 (trọng số trong `src/recommend/config.ts`). **Hộp · Kênh · Mẫu hình** tách thành module riêng với biểu đồ nến + khối lượng + hộp/kênh/mẫu hình/pivot. Các bộ lọc động lượng sớm (RSI/MFI/CMF/MACD) và tích lũy FVG/Order Block chuyển sang **T+ Scanner**. Chi tiết: [TPlus-Lab-Nang-Cap.md](../TPlus-Lab-Nang-Cap.md).

## T+ Lab v1.66.0

**T+ Scanner → Bảng Scanner → Nền tích lũy** có nền ngắn quanh MA9, nhịp co cung dưới MA9 và các mốc theo dõi. [Cách thử BSR, PVD và PVS](docs/RELEASE-v1.66.md).

## T+ Lab v1.65.0

**Fundamental & Hold → Chu kỳ & tích sản** có số mã đủ dữ liệu và lý do thiếu theo từng ngành. [Mẫu thử, cách tính và roadmap](docs/RELEASE-v1.65.md).

## T+ Lab v1.64.0

Mở mã từ **Bảng Scanner**, **Market Map** hoặc **Replay** để đọc phương pháp, mốc giá và ticket trên cùng màn hình. [Cách thử với ORS và BAF, căn cứ ngày giá và roadmap](docs/RELEASE-v1.64.md).

## T+ Lab v1.63.0

T+ Market Map → **Dòng tiền đổi chiều**. [Cách đọc bảng ngành, nhật ký và kiểm định](docs/RELEASE-v1.63.md).

## T+ Lab v1.62.0

Fundamental & Hold → **Chu kỳ & tích sản → Quy tắc theo ngành**. [Hướng dẫn lịch sử từ năm 2020, phương pháp ngành và backtest](docs/RELEASE-v1.62.md).

## T+ Lab v1.61.0

Fundamental & Hold → Chu kỳ & tích sản. [Cách dùng, dữ liệu đầu vào và quy tắc backtest](docs/RELEASE-v1.61.md).

## T+ Lab v1.60.0

[Hướng dẫn bộ lọc cấu trúc, Darvas và dashboard ngoại/tự doanh](docs/RELEASE-v1.60.md).

## T+ Lab v1.59.0

T+ Scanner → **Bảng Scanner → Bộ lọc tự động và nâng cao** chọn họ VSA, Ichimoku, MA, BB hoặc Mẫu nến. [Hướng dẫn v1.59](docs/RELEASE-v1.59.md) · [Đối chiếu yêu cầu với mã nguồn](docs/AUDIT-v1.59.md).

## v1.58.0
T+ Scanner → **Kế hoạch đã lưu** → **Thử ví dụ hậu kiểm**. Đọc OHLC phiên kế, trạng thái trigger trong nhật ký và các mốc gốc của kế hoạch. [Cách thử và roadmap v1.58](docs/RELEASE-v1.58.md).

## v1.57.0

T+ Market Map → **Luân chuyển sớm** ở một ngành → **mã** → **Xem kế hoạch**. [Cách thử và roadmap v1.57](docs/RELEASE-v1.57.md).

## v1.56.0

Fundamental & Hold cập nhật ROE/ROA, tự tải lịch sử định giá khi mở một mã và kiểm tra nền Wyckoff trên nến W/M đã đóng.

## v1.55.0

T+ Scanner → Kích hoạt kỹ thuật → **Phương pháp** → **Chọn tín hiệu để so độ mạnh**. [Hướng dẫn v1.55](docs/RELEASE-v1.55.md).

## v1.54.0

T+ Scanner → **Tải lại phần còn thiếu**. [Cách dùng và bài kiểm tra v1.54](docs/RELEASE-v1.54.md).

## v1.53.0

Fundamental & Hold → Định giá → **Tải chỉ tiêu theo kỳ**. [Chi tiết v1.53](docs/RELEASE-v1.53.md).

## v1.52.0

Chart chi tiết mã và Replay có lớp **Order Block** và **Fair Value Gap** theo khung D/W/M. [Cách đọc và quy tắc v1.52](docs/RELEASE-v1.52.md).

## v1.51.0

Scanner → Bộ lọc tự động → VSA / giá và khối lượng → **VSA · test cung tại hỗ trợ**. Xem [quy tắc và kết quả kiểm tra v1.51](docs/RELEASE-v1.51.md).

## v1.50.0

Strategy Lab hiển thị số tổ hợp tính mới, số hồ sơ dùng lại và thời gian chạy. Xem [kết quả kiểm thử hiệu năng v1.50](docs/RELEASE-v1.50.md).

## v1.49.0

Replay → **Tính hồ sơ chiến thuật cho mã mở chart** đối chiếu trigger của một phiên với kết quả backtest đến phiên trước đó. [Hướng dẫn v1.49](docs/RELEASE-v1.49.md).

## v1.48.0

Strategy Lab → **Hồ sơ chiến thuật từng mã** chạy 64 tổ hợp trên mỗi mã đã tải. Scanner đối chiếu trigger mới với hồ sơ đã lưu. [Hướng dẫn v1.48](docs/RELEASE-v1.48.md).

## v1.47.0

T+ Scanner → Bảng Scanner → **Mọi bối cảnh thị trường / mã** để lọc theo regime VNINDEX và cấu trúc D/W/M đã chốt. [Hướng dẫn v1.47](docs/RELEASE-v1.47.md).

## v1.46.0

Market Map → **Ma trận ngành / Ma trận cổ phiếu** giúp theo dõi dòng tiền, các mã leader đổi nhóm và điều kiện đạt qua hai phiên. [Hướng dẫn v1.46](docs/RELEASE-v1.46.md).

## v1.45.0

T+ Scanner → **Kế hoạch đã lưu** cho biết các mốc cuối phiên và điều gì xảy ra với chúng ở phiên giao dịch kế tiếp. [Hướng dẫn v1.45](docs/RELEASE-v1.45.md).

## v1.44.0

Trong Bảng Scanner, xem cột **Phương pháp theo cấu trúc**, rồi mở mã để xem bằng chứng và các mốc entry/cap/SL/TP1 của cùng playbook. [Hướng dẫn v1.44](docs/RELEASE-v1.44.md).

## v1.43.0

**Entry/TP TARGETS-3 và kế hoạch tiếp diễn CONT-1:** phân biệt checkpoint với cản chính theo bối cảnh; có mục tiêu AB=CD ghi rõ dự phóng, entry/SL/TP của CONT-1 neo theo sự kiện. Replay có Ghim kế hoạch để đối chiếu mốc cũ qua các phiên. Các rule động MA/DG cũ vẫn tính lại theo ngày. Hướng dẫn, công thức, kiểm chứng và giới hạn: [RELEASE-v1.43](docs/RELEASE-v1.43.md).

483/483 test pass; TypeScript và production build pass. Mẫu70 phiên VIX/VND vẫn có3 snapshot BUY/PROBE trước/sau, không phải kiểm chứng cải thiện lợi nhuận. Ví dụ09/07/2025 chưa tự thành điểm mua. Chạy `npm ci`, `npm run dev -- --port 8081`, mở http://localhost:8081.

**Quản trị thoát lệnh EXIT-1 dùng chung trong tất cả simulator giao dịch:** theo luận điểm/tín hiệu ngược, Chandelier ATR, mất cấu trúc và kết hợp. Có chốt một phần theo R, giữ phần còn lại, chọn khung D/W/M và không ép chốt theo thời gian. SL gốc, phí, gap và settlement vẫn được xét. Thống kê chốt từng phần gộp theo vị thế đã đóng toàn bộ.

Backtest Lab, Strategy Lab, Hold và backtest danh mục có khối **Quản trị thoát lệnh**. Backtest diện rộng dùng cùng cấu hình Backtest Lab. Chọn **Dùng cấu hình cũ để đối chiếu** nếu muốn chạy hành vi cũ. Kết quả đã chạy giữ cấu hình đã chụp.

Có **Thí nghiệm cách thoát · giữ cùng entry** ở báo cáo một mã/Strategy/Hold: sáu phương án định trước, mỗi trigger một tài khoản riêng cùng entry/SL/CP. Strategy Lab thêm **Khảo sát toàn kỳ** để đọc các chiến thuật chỉ có vài tín hiệu, ghi rõ chưa có ngoài mẫu.

Công thức, hướng dẫn, nghiên cứu, kiến trúc và kiểm tra: [báo cáo v1.42](docs/RELEASE-v1.42.md). Các phương án chưa được chứng minh tốt hơn tại VN; không điều chỉnh entry để tái tạo ví dụ CEO x2/x3.

Local: `npm ci` rồi `npm run dev -- --port 8081`.

# T+ Lab v1.41.0

Chọn **Cài đặt & danh sách → CHIẾN THUẬT → Chọn họ chủ đạo**, chọn một hoặc nhiều họ rồi lưu. Mặc định **Tất cả chủ đạo** giữ hành vi v1.40. Các họ tham khảo vẫn được tính, cảnh báo vẫn hiện; Sức mạnh STRENGTH-1 không đổi. Thay đổi ưu tiên kế hoạch, điểm phù hợp cơ hội và danh sách phiên tới, không bỏ điều kiện thực thi/rủi ro.

Tab **T+ Scanner → Chủ đạo & hợp lưu** có hai góc nhìn: bằng chứng thuận/nghịch đã gom theo họ, và giá–volume theo bối cảnh. Có lọc nhiều họ cùng kích hoạt, tín hiệu trái chiều, trigger mới, bốn ô giá×volume và diễn giải có điều kiện. Đây không phải xác suất thắng hay cách định danh tổ chức.

Hướng dẫn, công thức, bản đồ file và giới hạn: [báo cáo v1.41](docs/RELEASE-v1.41.md). Chạy local: `npm ci`, rồi `npm run dev -- --port 8081`.

# T+ Lab v1.40.0

Chi tiết mã có bằng chứng sức cản giá–volume theo20/40 phiên D đã chốt, đồng bộ Cản1/2/3 trên chart. Đây là lớp giải thích, chưa thay quyết định/ticket. Xem [báo cáo v1.40](docs/RELEASE-v1.40.md).

# T+ Lab v1.39.0

SMC xác nhận đỉnh/đáy: ngưỡng chung mặc định **6.5%**, đổi và lưu tại **Cài đặt & danh sách → SMC**. Scanner, chart, SMC/Fib và các backtest liên quan dùng chung. Xem [báo cáo v1.39](docs/RELEASE-v1.39.md).

# T+ Lab v1.38.0

Giữ workspace/worker khi điều hướng và theo dõi lựa chọn Scanner tự động. Xem [báo cáo v1.38](docs/RELEASE-v1.38.md). Local dùng `npm run dev -- --port 8081`.

## v1.37.0 · Kích hoạt kỹ thuật gần đây EVENTS-1 / SIG-1

Tab riêng trong T+ Scanner: xem lần kích hoạt mới của35 bộ tự động D/W và các điều kiện nâng cao, ngày khả dụng, tuổi0/1/3/5/10 phiên D, giá từ xác nhận và trạng thái hiện tại. Điểm SIG-1 dùng recipe riêng theo rule/khung, đóng băng tại xác nhận, khác STRENGTH-1 và checklist setup. Không gắn điểm với xác suất/BUY. Lọc cùng tín hiệu để so giữa các mã; không sort điểm chéo chiến thuật.

Tính theo yêu cầu bằng worker tuần tự, có progress/dừng/tiếp tục/cache đúng OHLCV+cấu hình, lọc ngành/watchlist, lỗi từng mã và xuất JSON. Không gọi thêmAPI và không làm nặng lượt Scanner hiện tại. Link Strategy Lab chỉ cho đúng Smart rule; nâng cao chưa có mô hình entry/exit không gắn nhầm backtest. Báo cáo công thức/nghiên cứu/kiểm tra: [RELEASE-v1.37](docs/RELEASE-v1.37.md).

## v1.36.0 · Sức mạnh kỹ thuật STRENGTH-1

Cột Evidence cũ được thay bằng Sức mạnh /100: RS20/60 so VNINDEX (30), xu hướng (25), giá–volume (20), giữ giá (15), thanh khoản (10); có khoản trừ kéo dài/áp lực cung và trần bảo vệ. Dùng nến D đã chốt, yêu cầu phiên chung chính xác; thiếu dữ liệu không tự chuẩn hóa điểm lên100. Chi tiết mã hiển thị từng số đo, công thức, số điểm, giới hạn và lý do chưa mua. Lọc ≥70/≥85/<40 và sort sức mạnh; không ép có mã điểm cao.

Checklist setup vẫn giữ riêng; không đổi trigger, decision, entry/SL/TP hay ngưỡng phí/R:R. Ưu tiên theo dõi giữ gate cũ, sắp theo trạng thái rồi sức mạnh. DESK-8 tách khỏi DESK-7 và trước để không so điểm cũ với mới. Đây là heuristic kỹ thuật, không phải xác suất thắng, định giá doanh nghiệp hoặc quyền mua. Xem [báo cáo](docs/RELEASE-v1.36.md).

## v1.35.0 · Nền đáy + chuỗi RVOL thấp QB-1

Thêm Wyckoff đáy range/RVOL≤0.8 kéo dài và SMC/Fib0.618/RVOL thấp dần, chỉ D, nối Strategy Lab/portfolio cùng rule. Hiển thị số phiên, mức co và vị trí; không định danh tổ chức, không tự thêm ticket Scanner. Xem `docs/RELEASE-v1.35.md` và `docs/quiet/VALIDATION.md` (mẫu thực tế rất nhỏ, chưa chứng minh lợi thế).

## v1.34.0 · Đỉnh/đáy mới xác nhận

Thêm4 bộ lọc và tab riêng: swing ZigZag8% hoặc pivot3/3, tuổi xác nhận≤10 phiên, có lựa chọn chính phiên chốt scan. Hiển thị ngày tạo/ngày xác nhận/giá/hiệu lực; dùng để theo dõi, không tự sinh lệnh. Xem `docs/RELEASE-v1.34.md` và `docs/turns/VALIDATION.md`.

## v1.33.0 · Phân kỳ DIV-STRICT-1

Siết RSI30/70, MFI25/75, MACD theo ATR14, CMF±0.10, chân giá/oscillator tối thiểu, trend cho PK ẩn và hạn3 nến sau xác nhận. Áp đồng bộ hai Lab, Scanner, chart và Hold. Kết quả mẫu13 mã chưa chứng minh hiệu quả tốt hơn; không hiểu ít signal là win rate cao. Xem `docs/RELEASE-v1.33.md`, `docs/divergence/VALIDATION.md`.

## v1.32.0 · Ngày tín hiệu rõ ràng và33 bộ lọc

Mặc định Backtest Lab theo cấu hình mới; bổ sung đủ10 family vào bộ lọc, liên kết đúng rule/mã/khung, phân biệt ngày đánh giá với kích hoạt mới/điều kiện lặp. Hai Lab có nhật ký signal chưa thành lệnh. Xem `docs/RELEASE-v1.32.md` và `docs/signals/VALIDATION.md`.

## v1.31.1 · Sửa layout bộ lọc Scanner

Cố định cột grid của Scanner trong chiều rộng vùng nội dung. Bảng có kết quả cuộn ngang bên trong bảng; đổi bộ lọc không làm giãn thẻ trạng thái. Không đổi logic tín hiệu hoặc tính toán giao dịch. Xem `docs/RELEASE-v1.31.1.md`.

# T+ Lab1.31.0 — TP có phân loại và nền nhích lên

Chạy `npm ci`, rồi `npm run dev -- --port 8081`. Mở `http://localhost:8081/#scanner-summary`.

TARGETS-2 giữ MA/DG/đường động sát entry làm checkpoint thay vì tự là TP; vùng có phản ứng cung vẫn phải vượt, swing/range thật vẫn có thể hạn chế R:R. Không nâng TP hoặc kéo SL để ép BUY. Chi tiết có SL theo %/ATR, checkpoint, barrier và nhãn dự phóng.

Thêm **Nền nhích lên · MA9 + volume co (RB-1)** trong bộ lọc, chi tiết, Strategy Lab và portfolio. Chuẩn bị chưa là entry; chờ breakout xác nhận. **Test nhỏ đang yếu: D10 lệnh/2 thắng, return ròng/lệnh TB−2.62%; W1 lệnh lỗ. Chưa chứng minh lợi thế.**

- [Quy tắc, nghiên cứu, hướng dẫn và file tích hợp](docs/RELEASE-v1.31.md).
- [Kiểm tra, baseline đối chiếu và kết quả âm/số mẫu](docs/targets/VALIDATION.md).
- Build đạt;328/328 tests đạt. `npm run audit:targets -- /path/TPlus-Lab-v1.30.0.zip` dùng Python3 để đối chiếu; chạy app bình thường không cần Python.
- DESK-4/SMART-2.2 tách dữ liệu engine mới; vẫn đọc backup cũ. Giữ toàn bộ workspace1.30 và các tính năng trước. Chưa có Chrome visual/click QA thật.

# T+ Lab1.30.0 — scan xong biết làm gì tiếp

Chạy `npm ci`, rồi `npm run dev -- --port 8081`. Mở `http://localhost:8081/#scanner-summary`.

T+ Scanner có **Kết luận & phiên tới**, **Bảng Scanner**, **Market Health**, **Biến động mã**, **Giá & volume**. Kết luận phân biệt thị trường yếu và chưa có điểm vào; danh sách theo dõi có điều kiện xác nhận/phủ định, không ép BUY hoặc yêu cầu bán hết danh mục. Các công cụ thị trường đã chuyển khỏi Bàn giao dịch.

- [Hướng dẫn1.30, công thức và file tích hợp](docs/RELEASE-v1.30.md).
- [Báo cáo kiểm tra, dữ liệu thật/mô phỏng và giới hạn](docs/workspace/VALIDATION.md).
- Build đạt;316/316 tests đạt. `npm run audit:workspace` chạy worker thực trên fixture12 mã; không gọi API mới.
- Biến động mã xem nhanh từ OHLCV hoặc tính lại Scanner hai phiên trên toàn bộ scope bằng worker/progress/cancel/cache; reconstructed tách nhật ký thật.
- Giữ logic BUY/PROBE/WD-1 và Settings; kết luận chung là chính sách tham khảo chưa chứng minh hiệu quả phân bổ vốn. Chưa có Chrome visual/click QA thật.

# T+ Lab1.29.0 — nền đáy + volume co

Thêm **Wyckoff · nền đáy + vol co (WD-1)** trong Bộ lọc tự động, bộ lọc độc lập/chi tiết mã, Strategy Lab, Scanner ticket khi xác nhận và backtest danh mục. Một engine dùng chung; chuẩn bị không tự là lệnh mua, không xác định tổ chức từ OHLCV.

Chạy `npm ci`, rồi `npm run dev -- --port 8081`. Mở `http://localhost:8081`.

- Quy tắc, công thức, thao tác và file tích hợp: [Release1.29](docs/RELEASE-v1.29.md).
- Thử nghiệm thật và giới hạn: [WD-1 validation](docs/wyckoff-dryup/VALIDATION.md).
- `npm run build`, `npm test` (303/303 đạt), `npm run audit:wyckoff-dryup`.
- Mẫu12 mã thật: chỉ1 lệnh D toàn kỳ, lệnh đó lỗ; test chưa có lệnh đóng. Chưa chứng minh lợi thế, không chọn tham số để tăng số BUY. Chưa có QA bằng Chrome thật.
- SMART-2.1 và DESK-3 tách cache/nhật ký khỏi logic cũ; vẫn đọc backup DESK-1/2. Không đổi S1–S6 consensus hoặc API giá.

# T+ Lab1.28.0

Chạy local: `npm ci`, rồi `npm run dev -- --port 8081`. Mở `http://localhost:8081/#desk`.

Bản này sửa ticket/SL và nhánh leader trong BEAR, nối trigger bộ lọc vào Scanner, thêm MA/BB readout, biên swing tham chiếu khi chưa đủ Wyckoff range và sort GTGD20. Bàn giao dịch có bảng giá–volume để chọn watchlist, Market Health mở rộng, chuyển trạng thái có trước/sau, portfolio dùng chung vốn, replay và kiểm định hạng lịch sử. Strategy Lab có chẩn đoán và4 biến thể MA/CMF/RS với development→lock→holdout. Không xây Trung tâm chất lượng dữ liệu.

Hướng dẫn đầy đủ: [Release1.28](docs/RELEASE-v1.28.md). Báo cáo, mẫu thật/mô phỏng và giới hạn: [Validation1.28](docs/entry-audit/VALIDATION-v128.md).

`npm run build`, `npm test`, `npm run audit:128` kiểm tra build, logic và worker trên fixture đã lưu, không gọi thêm API trong audit.294 test đạt ở lượt đóng gói; chưa có QA bằng Chrome thật.

Nhật ký bắt đầu từ quan sát thật khi chạy app; dữ liệu tái dựng lịch sử tách riêng. Nguồn polling D1 chưa phải tick realtime; lịch sự kiện hiện do bạn nhập với URL. Không có lời hứa tăng win rate hay bắt buộc mọi phiên có BUY.

# Cập nhật1.27.0: Bàn giao dịch local

Chạy: `npm ci`, sau đó `npm run dev -- --port 8081`; mở `http://localhost:8081/#desk`.

Có nhật ký tín hiệu tự động, Market Health, chuyển trạng thái, kiểm định hạng, bảng phân bổ vốn chung và theo dõi nhẹ1–20 mã. Strategy Lab bổ sung mổ xẻ lệnh và regime. Bảng vốn là planner, chưa phải backtest portfolio; cập nhật5 phút là snapshot D1, chưa phải tick realtime. Nhật ký bắt đầu từ khi dùng bản này, không có lịch sử giả.

Hướng dẫn, công thức và giới hạn: [Release1.27](docs/RELEASE-v1.27.md); kiểm tra: [Validation](docs/desk/VALIDATION.md).

# T+ Lab v1.26.1 — Vietnam Trading Desk

Web app T+ dành cho cổ phiếu Việt Nam. React + TypeScript + Vite, API Node nhẹ trên Vercel hoặc local. T+ giữ engine giá/khối lượng; không gian Fundamental & Hold riêng lấy Finfo, có valuation/sector/research. Không cần vnstock/Python, không có S7.

**Bản v1.26.1 hiện tại:** Cải thiện font tiếng Việt, khoảng cách, căn lề, màu trạng thái bộ lọc và bảng kết quả. Không đổi logic quant. Xem [UI release](docs/RELEASE-v1.26.1.md).

**Kế thừa v1.26.0:** 21 bộ lọc, Strategy Lab backtest đúng từng bộ trên danh sách vừa lọc, so win rate/test sample/Wilson/rủi ro/chi phí, shared rules chạy trong worker. Xem [hướng dẫn và nghiên cứu](docs/RELEASE-v1.26.md). Chạy port8081: `npm run dev -- --port 8081`.

**Kế thừa v1.25.0:** Money Flow Intelligence có tab riêng, nhãn hành vi OHLCV kèm bằng chứng/đối chứng, D20/D60/D120/W đã đóng, lọc ngành từ catalog có sẵn và danh sách cá nhân. Wyckoff tìm vùng swing đa quy mô, không lấy hộp40 cố định. Thêm event study có phí/capacity/split; không suy ra tỷ trọng tổ chức/cá nhân. Xem [hướng dẫn & kiểm tra](docs/RELEASE-v1.25.md), [kiến trúc/file map](docs/money-flow/ARCHITECTURE.md) và [nghiên cứu/công thức/nguồn](docs/money-flow/RESEARCH.md).

**Kế thừa v1.24.0:** Backtest luôn có rank, sort các chỉ tiêu; thêm backtest diện rộng một/cả10 chiến thuật × mẫu200 mã, cache6h, checkpoint và chạy tiếp. Xem [v1.24](docs/RELEASE-v1.24.md).

**Kế thừa v1.23.0:** Hold phân tích trong worker với delta≤4 mã, một yêu cầu đang chạy, tối ưu cache/ngày và tải cache theo lô; có retry không tải lại giá. Matrix định giá có ghi chú4 vùng và hướngΔRS60/5; T+ mặc định tắt đuôi, bật chỉ vẽ điểm đang chọn/rê. Xem [v1.23](docs/RELEASE-v1.23.md).

**Bản v1.13.0 trước:** Thêm Nền tích lũy tại thẻ lớn và hàng filter chính; MA9 phẳng / MA20 ổn định, vùng đáy–Fib0.618, cửa sổ15–120 phiên. Phân biệt đang giữ nền/vừa rời nền và tránh đuổi; xếp nền lâu trước. Có chi tiết và CSV, không thay tín hiệu mua. Đối chiếu actual VSC/ORS cùng phiên ảnh. Xem [công thức và ví dụ v1.13](docs/RELEASE-v1.13.md).

**Bản v1.12.0 trước:** Audit CSV346 mã: sửa target của setup mới bị đặt dưới giá, cản lịch sử đã vượt, mốc phụ kéo TP xuống và mép Kumo. Thêm retest MA9/20 độc lập BB; thăm dò trong vùng entry hợp lệ, xung đột phân kỳ cần xác nhận suy yếu. Giữ R:R/biên giá và veto dữ liệu. CSV có cấu hình/checklist từng playbook. Không hứa một quota mã mua. Xem [audit thực tế và quy tắc v1.12](docs/RELEASE-v1.12.md).

**Bản v1.11.0 trước:** Sửa đường xử lý dễ gây Out of Memory khi scan nhiều mã: một batch worker đang chạy (tối đa4 mã), trả delta không kèm OHLCV, không cache toàn bộ Analysis trong worker; dựng lịch sử dấu chart khi mở chi tiết. Có tiến độ tải/phân tích riêng và nút thử lại khi worker lỗi. Giữ nguyên công thức giao dịch. Xem [kiến trúc và stress audit v1.11](docs/RELEASE-v1.11.md).

**Bản v1.10.0 trước:** Ticket T+ có vùng TP và nguồn cản; phân biệt mốc MA ngắn với cản chính, gom DG65/129 gần nhau để reclaim/SL, yêu cầu biên đến TP1 mặc định ≥3% và 1 ATR14 bên cạnh R:R ròng. TP2 cần đủ cách biệt, cản trung gian vẫn hiện và TP2 có điều kiện khi cần. Giữ toàn bộ v1.9. Xem [quy tắc, ví dụ DXP và giới hạn v1.10](docs/RELEASE-v1.10.md).

**Bản v1.9.0 trước:** Thêm thăm dò tại hỗ trợ MA9–BB/DG/pullback với R:R ròng riêng (mặc định 1.0), 50% ngân sách rủi ro; mua đầy đủ giữ ngưỡng mặc định 1.3. Thêm filter PK dương D/W/M, chỉ nhận nến đã đóng. Chưa có backtest chứng minh nhánh mới tốt hơn. Xem [quy tắc và giới hạn v1.9](docs/RELEASE-v1.9.md).

**Bản v1.8.0 trước:** Market Map thêm cầu/cung tổng hợp × giá/MA20 theo TR14, bốn vùng Leading/Gom?/Kéo-test cung?/Áp lực xả. Snapshot riêng ghi nghiêm ngặt, checkpoint, tự khôi phục, thông báo lỗi và tải/nạp JSON; giữ lựa chọn chính của Market Map. Xem [Công thức và cách giữ dữ liệu v1.8](docs/RELEASE-v1.8.md).

**Bản v1.7.0:** danh sách rộng352 mã (bổ sung101 mã từ20 ảnh và danh sách gõ tay), hỗ trợ nhập1.000 mã; bộ Ưu tiên theo dõi Top10 kết hợp MA/BB/DG/SMC/phân kỳ, khuyến nghị mua mới và nếu đang giữ; snapshot lớn chuyển IndexedDB. Vào Cài đặt → Bổ sung danh sách rộng → Lưu, sau đó quét và chọn Ưu tiên theo dõi. Xem [Công thức và giới hạn v1.7](docs/RELEASE-v1.7.md), [352 mã](docs/watchlist-v1.7.txt), [audit mã bổ sung](docs/watchlist-audit-v1.7.json).

**Bản v1.6.0:** thêm workspace T+ Market Map độc lập: ma trận ngành, ma trận cổ phiếu lọc theo sector, scatter CMF–RS / RS–đà RS, trail5 phiên và tương quan lợi suất. Tái dùng giá T+; chỉ cần đồng bộ phân ngành, không cần fundamental. Giữ nguyên bảng/engine T+. Xem [Cách dùng và công thức v1.6](docs/RELEASE-v1.6.md).

**Bản v1.5.0:** fundamental thu gọn P/E, P/B, EPS, BVPS, ROE, ROA; Hold kỹ thuật W/M (MA, Ichimoku/DG, SMC/Fib, BB, phân kỳ, Wyckoff); heatmap trung/dài hạn; backtest10 chiến thuật trên tuần/tháng. Không còn phụ thuộc nợ/CFO/BCTC trong Hold. Xem [Hướng dẫn và công thức v1.5](docs/RELEASE-v1.5.md). Các mô tả bên dưới cho bản cũ chỉ là lịch sử thay đổi.

**Bản v1.4.1:** luồng OHLCV riêng cho Hold, phân trang400, kiểm tra adjusted/index units và cache lịch sử sâu. Xem [implementation v1.4.1](docs/RELEASE-v1.4.1.md).

**Bản v1.4:** thêm Fundamental & Hold bằng JavaScript, cache Finfo, valuation lịch sử/peers có kiểm tra cơ sở, sector intelligence, Hold Score giải thích được và technical Hold backtest3/6/12/24 tháng. Fundamental backtest khóa khi chưa có PIT. Xem [Release v1.4, audit API và toàn bộ công thức](docs/RELEASE-v1.4.md).

**Bản v1.3:** MA9/20/50/200; tín hiệu, phân kỳ RSI/MACD/MFI/CMF và Wyckoff D/W/M độc lập; chart đa khung; Backtest Lab một mã với thống kê, đồ thị, chi phí và so sánh ngoài mẫu. Xem [Release v1.3 và phương pháp](docs/RELEASE-v1.3.md).

**Bản v1.2 trước đó:** sửa kế hoạch OCB đã hết hiệu lực; bổ sung DG65/129/Kumo D–W–M, MA9/10/12 + BB nén đa khung, giá mua tối đa theo R:R sau phí, hướng dẫn đi vốn/SL/TP và chẩn đoán nguyên nhân chưa mua. Sáu playbook; filter kỹ thuật nằm trong mục nâng cao. Xem [Release v1.2](docs/RELEASE-v1.2.md).

## Chạy ngay trên Windows / macOS / Linux

Cài **Node.js 22.9+** (khuyến nghị Node 22 hoặc 24 LTS), giải nén rồi mở terminal trong thư mục `tplus-lab`:

```powershell
npm ci
npm run dev -- --port 8081
```

Mở **http://localhost:8081**. Không cần cấu hình API key nguồn giá. Chọn **Quét 20 mã** để lấy giá hoặc **Thử Demo** để xem dữ liệu tổng hợp có gắn nhãn. Không tự fallback sang Demo khi nguồn giá lỗi.

Cấu hình tùy chọn: sao chép `.env.example` thành `.env.local`. `MARKET_API_KEY` bảo vệ API của app, không phải key của VNDirect. Nếu bật, nhập cùng khóa trong Settings; khóa chỉ nằm trong bộ nhớ tab, không lưu localStorage. Environment variables chỉ được đọc ở server; không đặt secret với tiền tố `VITE_`.

## Deploy Vercel

1. Đưa **nội dung thư mục `tplus-lab`** vào một GitHub repo mới, gồm `package-lock.json`, `api`, `server`, `src` và `vercel.json`.
2. Vercel → Add New Project → Import repo → Framework Preset **Vite**.
3. Root Directory là thư mục có `package.json`. Build Command `npm run build`, Output Directory `dist`, Node.js **22.x** hoặc **24.x**.
4. Tùy chọn thêm `MARKET_API_KEY` vào Environment Variables rồi Deploy. Không có database hoặc migration.
5. Kiểm tra `/api/market?symbols=FPT&bars=400` (nếu bật khóa, dùng giao diện app hoặc header `x-market-key`).

Nếu giữ nguyên `tplus-lab` làm thư mục con của repo, chọn Root Directory `tplus-lab`. Không dùng `vite preview` để thử API: dùng `npm run dev`, hoặc `npm run build` rồi `npm start` để chạy cả frontend và API bản production.

## Có gì trong bản này?

- Bảng scan rộng, cố định cột mã, 20 phiên sparkline, giá/biến động, Sức mạnh STRENGTH-1, Consensus tham khảo, Trade Setup/Call, SMC, Trend, CMF/RVOL, Ichimoku, VSA, PK RSI, entry zone, TP1/TP2, SL và R:R.
- Bộ lọc **SMC Longs** giữ đúng ý nghĩa `SMC fresh BUY` của Quorum; tách riêng **Discount** vì giá ở discount chưa đồng nghĩa được mua.
- 4 setup: pullback uptrend, breakout continuation, relief rally trong downtrend, major reversal. Không có setup thì chỉ quan sát bản đồ SMC; không phát hành lệnh vào mới.
- Click mã: plan và consensus nằm trước chart; nến/volume, nối swing lớn, Fib/OTE, entry và TP/SL. Có công tắc swing ngắn hạn, chọn 80/160/250/toàn bộ nến và hover OHLCV.
- Các chiến thuật S1–S6 bỏ phiếu, S8 Tape và S9 SMC kiểm chứng độc lập. Mở từng card xem checks/reasons/warnings/extras. Chi tiết nguồn và khác biệt ID trong [docs/RESEARCH.md](docs/RESEARCH.md).
- Settings nhập danh sách mã, lưu nhiều danh sách có tên, chọn preset; cấu hình bộ lọc, vốn/rủi ro, phí/thuế/trượt giá. Lưu tại trình duyệt.
- Quét tuần tự từng batch, progress/cancel, cache OHLCV, giữ snapshot thành công sau refresh, xuất CSV có nguồn/ngày phiên. Snapshot không tự làm mới.
- Tính toán chạy trong Web Worker, không khóa giao diện hoặc đưa quant engine lên server mỗi lượt quét.

## Dữ liệu và tốc độ

`GET /api/market?symbols=FPT,HPG&bars=1000`, tối đa 6 mã/request; UI dùng batch 4 (VNINDEX chỉ tải ở batch đầu). `bars` nhận 400/800/1000/2000/3000; phân trang 1000 nến/page và giữ đúng số thực nhận. VNDirect v4 lấy **date:desc** rồi sắp xếp tăng dần; giá cổ phiếu đổi từ nghìn VNĐ sang VNĐ đúng một lần, chỉ số giữ nguyên điểm. Dùng cùng cơ sở OHLC cho cả chuỗi. Chỉ dùng giá thô khi toàn chuỗi thiếu mọi trường điều chỉnh. Volume giữ nguyên đơn vị cổ phiếu.

VNDirect được gọi trước, VPS chỉ khi nguồn trước lỗi/thiếu dữ liệu/quá cũ. VNDirect có ngân sách phân trang tổng 16 giây; VPS timeout 8 giây, request phía client 27 giây, cache 90 giây, gộp request cùng mã, giới hạn 4 tác vụ upstream đồng thời trong mỗi tiến trình ấm. Rate limit 429 tạo cooldown 60–300 giây cho nguồn đó trong tiến trình; không retry dồn dập. Cache/semaphore/cooldown không chia sẻ giữa các Vercel instances. Không có cron hoặc auto-refresh nền.

Mỗi mã giữ `source`, `sessionDate`, `fetchedAt`, `cached`, `fallbackReason`. Đây là **nến ngày mới nhất có sẵn**, không cam kết giá tick realtime. VNDirect/VPS có thể chậm hoặc không truy cập được từ vùng Vercel. API trả lỗi từng mã, không ngụy tạo giá. Từ chối feed cũ hơn 7 ngày lịch; chặn hành động nếu quá 3 ngày lịch hoặc cũ hơn benchmark. Lịch nghỉ dài có thể cần xem xét lại ngưỡng này.

## Logic kế hoạch và R:R

1. SMC dùng swing lớn của Quorum: ZigZag theo % / ATR, BOS/CHoCH, W1/M1, OB/FVG/OTE 0.618–0.786. Có sửa thời điểm xác nhận swing: BOS/CHoCH không được dùng pivot trước ngày pivot được xác nhận. Một retest phải xảy ra sau khi đáy đã chốt.
2. Swing nhỏ: pivot 3 nến trái + 3 nến phải, chỉ chốt khi đủ nến phải. Bằng giá xử lý chọn cực trị cuối của plateau.
3. Entry theo playbook: breakout ở đỉnh trước; pullback ở MA/Ichimoku/VP; hồi ở đỉnh phản ứng; đảo chiều ở vùng SMC kết hợp phân kỳ. SL dưới cấu trúc, đệm `max(0.25 ATR14, 0.3% giá)`.
4. TP1 = swing high đã xác nhận gần nhất nằm trên mép trên entry; TP2 = kháng cự tiếp theo. Không đủ kháng cự thì TP có thể trống. Riêng breakout không có kháng cự trên đầu dùng measured move của nền 20D trước phiên kích hoạt, gắn nhãn **dự phóng**. Không đẩy TP cho đủ bội số R hoặc % lãi.
5. R:R hiển thị TP1 tại giữa entry, mép trên entry (worst), ròng sau chi phí tại mép trên và nếu mua ở giá hiện tại. Giá vượt mục tiêu / chạy xa entry hủy ticket khỏi chart mua mới; chỉ tìm cản mới phía trên giá hiện tại. Nếu quá thấp, giữ nguyên mức giá và gắn trạng thái chờ.
6. Gate v1.2 yêu cầu benchmark, dữ liệu/liquidity, candidate rõ, không có veto, checklist/trigger đạt, giá trong vùng và dưới giá mua tối đa để đạt R:R sau phí, ngân sách đủ 100 cp. R:R ở entryHigh vẫn hiển thị đối chiếu, không ép cả vùng phải đạt. Raw consensus chỉ tham khảo. Ngược xu hướng cần bật thăm dò, dùng 50% risk budget. Xem Release v1.2.
7. Evidence/điểm/votes là heuristic, không phải xác suất thắng. Các chiến thuật kế thừa vẫn có mức TP tham chiếu nội bộ phục vụ logic gốc; UI execution plan **không lấy các target nhân tạo đó**, luôn dùng một ticket cấu trúc duy nhất. Chưa chứng minh lợi nhuận qua backtest hoặc kiểm định out-of-sample.

Nội bộ tính bằng VNĐ; UI giá là nghìn VNĐ, khối lượng là cp. Giá phân tích chưa làm tròn bước giá theo sàn, không phải lệnh đặt lên broker. Kế hoạch T+ không bảo đảm thanh khoản/thoát lệnh trước khi cổ phiếu về tài khoản; chi phí mặc định là giả định có thể chỉnh trong Settings.

## Kiểm tra

```powershell
npm test
npm run build
```

Kiểm thử tất định không gọi mạng: API validation/auth, chuyển đơn vị, adjusted OHLC, stale feed, chi phí R:R, pivot confirmation, S7 bị loại, gate thanh khoản/benchmark và tính nhất quán kế hoạch.

Kiểm tra nguồn thật tùy chọn:

```powershell
node --import tsx tests/live-smoke.ts
```

Kết quả xác minh và giới hạn trong [docs/VALIDATION.md](docs/VALIDATION.md).

## Cấu trúc

```text
api/market.mjs           Vercel entrypoint
server/market.mjs        VNDirect/VPS, cache, validation, concurrency
server/local.mjs         Server local dev/production
src/App.tsx              Scanner, chi tiết, settings
src/Chart.tsx            Candles, SMC/Fib, pivots, volume
src/model.ts             Ghép dữ liệu, context, playbook và báo cáo
src/execution.ts         6 playbook, long-only guard, maxBuy
src/technical.ts         DG/Kumo và MA–BB D/W/M
src/Guidance.tsx         Đi vốn, quản trị lệnh, chẩn đoán / bản đồ kỹ thuật
src/views.ts             Mã trạng thái và bộ lọc cho card/tab
src/analysis.worker.ts   Phân tích/caching phía trình duyệt
src/quant/               Engine TypeScript kế thừa và hiệu chỉnh từ Quorum
```

Giữ 5 repo tham khảo nguyên trạng. Bản này là project độc lập, chưa được push vào repo nguồn hoặc deploy lên tài khoản Vercel của bạn.
