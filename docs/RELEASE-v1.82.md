# Finlens / T+ Lab v1.82.0 · Luân chuyển, độ rộng và retest

Ngày 04/12/2026 · nền `main@c504f02` (v1.81.0)

## Luân chuyển và độ rộng ngành

- **Market Map → Ma trận ngành / Ma trận cổ phiếu** bật sẵn **Đuôi 5 phiên**. Mỗi điểm có lịch sử hợp lệ hiện cả đường đi và các chấm phiên. Phiên thiếu làm đứt đường. Bấm điểm để làm rõ đuôi của nó. Các biểu đồ giữ nguyên cách tính trục Finlens. [ChartSchool · Rotation Trails](https://chartschool.stockcharts.com/table-of-contents/chart-analysis/chart-types/relative-rotation-graphs-rrg-charts#rotation_trails)
- **Market Map → MarketCarpets** có ô cùng kích thước theo mã, nhóm theo phân ngành của app. Chọn 1/5/10/20 phiên, tô theo biến động giá hoặc chênh lệch với trung vị toàn rổ. Bấm ô để mở chart. Mỗi ngành hiện trung vị và số mã tăng, ngang, giảm, thiếu. Rổ cho mốc so sánh giữ nguyên khi lọc ngành. [ChartSchool · MarketCarpets](https://chartschool.stockcharts.com/table-of-contents/chart-analysis/chart-types/marketcarpets)
- Mỗi kỳ dùng N+1 giá đóng cửa D1 trên đúng lịch giao dịch. VNINDEX cung cấp lịch. Khi thiếu VNINDEX, app tìm lịch được nhiều mã trong mẫu xác nhận, tối thiểu ba mã. Mã thiếu một phiên bên trong cửa sổ được ghi thiếu. App cần ba mã đủ số để tính chênh lệch với trung vị rổ.
- KL là khối lượng D1 phiên cuối chia bình quân của đúng 20 phiên trước. Số mã tăng kèm KL từ 1,3× ghi kèm độ phủ của phép đo. GTGD dùng giá trị khớp lệnh VNDirect, loại thỏa thuận. Nếu mọi mã tăng trong ngành có đủ GTGD của kỳ, app hiện tỷ trọng GTGD của mã dẫn đầu trong nhóm tăng. Đây là độ rộng giá và mức tập trung giao dịch theo OHLCV, không suy ra bên mua có phải tổ chức.

## Mẫu hình và khuyến nghị

- **Tam giác tăng/giảm** cần hai đỉnh/đáy đủ gần nhau để dựng cạnh ngang thật. Mốc phá biên lấy mép ngoài của hai điểm. Mục tiêu đo từ bề rộng của hình thực tế. **Cốc tay cầm** hiện riêng cản tay cầm khi thấp hơn vành trái, giữ điều kiện vượt vành cao hơn và đo chiều sâu từ vành phải đến lòng cốc. [Tam giác tăng](https://chartschool.stockcharts.com/table-of-contents/chart-analysis/chart-patterns/ascending-triangle) · [Tam giác giảm](https://chartschool.stockcharts.com/table-of-contents/chart-analysis/chart-patterns/descending-triangle) · [Cốc tay cầm](https://chartschool.stockcharts.com/table-of-contents/chart-analysis/chart-patterns/cup-with-handle)
- Đã đối chiếu cờ, cờ đuôi nheo, nêm, 2/3 đỉnh đáy, chữ nhật và kênh. Ưu tiên sửa biên xác nhận có thể ảnh hưởng ticket trong vòng này. Kênh song song từ pivot hiện có phục vụ cấu trúc. Chỉ báo Price Channels trong ChartSchool dùng cực trị trượt theo cửa sổ, đáp ứng câu hỏi khác. [Danh mục mẫu hình](https://chartschool.stockcharts.com/table-of-contents/chart-analysis/chart-patterns) · [Price Channels](https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-overlays/price-channels)
- **Khuyến nghị tổng hợp → Mua T+ → Kịch bản T+ theo cấu trúc** giữ mốc của lần phá biên tăng đã xác nhận tối đa năm phiên D1. Giá phải kiểm thử trong biên ±max(0,3% mốc, 0,25 ATR14 ở phiên phá), đóng tăng giữ mốc ở 40% trên của nến, với KL ≤0,90× nền 10 phiên và thấp hơn phiên phá mốc. App phân biệt đang chờ, lần đầu đạt và lần đạt đã qua. Đóng dưới biên dưới thì loại kịch bản. Chart mở từ thẻ vẽ lại mẫu ở phiên phá mốc và kéo đường ngang xác nhận đến phiên đang xem.
- Ticket retest vẫn cần phân kỳ/FVG/OB cùng nhịp, giá trong vùng, có cản quan sát được, đạt R:R sau phí và đủ một lô. Hai ngưỡng năm phiên và KL 0,90× là quy tắc đang kiểm tra trên dữ liệu Việt Nam.

## Kiểm chứng

- Snapshot VNDirect chốt **04/12**, đủ 27 mã trong rổ. Trung vị 1/5/10/20 phiên lần lượt **+0,74% / +2,03% / +0,25% / −3,49%**. Kỳ 20 phiên, **KLB +47,85%**, trong khi **7/10 ngân hàng giảm** và trung vị nhóm **−3,63%**. Ở kỳ 5 phiên, FPT, CMG và ELC cùng tăng; FPT chiếm **95,42%** GTGD khớp của ba mã. Đây là mẫu quét, không đại diện toàn thị trường.
- Chrome với rổ thật đã kiểm tra đổi kỳ, màu tương đối, lọc ngân hàng và mở chart KLB. Chế độ RS × đà RS5 hiện ba đuôi ngành và 27 đuôi mã trước khi chọn điểm. Tắt đuôi làm cả lớp lịch sử biến mất.
- **TCB ngày 23/10**, replay nến thật: v1.81 không giữ hàng mẫu hình sau phiên phá biên. v1.82 nhận ra lần retest đầu ở mốc **22.468 đ**, RVOL10 **0,85×**, sau ba phiên. Đóng **22.801 đ** vượt trần mua theo R:R, trạng thái vẫn là giá đã chạy xa. Chrome hiển thị đúng mẫu hai đáy và đường mốc gốc 20/10. **CMG ngày 03/12** chạm biên với RVOL10 **2,14×** nên chưa đủ điều kiện kiểm thử yên. Nhánh retest đạt đủ điều kiện và sinh ticket được thử bằng dữ liệu mẫu riêng.
- So hình học 7.100 cửa sổ D/W/M từ snapshot thật. Kiểm chứng trường hợp MBB giữ mốc xác nhận 20.944 đ và thay mục tiêu đo theo vành phải, cùng trường hợp MWG còn tạo tam giác do giá chưa phá đáy ngang. Thử các tình huống dữ liệu thiếu, nguồn hỗn hợp, 0 thật, retest hết hạn, phá lại và giá vượt vùng bằng test tự động.

Vòng sau đáng so theo từng nhóm thanh khoản xem retest yên có tăng số điểm vào hợp lệ và lợi nhuận sau phí lúc hàng về hay không. Giữ cả mẫu phá hỏng, mẫu hết hạn và nhóm tiếp diễn không retest để đối chiếu. Đường kênh đối diện có thể cần thêm số lần chạm độc lập để phân biệt biên đã kiểm chứng với biên chiếu song song.
