# Đối chiếu hồ sơ giá v1.127 và SETUP-1

Chỉ dùng cache giá đã xác minh. GTGD lịch sử ước tính bằng giá đóng × khối lượng. Rổ hiện tại có thiên lệch sống sót, thiếu mã hủy niêm yết. Đoạn test cũ đã được xem. Giữ riêng dữ liệu sau 2026-12-17 cho kiểm định tương lai. Không phải khuyến nghị đầu tư.

Chạy `npm run study:universe -- --download` rồi `npm run study:setup`. Đối chiếu danh sách và mã kiểm tra từng chuỗi trong STUDY-UNIVERSE.json. Rổ gồm 344/354 cổ phiếu. Không dùng báo cáo này để tự đổi cấu hình.

Sau 249 phiên khởi động, xét từng phiên D với 13 quy tắc có thể kích hoạt. BASE thuần không sinh lệnh. Dùng sáu nhóm dẫn dắt, bỏ PRICE_VOLUME để bật các quy tắc chuyên biệt. Cả hai nhánh đều cho phép thăm dò. Hồ sơ trong bảng áp dụng khi thuận xu hướng, tín hiệu ngược xu hướng luôn dùng PROBE. DG tháng cần ít nhất 65 tháng nên có thể thiếu toàn bộ tín hiệu.

So từng quy tắc độc lập, trước bước xếp hạng. Tái xác nhận tín hiệu trên lịch sử cắt tại ngày xét. Dùng cùng cổng Scanner, SL theo cấu trúc, TP1, trần mua và sàn thực tế. Khớp ở mở cửa kế tiếp trong vùng hợp lệ. Phí mỗi chiều 0.15%, thuế bán 0.1%, trượt mỗi chiều 0.1% và làm tròn bước giá. Dùng OPEN của sổ forward, chờ ba phiên kể từ khi khớp, xét bán từ phiên thứ tư, tối đa 10 phiên trừ khi bị hoãn. Không gán lợi nhuận cho lệnh chưa rõ hay không khớp.

E(R) là trung bình lãi lỗ ròng chia cho rủi ro ban đầu sau chi phí. MFE và MAE là biến động giá thuận và nghịch từ giá mua đã khớp, tính cả giá bán nhưng bỏ cực trị trong ngày bán. TP1 là tỷ lệ thực sự thoát tại TP1. Tín hiệu có thể chồng nhau. Xem số ngày khác nhau, quyết định, lệnh khớp chung và nguyên nhân loại trong JSON.

DD đo mức sụt vốn lớn nhất sau các lần bán, riêng mỗi quy tắc, tối đa một vị thế và ưu tiên mã theo bảng chữ cái. Tái đầu tư theo tỷ lệ vốn của ticket với ngân sách 1%, thăm dò 0,5%, trần vị thế 20%. Không chọn lại mã khác khi không khớp. Ẩn DD nếu lệnh đã chọn chưa rõ kết quả. Không phản ánh sụt giảm trong lúc giữ.

Trung bình gộp theo từng lệnh đã đóng, kể cả khi một mã có nhiều tín hiệu cùng ngày. Đây là thống kê sự kiện, không đại diện cho tỷ suất danh mục.

Chia 60/20/20 theo thời gian sau khởi động. Loại cửa sổ vắt qua biên ở cả hai nhánh. Toàn kỳ tính cả các cửa sổ đó. Không tối ưu tham số trên kỳ cuối. Dưới 30 lệnh chỉ có giá trị mô tả. Dấu — là thiếu quan sát.

## Toàn kỳ · 2023-12-12 → 2026-12-17
Loại 0 tín hiệu qua biên thời gian. Còn 46081 lượt kích hoạt và 75 lệnh đóng chung.
v1.127 · 101 lệnh đóng · R:R dự kiến 2.17 · kỳ vọng -0.012R.
SETUP-1 · 76 lệnh đóng · R:R dự kiến 2.18 · kỳ vọng -0.001R.

