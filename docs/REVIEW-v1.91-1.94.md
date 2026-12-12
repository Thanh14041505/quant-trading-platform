# Kiểm tra v1.91–v1.94 trên 12 mã và VNINDEX

## Thiết kế và giới hạn

Dùng lại [bản giá VNDirect và tham số v1.90](validation-v190-sources.json), bước 1 và tối đa 800 nến tại từng ngày xét. Cổ phiếu dùng OHLC điều chỉnh. Quy ước cả 12 mã thuộc HOSE trong mô phỏng. Nhóm CNTT gồm FPT, CMG, ELC. Nhóm thép gồm HPG, HSG, NKG. Nhóm chứng khoán gồm VND, SSI, VIX. Nhóm ngân hàng gồm ACB, TCB, MBB.

Quét 500 phiên từ 06/12/2024 đến 11/12/2026. Tập phát triển gồm 300 phiên đầu, xác thực từ 26/02/2026, kiểm tra cuối từ 21/07/2026. Bảng Wyckoff và Market Regime dưới đây dùng tập cuối. Bảng dòng tiền xét thị phần cuối kỳ. Danh mục trình bày cả toàn kỳ và từng tập. Phí mua 0,15%, bán 0,15%, thuế bán 0,10% và trượt giá cơ sở 0,10% mỗi chiều.

Đây là lần chạy kiểm tra phần mềm trên rổ có sẵn. Tập cuối đã được quan sát ở v1.90. Không coi đây là xác nhận độc lập trên dữ liệu mới. Dữ liệu điều chỉnh, sàn và ngành có thể thay đổi theo thời gian. Các lượt trùng ngày hoặc cùng mã có thể phụ thuộc nhau.

## Những điểm cần đọc trước

- Với 100 triệu đồng, Scanner phát 38 tín hiệu mua ngay và 4 tín hiệu thăm dò. Trong 42 lượt, tài khoản cơ sở khớp 16, bỏ 17 lượt mở cửa ngoài vùng và bỏ 9 lượt đã có vị thế. Lợi suất toàn kỳ −3,50%, mức sụt giảm lớn nhất −4,52%. Đối chứng VNINDEX đạt +30,26%. Phần lớn thời gian danh mục có mức sử dụng vốn khác đáng kể so với nắm giữ chỉ số.
- Kịch bản thận trọng khớp 13 lệnh, lợi suất −1,87%. Trượt giá cao hơn làm thay đổi cả tập lệnh đạt R:R và các vị thế đã có vào những ngày sau đó. Khi so hai mức lợi suất, cần tính đến sự khác biệt về tập lệnh.
- Tập kiểm tra cuối không phát sinh lệnh mua ở cả hai kịch bản. 0% là lợi suất tiền mặt trong giả định này. Không thể suy ra hiệu quả giao dịch từ giai đoạn đó.
- Thị phần giao dịch CNTT trong rổ tăng 1,67 điểm phần trăm. Khi loại phiên có thị phần cao nhất ở kỳ mới, mức thay đổi thành −1,15 điểm. Đây là trường hợp đáng kiểm tra trước khi diễn giải dòng tiền đang lan tỏa.
- Trong tập cuối, VSA ở hỗ trợ khi có bối cảnh tích lũy được xác nhận 8 trong 15 lượt đủ kỳ. Mẫu còn nhỏ và có thể chồng lấn. Các lượt VSA không trực tiếp tạo lệnh trong mô phỏng Scanner.

### v1.91 · Chuyển pha và phản ứng VSA trong 5 phiên

| Mốc | Bối cảnh | Đủ / tổng | Tới mốc | Tỷ lệ % | Vô hiệu | Hết hạn | Ròng % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Pha A | Tích lũy | 7 / 7 | — | 0,00 | 0 | 0 | -0,07 |
| Pha A | Phân phối | 5 / 7 | — | 0,00 | 2 | 0 | 2,96 |
| Pha B | Tích lũy | 2 / 2 | — | 0,00 | 1 | 0 | 1,00 |
| Pha B | Phân phối | 1 / 1 | — | 0,00 | 1 | 0 | -2,62 |
| Pha B | Chưa rõ | 1 / 1 | — | 0,00 | 0 | 0 | -1,27 |
| Sự kiện AR → ST | Tích lũy | 7 / 7 | ST ×1 | 14,29 | 0 | 0 | 1,00 |
| Sự kiện AR → ST | Phân phối | 3 / 3 | ST ×1 | 33,33 | 0 | 0 | -3,12 |
| Sự kiện BC → AR | Phân phối | 5 / 7 | AR ×2 | 40,00 | 2 | 0 | 2,96 |
| Sự kiện SC → AR | Tích lũy | 7 / 7 | AR ×2 | 28,57 | 0 | 0 | -0,07 |
| VSA Hỗ trợ | Tích lũy | 15 / 15 | Xác nhận ×8 | 53,33 | 3 | 4 | 1,80 |
| VSA Hỗ trợ | Phân phối | 1 / 2 | — | 0,00 | 0 | 1 | 0,53 |
| VSA Hỗ trợ | Chưa rõ | 17 / 19 | Xác nhận ×5 | 29,41 | 5 | 7 | -0,63 |
| VSA Kháng cự | Phân phối | 2 / 2 | Xác nhận ×1 | 50,00 | 1 | 0 | -0,27 |
| VSA Kháng cự | Chưa rõ | 7 / 8 | Xác nhận ×4 | 57,14 | 1 | 2 | -2,98 |

