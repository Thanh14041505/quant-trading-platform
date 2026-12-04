# Finlens / T+ Lab v1.80.0 · Cấu trúc và quyết định T+
Ngày 04/12/2026 · Đối chiếu `main@67ea946` (v1.79.0)

## Cách dùng

- **Hộp · Kênh · Mẫu hình** và chart dùng chung bộ nhận diện, mốc và cách vẽ. Chọn một mẫu để nhìn rõ giá qua biên, ngày app có thể biết, RVOL, mốc vô hiệu và mục tiêu dự phóng.
- **Khuyến nghị tổng hợp → Mua T+** đối chiếu số ticket Scanner với số ticket qua lớp khuyến nghị. Mục **Kịch bản T+ theo cấu trúc** cho biết mẫu gì, bằng chứng cùng nhịp, vùng theo dõi và điều kiện còn thiếu. Bấm mã để mở đúng mẫu hoặc bật sẵn kênh/hộp và vùng OB/FVG.
- **Kế hoạch phiên tới** ưu tiên tối đa 5 mã. Ticket đủ điều kiện đứng trước kịch bản cấu trúc còn vùng khả thi và các mã theo dõi theo nhịp tăng. Bản bàn giao lưu ticket thực sự được dùng, kể cả khi khác ticket Scanner. Với cấu trúc cần chờ, bản lưu giữ vùng giá tham chiếu và điều kiện quan sát.

## Cách nhận diện và vẽ

- Hai/ba đỉnh đáy vẽ nhịp giá và neckline. Vai đầu vai dùng đường qua hai điểm giữa, có thể nghiêng. Kim cương vẽ giai đoạn mở rộng rồi thu hẹp.
- Cốc tay cầm kiểm tra đoạn đáy tròn và độ sâu tay cầm. Cung cốc, tay cầm và mốc vượt vành được vẽ riêng. Cờ có cán và hai biên song song ngược hướng cán. Đuôi nheo có cán và hai biên hội tụ. Nêm dựa trên hai biên cùng dốc đang hội tụ. Mốc qua biên dùng đường chiếu tại chính nến đó.
- VCP đọc các nhịp co hẹp dần và khối lượng co ở nhịp cuối. Ngưỡng khối lượng breakout được tính từ các nến trước phiên vượt. Một nhịp vol tăng không chứng minh đã hoàn tất mẫu.
- Detector phân biệt **đang hình thành**, **qua biên còn thiếu khối lượng** và **xác nhận**. Tính hình học trước nến xét vượt. Chart dùng nến đã đóng ở từng khung, kể cả mốc bàn giao W/M khi kỳ kết thúc sớm.