| Quy tắc | Hồ sơ | Tín hiệu | Phát | Không khớp | Chưa rõ | Đóng | R:R dự kiến | E(R) | Ròng % | MFE % | MAE % | TP1 % | DD % | Lệnh DD |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| BASE_MA | Cũ BASE | 14784 | 40 | 13 | 0 | 27 | 2.09 | -0.33 | -1.79 | 3.25 | -4.04 | 11.11 | 5.05 | 17 |
| BASE_MA | Mới PULLBACK | 14784 | 24 | 6 | 0 | 18 | 2.02 | -0.45 | -1.98 | 2.10 | -3.18 | 5.56 | 4.91 | 11 |
| BASE_ICHIMOKU | Cũ BASE | 14288 | 56 | 19 | 0 | 37 | 2.16 | 0.01 | -0.26 | 3.67 | -3.64 | 5.41 | 2.78 | 21 |
| BASE_ICHIMOKU | Mới PULLBACK | 14288 | 41 | 13 | 0 | 28 | 2.12 | 0.13 | 0.46 | 3.35 | -2.86 | 3.57 | 2.55 | 17 |
| BASE_SMC | Cũ BASE | 1395 | 10 | 4 | 0 | 6 | 1.84 | 0.87 | 5.81 | 8.67 | -2.22 | 66.67 | 0.45 | 6 |
| BASE_SMC | Mới PULLBACK | 1395 | 5 | 2 | 0 | 3 | 2.06 | 0.12 | 0.91 | 6.17 | -3.11 | 33.33 | 0.75 | 3 |
| BASE_CONFLUENCE | Cũ BASE | 7569 | 19 | 9 | 0 | 10 | 1.91 | -0.07 | -0.25 | 3.31 | -4.86 | 10.00 | 1.48 | 10 |
| BASE_CONFLUENCE | Mới PULLBACK | 7569 | 16 | 8 | 0 | 8 | 1.83 | 0.03 | 0.45 | 3.58 | -3.65 | 12.50 | 1.00 | 8 |
| BASE_BB | Cũ BASE | 2937 | 15 | 8 | 0 | 7 | 2.29 | 0.23 | 0.98 | 5.09 | -3.09 | 14.29 | 0.88 | 6 |
| BASE_BB | Mới BREAKOUT | 2937 | 12 | 7 | 0 | 5 | 2.55 | 0.54 | 2.75 | 6.77 | -2.22 | 20.00 | 0.83 | 4 |
| BASE_WYCKOFF | Cũ BASE | 352 | 2 | 0 | 0 | 2 | 1.92 | -0.74 | -3.31 | 0.43 | -4.53 | 0.00 | 0.97 | 2 |
| BASE_WYCKOFF | Mới BREAKOUT | 352 | 2 | 0 | 0 | 2 | 1.92 | -0.74 | -3.31 | 0.43 | -4.53 | 0.00 | 0.97 | 2 |
| BB_BASE | Cũ BASE | 1201 | 0 | 0 | 0 | 0 | — | — | — | — | — | — | — | 0 |
| BB_BASE | Mới BREAKOUT | 1201 | 0 | 0 | 0 | 0 | — | — | — | — | — | — | — | 0 |
| BASE_RSI | Cũ BASE | 44 | 0 | 0 | 0 | 0 | — | — | — | — | — | — | — | 0 |
| BASE_RSI | Mới PROBE | 44 | 0 | 0 | 0 | 0 | — | — | — | — | — | — | — | 0 |
| BASE_MACD | Cũ BASE | 188 | 0 | 0 | 0 | 0 | — | — | — | — | — | — | — | 0 |
| BASE_MACD | Mới PROBE | 188 | 0 | 0 | 0 | 0 | — | — | — | — | — | — | — | 0 |
| BASE_MFI | Cũ BASE | 182 | 1 | 1 | 0 | 0 | — | — | — | — | — | — | — | 0 |
| BASE_MFI | Mới PROBE | 182 | 0 | 0 | 0 | 0 | — | — | — | — | — | — | — | 0 |
| BASE_CMF | Cũ BASE | 480 | 2 | 1 | 0 | 1 | 1.81 | -0.91 | -3.88 | 0.00 | -4.04 | 0.00 | 0.70 | 1 |
| BASE_CMF | Mới PROBE | 480 | 2 | 1 | 0 | 1 | 1.81 | -0.91 | -3.88 | 0.00 | -4.04 | 0.00 | 0.40 | 1 |
| DG_W | Cũ SWING | 2661 | 21 | 10 | 0 | 11 | 2.76 | 0.31 | 1.18 | 5.69 | -2.84 | 27.27 | 2.02 | 9 |
| DG_W | Mới SWING | 2661 | 21 | 10 | 0 | 11 | 2.76 | 0.31 | 1.18 | 5.69 | -2.84 | 27.27 | 2.02 | 9 |
| DG_M | Cũ SWING | 0 | 0 | 0 | 0 | 0 | — | — | — | — | — | — | — | 0 |
| DG_M | Mới SWING | 0 | 0 | 0 | 0 | 0 | — | — | — | — | — | — | — | 0 |