### v1.92 · Thị phần GTGD khớp lệnh cuối ngày 11/12/2026

Đối chiếu hai nhóm 5 phiên liền nhau. GTGD khớp lệnh có đủ ở 12/12 mã. Không có số liệu khối ngoại hay tự doanh trong bản giá này.

| Ngành | Thị phần % | Δ đpt | Bỏ đỉnh Δ đpt | Mã tăng | HHI | Dẫn đầu | Phân loại |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Chứng khoán | 32,19 | 7,97 | 4,51 | 3/3 | 0,38 | VIX | Tăng diện rộng |
| Thép | 19,68 | 4,97 | 4,04 | 3/3 | 0,62 | HPG | Tăng diện rộng |
| CNTT | 30,55 | 1,67 | -1,15 | 3/3 | 0,86 | FPT | Phụ thuộc đỉnh |
| Ngân hàng | 17,57 | -14,60 | -16,07 | 0/3 | 0,35 | TCB | Giảm tỷ trọng |

### v1.93 · Quy tắc D theo thị trường trong tập kiểm tra cuối

Hiện các quy tắc D có ít nhất một lượt đủ kỳ 5 phiên, xếp theo số lượt. Mỗi ô ghi lợi suất trung bình ròng theo % và số lượt trong ngoặc. Các lượt có thể chồng nhau.

| Quy tắc | Số lượt | Tăng mạnh | Tăng | Đi ngang | Giảm | Giảm mạnh |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| D · MA · rule Backtest Lab | 49 | -1,42 (20) | -2,44 (4) | -5,83 (1) | -3,17 (10) | -2,68 (14) |
| D · Ichimoku / DG · rule Backtest Lab | 45 | -2,35 (8) | -3,98 (4) | -3,11 (1) | -2,35 (15) | -0,21 (17) |
| D · Đáy đảo chiều · lực giảm yếu dần | 43 | -3,63 (5) | -1,23 (3) | -2,23 (1) | -1,03 (11) | 1,91 (23) |
| D · DG D · test thành công | 31 | -2,76 (8) | -2,77 (5) | — | -1,21 (8) | -1,49 (10) |
| D · MA · hồi MA9/20 | 23 | -1,54 (10) | — | -5,83 (1) | -2,03 (8) | 0,90 (4) |
| D · DG W · test thành công | 17 | -3,99 (3) | — | — | -1,08 (1) | 0,34 (13) |
| D · MA + Ichimoku + flow · rule Lab | 16 | -3,93 (3) | -4,75 (1) | — | -2,88 (5) | -2,14 (7) |
| D · MA retest · CMF dương | 16 | -2,56 (4) | -4,43 (2) | -5,83 (1) | -5,92 (3) | -0,65 (6) |
| D · Breakout + retest · volume co lại | 11 | -1,45 (6) | — | — | -6,29 (1) | -2,15 (4) |
| D · PK dương · giảm đang chậm | 11 | — | -1,55 (2) | — | -1,15 (4) | 4,38 (5) |
| D · BB · bung lên sau nén | 8 | — | — | — | -3,29 (1) | -0,17 (7) |
| D · Ichimoku · hồi rồi bật | 8 | -2,66 (3) | — | — | -2,30 (4) | -0,13 (1) |
| D · Ichimoku · Chikou vừa vượt cản | 7 | -3,87 (3) | — | — | -1,99 (3) | -3,33 (1) |
| D · BB · co hẹp chờ hướng | 6 | -0,73 (1) | -1,20 (1) | — | -0,11 (2) | -0,11 (2) |
| D · MA · bật MA50/200 | 6 | -1,48 (2) | -4,43 (2) | — | — | -1,36 (2) |
| D · SMC · test HL swing theo ngưỡng SMC chung | 5 | -0,05 (2) | — | — | -1,94 (1) | 2,07 (2) |
| D · BB · rule Backtest Lab | 4 | — | -1,20 (1) | — | 3,21 (1) | -0,19 (2) |
| D · PK CMF · xác nhận mới | 4 | -3,60 (1) | — | — | — | 5,48 (3) |
| D · Ichimoku · bám đường đi lên | 4 | -1,95 (4) | — | — | — | — |
| D · MA + BB · nền có cầu | 3 | — | -1,20 (1) | — | -3,44 (1) | -1,91 (1) |
| D · Ichimoku · phá hai vùng có Chikou | 3 | -6,70 (1) | — | — | -0,60 (1) | -0,60 (1) |
| D · MA50 + MACD + CMF · động lượng trở lại | 3 | — | -4,75 (1) | — | -1,93 (1) | 3,18 (1) |
| D · PK MACD · xác nhận mới | 2 | -4,61 (2) | — | — | — | — |
| D · PK RSI · xác nhận mới | 2 | — | — | — | — | 6,71 (2) |
| D · BB squeeze · phá nền có dòng tiền | 2 | — | — | — | — | -2,26 (2) |
| D · BB · hồi về trung bình | 2 | — | — | — | — | 0,72 (2) |
| D · PK dương · phá đáy rồi lấy lại | 2 | — | — | — | -3,13 (2) | — |
| D · Donchian20 + RS · vượt đỉnh có cầu | 2 | -0,73 (1) | — | — | — | -1,91 (1) |
| D · NR7 + MA · phá nến nén | 1 | — | — | — | -3,44 (1) | — |
| D · SMC/Fib · nền đáy + RVOL thấp dần | 1 | — | -1,20 (1) | — | — | — |
| D · Wyckoff · đáy range + RVOL thấp dài | 1 | -4,63 (1) | — | — | — | — |
| D · MA + RSI + CMF · hồi rồi phục hồi | 1 | — | -4,11 (1) | — | — | — |
| D · BB + RS + volume · bung nền mạnh | 1 | — | — | — | — | -1,91 (1) |
| D · VN Momentum + Money Flow | 1 | — | — | — | — | -1,91 (1) |

