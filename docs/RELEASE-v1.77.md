# T+ Lab v1.77.0 — Độ chú ý, cầu mới và công bố doanh nghiệp

## Đọc sau phiên

Mở **Khuyến nghị tổng hợp → Kế hoạch phiên tới → Ít tin và cầu mới**. Bộ lọc **Mới xuất hiện phiên này** hiển thị nhịp cầu mới. **Đã chạy** cho xem mã đã giãn hoặc vượt vùng. Tra từng mã để đọc phiên đầu tín hiệu, giờ lấy dữ liệu, GTGD, RS5, mốc chờ, vô hiệu và lý do của engine. Nhãn về tin, tín hiệu kỹ thuật và trạng thái có thể vào lệnh có phép đo riêng. Kế hoạch đã bàn giao lưu phần giải thích tại lúc chọn. Bản lưu cũ vẫn đọc được.

Server local tự đọc hai kênh RSS Chứng khoán và Doanh nghiệp của CafeF khi đang chạy. App lưu tên nguồn, URL, ngày giờ công bố, lần đầu thu được, bản cập nhật, tên doanh nghiệp và bằng chứng ghép mã. Chỉ ghi độ phủ giữa lần thu liên tục có phần chồng lấn đủ kiểm tra. Một lần đọc thành công chưa có nghĩa đủ lịch sử. Lượt này hai kênh đọc được 50 mục/kênh và bắt đầu với độ phủ 0/20 phiên. Triển khai serverless phải có bộ lưu bền và lịch thu riêng để tích lũy qua nhiều ngày. [Theo CafeF · chỉ dẫn RSS](https://cafef.vn/index.rss)

Đếm bài biên tập trong 20 phiên kết thúc ở t−1. Tin chỉ có ngày xuất hiện trong phiên khả dụng tiếp theo. Nếu đủ độ phủ, xếp theo ngành và dải GTGD20, hoặc cùng sàn khi nhóm ngành quá nhỏ. Nhóm cần ít nhất 5 mã. Giá trị bằng nhau dùng đồng hạng giữa. Mẫu có cùng số bài không sinh nhãn ít tin. Danh tính của PCB gắn với PVcomBank hoặc ngữ cảnh chứng khoán rõ ràng. Độ phủ hiện tại giới hạn ở nguồn CafeF và tập mã có từ điển tên. [Hồ sơ PCB tại HNX](https://www.upcom.hnx.vn/vi-vn/cophieu-etfs/chi-tiet-chung-khoan-uc-pcb.html)

Giao dịch trầm dùng trung vị GTGD 5 phiên trước tín hiệu chia 20 phiên nền, ngưỡng thử 0,70×. Cầu mới dùng nhịp tăng tốc lần đầu hoặc RS5 cùng rổ chuyển dương, giá đóng tăng và GTGD đạt ít nhất 1,2× nền. Kiểm tra thanh khoản trước phiên tín hiệu để loại mã có một nến đột biến sau giai đoạn quá mỏng. Có ghi rõ khi dùng GTGD khớp lệnh hay ước lượng giá đóng × khối lượng. Thứ hạng shortlist và điều kiện mua/thăm dò vẫn do các quy tắc hiện hành quyết định.

## Công bố và phản ứng giá

Nhánh thử nghiệm theo dõi danh mục chính thức cho NVL, KLB và BNA. Nhãn dùng đoạn đã đối chiếu với văn bản gốc và liên kết tới đúng trang PDF. Các liên kết mới từ danh mục vào phần chờ đọc. Bộ quy tắc phân biệt chậm trả, trả một phần, tất toán, vào/gỡ cảnh báo, điều khoản, giải trình và sửa đổi. Cần bằng chứng đúng tổ chức phát hành, nghĩa vụ và thời điểm để kết luận. HNX có lúc trả lỗi hoặc hết thời gian ở máy kiểm thử. App ghi rõ khi hiển thị phần đã đối chiếu trước đó và vẫn giữ liên kết nguồn.

- **KLB125016.** Điều 10.5 quy định cách xử lý trong trường hợp trái chủ chưa nhận tiền. Bản đọc gắn nhãn điều khoản giả định. Chưa có sự kiện chậm trả được xác nhận từ đoạn này. [Bản cáo bạch HNX, trang PDF 142](https://owa.hnx.vn/ftp/cims/2025/11_W2/000000015538427_1._BCB_Niem_yet_KLB125016_compressed.pdf#page=142)
- **NVL.** Phương án tháng 11, báo cáo kết quả và nghị quyết 01/12 được nối vào cùng đợt NVLD2126009. Báo cáo kết quả xác nhận giá trị nghĩa vụ chuyển đổi **94.497.361.920 đồng** và **2.779.328 cổ phiếu** phát hành. Bước 01/12 thông qua thủ tục đăng ký tăng **27.793.280.000 đồng** vốn theo mệnh giá. App để trống lượng nợ chuyển đổi và cổ phiếu tăng thêm của riêng bước đăng ký. Vụ lãi đến hạn 16/01/2026 là sự kiện khác, với số tiền lãi chưa xác minh. [Báo cáo kết quả, trang 5](https://www.novaland.com.vn/Data/Sites/1/media/quan-h%E1%BB%87-%C4%91%E1%BA%A7u-t%C6%B0/2026/20261120/20261120_NVLG_BCKQ_361_CHUYEN_DOI_TP_THANH_CP.pdf#page=5) · [Nghị quyết 51, trang 3](https://www.novaland.com.vn/Data/Sites/1/media/quan-h%E1%BB%87-%C4%91%E1%BA%A7u-t%C6%B0/2026/20261201/20261201_NVLG_NQ_HDQT_51_TANG_VDL_SAU_PH.pdf#page=3) · [Thông báo chậm lãi, trang 2](https://www.novaland.com.vn/Data/Sites/1/media/quan-h%E1%BB%87-%C4%91%E1%BA%A7u-t%C6%B0/2026/20260116/20260116_NVLG_CBTT_Cham_tra_lai_TP.pdf#page=2)
- **BNA.** Quyết định 876 đưa vào diện cảnh báo, ký 07/07, công bố sáng 08/07 và có hiệu lực 10/07/2026. Bản ghi lịch sử không đủ để kết luận tình trạng giao dịch hiện tại. [Quyết định HNX, trang 1](https://owa.hnx.vn/ftp/cims/2026/7_W2/000000016565146_BNA_CB_260707_153911_1.pdf#page=1)

Phép đo phản ứng lấy 3 phiên đầu có thể phản ứng, rổ cùng ngành bỏ chính mã và cần tối thiểu hai đối chứng cùng lịch. Cần hai phiên kế tiếp giữ đáy phản ứng và cải thiện RS để xác nhận. Hiển thị mất đáy, công bố bất lợi mới và hạn chế giao dịch khi có bằng chứng. Phiên có công bố trong ngày được chú thích vì nến D1 có cả giá trước giờ tin. Dữ liệu dùng ở ví dụ trên chưa đủ đối chứng ngành để kết luận đứng vững. Precision/recall của bộ đọc trên tập tài liệu ngoài mẫu chưa được đo.

## Hậu kiểm

**Bàn giao dịch → Hậu kiểm radar mới** lưu lần đầu của mỗi rổ và cấu hình sau phiên, kể cả mã đi ngang, giảm hoặc không sinh ticket. Ngày tín hiệu, độ phủ và trạng thái lúc ghi được giữ trong trình duyệt. Bảng cho số mã trong vùng, số đủ điều kiện vào, số có open hợp lệ sau tín hiệu và kết quả ròng khi đủ bằng chứng. Phép đối chứng mới ghép cùng phiên, ngành, sàn và dải thanh khoản. Trạng thái thị trường yếu dùng VNINDEX dưới MA50 và dưới 40% rổ đủ giá trên MA20. Mẫu mất dữ liệu và thiếu đối chứng có số đếm riêng.

Replay thực tế theo giá OHLCV 01/2025 đến 03/12/2026 có **9.494 mã-phiên** ở 20 mã mặc định và **2.831 mã-phiên** ở VTP, CMG, ELC, NVL, KLB, NVB, PCB. Báo cáo 2026 dùng các tín hiệu tính theo từng tiền tố, gộp theo chu kỳ tối thiểu 5 phiên/mã. EOD lịch sử có thể bị điều chỉnh lại. GTGD trong replay là giá đóng × khối lượng. Không hồi điền lịch sử tin hay công bố chưa biết ở ngày tín hiệu.

| Nhóm 20 mã, giai đoạn 2026 | Đo được D+4 | Trung vị vượt rổ | Nhịp tăng ≥10% và vượt rổ ≥5 đ.% | Open vào được |
| --- | ---: | ---: | ---: | ---: |
| Radar gốc mới HEATING | 92/95 | −0,73 đ.% | 3 | 0/95 |
| HEATING và giao dịch trầm | 13/13 | −1,39 đ.% | 0 | 0/13 |
| Giao dịch trầm, không HEATING | 234/236 | −0,20 đ.% | 4 | Chỉ đo giá |

Sáu cặp ghép theo ngày và dải GTGD20 có trung vị chênh lệch −2,17 đ.% cho nhóm trầm + HEATING. Bảy đợt thiếu đối chứng. Trong thị trường yếu chỉ có 2 đợt trầm + HEATING đủ giá D+4. Phép replay cũ này chưa ghép theo ngành/sàn. Trong 7 mã được nêu, mẫu 2026 có 22 đợt HEATING và 1 đợt có thêm giao dịch trầm. 0 open hợp lệ. Cửa sổ 19/11–03/12 không thấy tín hiệu cầu mới đạt ở bảy mã khi áp các quy tắc đã chốt. Ngày 03/12, VTP, CMG, ELC, KLB, NVB, PCB đã chạy, NVL chưa có tín hiệu mới. Không đủ căn cứ đổi thứ hạng.

**Kiểm tra qua giao diện với rổ 27 mã giá thật ngày 03/12.** VNM có dấu hiệu cầu mới nhưng chưa có vùng vào hợp lệ. NVB có GTGD nền co về khoảng 0,63× theo số khớp lệnh và giá đóng 15.800 đồng, trên trần khoảng 15.310 đồng. App hiển thị giao dịch trầm, đã chạy và 0/20 phiên tin đủ phủ. Tab hậu kiểm đã ghi cả 27 mã. Cùng lượt kiểm tra mở được đoạn bằng chứng và liên kết cho KLB, NVL và BNA.

Vòng tiếp theo cần đủ phiên thu CafeF liên tục và đối chứng khác ngành/sàn trước khi kiểm định **ít tin + cầu mới** hoặc **đứng vững sau công bố** có tăng số điểm vào đúng giá và kết quả ròng hay không. Chốt ngưỡng, nhóm ghép và giai đoạn ngoài mẫu trước khi đo.
