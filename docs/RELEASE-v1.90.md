# T+ Lab v1.90 · Kiểm định tín hiệu và trọng số

**Giữ nguyên các bộ trọng số hiện hành.** Kết quả dưới đây đo lợi suất giả định sau tín hiệu trên một rổ nhỏ. Chưa có căn cứ để tăng tỷ trọng, thay ngưỡng mua hay dùng kết quả làm kỳ vọng lợi nhuận.

## Thử nghiệm trên giá VNDirect đến ngày 11/12/2026

Chọn 12 mã và gán nhóm để so sánh nội bộ. CNTT có FPT, CMG, ELC. Thép có HPG, HSG, NKG. Chứng khoán có VND, SSI, VIX. Ngân hàng có ACB, TCB, MBB. Cổ phiếu dùng OHLC điều chỉnh, VNINDEX dùng điểm chỉ số. Mỗi chuỗi có 1.000 nến, riêng ELC và VIX có 999.

Xét 500 phiên từ 06/12/2024 đến 11/12/2026 với tối đa 800 nến lịch sử tại mỗi ngày. Tập xác thực bắt đầu 26/02/2026, tập kiểm tra cuối bắt đầu 21/07/2026. Phí mua 0,15%, bán 0,15%, thuế bán 0,10% và trượt giá 0,10% mỗi chiều. Chạy bước 5 trước, sau đó chạy toàn bộ từng ngày để kiểm tra độ nhạy khi tín hiệu chỉ kéo dài một phiên. Hai lần dùng cùng dữ liệu và tập kiểm tra cuối nên không phải hai lần xác nhận độc lập.

Có giá đúng ngày xét ở 5.998 trong 6.000 lượt mã và ngày. ELC thiếu 16/10/2025, VIX thiếu 05/03/2026. Chạy từng phiên ghi nhận 3.933 lượt tín hiệu thuộc các nhóm, mỗi lượt xét 5 kỳ. Trong 19.665 lượt theo dõi, 18.004 đủ kỳ, 1.214 vượt ranh giới thời gian, 392 chưa tới hạn và 55 thiếu giá. Các con số này có tính trùng mã, trùng ngày và trùng nhóm, không thể diễn giải thành số giao dịch độc lập.

Bước 5 cho 3.560 lượt đủ kỳ và 370 lượt bị loại. Tín hiệu và kết quả từng ngày chung khớp giữa hai lần chạy. Đã tính lại ngày vào, ngày ra, tỷ suất sau phí, VNINDEX và đối chứng ngành trực tiếp từ giá gốc để đối chiếu cả hai lần.

### Tập kiểm tra cuối, kỳ 5 phiên

Bảng dùng toàn bộ ngày xét. Cột cuối ghi số mẫu khi lấy bước 5 để đối chiếu. “So chỉ số” được tính theo điểm phần trăm.

| Nhóm | Mẫu / ngày | Thắng | Ròng TB | Trung vị | So chỉ số | Tăng chi phí | Mẫu bước 5 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| T+ đủ điều kiện | 0 / 0 | — | — | — | — | — | 0 |
| T+ thăm dò | 0 / 0 | — | — | — | — | — | 0 |
| T+ chờ | 10 / 9 | 40,00% | -1,34% | -1,04% | 0,28 | -1,83% | 2 |
| Vùng mua gom | 208 / 73 | 29,81% | -1,76% | -2,00% | -0,44 | -2,25% | 42 |
| Hold kỹ thuật | 70 / 60 | 40,00% | -1,11% | -1,04% | -0,86 | -1,60% | 16 |
| Đảo chiều | 190 / 79 | 38,42% | -0,44% | -1,10% | 0,19 | -0,94% | 42 |
| Scanner mua | 0 / 0 | — | — | — | — | — | 0 |
| Breakout có RVOL | 3 / 3 | 0,00% | -2,66% | -1,91% | -3,38 | -3,15% | 0 |
| Spring đã test | 0 / 0 | — | — | — | — | — | 0 |
| SOS có LPS | 0 / 0 | — | — | — | — | — | 0 |
| VSA hấp thụ, test, SOS | 0 / 0 | — | — | — | — | — | 0 |
| Phân kỳ RSI dương | 3 / 3 | 66,67% | 2,10% | 3,61% | 2,72 | 1,59% | 0 |
| FVG/OB có kích hoạt | 0 / 0 | — | — | — | — | — | 0 |
| Nền và cầu bền | 1 / 1 | 100,00% | 1,54% | 1,54% | 3,70 | 1,03% | 0 |

