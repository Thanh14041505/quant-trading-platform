# v1.24.0 — Ranking & Backtest diện rộng

## Sử dụng

1. Vào **Backtest Lab**, chỉnh chiến thuật, khung D/W/M, thời gian, vốn, phí và quy tắc thoát như trước.
2. So sánh trên một mã: bật so sánh rồi chạy. Bấm tiêu đề cột Số lệnh, Win%, Return%, DD, Wilson, Expectancy hoặc Sharpe để sort; bấm lại đổi chiều. Mọi chiến thuật có rank, kể cả mẫu nhỏ/lỗ/không có lệnh. Win rate không có lệnh vẫn là N/A, không tự gán0 hoặc100%.
3. Chọn **Backtest diện rộng · 200 mã**. Chỉnh danh sách nếu muốn; tối đa500 mã duy nhất.
4. Tắt checkbox: chiến thuật đang chọn × danh sách. Bật checkbox: cả10 chiến thuật × danh sách. Khung và tham số quản trị được giữ chung để so sánh.
5. Mặc định xếp theo Return **test ngoài mẫu**. Có thể xem toàn cửa sổ, đổi cột sort, lọc chiến thuật và GTGD20 hiện tại. Mỗi chiến thuật có thẻ mã đứng đầu theo tiêu chí đang sort.
6. Bấm mã/thẻ để nạp chiến thuật cùng tham số vào form một mã và chạy lại báo cáo chi tiết. Đây là lượt chạy mới, dữ liệu giá có thể mới hơn báo cáo diện rộng.
7. Có thể **Dừng · giữ kết quả**, rồi **Tiếp tục lượt cùng tham số**. Sau reload/đổi màn hình, bấm **Nạp lượt lưu** trước, rồi tiếp tục. Danh sách, config, bộ Ichimoku và độ sâu lịch sử phải khớp chữ ký; engine khác phiên bản không dùng lại checkpoint để tiếp tục tính.
8. **Xuất audit JSON** giữ metadata, cấu hình, metrics full/train/test từng mã/chiến thuật và các lỗi. Không xuất200 bộ candles/trades/curves; muốn chart/lệnh của một mã thì chạy lại riêng.

## Danh sách200 mã

Mẫu nghiên cứu ưu tiên các tên giao dịch phổ biến, đa ngành, xây từ watchlist có sẵn và một nhóm bổ sung được chọn rõ trong `src/bulk-backtest.ts`. Không phải bảng top200 thanh khoản hiện tại đã được xác minh. Có thể sửa list và lọc GTGD20 (trung bình close×volume20 nến gần nhất, VNĐ) sau khi chạy. Giá điều chỉnh × volume chỉ là xấp xỉ giá trị giao dịch, không phải giá trị khớp lệnh chính thức.

## Engine và hiệu năng

- Tái sử dụng10 rule families của bảng so sánh hiện có: Ichimoku, MA, BB, RSI, MACD, MFI, CMF, Wyckoff, SMC và Confluence. Không thay bằng các smart-filter presets hay8 playbook của scanner.
- Dùng chung bộ chỉ báo/nến và tín hiệu cho các lần full/train/test, thay vì chuẩn bị lại cho từng lần. Cache adaptive exit theo cùng mảng giá bất biến, khung, Ichimoku và mốc ngày/đóng phiên.
- API từng mã tuần tự, cách tối thiểu1s giữa các lượt tải. Dùng lại OHLCV cache phù hợp trong6h. Dừng nếu lớp API trả401/403/429 hoặc báo quota; giữ các lỗi thông thường theo mã để tiếp tục mã khác. Giữ cơ chế nguồn giá/fallback hiện hữu.
- Một worker tái sử dụng; chỉ một mã đang tính. Worker trả metrics gọn, không gửi200 bộ chart về main thread. Sort/ranking memo hóa, bảng render50 dòng/trang.
- Giá lưu IndexedDB; nếu IndexedDB không dùng được, không nhét toàn bộ OHLCV vào RAM fallback. Checkpoint metrics gọn vẫn có thể ở RAM; trường hợp này không đảm bảo còn sau reload. Dung lượng local/cache có thể bị trình duyệt thu hồi; xuấtJSON để giữ báo cáo.
- Lưu checkpoint sau mỗi mã hoàn tất; resume bỏ qua mã đã thành công, thử lại mã từng lỗi. Có timestamp lấy dữ liệu, nguồn, độ dài thực tế, phạm vi và splitDate trong từng dòng. Lịch sử ngắn hơn yêu cầu được ghi rõ; khoảng so sánh chưa đủ120 phiên sẽ báo lỗi theo mã.

