# T+ Lab v1.103.0 · Từ nhịp thị trường đến kế hoạch từng mã

**Tổng quan → Khuyến nghị phiên** hiển thị tối đa hai mã cho mỗi kỳ hạn sau khi phân tích xong. Bấm mã để mở biểu đồ. Nếu có bản lưu cùng trình duyệt, trang dùng lại bản lưu. Khi chưa có giá, chọn **Quét**. Màn hình chặn khuyến nghị nếu còn nến tạm tính, phiên báo cáo lệch ngày chốt hoặc phiên thực đã cũ trên 7 ngày lịch.

| Mục | Cách sử dụng |
| --- | --- |
| T+ | Đọc chiến thuật, điều kiện mua hoặc thăm dò, vùng giá, điểm dừng và TP1. Khi chưa có mã đạt, hệ thống có thể hiện một mã **Chờ** cùng lý do. |
| Hold | Phân biệt **Theo dõi PTKT**, **Chờ về vùng**, **Trong vùng** và **Gom khi có cầu**. Giá trên thẻ theo nghìn đồng/CP. |
| Sức khỏe thị trường | Chọn từng pha để xem ngành, tài sản và biến số cần kiểm chứng. Nhãn hiện tại giữ nguyên khi xem pha khác. Bấm **Chi tiết** ở Nhịp thị trường để vào **T+ Scanner → Market Health**. |
| Tâm lý | Di chuột, chạm hoặc dùng phím mũi tên, Home và End để đọc điểm, VNINDEX, các thành phần và so sánh tại một phiên. |
| Amihud | Nhập nhiều mã như `CTS, BSI, SSI, VIX, VCB` để so độ nhạy khi tăng và khi giảm. Chỉ các mã trong rổ có đủ dữ liệu mới xuất hiện. |
| Thanh khoản | Ngưỡng GTGD bình quân mặc định 5 tỷ đồng, bật sẵn. Bảng RVOL và bản đồ dùng chung giá trị trong phiên giao diện. Bỏ chọn để xem cả mã thiếu GTGD TB20. |

Công thức và ngưỡng dưới đây là giả thuyết sàng lọc. Chưa kiểm định lợi suất ngoài mẫu sau thuế, phí và trượt giá. Mọi phép đo độ rộng, dòng tiền và ngành đều phụ thuộc danh sách quét. Mã từng bị hủy niêm yết hay đã rời rổ có thể vắng mặt khi dựng lại lịch sử.

### Ảnh giao diện

Ảnh chụp ở chế độ Demo với 26 mã, 800 nến. Ví dụ này chưa có mã T+ đủ điều kiện. Trong Market Health, người xem đang tham khảo pha Phục hồi trong khi kết quả đo vẫn là Chưa rõ pha.

[Tổng quan](preview-v1.103/overview.jpg) · [Tâm lý](preview-v1.103/sentiment.jpg) · [Market Health](preview-v1.103/health.jpg) · [Amihud trên điện thoại](preview-v1.103/amihud-mobile.jpg)

## 1. Tâm lý 0–100

