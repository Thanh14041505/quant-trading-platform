# Kiểm tra1.33.0

Build TypeScript/Vite đạt;350/350 kiểm thử đạt,0 skip.9 test mới kiểm tra RSI/MFI đối xứng và điểm biên, MACD bất biến khi đổi đơn vị giá, CMF cải thiện/cắt0, hidden trend, chân giá/ATR/volume thiếu, expiry/invalidation không hồi sinh, supersession/future event, pivot3 phải và prefix/future mutation. Test cũ về thời hạn5 nến được đổi sang điều kiện còn hiệu lực≤3. Regression KDH được kiểm tra lại luận điểm và R:R thay vì buộc giữ PROBE đã dựa vào điều kiện PK cũ.

## Đối chiếu trước/sau

Baseline ZIP1.32.0 SHA256 `055c20ab81bae6430e91ca6aefe98337fcc7d8cb0e236a1f54e51fdf38694c79`.13 mã chọn có chủ đích, OHLCV nguồn thực đã đóng băng trong dự án; không tải API mới. Giữ cùng prefix nến đã chốt theo fetchedAt, cùng tham số phí, stop SIGNAL, exit/maxHold, universe và chia thời gian70/30. Phân tích đóng băng ở26/10/2026 23:59:59 VN, sau các response đã đưa vào mẫu. Không chuyển một nến tải sớm thành EOD. Mẫu không đại diện352 mã trong ảnh.

| Bộ đếm | Trước | Sau |
|---|---:|---:|
| Mã có PK dương D còn hiệu lực |8|0|
| W |6|0|
| M |6|0|
| Sự kiện RSI toàn lịch sử, cả thường/ẩn và dương/âm |960|56|
| MACD |934|136|
| MFI |1337|154|
| CMF |1635|377|
| Lệnh đóng toàn kỳ, gộp6 rule trên13 mã |915|142|
| Lệnh đóng test, cùng phạm vi |325|54|

Không gọi các tổng gộp là số mẫu độc lập: cùng mã/phiên có thể xuất hiện ở nhiều rule và nhiều lệnh. Các count không bao gồm một universe hủy niêm yết lịch sử.

## Kết quả test chưa tốt hơn

Win rate và mean return dưới đây gộp theo số lệnh đóng của13 tài khoản giả lập riêng; không phải portfolio hay tỷ suất trên toàn bộ vốn. “Mean” là trung bình return mỗi lệnh sau chi phí; không dùng tổng mean của từng mã không trọng số. Các rule BASE_* dùng entry/exit riêng đúng family, không gán win rate của rule này cho rule khác.

| Rule | Lệnh trước | WR trước | Mean trước | Lệnh sau | WR sau | Mean sau |
|---|---:|---:|---:|---:|---:|---:|
| BASE_RSI | 49 | 26.53% | -2.121% | 0 | N/A | N/A |
| BASE_MACD | 41 | 19.51% | -2.306% | 5 | 0.00% | -4.402% |
| BASE_MFI | 69 | 30.43% | -1.018% | 8 | 37.50% | -1.730% |
| BASE_CMF | 74 | 32.43% | -1.363% | 16 | 18.75% | -2.458% |
| DIV_WATCH | 54 | 48.15% | -1.026% | 19 | 26.32% | -4.556% |
| DIV_RECLAIM | 38 | 47.37% | -0.408% | 6 | 33.33% | -5.200% |

RSI không còn lệnh test trong mẫu, nên không suy ra win rate0% hoặc100%. Các nhóm còn lệnh đều có mean âm; giảm số tín hiệu **không chứng minh tăng chất lượng**, và những nhóm mẫu5/6/8 lệnh quá nhỏ để ước lượng xác suất ổn định. Không tối ưu lại ngưỡng để làm bảng đẹp. Đây là kiểm tra cố định theo thời gian trên mẫu từng xem trước, không phải holdout hoàn toàn chưa đụng tới; có selection, survivorship bias và overlap. Cần nhật ký tiến tới hoặc giai đoạn/universe độc lập trước khi nâng mức tin tưởng.

## Hiệu năng và giới hạn

- Thời gian chạy lần audit: baseline 17.11s; mới 10.66s cho13 mã, gồm snapshot và6 rule backtest train/test/folds. Chạy Node local với build/test khác có thể đồng thời; không là phép đo352 mã/Chrome hay so hiệu năng có kiểm soát.
- Tái dùng feature arrays của `prepareFrame` cho4 detector; không thêm API, dependency, nguồn giả hoặc phần trăm dòng tiền định danh.
- Build vẫn có cảnh báo main chunk>500kB. Chưa có Chrome click/visual QA. Cần kiểm tra local sau phân tích lại: số đếm PK D/W/M, hiển thị oscillator tại hai pivot, chart ngày xác nhận, nút chuyển đúng rule và báo cáo backtest mới.
- Stop/fees/settlement/next-open vẫn giữ. Siết PK âm cũng có thể làm lệnh thoát khác trước, có thể tốt hoặc xấu; không coi bộ này đã được xác nhận có lợi thế.

File `actual-audit.json` chứa từng mã, nguồn, thời điểm, sự kiện, quyết định và kết quả6 rule, cùng baseline hash. Log build/test/audit nằm cạnh báo cáo.