## Phát triển · 2023-12-12 → 2025-10-03
Loại 428 tín hiệu qua biên thời gian. Còn 30566 lượt kích hoạt và 44 lệnh đóng chung.
v1.127 · 56 lệnh đóng · R:R dự kiến 2.20 · kỳ vọng 0.064R.
SETUP-1 · 45 lệnh đóng · R:R dự kiến 2.22 · kỳ vọng 0.060R.

| Quy tắc | Hồ sơ | Tín hiệu | Phát | Không khớp | Chưa rõ | Đóng | R:R dự kiến | E(R) | Ròng % | MFE % | MAE % | TP1 % | DD % | Lệnh DD |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| BASE_MA | Cũ BASE | 10785 | 25 | 9 | 0 | 16 | 2.13 | -0.36 | -1.87 | 2.55 | -3.24 | 6.25 | 3.51 | 9 |
| BASE_MA | Mới PULLBACK | 10785 | 18 | 5 | 0 | 13 | 2.11 | -0.52 | -2.52 | 1.77 | -2.92 | 0.00 | 3.54 | 7 |
| BASE_ICHIMOKU | Cũ BASE | 8979 | 35 | 13 | 0 | 22 | 2.21 | 0.05 | -0.31 | 2.94 | -3.10 | 0.00 | 2.71 | 12 |
| BASE_ICHIMOKU | Mới PULLBACK | 8979 | 27 | 10 | 0 | 17 | 2.21 | 0.22 | 0.68 | 3.01 | -2.37 | 0.00 | 1.59 | 10 |
| BASE_SMC | Cũ BASE | 830 | 4 | 1 | 0 | 3 | 1.74 | 0.86 | 6.48 | 7.85 | -1.41 | 66.67 | 0.45 | 3 |
| BASE_SMC | Mới PULLBACK | 830 | 1 | 0 | 0 | 1 | 2.05 | -0.60 | -2.45 | 0.78 | -2.94 | 0.00 | 0.45 | 1 |
| BASE_CONFLUENCE | Cũ BASE | 5349 | 11 | 7 | 0 | 4 | 1.99 | -0.22 | -1.29 | 1.83 | -4.17 | 0.00 | 0.86 | 4 |
| BASE_CONFLUENCE | Mới PULLBACK | 5349 | 10 | 7 | 0 | 3 | 1.91 | -0.06 | -0.25 | 1.67 | -3.67 | 0.00 | 0.38 | 3 |
| BASE_BB | Cũ BASE | 1894 | 11 | 6 | 0 | 5 | 2.55 | 0.54 | 2.75 | 6.77 | -2.22 | 20.00 | 0.83 | 4 |
| BASE_BB | Mới BREAKOUT | 1894 | 10 | 5 | 0 | 5 | 2.55 | 0.54 | 2.75 | 6.77 | -2.22 | 20.00 | 0.83 | 4 |
| BASE_WYCKOFF | Cũ BASE | 228 | 0 | 0 | 0 | 0 | — | — | — | — | — | — | — | 0 |
| BASE_WYCKOFF | Mới BREAKOUT | 228 | 0 | 0 | 0 | 0 | — | — | — | — | — | — | — | 0 |
| BB_BASE | Cũ BASE | 787 | 0 | 0 | 0 | 0 | — | — | — | — | — | — | — | 0 |
| BB_BASE | Mới BREAKOUT | 787 | 0 | 0 | 0 | 0 | — | — | — | — | — | — | — | 0 |
| BASE_RSI | Cũ BASE | 20 | 0 | 0 | 0 | 0 | — | — | — | — | — | — | — | 0 |
| BASE_RSI | Mới PROBE | 20 | 0 | 0 | 0 | 0 | — | — | — | — | — | — | — | 0 |
| BASE_MACD | Cũ BASE | 65 | 0 | 0 | 0 | 0 | — | — | — | — | — | — | — | 0 |
| BASE_MACD | Mới PROBE | 65 | 0 | 0 | 0 | 0 | — | — | — | — | — | — | — | 0 |
| BASE_MFI | Cũ BASE | 93 | 0 | 0 | 0 | 0 | — | — | — | — | — | — | — | 0 |
| BASE_MFI | Mới PROBE | 93 | 0 | 0 | 0 | 0 | — | — | — | — | — | — | — | 0 |
| BASE_CMF | Cũ BASE | 264 | 1 | 0 | 0 | 1 | 1.81 | -0.91 | -3.88 | 0.00 | -4.04 | 0.00 | 0.70 | 1 |
| BASE_CMF | Mới PROBE | 264 | 1 | 0 | 0 | 1 | 1.81 | -0.91 | -3.88 | 0.00 | -4.04 | 0.00 | 0.40 | 1 |
| DG_W | Cũ SWING | 1272 | 12 | 7 | 0 | 5 | 2.54 | 0.96 | 3.64 | 7.12 | -2.09 | 40.00 | 0.00 | 4 |
| DG_W | Mới SWING | 1272 | 12 | 7 | 0 | 5 | 2.54 | 0.96 | 3.64 | 7.12 | -2.09 | 40.00 | 0.00 | 4 |
| DG_M | Cũ SWING | 0 | 0 | 0 | 0 | 0 | — | — | — | — | — | — | — | 0 |
| DG_M | Mới SWING | 0 | 0 | 0 | 0 | 0 | — | — | — | — | — | — | — | 0 |

