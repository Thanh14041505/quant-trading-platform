# Dòng tiền đổi chiều sau phiên

Giải nén, mở terminal ở thư mục có package.json, chạy `npm ci` và `npm run dev -- --port 8081`. Giữ origin cũ để đọc dữ liệu đã lưu.

## Dùng sau phiên

1. Quét giá ở **T+ Scanner**. Khi lượt quét live hoàn tất, ứng dụng tự ghi nhận các mã mới đổi trạng thái. Xem thông báo số sự kiện mới, số mã đủ dữ liệu hoặc lỗi lưu. Việc ghi chạy cả khi chưa mở Market Map. Quét lại trong cùng ngày giữ bản ghi đầu tiên của mã. Chế độ Demo cho phép thử giao diện, tách khỏi nhật ký thực.
2. Vào **T+ Market Map → Dòng tiền đổi chiều**. Xem ngày của hai nến đóng và số mã đủ dữ liệu. Bấm đồng bộ phân ngành nếu chưa có catalog. Ngành chưa được gán được gom riêng. Đổi cấp phân ngành ở phần điều khiển ma trận nếu cần. Độ phủ chỉ đại diện cho danh sách đang quét.
3. Bấm một ngành, rồi lọc **Mới cải thiện / Vừa xác nhận mạnh / Mới suy yếu / Vừa xác nhận yếu**. Bấm mã để mở chart, phương pháp và kế hoạch tại phiên tương ứng. **Về Market Map** quay lại bảng và các lựa chọn đang xem.
4. Kiểm tra CMF, MFI, RS từ phiên trước đến phiên hiện tại. Khoảng cách so đáy bằng (close/đáy − 1) × 100; so đỉnh tương tự. Nếu tìm được Darvas trung hạn, dùng hộp có thể dựng trước nến tín hiệu. Nếu không, dùng đỉnh và đáy của 20 nến trước và ghi rõ trên dòng.
5. Hai cột dòng ròng đọc dữ liệu đã nhập qua **Ngoại & tự doanh**, đúng mã và đúng ngày. Số 0 là có bản ghi bằng 0. “Thiếu” là không có quan sát tương ứng. Giá trị dùng tỷ đồng.

## Cách xác định một sự kiện

Dùng 23 phiên VNINDEX liên tiếp đã quan sát để có ba bộ chỉ tiêu, đủ so trạng thái hôm nay với hôm qua. RS20 tính bằng (tỷ lệ giá mã sau 20 phiên / tỷ lệ VNINDEX cùng kỳ − 1) × 100. CMF20 dùng vị trí đóng cửa và khối lượng, MFI14 dùng hướng giá điển hình và dòng tiền theo khối lượng. Thiếu biến động giá điển hình có volume thì MFI không xác định. Cần volume dương tại hai phiên đem so.

