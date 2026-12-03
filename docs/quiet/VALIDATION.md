# Kiểm tra1.35.0

- Build TypeScript/Vite đạt;373/373 test đạt,0 skip; chạy lại12 test QB-1 sau thay đổi mô tả/sort cũng đạt.12 test mới gồm TB20 trước không chứa hiện tại, chuỗi liên tiếp, cấu trúc biết trước nền, Fib orientation, volume phẳng/RVOL tăng, zero/interruption, giá rơi/phá biên/ngoài vùng, trigger/stop giữ gốc, expiry, prefix/future mutation, D-only, next-open, chia test, portfolio, snapshot/filter/SSR và sort duration/vị trí.
- Fixture QB-1 là dữ liệu **synthetic** để kiểm tra logic; không dùng làm thành tích giao dịch.
- Audit actual:13 lịch sử OHLCV nguồn thật đã lưu; original fetchedAt/closed policy giữ nguyên, không gọi API mới. Baseline1.34 ZIP SHA256 `6d6505f64075eded0edf0ed3f54da7d43ddbade8a836a142260130044b850a06`. Cùng feed/cấu hình/clock, **0 thay đổi** decision/primary/score và entry/SL/TP1/TP2 của Scanner.
- Cuối từng feed:0 mã chuẩn bị đạt hai bộ mới. Không nới ngưỡng để tạo danh sách. Các feed có thể chốt ở ngày khác nhau23/26/10; đây không phải kết quả quét toàn352 mã cùng phiên.

| Rule | Nến setup | Trigger qua gate | Lệnh đóng toàn kỳ | Lệnh đóng test |
|---|---:|---:|---:|---:|
|QUIET_RANGE|16|0|0|0|
|QUIET_FIB|7|2|2|1|

Nến setup là số quan sát có thể trùng một nền, không phải số mẫu độc lập. QUIET_RANGE không có lệnh, nên chưa thể đánh giá win rate. QUIET_FIB có2 lệnh đóng toàn kỳ, chỉ1 ở đoạn test (DPR): return của lệnh sau phí khoảng+18.62%, tài khoản riêng khoảng+1.39%; không phải lãi18.62% trên toàn bộ vốn. N=1 không chứng minh xác suất thắng100%, không phải khuyến nghị mua DPR hiện tại. Lệnh còn lại của KDH nằm ngoài test.

Mẫu13 đã từng được xem xét trước, có selection/survivorship bias. Phân chia theo thời gian không biến nó thành holdout hoàn toàn mới; chưa đủ mẫu để xác nhận bộ này có lợi thế tại VN. Không đổi ngưỡng sau khi xem kết quả. Không gộp win rate các bộ khác sang QB-1.

Thời gian actual audit phần hai bộ mới, gồm snapshot và backtest train/test/fold: 4.27s trên13 mã, Node local; có thể có build/test đồng thời. Không là phép đo Chrome, API hoặc352 mã thật. Tính giá/feature/volume được tái dùng trong worker; kết quả mới không thêm nguồn/chi phí API.

Môi trường có gián đoạn kết nối ở bước cuối; source vẫn còn,373 test đã hoàn tất và build được chạy lại thành công sau khôi phục. Chưa có Chrome click/visual QA. Main bundle vẫn có cảnh báo>500kB.

Kiểm tra local: chọn D, mở hai card, xem duration/RVOL/vùng/Fib; mở chi tiết mục QB-1; đổi sort; link Strategy Lab đúng rule; đổi W phải khóa/tắt D-only; xem setup và trigger có ngày riêng; nguồn thiếu/signal0 phải để N/A/0. Không có lệnh hoặc ít lệnh không là lỗi để tự làm giả thêm signal.

File actual-audit.json chứa từng feed, lý do không khớp, kết quả paper và đối chiếu baseline. Log build/test/audit kèm trong thư mục.