[Thiết kế CNN](https://www.cnn.com/markets/fear-and-greed) sử dụng bảy tín hiệu với trọng số bằng nhau. Phiên bản nội bộ dùng giá và khối lượng Việt Nam, không lấy điểm CNN hoặc giả lập VIX, quyền chọn, chênh lệch lợi suất trái phiếu Mỹ. Không có chuỗi VN30 đồng bộ trong lượt quét mặc định nên dùng mức tham gia so với VNINDEX thay cho dòng tiền trú ẩn bluechip.

| Thành phần | Điểm |
| --- | --- |
| Động lượng VNINDEX | Phân vị của `đóng cửa / SMA125 − 1` |
| RSI14 | RSI Wilder trên VNINDEX. Khi giá đứng yên trọn 14 thay đổi, lấy 50 |
| Biến động | 100 trừ phân vị độ lệch chuẩn mẫu của 20 lợi suất log ngày |
| Độ rộng MA50 | Tỷ lệ phần trăm mã đóng trên SMA50 |
| Đỉnh / đáy 52 tuần | `100 × H / (H + L)` với H, L là tổng lượt vượt đỉnh hoặc thủng đáy 252 phiên trước trong 5 phiên. Không có cực trị thì bỏ thành phần |
| Giá trị mã tăng / giảm | `100 × GT tăng / (GT tăng + GT giảm)` cộng 10 phiên, bỏ đứng giá. Dùng giá đóng × KL xuyên suốt vì GTGD khớp có lịch sử ngắn hơn |
| Sức mạnh tương đối | Tỷ lệ phần trăm mã có lợi suất 20 phiên vượt VNINDEX |

Phân vị dùng tối đa 252 quan sát đến ngày xem, tối thiểu 60, đồng hạng lấy trung điểm. Mỗi thành phần theo rổ cần ít nhất 5 mã và 70% danh sách trong từng phiên liên quan. Một khoảng trống lịch làm khởi động lại cửa sổ của mã đó. Điểm chung là trung bình làm tròn của ít nhất 5 thành phần, bắt buộc có độ rộng MA50. Ngắt đường biểu đồ khi thiếu điểm.

Các vùng lần lượt là 0–24 cực kỳ sợ hãi, 25–44 sợ hãi, 45–55 trung lập, 56–75 tham lam, 76–100 cực kỳ tham lam. Cửa sổ 3 tháng, 6 tháng và 1 năm dùng 63, 126 và 252 phiên. Tỷ lệ cực đoan chỉ chia cho các phiên đủ mẫu. Thành phần khả dụng có thể thay đổi giữa các phiên.

Nguồn tham khảo gồm [RSI của Fidelity](https://www.fidelity.com/learning-center/trading-investing/technical-analysis/technical-indicator-guide/RSI), [độ rộng MA](https://chartschool.stockcharts.com/table-of-contents/market-indicators/percent-above-moving-average) và [Record High Percent](https://chartschool.stockcharts.com/table-of-contents/market-indicators/high-low-index). Cửa sổ 5 phiên cộng lượt là lựa chọn riêng của ứng dụng, khác cách làm mượt 10 ngày của StockCharts.

## 2. Amihud và điều kiện dòng tiền

[Amihud (2002), công thức (1)](https://www.cis.upenn.edu/~mkearns/finread/amihud.pdf) lấy trung bình tỷ số tuyệt đối lợi suất ngày trên giá trị giao dịch. Đổi đơn vị sang **điểm cơ bản trên một tỷ đồng** để so mã Việt Nam.

```text
r[t] = close[t] / close[t−1] − 1
impact[t] = 10 000 × |r[t]| / (GTGD[t] / 1 000 000 000)
ILLIQ20 = trung bình impact[t] của những phiên hợp lệ
```

Ví dụ, tăng 1% với 1 tỷ đồng cho 100 điểm cơ bản/tỷ, giảm 2% với 4 tỷ cho 50. Hai phiên đóng góp bình quân 75. Đảo thứ tự chia và lấy trung bình sẽ làm thay đổi kết quả.

- Dùng 21 nến khớp lịch VNINDEX để có 20 lợi suất. Cần ít nhất 15 phiên có giá, khối lượng và GTGD dương. Phiên đứng giá có giao dịch góp 0 vào bình quân chung. Phiên không khớp bị bỏ qua.
- Ưu tiên GTGD khớp VNDirect. Nếu thiếu cả một ngày, toàn cửa sổ mã dùng đóng cửa × KL, có dấu ≈. Giá đã điều chỉnh có thể khiến ước lượng khác giá trị khớp thực. Mã có giá gốc chưa điều chỉnh được cảnh báo. Dữ liệu ghi rõ chưa xác minh bị loại khỏi Amihud.
- Cột tăng và giảm là hai bình quân có điều kiện `r > 0` và `r < 0`. Mỗi chiều cần 4 quan sát. P là phân vị giữa các mã cùng cơ sở GTGD, cần 5 mã cùng chiều. Loại giá gốc và trường hợp một ngày chiếm hơn nửa tổng tác động khỏi phân vị. P75 trở lên là nhạy, P25 trở xuống là ít nhạy.
- [Brennan và cộng sự (2012)](https://ideas.repec.org/a/eee/jfinec/v105y2012i3p523-541.html) nghiên cứu riêng thanh khoản lệnh mua và bán. Dữ liệu ngày ở đây chỉ quan sát dấu lợi suất. Dấu đó không xác định bên chủ động, thao túng, số tiền cần để đẩy giá hay chi phí khớp của một lệnh cụ thể. Sự kiện quyền, tin riêng và trần sàn có thể làm méo kết quả.

**Dòng tiền** dùng tổng GTGD bình quân 5 phiên gần nhất chia tổng bình quân 20 phiên ngay trước đó trên cùng các mã, mỗi mã giữ cùng cơ sở trong 25 phiên. Cần ít nhất 5 mã, phủ 70% rổ. Dưới 0,8× là yếu, trên 1,2× là mạnh.

| Hoàn cảnh | Ưu tiên trên Tổng quan |
| --- | --- |
| Phân vị giảm ≥ 75 | Hạ ưu tiên do rủi ro thoát, kể cả khi tăng cũng nhạy |
| Dòng tiền yếu | Chỉ tăng ưu tiên nếu phân vị tăng ≥ 75, giảm < 75, giá tăng, RVOL20 ≥ 1,3 và GTGD TB20 ≥ 5 tỷ. Chờ kiểm định lại |
| Dòng tiền mạnh | Ưu tiên mã có phân vị giảm ≤ 25, tăng < 75 và GTGD TB20 ≥ 5 tỷ |
| Tín hiệu thiếu hoặc trung tính | Giữ thứ tự gốc nếu không có cảnh báo giảm |

Lớp ưu tiên sắp lại nhóm T+ đã vượt bộ lọc trong báo cáo. Giữ nguyên điểm, ticket, trạng thái thăm dò, mã bị chặn và sổ forward. Cổ phiếu nhạy với dòng tiền có thể rất khó thoát. Vốn hóa nhỏ không tự động tạo ưu thế.

**Bộ lọc hiển thị** xét GTGD TB20 gồm ngày chốt trước khi lấy top 100 theo khối lượng, 60 theo GTGD khớp, 40 theo RVOL20 trên bản đồ và 40 ở bảng giá RVOL. Riêng mẫu số RVOL20 lấy 20 phiên trước, loại ngày chốt. Ngưỡng tùy chỉnh chỉ tác động giao diện, không nới tiêu chuẩn vào lệnh.

## 3. Chu kỳ cổ phiếu và vĩ mô

[OECD](https://www.oecd.org/en/data/indicators/composite-leading-indicator-cli.html) xem xét điểm ngoặt của hoạt động kinh tế quanh xu thế dài hạn. [Fidelity](https://www.fidelity.com/viewpoints/investing-ideas/sector-investing-business-cycle) mô tả bốn giai đoạn kinh tế và tính luân chuyển ngành trong lịch sử Mỹ. T+ Lab dùng năm tình huống **thị trường cổ phiếu** để tách tạo đáy và phục hồi. Đường cong chỉ minh họa thứ tự. Thị trường có thể bỏ pha, quay lại pha cũ hoặc chưa đồng thuận.

Cần 200 phiên VNINDEX và tối thiểu 5 mã, 70% danh sách có MA200 và đủ so sánh MA50 với 5 phiên trước. Mỗi mã dùng đoạn liên tiếp theo lịch chỉ số. Độ rộng là % mã trên từng MA. Đỉnh và đáy mới xét high/low so 20 phiên trước. Breakout cần đóng vượt đỉnh, RVOL20 ≥ 1,3 và đóng ở 35% trên của nến. Tín hiệu thất bại khi có phiên đóng lại dưới mốc phá trong 5 phiên kế tiếp. Cảnh báo khi có ít nhất 10 sự kiện đủ kỳ trong cửa sổ 20 phiên và ít nhất một nửa thất bại.

Kiểm tra lần lượt theo bảng. Khi không có điều kiện phù hợp, hiển thị **Chưa rõ pha**.

| Giả thuyết | Tiêu chí |
| --- | --- |
| Chậm lại | VNINDEX trên MA200, độ rộng MA50 giảm ít nhất 3 điểm % trong 5 phiên và đáy mới nhiều hơn đỉnh mới. Hoặc vẫn trên MA200 nhưng dưới MA50, độ rộng giảm và có cảnh báo breakout |
| Mở rộng | VNINDEX > MA50 ≥ MA200, độ rộng MA50 ≥ 55%, MA200 ≥ 50%, đỉnh mới ≥ đáy mới và không có cảnh báo breakout |
| Phục hồi | VNINDEX trên MA50, độ rộng MA50 ≥ 40%, đỉnh mới nhiều hơn đáy, không có cảnh báo breakout và có lan tỏa |
| Tạo đáy | VNINDEX ≤ MA200, độ rộng MA50 < 50%, đỉnh mới ≥ đáy mới và có lan tỏa |
| Thu hẹp | VNINDEX dưới cả MA50 và MA200, độ rộng MA50 < 40%, MA200 < 50%, đáy mới nhiều hơn đỉnh |

Lan tỏa cần chỉ số tăng 5 phiên, tỷ lệ trên MA50 cùng mẫu tăng ít nhất 3 điểm % và độ rộng MA20 cao hơn MA50. Ngành được xác nhận bằng giá khi trung bình lợi suất 20 phiên vượt VNINDEX, ít nhất một nửa mã trên MA50, từ 3 mã và phủ 70% nhóm. Danh mục ngành và tài sản cho mỗi pha chỉ là gợi ý nghiên cứu, tách khỏi kết quả ngành thực tế. Đối chiếu giá hàng hóa với doanh nghiệp hưởng lợi hay chịu chi phí đầu vào. Với vàng, xem thêm lãi suất thực, tỷ giá và chênh lệch nội địa.

**Vĩ mô** dùng tệp đã nhập tại Fundamental & Hold → Chu kỳ & tích sản. [Mẫu định dạng](examples/macro-nso-2026-09.json) chỉ minh họa. Hai bảng sức khỏe đọc dữ liệu lưu trên trình duyệt, không tự điền số liệu mẫu vào phiên thật. Quy tắc [macroAt](../src/cycle/monitor.mjs) chỉ nhận phiên bản đã công bố tại ngày chốt, kiểm tra tuổi theo chuỗi và cần hai kỳ để tính hướng. Ba nhóm xét lãi huy động, liên ngân hàng và OMO, tín dụng và M2, lãi suất quốc tế, lợi suất, tỷ giá và CPI. Mỗi nhóm cần hai tín hiệu. Bình quân ba nhóm trên 0,25 là nới lỏng, dưới −0,25 là thắt chặt. GDP, FDI và đầu tư công bổ sung bối cảnh ngành. Tra [Cục Thống kê](https://www.nso.gov.vn/du-lieu-va-so-lieu-thong-ke/) và [Ngân hàng Nhà nước](https://www.sbv.gov.vn/) để đối chiếu nguồn và ngày công bố. Dữ liệu vĩ mô có thể xác nhận hoặc cảnh báo rủi ro, không thay thế tín hiệu giá.

## 4. Hold tích sản và cổ tức tiền mặt

Vào **Khuyến nghị tổng hợp → Hold dài hạn → PTKT + cơ bản**, chọn **Đồng bộ cơ bản danh sách đang quét** và **Quét cổ tức**. Có thể quét lịch quyền trong Fundamental & Hold. Tổng quan đọc lại lịch trên cùng trình duyệt. Nếu thiếu dữ liệu thì ứng viên kỹ thuật vẫn có thể xuất hiện với nhãn theo dõi.

1. Giữ điều kiện Hold hiện hành trên nến tuần và tháng đã đóng, MA20, điểm kỹ thuật, chất lượng và định giá theo ngành. Giá hiện tại phải ở vùng giao giữa dải hỗ trợ và trần định giá.
2. Đo vị thế bằng `(đóng cửa − đáy 252) / (đỉnh 252 − đáy 252)`. Ưu tiên tối đa 60%, đáy 20 phiên gần nhất không thấp hơn đáy 20 phiên trước và nền chưa bị đánh dấu gãy.
3. Dùng [lịch quyền](../src/hold/dividends.mjs) đã công bố và qua ngày không hưởng quyền. Cộng tiền 12 tháng trên mỗi CP sau quy đổi cổ tức cổ phiếu và cổ phiếu thưởng. Chia cho giá gốc VND đúng phiên. Loại quyền tương lai, lịch thiếu, giá lệch ngày và dữ liệu mâu thuẫn khỏi nhóm ưu tiên.
4. Cần ghi nhận quyền tiền mặt ở cả ba năm dương lịch trước, tỷ suất từ 4% đến dưới 10%. Mốc 10% là ngưỡng kiểm tra khoản bất thường. Ưu tiên ứng viên đủ điều kiện trước khi cắt danh sách, giữ nguyên điểm tài chính và kỹ thuật.

Đây là tỷ suất lịch sử trước thuế, dựa trên quyền đã ghi nhận. Kiểm tra ngày thực trả, khả năng tạo tiền, nợ và tính lặp lại của khoản chi. [Fidelity về cổ tức](https://www.fidelity.com/learning-center/investment-products/stocks/why-dividends-matter) trình bày vai trò dòng thu nhập và tăng trưởng cổ tức. Ngưỡng 4%, 10%, 60% và các mốc độ rộng, phân vị là lựa chọn nội bộ, chưa có bằng chứng tối ưu cho thị trường Việt Nam.
