# T+ Lab v1.100.0 · Kiểm chứng tín hiệu và kế hoạch lệnh

Nhánh `feat/quant-reliability` phát triển từ `60ec48eb6c8c1e5a066ec8a8791382a4a3f436d0` của `main`. Phạm vi gồm R1 đến R4. Bản này thay đổi cách sàng lọc và mô phỏng nên kết quả cũ và mới cần ghi kèm phiên bản. Changelog của ứng dụng nằm trong `package.json`.

## Cách sử dụng

1. Quét rổ mã và VNINDEX sau 16 giờ Việt Nam. Mở **Tổng quan** để đọc xu hướng, tỷ lệ trên MA50 và phân vị biến động. Đối chiếu số mã có đủ phiên với kích thước rổ.
2. Vào **Scanner** hoặc **Khuyến nghị tổng hợp → Mua T+**. Mở một mã, xem **Đối chiếu quyết định** để phân biệt tín hiệu gốc, lý do chặn, nguồn ticket và R:R ròng tại giá thử. READY và PROBE vẫn cần kiểm tra giá khớp thực tế.
3. Mở **Khuyến nghị tổng hợp → Sổ forward** trên cùng trình duyệt và cùng địa chỉ. Quét lại các mã đã theo dõi sau 5, 10 hoặc 20 phiên. Chọn nhóm trạng thái và điểm, chiến thuật và xu hướng hoặc cảnh báo VSA. Chọn đủ số nến để còn phiên phát tín hiệu trong lịch sử.
4. Trong **Backtest**, chọn đúng sàn cho mã nếu biết, kiểm tra phí, trượt giá, số phiên chờ bán và ngày chia mẫu. Chỉ chọn cấu hình trên train. Xem test sau khi chốt lựa chọn. Với **Strategy Lab**, chế độ khảo sát toàn kỳ không có tập ngoài mẫu độc lập.
5. Trong phần kiểm định lịch sử, mở **Replay ticket T+ · ba rào cản**. Chọn kỳ và tập dữ liệu. Đọc riêng bảng này với bảng lợi suất từ giá mở đến giá đóng. Ở **Dòng tiền ngành**, đọc kết luận RS20/CMF20 trước phần chi tiết 5 phiên.
6. Với Hold, đồng bộ lại cơ bản và đối chiếu ngày giá với kỳ tài chính. Kỳ chưa đến ngày dùng có thể làm giảm độ phủ hoặc giữ lại kỳ trước đủ điều kiện.

## R1 · Điểm, nguồn dữ liệu và chi phí

| Nội dung | Trước | Sau |
|---|---|---|
| MF2 · Gom | Nền, hỗ trợ, khô cung, cấu trúc, dòng tiền lần lượt 38/6/14/34/8% từ demo | Khôi phục 30/25/20/15/10%. Không tối ưu trên lịch sử |
| MF4 · Hold kết hợp | Qua cổng chất lượng còn được cộng 25 điểm. Định giá và kỹ thuật dùng 25/50 | Chất lượng chỉ làm cổng. Định giá chiếm 1/3, kỹ thuật 2/3. Ngưỡng 47 là làm tròn (60 − 25) × 100/75. Dung sai định giá 6% độc lập với khoảng cách hỗ trợ |
| MF3 · Điểm | Dễ nhầm mức đạt với xác suất | Nhãn “Mức đạt tiêu chí”, giữ mốc phân nhóm 48/62/75. Chỉ bảng forward mới hiển thị tần suất quan sát |
| MF5 · Xu hướng | Thiếu MA hoặc CMF có thể bị trừ điểm | UNKNOWN trong 200 phiên đầu hoặc khi thiếu MA, độ dốc hay CMF20. VNINDEX demo không có khối lượng nên không mở mua theo xu hướng |
| MF7 · Volume profile | Tập trung khối lượng tại giá đóng, dùng các mốc vùng giá khi lập lệnh | Phân bổ đều theo phần biên thấp–cao giao từng khoảng, tối đa 90 nến, 16 khoảng. POC/VAH/VAL chỉ để tham khảo, bỏ neo trực tiếp vào entry, SL và TP |
| ME4 · Ticket | Có nhiều cách đọc R:R | Dùng chung R:R ròng, hiển thị nguồn và số phương án bị loại. Giữ trường xuất cũ cho trình đọc hiện có |
| ME5 · GTGD20 | Nhiều cách ước tính và ngưỡng rải rác | Ưu tiên đủ 20 giá trị khớp lệnh VNDirect đúng ngày, duy nhất và đã biết. Nếu thiếu, dùng giá đóng × khối lượng cho toàn cửa sổ và ghi ước lượng |

