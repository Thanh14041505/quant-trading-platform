# T+ Lab v1.74.0 · Dòng tiền ngành

## Thay đổi

**Khuyến nghị tổng hợp** mở mặc định ở **Dòng tiền ngành**. Xếp ngành theo mức đổi tỷ trọng GTGD khớp lệnh trong mẫu hoặc đổi sang xếp theo GTGD bình quân và độ rộng CMF20 dương. Bấm ngành để xem 5 phiên gần nhất, hai mã giao dịch lớn nhất, đóng góp từng mã, sức mạnh giá so VNINDEX và trạng thái chiến thuật Scanner. Từ đây có thể mở chart và quay lại đúng ngành.

Bảng dùng 25 phiên VNINDEX đã chốt để đồng bộ giá và hai cửa sổ CMF20. Mỗi mã trong mẫu cần GTGD khớp lệnh chính xác cho cả 10 phiên. Phiên có GTGD bằng 0 được giữ nếu mã có giao dịch trong cửa sổ so sánh. Mã thiếu dữ liệu được đếm theo lý do. Mã chưa phân ngành vẫn đóng góp vào tổng GTGD mẫu.

Tỷ trọng là tổng GTGD khớp lệnh ngành chia cho tổng GTGD mẫu, tính riêng trong từng nhóm 5 phiên. Độ bền đếm số phiên gần nhất có tỷ trọng ngày cao hơn tỷ trọng gộp 5 phiên trước. Phép bỏ hai mã cố định chọn hai mã có GTGD lớn nhất trong 5 phiên gần nhất rồi bỏ chúng khỏi ngành và tổng mẫu ở cả hai cửa sổ. Phần còn lại cần ít nhất hai mã để hiện kết quả. CMF20 và RS5 dùng giá và khối lượng làm bằng chứng bổ sung.

Thẻ CafeF cộng giá trị mua trừ bán của phiên chọn trên các mã có số công bố. Hai nhóm nhà đầu tư có độ phủ và ngày nguồn độc lập. Đồng bộ trong **Ngoại & tự doanh** để nạp dữ liệu trước khi đọc. Nếu thiếu GTGD khớp lệnh, phần CMF và RS hiện có vẫn đọc được khi đủ giá.

## Ca thực ngày 03/12/2026

Hai cửa sổ là 19–26/11 và 27/11–03/12. Mẫu mặc định đủ **20/20 mã, 9 nhóm ngành**. GTGD bình quân của mẫu tăng từ **4.592,77** lên **4.661,90 tỷ đồng/phiên** (+1,51%).

| Ngành | Tỷ trọng GTGD | GTGD bình quân | Số phiên vượt mốc nền | CMF20 dương | Tập trung |
| --- | --- | --- | --- | --- | --- |
| Bất động sản | 15,45% → 21,95% (+6,49 điểm %) | +44,15% | 3/5 | 2/3 → 2/3 | VIC và VHM chiếm 91,05%. Bỏ hai mã chỉ còn VRE. |
| Ngân hàng | 37,47% → 39,31% (+1,84 điểm %) | +6,50% | 3/5 | 4/8 → 4/8 | Bỏ cùng TCB và STB ở hai cửa sổ, thay đổi tỷ trọng còn −1,22 điểm %. |

Bản trước thấy Bất động sản tăng 20,90 điểm % khi so hai phiên đầu–cuối. Bản này thấy ngành giao dịch mạnh hơn trong cả cửa sổ nhưng tập trung vào VIC/VHM và độ rộng CMF dương giữ nguyên. Ngày cuối, Finlens tra CafeF và ghi khối ngoại bán ròng tổng 788,75 tỷ đồng ở VIC và VHM, tương ứng độ phủ 2/3 mã của mẫu ngành. Tự doanh có độ phủ 0/3 cho 03/12 và phiên mới nhất đã tra là 02/12.

## Nguồn và kiểm chứng

- VNDirect `stock_prices` cung cấp GTGD khớp lệnh và thỏa thuận theo trường riêng. Ví dụ ngày 25/11, VIC có khoảng 333,43 tỷ đồng khớp lệnh và 4.594,59 tỷ đồng thỏa thuận theo BSC. Số liệu khớp lệnh trong bảng giữ riêng loại giao dịch này. [VNDIRECT](https://support.vndirect.com.vn/hc/vi/articles/38641286748953-Th%E1%BB%9Di-gian-v%C3%A0-ph%C6%B0%C6%A1ng-th%E1%BB%A9c-giao-d%E1%BB%8Bch) · [BSC · VIC](https://www.bsc.com.vn/du-lieu-lich-su/?mck=VIC)
- CMF20 dùng vị trí đóng cửa trong biên nến có trọng số khối lượng. Khi có gap, CMF có thể trái dấu với biến động giá đóng cửa so phiên trước. RS5 giúp đọc thêm hướng giá của mẫu. [Fidelity](https://www.fidelity.com/learning-center/trading-investing/technical-analysis/technical-indicator-guide/cmf) · [StockCharts · CMF và gap](https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-indicators/chaikin-money-flow-cmf#caveatwatch-out-for-cmf-s-calculation-quirk)
- Build production và 644 test đạt. Đã chạy giao diện với 20 mã thật, mở chart TCB rồi quay lại đúng ngành và thứ tự. Demo xác nhận khi thiếu GTGD của cả 20 mã thì bảng vẫn có phần CMF/RS. Đối chiếu công thức bằng phép tính độc lập trên 9 nhóm ngành từ dữ liệu thật. Fixture kiểm tra mất hoặc trễ phiên, giá trị zero, cùng một nhóm trụ ở hai cửa sổ, ngành tăng tỷ trọng khi GTGD giảm và tách độ phủ ngoại/tự doanh. Chưa xác minh độ phủ toàn thị trường hay hiệu quả giao dịch.

## Vòng tiếp theo

Tạo mẫu quét rộng theo sàn và nhóm thanh khoản, lưu lại danh sách đủ dữ liệu cùng ngày. Trên ít nhất 60 phiên chốt, kiểm tra liệu nhóm tăng tỷ trọng và còn tăng sau khi bỏ hai mã lớn có giữ tỷ trọng ở 5 phiên kế tốt hơn nhóm đổi dấu hay không. Giữ cùng mẫu mã qua thời điểm đo, báo số phiên và ngành đủ điều kiện. Dữ liệu mua/bán chủ động từ TCBS là hướng nghiên cứu riêng, cần xác minh quyền truy cập và độ phủ trước. [TCBS OpenAPI](https://developers.tcbs.com.vn/docs/v1.0.0/stock/ws-history/)