### Thứ hạng qua ba tập thời gian

Kỳ 5 phiên, bước 1. Mỗi ô ghi bộ hiện hành trước và bộ chia đều sau.

| Nhóm | Tập | Ngày so hạng | Spearman | Top 1 ròng | Ngày so Top |
| --- | --- | ---: | ---: | ---: | ---: |
| T+ chờ | Phát triển | 18 | 0,295 / 0,252 | 1,40% / 1,27% | 18 |
| Vùng mua gom | Phát triển | 135 | 0,039 / 0,021 | -0,73% / -0,97% | 135 |
| Vùng mua gom | Xác thực | 58 | -0,030 / 0,026 | -1,67% / -1,33% | 58 |
| Vùng mua gom | Kiểm tra cuối | 40 | 0,189 / 0,151 | -1,03% / -1,14% | 40 |
| Hold kỹ thuật | Phát triển | 188 | 0,038 / 0,054 | 0,17% / 0,69% | 188 |
| Hold kỹ thuật | Xác thực | 15 | 0,064 / -0,022 | -2,44% / -2,56% | 15 |
| Hold kỹ thuật | Kiểm tra cuối | 0 | — / — | -0,90% / 0,02% | 1 |
| Đảo chiều | Phát triển | 34 | -0,085 / 0,133 | -1,80% / -1,35% | 34 |
| Đảo chiều | Xác thực | 57 | 0,115 / 0,116 | -0,78% / -0,85% | 57 |
| Đảo chiều | Kiểm tra cuối | 33 | 0,208 / 0,144 | 0,57% / -0,14% | 33 |

### Ý nghĩa khi sử dụng

- **Vùng mua gom** có lợi suất ròng trung bình âm ở cả ba tập khi theo dõi 5 phiên. Ở tập cuối, lấy mẫu cách 5 phiên cho trung bình −1,63% trên 42 lượt. Xét mọi phiên cho −1,76% trên 208 lượt. Thứ hạng hiện tại nhỉnh hơn cách chia đều trong tập cuối, nhưng kém hơn ở tập xác thực. Ngay cả hạng nhất của hai bộ cũng đều âm ở tập cuối.
- **Đảo chiều** kém ổn định giữa các trạng thái thị trường. Trong tập cuối, 116 lượt ở trạng thái giảm mạnh có trung bình +0,78%, còn 33 lượt ở trạng thái giảm có trung bình −2,18%. Việc chọn riêng nhóm thuận lợi sau khi xem kết quả dễ làm đánh giá quá lạc quan. Cần kiểm tra lại trên các giai đoạn mới.
- **T+ đủ điều kiện** chỉ có 13 lượt đủ kỳ 5 phiên ở tập phát triển, 1 ở tập xác thực và 0 ở tập cuối. Chưa thể so sánh thứ hạng T+ với cách chia đều. Không có mẫu không đồng nghĩa với lợi suất bằng 0.
- **Tín hiệu ngắn** dễ biến mất khi lấy mẫu thưa. Ba tín hiệu breakout và ba phân kỳ RSI dương trong bảng chỉ xuất hiện khi xét từng phiên. Không nên dùng ba lượt để chọn quy tắc. Tập cuối cũng chỉ thuộc năm 2026 nên chưa thể kết luận về độ ổn định qua nhiều năm trên dữ liệu ngoài mẫu.

## Cách dùng

1. Quét giá thật trong Scanner để có VNINDEX cùng các mã muốn xét. Cần tối thiểu 349 nến VNINDEX đã đóng. Nếu có cảnh báo bản lưu cũ chưa ghi cơ sở giá, hãy quét lại.
2. Mở **Strategy Lab → Kiểm định tín hiệu và trọng số**. Nhập danh sách mã hoặc để trống để dùng toàn bộ cổ phiếu đã tải. Chọn số phiên xét, bước lấy mẫu và số nến lịch sử tối đa tại mỗi ngày xét.
3. Chạy thử trên vài mã trước. Bước 1 xét từng phiên. Bước 5 lấy một ngày sau mỗi 5 phiên, bắt đầu từ ngày đầu. Có thể hủy lượt chạy. Kết quả hoàn tất được giữ riêng với cấu hình tại lúc bấm chạy.
4. Chọn tập thời gian, kỳ theo dõi và hàng tín hiệu. Xem nhóm nào có lãi sau phí, hơn kém chỉ số và ngành bao nhiêu, có bao nhiêu ngày đủ để so hạng. Kiểm tra mức phân tán theo năm và trạng thái thị trường.
5. **Xuất JSON** lưu thông tin nguồn, cấu hình, điểm thành phần, từng lượt xuất hiện, kết quả và lý do bị loại. Giữ cả bản giá gốc nếu cần tái lập. Kết quả không tự ghi vào Scanner hoặc cấu hình tài khoản.