GTGD20 dùng đồng mỗi phiên. Mặc định quét 0,5 tỷ, vào danh sách khuyến nghị tối thiểu 3 tỷ, ưu tiên vào lệnh tối thiểu 5 tỷ. Ngưỡng quét do người dùng nâng cao hơn vẫn có hiệu lực. Radar còn đối chiếu cửa sổ trước tín hiệu để phát hiện thanh khoản chỉ tăng trong một phiên. Replay giá bỏ dữ liệu hoạt động tải sau thời điểm mô phỏng nên có thể phải dùng ước lượng dù màn hình hiện tại có GTGD thật.

Với tỷ lệ dạng thập phân, đặt B = entry × (1 + trượt giá) × (1 + phí mua), S(x) = x × (1 − trượt giá) × (1 − phí bán − thuế bán). R:R dự kiến = [S(TP1) − B] / [B − S(SL)]. Phí trong cài đặt nhập theo phần trăm. Giá khớp được làm tròn ở bước mô phỏng nên R:R dự kiến vẫn có thể khác kết quả. Vùng vào tối đa dùng phép đảo cùng công thức. Mốc vô hiệu cao hơn giá mua hoặc TP1 thấp hơn giá mua không cho R:R hợp lệ.

## R2 · Chọn chiến thuật, khớp lệnh và sổ forward

- **MF1**. Bảng so sánh một mã ưu tiên cấu hình đủ số lệnh và expectancy dương trên train, rồi sắp theo chỉ tiêu train. Bulk lọc GTGD20 ở cuối train. Strategy Lab mặc định chia mẫu theo thời gian, ưu tiên số lệnh train đạt yêu cầu. Cả ba hiển thị số cấu hình đã thử. Bảng test dùng để báo cáo. Xem nhiều kết quả rồi chọn lại theo test sẽ làm mất tính độc lập.
- **MF6**. Dùng giá đóng phiên trước làm tham chiếu. Biên HOSE/HNX/UPCoM là 7/10/15%. HOSE dùng bước 10 đồng dưới 10.000, 50 đồng từ 10.000 đến dưới 50.000, còn lại 100 đồng. HNX và UPCoM dùng 100 đồng. Thiếu sàn thì dùng HOSE. Mua làm tròn lên, bán xuống sau trượt giá. Khóa chiều bất lợi khi đóng tại hoặc vượt biên và biên độ nến không quá một bước giá, tối đa 0,5% giá đóng. Không khớp trên nến không có giao dịch. Nếu biên thấp của nến này xuyên SL, hệ thống giữ yêu cầu bảo vệ để bán khi giao dịch trở lại. Mức cao của nến này không kích hoạt chốt lời. Phiên trần bị khóa làm mất cơ hội mua. Phiên sàn bị khóa giữ yêu cầu thoát đến giá có thể bán. Giá có thể vượt xa SL.
- **MF8**. Bốn trạng thái READY, PROBE, WAIT, BLOCKED dùng chung giữa Scanner và Khuyến nghị. Đường Scanner đã qua Focus được xét trước. Cấu trúc có thể phát ticket riêng nếu qua kiểm tra dữ liệu, thanh khoản, chính sách và rủi ro. Chart và báo cáo nghiên cứu vẫn giữ tín hiệu gốc để truy vết. Nến tạm tính chỉ phục vụ quan sát. Nến lấy trước giờ chốt cần tải lại sau 16 giờ. Mẫu hình cổ phiếu đã chốt vẫn xem được khi thiếu CMF chỉ số.
- **HV1**. Chỉ ghi READY/PROBE của lượt quét thật, trước giới hạn hiển thị, cùng ngày VNINDEX, đúng cấu hình và tham chiếu giá điều chỉnh VNĐ. Lưu nguồn, điểm, trạng thái, mức giá, chi phí, playbook, regime, thời điểm biết dữ liệu và lúc quan sát. Khóa mã/phiên trong một giao dịch IndexedDB giữ bản đầu kể cả khi hai tab cùng ghi. Không nhập lại tín hiệu lịch sử hoặc demo. Sổ tách khỏi nhật ký cũ. Chấm lại bằng chuỗi nến mới khi mở bảng. Đổi nhà cung cấp, thay giá gốc sau điều chỉnh hoặc lệch lịch sẽ báo thiếu dữ liệu.