## Xác thực · 2025-10-06 → 2026-05-15
Loại 630 tín hiệu qua biên thời gian. Còn 7067 lượt kích hoạt và 23 lệnh đóng chung.
v1.127 · 30 lệnh đóng · R:R dự kiến 2.15 · kỳ vọng -0.087R.
SETUP-1 · 23 lệnh đóng · R:R dự kiến 2.18 · kỳ vọng -0.193R.

| Quy tắc | Hồ sơ | Tín hiệu | Phát | Không khớp | Chưa rõ | Đóng | R:R dự kiến | E(R) | Ròng % | MFE % | MAE % | TP1 % | DD % | Lệnh DD |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| BASE_MA | Cũ BASE | 1703 | 11 | 3 | 0 | 8 | 1.91 | -0.13 | -0.30 | 4.86 | -3.77 | 25.00 | 2.30 | 7 |
| BASE_MA | Mới PULLBACK | 1703 | 6 | 1 | 0 | 5 | 1.79 | -0.25 | -0.58 | 2.98 | -3.87 | 20.00 | 1.67 | 4 |
| BASE_ICHIMOKU | Cũ BASE | 2395 | 14 | 4 | 0 | 10 | 2.17 | -0.00 | 0.37 | 5.63 | -3.59 | 20.00 | 1.30 | 6 |
| BASE_ICHIMOKU | Mới PULLBACK | 2395 | 10 | 2 | 0 | 8 | 2.12 | -0.10 | -0.12 | 4.17 | -3.69 | 12.50 | 0.99 | 5 |
| BASE_SMC | Cũ BASE | 268 | 5 | 2 | 0 | 3 | 1.93 | 0.89 | 5.15 | 9.48 | -3.02 | 66.67 | 0.30 | 3 |
| BASE_SMC | Mới PULLBACK | 268 | 3 | 1 | 0 | 2 | 2.06 | 0.49 | 2.59 | 8.87 | -3.20 | 50.00 | 0.30 | 2 |
| BASE_CONFLUENCE | Cũ BASE | 929 | 4 | 1 | 0 | 3 | 1.91 | 0.46 | 2.71 | 6.91 | -3.11 | 33.33 | 0.91 | 3 |
| BASE_CONFLUENCE | Mới PULLBACK | 929 | 4 | 1 | 0 | 3 | 1.91 | 0.46 | 2.71 | 6.91 | -3.11 | 33.33 | 0.91 | 3 |
| BASE_BB | Cũ BASE | 508 | 3 | 2 | 0 | 1 | 1.71 | -0.81 | -5.98 | 0.00 | -9.37 | 0.00 | 0.71 | 1 |
| BASE_BB | Mới BREAKOUT | 508 | 2 | 2 | 0 | 0 | — | — | — | — | — | — | — | 0 |
| BASE_WYCKOFF | Cũ BASE | 72 | 0 | 0 | 0 | 0 | — | — | — | — | — | — | — | 0 |
| BASE_WYCKOFF | Mới BREAKOUT | 72 | 0 | 0 | 0 | 0 | — | — | — | — | — | — | — | 0 |
| BB_BASE | Cũ BASE | 216 | 0 | 0 | 0 | 0 | — | — | — | — | — | — | — | 0 |
| BB_BASE | Mới BREAKOUT | 216 | 0 | 0 | 0 | 0 | — | — | — | — | — | — | — | 0 |
| BASE_RSI | Cũ BASE | 11 | 0 | 0 | 0 | 0 | — | — | — | — | — | — | — | 0 |
| BASE_RSI | Mới PROBE | 11 | 0 | 0 | 0 | 0 | — | — | — | — | — | — | — | 0 |
| BASE_MACD | Cũ BASE | 40 | 0 | 0 | 0 | 0 | — | — | — | — | — | — | — | 0 |
| BASE_MACD | Mới PROBE | 40 | 0 | 0 | 0 | 0 | — | — | — | — | — | — | — | 0 |
| BASE_MFI | Cũ BASE | 41 | 0 | 0 | 0 | 0 | — | — | — | — | — | — | — | 0 |
| BASE_MFI | Mới PROBE | 41 | 0 | 0 | 0 | 0 | — | — | — | — | — | — | — | 0 |
| BASE_CMF | Cũ BASE | 95 | 0 | 0 | 0 | 0 | — | — | — | — | — | — | — | 0 |
| BASE_CMF | Mới PROBE | 95 | 0 | 0 | 0 | 0 | — | — | — | — | — | — | — | 0 |
| DG_W | Cũ SWING | 789 | 7 | 2 | 0 | 5 | 2.85 | -0.95 | -4.00 | 2.33 | -3.90 | 0.00 | 2.02 | 4 |
| DG_W | Mới SWING | 789 | 7 | 2 | 0 | 5 | 2.85 | -0.95 | -4.00 | 2.33 | -3.90 | 0.00 | 2.02 | 4 |
| DG_M | Cũ SWING | 0 | 0 | 0 | 0 | 0 | — | — | — | — | — | — | — | 0 |
| DG_M | Mới SWING | 0 | 0 | 0 | 0 | 0 | — | — | — | — | — | — | — | 0 |