Mặc định, các cổ phiếu phải có dữ liệu điều chỉnh đã xác minh. Chỉ bật tùy chọn khảo sát giá thô hoặc chưa xác minh nếu hiểu ảnh hưởng của chia tách, cổ tức và quyền mua. Chương trình từ chối dữ liệu demo kể cả khi bật tùy chọn này.

### Chạy bằng dòng lệnh

Từ thư mục gốc, dùng bản lưu Scanner có trường `feeds` chứa VNINDEX và cổ phiếu. Có thể thêm `sectors` ở cấp ngoài cùng, ánh xạ mã sang mã ngành. Ví dụ `{"HPG":"Thép","HSG":"Thép","NKG":"Thép"}`. Nếu thiếu ngành, trường so sánh tương ứng để trống.

```sh
npm ci
npm run audit:weights -- snapshot.json ket-qua-ngay.json 500 1 800
npm run audit:weights -- snapshot.json ket-qua-buoc-5.json 500 5 800
```

Ba tham số số lần lượt là số phiên xét, bước lấy mẫu và số nến lịch sử tối đa. Mặc định lần lượt là 300, 10 và 800. Thêm `--allow-unverified` ở cuối để khảo sát riêng dữ liệu chưa xác minh. Tệp đầu ra phải là tên mới. Lệnh dùng cấu hình mặc định của ứng dụng và ghi cả `report` lẫn `summary`. Trên giao diện, phí và quy tắc lấy từ cài đặt hiện hành. Hai kết quả chỉ so sánh trực tiếp được khi cùng nguồn, lịch sử, nhóm ngành và cấu hình.

## Cách tính

- **Thời điểm xét.** Lấy lịch D1 đã đóng từ VNINDEX. Chừa 249 nến khởi tạo, rút ngắn số phiên xét nếu cần. Cắt lịch sử tại từng ngày rồi gọi lại Scanner và Khuyến nghị với đồng hồ 16 giờ 15 ở Việt Nam. Mã thiếu ngày xét hoặc ít hơn 250 nến được ghi vào `scans[].missing`. Không mang dữ liệu giao dịch bổ sung hay báo cáo tài chính hiện tại vào quá khứ.
- **Chia thời gian.** Tập phát triển chiếm 60% số phiên, xác thực 20%, kiểm tra cuối 20%. Không xáo trộn. Loại các lượt có ngày thoát rơi sang tập sau. Các cửa sổ cùng tập có thể chồng nhau. Đây là phép chia theo thời gian cho một bộ quy tắc cố định. Việc xem kết quả rồi điều chỉnh nhiều lần sẽ làm mất ý nghĩa của tập kiểm tra cuối.
- **Tín hiệu.** Sáu nhóm đầu là T+ đủ điều kiện, thăm dò, chờ, Vùng mua gom, Hold kỹ thuật và Đảo chiều. Lấy các mã đủ điều kiện trước giới hạn số dòng hiển thị. Tám nhóm còn lại là Scanner mua, breakout có RVOL từ 1,3, Spring có test, SOS có LPS, VSA hấp thụ–test–SOS, phân kỳ RSI dương mới xác nhận, FVG/OB được kích hoạt và nền có cầu bền. Cùng mã có thể được tính vào nhiều nhóm hoặc lặp lại nhiều ngày.
- **Kết quả sau tín hiệu.** Giả định mua tại giá mở cửa phiên kế tiếp và bán tại giá đóng cửa phiên thứ 3, 5, 10, 20 hoặc 40. Trượt giá trước, tính phí và thuế trên giá khớp. Kịch bản tăng chi phí nhân đôi phí mua, phí bán và trượt giá, giữ nguyên thuế. MFE và MAE trong bảng này là biên **ròng** tốt nhất trên giá cao nhất và xấu nhất trên giá thấp nhất, có tính mốc 0%. Nhật ký cũ vẫn ghi biên giá thô so với giá vào sau trượt giá.
- **Dữ liệu thiếu.** Cần khớp từng phiên VNINDEX. Kết quả thiếu nến hoặc có nến cổ phiếu khối lượng bằng 0 bị tách riêng. Không dịch ngày mua hoặc ngày bán để lấp chỗ trống. Nếu cả VNINDEX và mã cùng thiếu một ngày thì riêng hai chuỗi này không phát hiện được.
- **So sánh.** Tính chênh lệch với VNINDEX cùng ngày, cùng giả định phí. Với ngành, loại chính mã và yêu cầu ít nhất hai mã khác cùng ngành, tất cả có đủ kết quả. So hạng trên cùng tập ứng viên đã qua bộ lọc với ngưỡng hiện hành. Bộ điểm đối chứng chia đều trọng số các thành phần chuẩn hóa và giữ nguyên phần phạt T+ khi giá giãn xa. Phép thử chỉ đánh giá thứ tự của các mã đã lọt qua bộ lọc.
- **Độ tin cậy.** Mỗi ngày so hạng cần ít nhất ba mã cùng nhóm có đủ kết quả và cả hai điểm số. Bỏ ngày có bất kỳ kết quả nào bị loại trong nhóm và kỳ đó. Spearman dùng hạng trung bình khi bằng nhau, bỏ ngày không có biến thiên, rồi lấy trung bình theo ngày. Top 1 lấy trung bình lợi suất của các mã cùng điểm cao nhất. Sụt giảm tính trên chuỗi rổ đồng vốn ghép ở các kỳ rời nhau, chỉ đánh dấu cuối kỳ. Khoảng Wilson 95% có thể hẹp quá mức vì các quan sát phụ thuộc nhau.