## R3 · Kiểm định, điểm T+ và VSA

- **HV2**. Xét đúng giá mở phiên kế tiếp trong vùng và giá sau trượt, làm tròn cũng phải nằm trong vùng. Không khớp thì không thử lại. Tính từ phiên mua là 0, mặc định được bán từ phiên 3. Ghi rào đầu tiên TP1, SL hoặc hết hạn. Nếu cùng một nến chạm cả SL và TP1 thì ưu tiên SL. Khi chưa được bán hoặc bị khóa, giữ nhãn rào và bán ở giá mở phiên đủ điều kiện kế tiếp. Gap dưới SL dùng giá mở xấu hơn. Hết hạn bình thường dùng giá đóng. Khi chưa bán được thì giữ trạng thái chờ. Replay không dùng các phiên ngoài phân đoạn để đóng lệnh. Chỉ số này đo từng ticket riêng, không áp dụng phân bổ vốn và khớp một phần như trình mô phỏng danh mục.
- **ME1**. STRENGTH-1 đã có xu hướng, RS20/60, CMF20, cân bằng khối lượng, thanh khoản và điều chỉnh khi quá xa nền. T+ dùng sức mạnh 16/28 và mẫu hình D 12/28. Loại các phần cộng riêng cho Focus, thực thi, CMF20, RS20 và khoản trừ quá đà lần hai. Focus và quyết định vẫn là cổng. Trọng số theo tương quan cũ giữa hai phần được giữ, chưa ước lượng hiệu quả mới.
- **ME2**. Checklist đếm số tiêu chí dẫn dắt và xác nhận đạt trên tổng số tiêu chí thuộc hai nhóm đó. Bối cảnh hiển thị riêng. Chỉ quyết định mua hoặc thăm dò đủ điều kiện mới có điểm thực thi nội bộ 100. Điểm T+ và tỷ lệ điều kiện là hai thước đo khác nhau.
- **ME3**. Giữ phía cũ khi điểm xu hướng ở đúng biên 30 hoặc 60 và phiên trước lần lượt là giảm mạnh hoặc đi ngang. Điểm biến thiên theo bội 10 nên đây là vùng đệm 5 điểm quanh hai biên. Khoảng trống dữ liệu đặt lại bộ đệm. Độ rộng dùng các mã có đủ 50 phiên chung với VNINDEX và có giao dịch ở phiên cuối. Biến động dùng độ lệch chuẩn mẫu của 20 lợi suất log, xếp phân vị giữa các giá trị bằng nhau trên tối đa 252 cửa sổ, cần ít nhất 20 cửa sổ. Hai chiều này hiển thị độc lập.
- **ME6**. VSA phân phối một nến chỉ cảnh báo. Giữ các cổng độc lập như gãy cấu trúc, thị trường và thiếu thanh khoản. Nến tại biên sàn hoặc trần có cờ riêng và không gán nhãn VSA. SPRING cần xuyên đáy trước. Bảng VSA nhóm theo tín hiệu đã phát. Chưa có cơ sở để khôi phục veto hoặc suy diễn tác động nhân quả.

## R4 · Ngành, công bố và diễn giải

Kết luận ngành dùng chung Market Map. Cần ít nhất 3 mã, phủ ít nhất 70% ngành trong danh sách quét, đủ CMF và không có nến tạm. Ưu tiên theo dõi khi CMF20 dương và đà RS20 so với 5 phiên trước dương. Tỷ trọng GTGD hai cửa sổ 5 phiên là chi tiết phụ. Đổi rổ hoặc đổi khung RS có thể đổi kết quả. Độ phủ luôn tính trên rổ đã chọn.