- **Mới cải thiện:** ΔCMF ≥0,01 và ít nhất một điều kiện trong ΔMFI ≥1 hoặc ΔRS ≥0,1 điểm phần trăm; giá trị hiện tại chưa đồng thời thỏa bộ xác nhận mạnh.
- **Mới suy yếu:** ΔCMF ≤−0,01 và ít nhất một điều kiện trong ΔMFI ≤−1 hoặc ΔRS ≤−0,1 điểm phần trăm; chưa đồng thời thỏa bộ xác nhận yếu.
- **Xác nhận mạnh:** CMF dương, RS dương và MFI ≥50. **Xác nhận yếu:** CMF âm, RS âm và MFI ≤50. Nếu động lượng ngược chiều vừa đạt ngưỡng cảnh báo sớm thì ưu tiên cảnh báo sớm.
- Chỉ đưa vào bốn danh sách khi trạng thái hiện tại khác phiên trước. Trạng thái tiếp diễn vẫn góp vào độ rộng ngành. Chuyển về trung tính được tính vào thay đổi độ rộng nhưng không phát một trong bốn tín hiệu. Các ngưỡng là giả thuyết có thể kiểm định.
- Mỗi mã một phiếu. Δ độ rộng ròng ngành so chênh lệch hai tỷ lệ (số mã thuận − số mã yếu)/số mã đủ dữ liệu trên đúng cùng một tập mã. Ngành có ít nhất ba mã đủ cả hai phiên và độ phủ ≥70% mới hiện số này. Ví dụ 7/9 mã có thể so sánh, dùng cùng 7 mã ở hai phía. Thiếu phiên ở một mã sẽ loại mã đó; nếu có phiên giao dịch của cổ phiếu bị thiếu khỏi lịch VNINDEX trong cửa sổ so sánh, bảng yêu cầu tải lại benchmark. Một phiên mất ở tất cả nguồn chỉ có thể phát hiện bằng đối chiếu lịch giao dịch độc lập.
- Dùng mốc chốt bảo thủ 16:00 Việt Nam của ứng dụng và thời điểm lấy giá của từng feed. Snapshot lấy trong phiên vẫn bị loại nến đang mở khi xem lại sau đóng cửa. Cả hai trạng thái được tính trên chuỗi giá của lượt quét hiện tại. Bản ghi trong nhật ký giữ nguyên bằng chứng đã thấy ở lượt live.

## Hai cách hậu kiểm

**Nhật ký** lưu thời gian quan sát, nguồn giá, trạng thái, các chỉ tiêu ở hai phiên, biên giá, độ rộng ngành cấp 3 (nếu đã đồng bộ) và giao dịch ròng đã biết ngay lúc quét. Chỉ scan live hoàn tất mới tạo nhật ký; nhập snapshot cũ và bật Demo không tạo lịch sử giả. Sau này tải dữ liệu tiếp, bảng tính lợi suất và mức cao/thấp từ open phiên kế. Bỏ trống kết quả chưa đủ nến, nếu lần ghi đã qua giờ mở cửa phiên kế, hoặc nếu nguồn/cơ sở giá ở phiên gốc đã thay đổi. Nhật ký nằm ở trình duyệt và origin hiện tại.

**Kiểm định lịch sử** tính lại cùng bốn quy tắc từ dữ liệu đã tải, cho các ngày tín hiệu từ 2020. Ngày đủ điều kiện đầu tiên phụ thuộc lịch sử của mã và benchmark. Bảng có số quan sát hoàn tất/chưa đủ, lợi suất trung bình sau 5/10 phiên, chênh lệch với VNINDEX cùng kỳ và tỷ lệ tăng. Với cảnh báo suy yếu, tỷ lệ tăng thấp là một thông tin để xem xét. Đây là nghiên cứu sự kiện, có thể trùng thời gian nắm giữ, dùng tập mã hiện tại, chưa tính phí và chưa xác minh khả năng khớp ở trần/sàn. Chỉ số được tính từ giá nguồn; cổ tức tiền mặt và thay đổi cơ sở điều chỉnh có thể ảnh hưởng kết quả.

[Cách tính MFI của StockCharts](https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-indicators/money-flow-index-mfi). Các chỉ báo giá–volume không định danh bên mua bán.

### Thử với snapshot đã có trong ZIP

Trong T+ Scanner nạp bản sao `docs/examples/vsa-baf-2023.json`, rồi ở tab Dòng tiền đổi chiều bấm **Kiểm định danh sách đang quét**. Snapshot chứa BAF, ORS và VNINDEX đến 10/04/2023. Bảng phiên mới sẽ báo benchmark quá cũ; phép kiểm định lịch sử vẫn chạy. Với hai mã này có 1.057 mã–phiên đủ điều kiện từ 02/01/2020 đến 10/04/2023. Có ba ngày xuất hiện ở giá mã nhưng thiếu VNINDEX; những cửa sổ đi qua các ngày này bị loại. Trong 124 lần “mới cải thiện” đủ 5 phiên sau tín hiệu, có 60 lần đóng cao hơn giá mở cửa phiên kế. Đây là ví dụ kiểm tra phép tính trên hai mã.