Đây là nghiên cứu biến động sau tín hiệu. Không mô phỏng khả năng khớp ticket, dừng lỗ, chốt lời, hạn mức vốn hay thanh toán. Chỉ số là mốc so sánh lý thuyết. Giá điều chỉnh có thể được sửa hồi tố, còn rổ mã và nhóm ngành hiện tại có thiên lệch sống sót. Hold kết hợp cơ bản cần dữ liệu theo đúng ngày công bố nên chưa đưa vào nghiên cứu.

## Đọc tệp kết quả

[Tải bảng 420 dòng](validation-v190.csv) gồm 2 bước lấy mẫu × 3 tập × 5 kỳ × 14 nhóm. [Thông tin nguồn và tham số](validation-v190-sources.json) ghi dấu nhận diện chuỗi, thời điểm tải, trọng số và cài đặt. Repo chỉ lưu thống kê tổng hợp của đợt kiểm định này. Muốn tái lập chính xác cần phiên bản dữ liệu gốc có cùng dấu nhận diện.

| Cột | Ý nghĩa |
| --- | --- |
| `stride`, `segment`, `horizon`, `group` | Bước, tập thời gian, kỳ theo dõi, nhóm tín hiệu |
| `n`, `days`, `symbols` | Lượt đủ kỳ, số ngày tín hiệu và số mã riêng biệt |
| `purged`, `pending`, `missing`, `noTrade` | Vượt ranh giới, chưa tới hạn, thiếu dữ liệu, có phiên khối lượng bằng 0 |
| `mean`, `median`, `win`, `wilsonLow`, `wilsonHigh` | Trung bình, trung vị, tỷ lệ dương và khoảng Wilson của tỷ lệ dương, đơn vị % |
| `mfe`, `mae`, `stress`, `drawdown`, `periods` | Hai biên ròng, lợi suất khi tăng chi phí, sụt giảm cuối kỳ theo %, số kỳ rời nhau |
| `excess`, `sector`, `sectorN` | Chênh lệch so VNINDEX và ngành theo điểm phần trăm, số lượt có đối chứng ngành |
| `baseIC`, `equalIC`, `pairs` | Spearman trung bình của bộ hiện hành và bộ chia đều, số ngày so được |
| `top`, `uniform`, `topDays` | Lợi suất % trung bình của hạng nhất mỗi bộ và số ngày tương ứng |

Ô trống là thiếu dữ liệu hoặc chỉ tiêu không áp dụng. Số 0 là giá trị đo được.