Số liệu theo quý dùng ngày công bố hợp lệ khi có, nếu thiếu thì dùng ngày kết kỳ cộng 60 ngày lịch. Ngày công bố sai định dạng hoặc trước kỳ bị loại. Ví dụ kỳ 30/06/2026 không có ngày công bố được dùng từ 29/08/2026. Đây là giả định sàng lọc, vẫn có thể có báo cáo chậm hoặc điều chỉnh sau đó. Giá, P/E và P/B hàng ngày theo ngày quan sát. Chưa mở backtest Hold cơ bản khi thiếu dữ liệu từng phiên bản BCTC.

Trên thẻ, **Quan sát** áp dụng cho giá và giá trị khớp, **Suy ra** cho chỉ báo và điểm, **Ước lượng** cho định giá và kinh tế lệnh, **Giả thuyết** cho vùng giá, SL, TP và kịch bản. Nhãn đứng trước số hoặc nhóm số cùng loại. Bảng hiệu chỉnh tách trạng thái theo nhóm điểm, playbook theo regime và cảnh báo VSA. Tỷ lệ lãi ròng chỉ hiển thị từ 30 lệnh đã đóng mỗi ô. Lệnh chờ, không khớp, thiếu dữ liệu và bán trễ chưa đóng không làm tăng mẫu số.

## Hạn chế và rủi ro hồi quy

- Thứ hạng, số mã đạt cổng, số ticket và mức lỗ có thể đổi ngay cả trên cùng dữ liệu. Mẫu lợi suất nhiều mã cùng phiên hoặc cùng mã chồng lấn chưa độc lập. Rổ hiện tại thiếu mã hủy niêm yết. Chưa có walk-forward đầy đủ.
- Dữ liệu ngày không thể tái dựng hàng chờ, độ sâu, giá tham chiếu đặc biệt ngày giao dịch không hưởng quyền hoặc thứ tự nội phiên. Dùng giá điều chỉnh có thể nhận nhầm phiên khóa. Khi thiếu sàn, sổ forward dùng HOSE. Khai báo sàn trong kiểm định danh mục nếu biết.
- IndexedDB giới hạn theo thiết bị, trình duyệt và địa chỉ truy cập. Xóa dữ liệu trang sẽ mất sổ. Không có máy chủ ký xác thực hay tự quét khi đóng ứng dụng. Dữ liệu giá về sau có thể được nhà cung cấp sửa.
- Khảo sát toàn kỳ, replay lịch sử và mô phỏng ngẫu nhiên không thay thế quan sát forward thật. Chỉ kết luận về tỷ lệ trên nhóm đủ mẫu sau khi xem độ phủ, số cấu hình đã thử và chi phí.
- R5 chỉ là đề xuất nghiên cứu gồm MAX/FOMO, time-stop, RS ngành 63 phiên điều chỉnh biến động, z-score nỗ lực–kết quả, VCP pullback và dòng ngoại/tự doanh. Không thêm các tín hiệu này vào ứng dụng. Đề xuất kiểm chứng ít nhất hai regime và 30 lệnh mỗi ô trước khi xét thay đổi.

## Chạy lại

Dùng Node 24. Kiểm thử tự động chạy ngoại tuyến sau khi cài phụ thuộc.

```sh
npm ci
npm test
npm run build
npm run check:size
npm run package:release
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium npm run test:ui
node --import tsx --test tests/quant-reliability.test.ts tests/forward-reliability.test.tsx tests/recommend-engine.test.ts tests/method-fit.test.ts
```

Nếu dùng Chromium của Playwright, cài bằng `npx playwright install chromium` rồi chạy `npm run test:ui`. Hai lệnh dưới gọi nguồn công khai. Phiên và kết quả có thể thay đổi theo ngày chạy.

```sh
node --use-system-ca --use-env-proxy --import tsx tests/live-smoke.ts
node --use-system-ca --use-env-proxy --import tsx scripts/replay-reliability.ts
```
