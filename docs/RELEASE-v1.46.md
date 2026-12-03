# v1.46.0 · Market Map theo dõi dòng tiền ngành và mã

## Dùng sau khi scan

1. Mở Market Map → Ma trận ngành, đồng bộ phân ngành nếu chưa có catalog. Chọn cửa sổ RS20, RS60 hoặc RS120. Xem số mã leader và số mã có dấu hiệu áp lực rút. Chọn xếp ngành theo tỷ lệ tăng ròng của một trong hai nhóm để thấy thay đổi về độ rộng.
2. Trong hàng của một ngành, bấm tên nhóm có số mã bên cạnh để xem đúng các thành viên. Với danh sách chưa có phân ngành vẫn lọc trực tiếp trong Ma trận cổ phiếu.
3. Chọn Nhóm dòng tiền. Bật Chỉ mã vừa đổi nhóm để xem chuyển dịch kể từ phiên trước. Bộ lọc này kết hợp với ngành, quadrant của ma trận hiện tại, nền kỹ thuật và ô tìm kiếm. Nếu rỗng, bỏ bớt điều kiện. Chuyển góc nhìn ba ma trận giữ cùng preset.
4. Bấm mã hoặc bong bóng để xem số liệu hai phiên, điều kiện đổi và lịch sử leader gần đây. Mở chart & kế hoạch T+ để đọc phương pháp, entry và cap. Các nhãn MAP-1 mô tả tình trạng của snapshot. Quyết định mua tiếp tục dùng ticket Scanner.
5. Xuất audit JSON để lưu kết quả cùng cửa sổ RS đã tính, version MAP-1 và giá trị dùng phân nhóm.

## Công thức MAP-1

RS là hiệu suất tương đối của mã so với VNINDEX trong 20, 60 hoặc 120 phiên. Đà RS5 bằng RS hiện tại trừ RS năm phiên trước. CMF và proxy cầu dùng 20 phiên ở cả ba cửa sổ. Proxy cầu có 60% CMF và 40% cân bằng volume có dấu. Khoảng cách so MA20 đo bằng (close − SMA20) / trung bình True Range 14 phiên. RVOL20 ở đây dùng trung bình gồm phiên đang xét.

| Nhóm | Tất cả điều kiện bắt buộc |
|---|---|
| Leader đồng thuận | RS, ΔRS5, CMF20, cầu và khoảng cách giá trên MA20 đều dương |
| Leader đang nghỉ | Có ít nhất một phiên leader trong 3 phiên liền trước ở cùng cửa sổ RS. RS và CMF còn dương, ΔRS5 ≤ 0, cầu ≥ 0, khoảng cách MA20 trong [−0,5; 1] đơn vị TR và RVOL20 ≤ 1 |
| Luân chuyển sớm | RS ≤ 0, ΔRS5 > 0, CMF và cầu dương, giá trên MA20 |
| Áp lực rút tiền | ΔRS5, CMF, cầu và khoảng cách giá so với MA20 đều âm. RS có thể còn dương |
| Chưa đồng thuận / thiếu dữ liệu | Tách trường hợp không khớp với thiếu phép đo cần thiết |

Các ngưỡng là thiết kế của phiên bản này. Leader có thể ở xa hỗ trợ; luân chuyển sớm vẫn có thể xuất hiện khi giá tuyệt đối yếu hơn kỳ trước. So nhóm dùng cùng cửa sổ và cùng danh sách thành viên hiện tại. Tỷ lệ vào ròng tính số vào trừ số rời, chia số mã có thể phân loại đủ cả hai ngày. Số lượng trong nhóm hiện tại có thể lớn hơn số so được. Vào/rời chỉ quan sát thay đổi nhãn tính từ OHLCV. Mã hoặc VNINDEX có nến đang chạy được đánh dấu tạm tính. Không suy ra bên mua chủ động hoặc giá trị vốn chuyển giữa hai ngành.

## Kiểm tra

Mẫu docs/entry-audit/provider-sample.json có 12 mã ngoài VNINDEX. Snapshot 26/10/2026 ở cửa sổ RS20 cho 2 leader, 3 mã áp lực rút và 7 mã chưa đồng thuận. ACB chuyển nhóm khi CMF20 đổi từ −0,0342 lên +0,0288, các trục còn lại đều dương. VNINDEX trong mẫu là snapshot trong phiên, nên xếp nhóm ở ngày cuối là tạm tính. Số liệu được tái dựng từ giá lưu sẵn; đây chưa phải event study hiệu quả giao dịch.

Test map-presets kiểm tra điều kiện, biên 0, thiếu volume, tiền sử leader, độ rộng và các kết quả hai phiên ở cả ba cửa sổ RS. So với lần chạy độc lập kết thúc ở ngày trước để phát hiện dùng dữ liệu tương lai.

## Nguồn phương pháp

- StockCharts ChartSchool, Price Relative / Relative Strength. https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-indicators/price-relative-relative-strength
- StockCharts ChartSchool, Chaikin Money Flow. https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-indicators/chaikin-money-flow-cmf

Tra ngày 22/11/2026. Nguồn giải thích thành phần RS và CMF; bốn preset cùng các ngưỡng là lựa chọn riêng của T+ Lab.