## Kiểm tra cuối · 2026-05-18 → 2026-12-17
Loại 0 tín hiệu qua biên thời gian. Còn 7390 lượt kích hoạt và 6 lệnh đóng chung.
v1.127 · 13 lệnh đóng · R:R dự kiến 2.11 · kỳ vọng -0.231R.
SETUP-1 · 6 lệnh đóng · R:R dự kiến 1.95 · kỳ vọng 0.156R.

| Quy tắc | Hồ sơ | Tín hiệu | Phát | Không khớp | Chưa rõ | Đóng | R:R dự kiến | E(R) | Ròng % | MFE % | MAE % | TP1 % | DD % | Lệnh DD |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| BASE_MA | Cũ BASE | 1968 | 3 | 0 | 0 | 3 | 2.38 | -0.74 | -5.32 | 2.72 | -9.10 | 0.00 | 0.93 | 1 |
| BASE_MA | Mới PULLBACK | 1968 | 0 | 0 | 0 | 0 | — | — | — | — | — | — | — | 0 |
| BASE_ICHIMOKU | Cũ BASE | 2623 | 5 | 1 | 0 | 4 | 2.00 | -0.55 | -3.10 | 2.13 | -7.30 | 0.00 | 1.46 | 3 |
| BASE_ICHIMOKU | Mới PULLBACK | 2623 | 3 | 1 | 0 | 2 | 1.59 | -0.49 | -1.87 | 1.46 | -4.44 | 0.00 | 0.78 | 2 |
| BASE_SMC | Cũ BASE | 246 | 0 | 0 | 0 | 0 | — | — | — | — | — | — | — | 0 |
| BASE_SMC | Mới PULLBACK | 246 | 0 | 0 | 0 | 0 | — | — | — | — | — | — | — | 0 |
| BASE_CONFLUENCE | Cũ BASE | 1136 | 3 | 0 | 0 | 3 | 1.81 | -0.40 | -1.81 | 1.68 | -7.55 | 0.00 | 0.95 | 3 |
| BASE_CONFLUENCE | Mới PULLBACK | 1136 | 2 | 0 | 0 | 2 | 1.59 | -0.49 | -1.87 | 1.46 | -4.44 | 0.00 | 0.78 | 2 |
| BASE_BB | Cũ BASE | 444 | 1 | 0 | 0 | 1 | 1.55 | -0.24 | -0.89 | 1.83 | -1.19 | 0.00 | 0.13 | 1 |
| BASE_BB | Mới BREAKOUT | 444 | 0 | 0 | 0 | 0 | — | — | — | — | — | — | — | 0 |
| BASE_WYCKOFF | Cũ BASE | 46 | 1 | 0 | 0 | 1 | 1.97 | -0.47 | -1.90 | 0.00 | -4.72 | 0.00 | 0.22 | 1 |
| BASE_WYCKOFF | Mới BREAKOUT | 46 | 1 | 0 | 0 | 1 | 1.97 | -0.47 | -1.90 | 0.00 | -4.72 | 0.00 | 0.22 | 1 |
| BB_BASE | Cũ BASE | 172 | 0 | 0 | 0 | 0 | — | — | — | — | — | — | — | 0 |
| BB_BASE | Mới BREAKOUT | 172 | 0 | 0 | 0 | 0 | — | — | — | — | — | — | — | 0 |
| BASE_RSI | Cũ BASE | 13 | 0 | 0 | 0 | 0 | — | — | — | — | — | — | — | 0 |
| BASE_RSI | Mới PROBE | 13 | 0 | 0 | 0 | 0 | — | — | — | — | — | — | — | 0 |
| BASE_MACD | Cũ BASE | 72 | 0 | 0 | 0 | 0 | — | — | — | — | — | — | — | 0 |
| BASE_MACD | Mới PROBE | 72 | 0 | 0 | 0 | 0 | — | — | — | — | — | — | — | 0 |
| BASE_MFI | Cũ BASE | 47 | 1 | 1 | 0 | 0 | — | — | — | — | — | — | — | 0 |
| BASE_MFI | Mới PROBE | 47 | 0 | 0 | 0 | 0 | — | — | — | — | — | — | — | 0 |
| BASE_CMF | Cũ BASE | 108 | 0 | 0 | 0 | 0 | — | — | — | — | — | — | — | 0 |
| BASE_CMF | Mới PROBE | 108 | 0 | 0 | 0 | 0 | — | — | — | — | — | — | — | 0 |
| DG_W | Cũ SWING | 515 | 2 | 1 | 0 | 1 | 3.35 | 3.35 | 14.85 | 15.32 | -1.28 | 100.00 | 0.00 | 1 |
| DG_W | Mới SWING | 515 | 2 | 1 | 0 | 1 | 3.35 | 3.35 | 14.85 | 15.32 | -1.28 | 100.00 | 0.00 | 1 |
| DG_M | Cũ SWING | 0 | 0 | 0 | 0 | 0 | — | — | — | — | — | — | — | 0 |
| DG_M | Mới SWING | 0 | 0 | 0 | 0 | 0 | — | — | — | — | — | — | — | 0 |