### v1.94 · Mô phỏng tài khoản Scanner

5.998 quyết định theo mã và ngày. Có 42 ticket đủ điều kiện xét mở cửa phiên kế. Mỗi tập khởi động độc lập với 100 triệu đồng. Quét trực tiếp Scanner, gồm thăm dò. Mỗi tài khoản giới hạn 5 mã, rủi ro 1% mỗi lệnh, 4% tổng, 20% vốn mỗi mã và 40% mỗi ngành.

| Kỳ | Kịch bản | Khớp / xét | Đóng / mở | Thắng % | Ròng % | VNINDEX % | Sụt giảm % | Phí, thuế (đ) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Toàn kỳ | Cơ sở | 16/42 | 16/0 | 18,75 | -3,50 | 30,26 | -4,52 | 1.010.067 |
| Toàn kỳ | Thận trọng | 13/42 | 13/0 | 23,08 | -1,87 | 30,16 | -3,39 | 845.162 |
| Phát triển | Cơ sở | 15/39 | 15/0 | 20,00 | -3,37 | 46,00 | -4,52 | 946.751 |
| Phát triển | Thận trọng | 12/39 | 12/0 | 25,00 | -1,70 | 45,90 | -3,39 | 781.861 |
| Xác thực | Cơ sở | 1/3 | 1/0 | 0,00 | -0,13 | -6,55 | -0,35 | 63.317 |
| Xác thực | Thận trọng | 1/3 | 1/0 | 0,00 | -0,16 | -6,65 | -0,37 | 63.301 |
| Kiểm tra cuối | Cơ sở | 0/0 | 0/0 | — | 0,00 | -4,47 | 0,00 | 0 |
| Kiểm tra cuối | Thận trọng | 0/0 | 0/0 | — | 0,00 | -4,56 | 0,00 | 0 |

Lý do bỏ qua và trì hoãn ở toàn kỳ, kịch bản cơ sở. Một vị thế có thể bị trì hoãn nhiều lần.

- Đã có vị thế ở đầu phiên · 9

- Mở cửa ngoài vùng ticket · 17

- Chưa được bán theo giả định T+ · 13

## Kiểm tra và tái lập

Bộ kiểm tra tự động có 865 test đạt. Bản build production hoàn thành, Vite cảnh báo kích thước gói JavaScript chính. Đã thử trên Chromium ở chiều rộng 1.440 px và 390 px, gồm hủy, chạy lại từng phiên, nhập nhãn, đổi kỳ, lọc thị trường, đổi kịch bản, xuất JSON và mở chi tiết mã.

Để chạy lại trên bản giá của bạn, xem [quy tắc danh mục](RELEASE-v1.94.md), [chuyển pha](RELEASE-v1.91.md), [Money Flow](RELEASE-v1.92.md) và [Market Regime](RELEASE-v1.93.md). Cần cùng dữ liệu gốc và cấu hình để tái lập đúng các con số. Repo lưu bảng tổng hợp, không đính kèm toàn bộ nến và giao dịch của nhà cung cấp.

Đã đối chiếu độc lập giá mở cửa, số cổ phiếu theo lô, tiền mặt, tiền chờ về, số vị thế, tài sản và mức sụt giảm theo từng ngày cho 8 tài khoản. Đã so các lượt tín hiệu sau khi bỏ khác biệt thứ tự dòng đồng điểm với lần chạy v1.90. Toàn bộ 18.004 kết quả đủ kỳ và 1.661 lượt bị loại của 14 nhóm cũ khớp theo mã, ngày, kỳ và nhóm.
