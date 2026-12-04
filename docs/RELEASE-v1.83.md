# Finlens / T+ Lab v1.83.0 · Đối chiếu lịch sử tự doanh

Ngày 04/12/2026 · nền `main@282535c` (v1.82.0)

## Nguồn và cách dùng

- Trong **Ngoại & tự doanh**, bấm **Tra dữ liệu** hoặc **Đồng bộ rổ quét**. Mở **Giá trị từng phiên** để xem nguồn bên cạnh số tự doanh. Cửa sổ 1/5/10/20 phiên tiếp tục đo độ phủ trên lịch VNINDEX đã chốt. Dòng tiền ngành, Kế hoạch phiên tới và Market Map đọc chung dữ liệu này.
- Tự doanh lấy CafeF làm số cơ sở. CRQuant bổ sung đúng mã và phiên khi CafeF thiếu dòng hợp lệ, với mua/bán gộp, ròng và khối lượng tự khớp. Hai nguồn cùng có số hợp lệ nhưng lệch ròng thì để trống phiên đó và báo ngày mâu thuẫn. Một dòng CRQuant có cả mua lẫn bán bằng 0 cần số đối chiếu trước khi lấp chỗ trống. [CafeF · lịch tự doanh](https://cafef.vn/du-lieu/lich-su-giao-dich/hose/all-4.chn) · [CRQuant · lịch tự doanh](https://crtrading.io.vn/#institutional-flow)
- Khối ngoại lấy VNDirect và đối chiếu các dòng mua lẫn bán bằng 0 với CafeF. CRQuant khớp khối lượng gộp VNDirect trên 60 ngày giao nhau ở FPT, TCB và PCB. Cả hai nguồn còn trả toàn 0 ngày 23/11, trong khi bản tin Shinhan ghi TCB bán ròng khoảng 51,9 tỷ. [Mẫu CRQuant · TCB](https://crtrading.io.vn/api/foreign-flow?code=TCB&sessions=60) · [Shinhan · phiên 23/11](https://shinhansec.com.vn/api/media/2026/11/market_wrap_full_version_23-11-2026-53f074368cfa.pdf#page=3)
- CRQuant nhận số dòng lịch sử theo mã. App dùng cửa sổ nguồn 60, 120 hoặc 250 và lọc theo phiên kết thúc yêu cầu. 60 dòng nguồn có thể nằm rải rác qua nhiều tháng. Hai nguồn có dữ liệu giao dịch thỏa thuận. Nguồn theo từng dòng và giờ lấy dùng được để kiểm tra lại, giờ công bố theo mã còn thiếu.

## Kiểm chứng dữ liệu thật đến phiên 04/12

| Mã | Tự doanh đủ phiên trước → sau, kỳ 20 | Dữ liệu đối chiếu |
| --- | --- | --- |
| ELC | 0/20 → 1/20 | 09/11 mua ròng 9,5392 tỷ, CRQuant ghi 880.000 cổ phiếu. Hai phiên cũ 17/03 và 16/06 có số ròng khác dấu giữa hai nguồn và được để trống. |
| NVL | 6/20 → 7/20 | 25/11 mua ròng 41,8508 tỷ. Khối lượng 4.549.000 cổ phiếu và giá trị trùng tổng giao dịch thỏa thuận ghi nhận theo mã. Đối chứng này xác nhận quy mô giao dịch. |
| FPT, TCB | 20/20 → 20/20 mỗi mã | Trong 60 phiên đóng gần nhất, CafeF có đủ 60/60 và CRQuant có 53/60. App giữ được bảy ngày chỉ CafeF có. |
| PCB | 0/20 → 0/20 | Cả hai nguồn đều thiếu tự doanh, ma trận giữ trạng thái thiếu dữ liệu. |

MWG ngày 04/12 mua ròng tự doanh 204,537118 tỷ, trùng cả hai nguồn. Kiểm tra qua Chrome trên ELC, NVL, PCB, FPT và TCB. Bảng ghi đúng phần tạm cộng, số phiên có dữ liệu, và nhãn CRQuant trên hai phiên bổ sung. [CRQuant · MWG](https://crtrading.io.vn/api/institutional-flow?code=MWG&sessions=60) · [VNDirect · lịch sử NVL](https://dstock.vndirect.com.vn/lich-su-gia/NVL)

## Nhịp gọi và lỗi giới hạn

- Đã gọi thử 13 yêu cầu liên tiếp ở nhịp có ít nhất hai giây nghỉ sau mỗi phản hồi, ngoài hai mẫu ban đầu. Tất cả trả HTTP 200. Không thấy header quota hoặc mức giới hạn chính thức. HTTP 429, `Retry-After` dạng số giây và ngày giờ, hàng đợi đầy và hết thời gian chờ được thử bằng máy chủ giả lập.
- Mỗi lượt đồng bộ rổ đi tuần tự, cách tối thiểu 2,2 giây giữa các mã mới. Server giãn mỗi lần bắt đầu gọi CRQuant tối thiểu 2 giây cho mỗi tiến trình, tối đa hai yêu cầu đang chạy và ba yêu cầu chờ. Kết quả theo mã có cache và gộp yêu cầu trùng. Đây là ngưỡng do app đặt, quota dùng chung giữa các máy chủ vẫn cần xác nhận với nhà cung cấp.
- Nếu gặp 429, server tôn trọng `Retry-After` và chờ mặc định 60 giây khi nguồn thiếu chỉ dẫn. App giữ phần CafeF đã có, lưu kết quả từng đợt, hiện giờ thử lại và dùng lại kiểm tra gần đây khi tiếp tục đồng bộ. Có thể tra một mã riêng để cập nhật chủ động. Lịch sử đã lưu vẫn dùng được qua các phiên bản.

Vòng sau có thể đo khả năng dùng endpoint tổng hợp phiên mới nhất của CRQuant để ưu tiên lượt đồng bộ. Mẫu chạy trả 80 mã trong đúng một phiên, mỗi dòng có giá trị mua/bán và khối lượng ròng. Lịch sử theo mã vẫn cần để tính 5–20 phiên. [CRQuant · tự doanh theo phiên](https://crtrading.io.vn/api/institutional-flow?view=session)