## Diễn giải ranking

- Đã bỏ gate “Chưa đủ bằng chứng”. `minTrades` chỉ là mốc ghi chú mẫu nhỏ; trường `qualified` trong báo cáo cũ giữ để tương thích, không điều khiển rank.
- Rank là thứ tự theo cột đang sort, không phải xác suất thành công. Return tính trên NAV sau phí/slippage và có lãi/lỗ vị thế mở; win rate chỉ dùng lệnh đã đóng. Trường null/nonfinite luôn xuống cuối.
- Mã0 lệnh/return0 có thể đứng đầu các mã đang lỗ. DD là số âm: sort giảm dần đưa DD gần0 lên trước. Không giấu các trường hợp này bằng gate.
- Các mã chạy **tài khoản độc lập cùng vốn khởi đầu**, không dùng chung vốn, không cộng return thành hiệu quả danh mục.
- Sample và thanh khoản hiện tại có survivorship/selection bias. Split theo tỷ lệ lịch sử từng mã có thể ra ngày khác nhau, đặc biệt IPO; xem phạm vi và split từng dòng. Chọn cùng ngày bắt đầu/kết thúc khi cần so sánh chặt hơn.
- Tìm mã/chiến thuật đứng đầu trên cùng tập test vẫn có multiple-testing/selection bias. Giữ lại một giai đoạn chưa dùng để đánh giá tiếp. Không suy ra “mã này luôn hợp chiến thuật này”.
- Benchmark hiện hữu là mua–giữ **cùng mã**, không phải VN-Index. Đây không phải backtest fundamental point-in-time hay portfolio.

## Xác minh

- 210 tests pass; `npm run build` pass (Vite vẫn nhắc bundle chính>500kB).
- Kiểm tra sort hai chiều, null, rank mẫu nhỏ; parser200 mã; tuần tự cả bước save; resume; cancel; lỗi theo mã/fatal; OHLCV không vào RAM fallback.
- Fixture OCB: worker gọn khớp metrics full/train/test với engine trực tiếp ở D và W; tối ưu chia sẻ chỉ báo giữ nguyên metrics của backtest standalone.
- Stress bằng dữ liệu **mô phỏng**, chạy worker Node, không gọi API thật và không đo Chrome:200 mã ×10 chiến thuật ×800 nến D hoàn tất18.54s; main heap cao nhất26.66MiB, RSS cả process326.47MiB.200×10×3000 nến D hoàn tất89.19s; main heap38.41MiB, RSS400.17MiB; một yêu cầu tính tại mỗi thời điểm, worker old-space giới hạn256MiB. Báo cáo JSON kèm trong docs.
- Chưa chạy200 mã thật qua provider/trình duyệt ở môi trường này. Các con số stress không phải thời gian dự kiến trên máy người dùng, không bao gồm tải API/cache hoặc cập nhật UI, và không chứng minh lợi nhuận.

## Chạy local

Giải nén thư mục mới, giữ `.env.local` riêng nếu đang dùng, chạy `npm ci` rồi `npm run dev`. Cache trình duyệt phụ thuộc origin (host/port); đổi port có thể không thấy cache cũ.
