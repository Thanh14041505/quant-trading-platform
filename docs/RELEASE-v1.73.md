# T+ Lab v1.73.0 · Bàn giao review

## Thay đổi

- **T+ Scanner → Có thể mua** và **Khuyến nghị tổng hợp → Mua T+** hiển thị phạm vi quét, số mã phân tích được, số qua điều kiện đầu vào, có setup chủ đạo, mua và thăm dò. Chọn một lý do để xem các mã liên quan, rồi mở điều kiện cụ thể, vùng giá, SL, TP1 và R:R. Bảng dùng kết quả engine hiện hành, kể cả Focus và nến chốt phiên ở Mua T+.
- Một mã có thể vướng nhiều điều kiện. “Chỉ vướng mục này” đếm các ticket mà đủ dữ liệu để kiểm tra các mục tại giá đang xem. Con số này mô tả phiên hiện tại. Khi giá hoặc cấu hình thay đổi, app cần tính lại. Với breakout, bảng tách RVOL, mức giá vượt và vị trí đóng trong nến. Các xác nhận tổ hợp của chiến thuật khác vẫn được trình bày theo điều kiện gốc.
- **Dòng tiền ngành** ghi rõ CMF ngành suy từ giá và khối lượng, cùng tên và tỷ trọng của hai mã lớn nhất theo GTGD khớp lệnh. Nút quay lại từ chart giữ tab và điều kiện đang xem ở Khuyến nghị tổng hợp.
- **Hold dài hạn → PTKT + cơ bản → Đối chiếu cơ bản** cho thấy P/E, P/B, ROE, ngày của từng dữ liệu và lý do kết quả cho mã đã đạt PTKT. Giá Finfo, multiple dùng theo ngành và ngày phiên quét là ba thông tin riêng. **Vùng mua gom** nêu cần chờ giá về nền hoặc chờ giữ đáy và nến xác nhận.

## Trước và sau

Trên v1.72.0, Mua T+ của phiên 03/12/2026 hiện “Chưa có ticket đủ điều kiện” và danh sách chờ 0. Bản này cho thấy đã phân tích 20/20 mã, Focus dừng mua mới vì VNINDEX giảm mạnh. VNM trên vùng retest Tenkan tuần 54,11–54,93 nghìn VNĐ. R:R ròng tại giá 55,20 chỉ 0,05x và ở mép dưới vùng khoảng 0,52x, dưới ngưỡng 1,30x. Việc chỉ đợi VNM chạm lại vùng cũ chưa giải quyết được dư địa tới TP1.

## Kiểm chứng

- Baseline `8367d7d` build thành công, 629 test đạt. v1.73.0 build thành công, 633 test đạt. So cùng đầu vào qua hai phiên bản cho 20 mã thật và 20 mã Demo, quyết định, ticket của từng playbook và danh sách T+, Hold, gom cho cùng kết quả.
- Browser dùng dữ liệu VNDirect phiên 03/12/2026, phạm vi danh sách mặc định 20 mã. Đã đi từ ngành và leader đến chart, chiến thuật, chẩn đoán mua, vùng gom và hai danh sách Hold. Bất động sản tăng 20,9 điểm % tỷ trọng GTGD, vẫn 2/3 mã CMF dương và VHM cùng VIC chiếm 96,1% GTGD ngành trong mẫu. HPG và MWG trong vùng gom, chờ xác nhận cầu.
- Finfo trả VIC P/E 42,58x và P/B 9,48x ngày 02/12, ROE 24,0% kỳ 30/09. VIC vẫn ở Hold PTKT. Nhánh kết hợp báo chưa chọn được chính sách định giá theo ngành của VIC. Fixture ngân hàng xác nhận P/B trễ phiên sẽ bị khóa, ROE dưới 15% làm trượt kiểm tra chất lượng. Phiên thật này chưa có mã đạt nhánh kết hợp.
- Finlens tự tra CafeF từ giao diện với FPT. Khối ngoại có bản ghi 03/12 (+60,35 tỷ đồng) và tự doanh mới đến 02/12 (−42,59 tỷ đồng). Kiểm tra này xác nhận đường lấy dữ liệu cho một mã, còn độ phủ và độ trễ toàn thị trường cần theo dõi.
- Dữ liệu tổng hợp Demo trên giao diện cho thấy VNM cùng vướng giá dưới vùng và RVOL 1,00x so với ngưỡng 1,30x của breakout. Fixture kiểm tra thêm tình huống chỉ vướng RVOL, lỗi tải giá, chưa có setup và Focus loại một mã Scanner cho mua. Chưa đo hiệu năng ở trên 300 mã hoặc lợi thế giao dịch.

## Vòng tiếp theo

Lấy 30 phiên chốt có mẫu gồm cả phiên trống và phiên có ticket. Dùng cùng một snapshot cho hai bản. Đo thời gian và số thao tác để xác định nguyên nhân chính, một mã cần xem và mốc cần chờ. Giữ bảng nếu thời gian trung vị giảm ít nhất 30% và lý do đối chiếu đúng engine. Nếu nhiều mã vướng cùng một điều kiện do tác động chung của giá, thử hiển thị điều kiện nào có thể thay đổi cùng nhau trước khi thêm bộ lọc.

Các điểm vào chính gồm `src/execution.ts`, `src/recommend/buy-audit.ts`, `src/recommend/BuyAudit.tsx` và `src/recommend/engine.ts`.