Nguồn đối chiếu [StockCharts ChartSchool · Chart Patterns](https://chartschool.stockcharts.com/table-of-contents/chart-analysis/chart-patterns) · [Cup With Handle](https://chartschool.stockcharts.com/table-of-contents/chart-analysis/chart-patterns/cup-with-handle) · [Flag, Pennant](https://chartschool.stockcharts.com/table-of-contents/chart-analysis/chart-patterns/flag-pennant) · [Falling Wedge](https://chartschool.stockcharts.com/table-of-contents/chart-analysis/chart-patterns/falling-wedge) · [Tài liệu workshop của Minervini](https://www.minervini.com/1MTPreview.pdf#page=5).

## Từ hợp lưu tới vùng giá

Mẫu tăng, hộp hoặc kênh tăng cần đi cùng phân kỳ dương hoặc FVG/OB tăng đúng nhịp và đúng vùng. Phân kỳ đang hình thành hoặc đã phản ứng sớm hỗ trợ theo dõi. Vùng FVG/OB bên trong mẫu giúp đọc vùng đỡ. Để xét ticket, cần phân kỳ xác nhận hoặc nến phản ứng ở vùng OB/FVG gần mốc vào, rồi xét giá đóng, khối lượng, cản quan sát được, giá vào sau phí, SL và ngân sách tối thiểu một lô.

Nhánh cấu trúc dùng quy tắc khớp giá và cản hướng long cùng engine. Điều kiện dữ liệu, thanh khoản, thị trường yếu, veto kỹ thuật và họ chủ đạo áp dụng ở cấp khuyến nghị. Điểm xếp hạng Focus và điểm mẫu hình phục vụ thứ tự xem. Khi có điểm vào độc lập từ cấu trúc, danh sách cho biết ticket đang dùng. Cản đã quan sát mới được dùng cho TP1 của ticket này. Mục tiêu đo từ hình học dùng làm mốc dự phóng trên chart.

## Vì sao có ngày danh sách trống

Chạy lại cùng rổ 27 mã VNDirect sau phiên 03/12 và 04/12 ở cả tám phiên bản v1.72–v1.79. Kết quả Scanner, ticket và Focus khớp ở 54 mã-phiên. Cả hai phiên VNINDEX ở `STRONG_BEAR`, không có BUY hay PROBE. Phiên 04/12 tải đủ 27 mã. Có 26 mã qua đầu vào, 17 mã có setup, 13 mã còn thiếu xác nhận và 12 mã thiếu R:R. Các nhóm điều kiện giao nhau. PCB thiếu lịch sử tối thiểu.

Ca NVB ngày 23/10 minh họa chênh lệch giữa hai màn. Scanner có BUY tại 14,50 nghìn với trần 14,91 và R:R ròng 1,83×. Focus giữ lại vì điểm 45 dưới ngưỡng 60. Phiên kế 26/10, Scanner cũng chặn vì bối cảnh yếu và mất điều kiện hồi phục. Bảng xét mua mới cho phép lọc riêng mã Scanner đã cấp ticket mà Khuyến nghị vẫn chờ.

## Ví dụ và kiểm chứng

| Ca OHLCV VNDirect | Kết quả |
| --- | --- |
| CTG 04/12/2026 | Kênh tăng và OB 29,30–30,40 nghìn cùng vùng. Giá đóng 30,10. Kiểm thử biên kênh nhưng RVOL 0,50× dưới 0,80×. Bối cảnh giảm mạnh còn chặn. Có bằng chứng để theo dõi ngay khi danh sách mua trống. |
| VCB 02/02/2026 | Replay từng tiền tố trên khung D. Kênh tăng + FVG phản ứng, RVOL 0,85×. Điểm vào 70,576–71,740 nghìn, SL 69,788, TP1 là swing 75,270. R:R ròng 2,55× với 200 cp. Scanner khi đó đọc setup khác và báo R:R 0,92×. Bàn giao xếp VCB hạng 1 và lưu đúng ticket cấu trúc. Phiên sau mở 71,799, vượt trần 71,740. |
| MBB 26/08 và FPT 21/08/2026 | MBB vẽ cốc chữ U, tay cầm và mốc 20,944 nghìn riêng. FPT vẽ cán cờ và hai biên đuôi nheo với mốc 62,401 nghìn. |
| SSI và VPB 04/12/2026 | Ba đáy SSI có ba nhãn đáy và neckline. Nêm giảm VPB dùng hai biên dốc và mốc phá động. |

Kiểm tra 7.100 tiền tố D/W/M trên rổ mặc định. Có 20 lượt thấy VCP đang hình thành và chưa có lượt VCP xác nhận trong mẫu này. Dùng OHLCV tổng hợp để kiểm tra VCP vượt biên đủ volume và các tình huống cấu trúc cấp hoặc chặn ticket. Chrome kiểm tra CTG mở đúng kênh/OB, MBB vẽ đúng cốc và tay cầm, và VCB bàn giao đúng ticket trong môi trường có nhãn QA lịch sử. Replay dùng giá tải lại có điều chỉnh.

Vòng sau nên đo số ticket thật sự khớp trong vùng, độ trượt và kết quả khi hàng về, trên toàn rổ nhiều regime. So kịch bản cấu trúc với ticket Scanner trong cùng phiên và cùng điều kiện thanh khoản, đồng thời đo riêng các kịch bản chỉ có bằng chứng sớm.
