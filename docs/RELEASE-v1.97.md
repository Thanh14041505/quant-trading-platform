# T+ Lab v1.97 · Dữ liệu, rủi ro và tích sản theo ngành

## Nâng cấp và tự kiểm tra

Dừng máy chủ cũ bằng Ctrl+C, cập nhật mã, chạy `npm ci` và `npm run dev -- --port 8081`. Mở lại địa chỉ cũ, chọn **Quét**, rồi **Khuyến nghị tổng hợp → Hold dài hạn → PTKT + cơ bản → Đồng bộ cơ bản danh sách đang quét**. Với danh sách riêng trong **Fundamental & Hold**, tải cả giá và chỉ tiêu trước khi đọc bảng vùng theo dõi. Bản sao lưu cũ vẫn được giữ nguyên.

## Vì sao có nhiều yêu cầu cho một mã

Finfo là API của VNDirect. Bản v1.96.1 phải đọc lại giá khi máy chủ cũ thiếu thông tin phân biệt giá gốc và giá điều chỉnh. Mỗi trang khôi phục chỉ có 400 phiên, nên 3.000 phiên cần tới 8 lượt **bổ sung**. Giữ kiểm tra cơ sở giá để tránh ghép chuỗi không đồng nhất.

- Máy chủ mới yêu cầu đủ số nến trong một lần, tối đa 3.000. Khi nguồn thực sự giới hạn trang, máy chủ mới đọc tiếp trong giới hạn thời gian. Có cache, gộp công việc cùng mã và cùng độ dài, giới hạn 4 tác vụ đồng thời, tạm dừng nguồn khi gặp 429 và có VPS dự phòng.
- Mỗi lô từ trình duyệt tới `/api/market` chứa tối đa 4 mã. Khi cache trống, mỗi mã trong lô thường cần một lượt riêng từ máy chủ tới VNDirect. Thống kê ở Network và số lần gọi nhà cung cấp đo hai đoạn khác nhau.
- Nếu máy chủ localhost cũ trả nến thiếu cơ sở giá, trình duyệt lấy lại đúng cửa sổ từ VNDirect, không gửi khóa ứng dụng, cookie hay referrer. Chỉ chuyển cả các lô kế tiếp sang đường này khi lô đầu gồm VNINDEX chứng minh máy chủ cũ, không bật khóa và đã xác minh được giá. Trên máy chủ từ xa, cập nhật cả API. Không tự gán nhãn cho nến cũ. Khi chạy dev, Node theo dõi thay đổi mã máy chủ.
- Hold tận dụng lịch sử điều chỉnh đạt yêu cầu và giá đóng cửa gốc có nguồn, còn hạn và cùng phiên. Nếu thiếu giá gốc, đồng bộ giá 10 ngày gần nhất theo lô. Giá gốc dùng đối chiếu định giá. Nến dùng cho PTKT vẫn giữ nguyên cơ sở.

## Đo kiểm ngày 12/12/2026

| Thử nghiệm | Kết quả quan sát |
| --- | --- |
| API VNDirect, HPG, MSN, CTD, PNJ | Mỗi mã trả đủ 3.000 bản ghi ở trang đầu, phiên cuối 11/12 |
| Phát lại FPT trên Chromium, 3.000 phiên | Máy chủ cũ cần 8 lượt khôi phục ở v1.96.1 và 1 lượt ở v1.97. Máy chủ v1.97 cần 0 lượt khôi phục. Cả ba đều phân tích xong |
| Đồng bộ cơ bản cho 20 mã | 7 lượt qua bộ xử lý Finfo, gồm ngày, quý, hồ sơ, giá cho 9 mã và 3 lô lịch sử. 11 mã có giá gốc từ Scanner. Cả 20 có ROE và ROA kỳ 30/09/2026 |
| Chromium, 355 mã + VNINDEX | 89 lượt `/api/market`, 0 lượt khôi phục, 355/355 phân tích xong. So sánh hai lượt khoảng 118 giây với 1 worker và 87 giây với 2 worker |

Lượt Chromium phát lại dữ liệu đã lưu cho FPT, HPG, VCB và VNINDEX, dùng giá mô phỏng cho phần còn lại, yêu cầu 3.000 phiên. Cấu hình trình duyệt lượt hai khai báo 8 luồng và 8 GB để kiểm tra nhánh song song. Máy chạy thử giới hạn CPU tương đương 2 lõi. Kiểm tra tiến độ mỗi 6 giây. Đây là phép đo cục bộ, không dự báo thời gian tải trực tuyến. Ứng dụng chỉ dùng worker thứ hai cho danh sách từ 24 mã, máy báo ít nhất 4 luồng và không báo bộ nhớ dưới 4 GB. Mỗi lô phân tích tối đa 4 mã. Kết quả về trước hoặc sau vẫn ghép theo thứ tự đầu vào.

## SL, TP và hai cách đọc R:R

Với nền tích lũy và đảo chiều, lấy hỗ trợ làm mốc vô hiệu. Đệm dưới hỗ trợ bằng số lớn hơn giữa 0,5 ATR14 ngày và 0,5% hỗ trợ, tính từ nến đã đóng. Thiếu ATR thì dùng đệm 3%. Chỉ chuyển mốc lên một lần kiểm định lại cao hơn khi có xác nhận giữ giá. Với T+ retest MA hoặc Tenkan/Kijun, chỉ thay đáy cũ cách trên 2 ATR khi nến đóng xác nhận đã giữ mốc.

TP1 xét cản gần, gồm đỉnh dao động đã xác nhận. TP2 là kịch bản sau khi vượt và giữ TP1. R:R ròng vẫn tính tới TP1 với phí, thuế và trượt giá. Vùng chờ của nền hoặc đảo chiều phải thỏa đồng thời R:R, dư địa gộp và khoảng tới cản tối thiểu 1 ATR khi có dữ liệu. Nếu mức giá đạt điều kiện thấp hơn hỗ trợ, giữ trạng thái chờ cấu trúc mới.

Đối chiếu các tình huống phản ánh ngày 11/12/2026, R:R tối thiểu 1,25× và dư địa gộp 5,5%. Giá tính bằng đồng/cổ phiếu. Dữ liệu cố định cho 11 cổ phiếu và VNINDEX, không đại diện kết quả giao dịch.

| Mã và tình huống | SL cũ → mới | TP1 mới | R:R tại giá phiên cũ → mới | Vùng đạt biên | R:R tại mép trên |
| --- | ---: | ---: | ---: | ---: | ---: |
| HPG tích lũy | 18.770 → 19.137 | 20.500 | 0,51× → 0,74× | 19.350–19.431 | 2,32× |
| MSN tích lũy | 64.117 → 65.418 | 69.400 | 0,61× → 1,01× | Chưa có | — |
| CTD tích lũy | 63.535 → 64.371 | 68.200 | 0,18× → 0,22× | Chưa có | — |
| PNJ đảo chiều | 9.858 → 10.732 | 12.950 | 1,63× → 0,72× | 11.092–11.270 | 2,66× |

Ở PNJ, đỉnh đã xác nhận ngày 02/12 nằm trước MA50 cũ khoảng 15.549 đ. Đưa cản này vào làm giảm R:R tại giá phiên. Ở HPG, mức 21.500 đ chỉ được xem xét sau khi vượt và giữ 20.500 đ. Giá tính toán chưa làm tròn theo bước giá từng sàn. Không có thay đổi trọng số tín hiệu hoặc hạ ngưỡng để tăng số mã đạt.

## Phân ngành

Đối chiếu [danh mục VNDirect](https://api-finfo.vndirect.com.vn/v4/industry_classification?page=1&size=500) gồm 185 dòng nhiều cấp với 355 mã mặc định. Có 354 mã nhận diện được trong 59 nhóm. VDV chưa có căn cứ để gán. Nhóm **Thép** sử dụng mã cấp 4 `1757` và ngoại lệ [GDA, Tôn Đông Á](https://api-finfo.vndirect.com.vn/v4/company_profiles?q=code:GDA) theo hoạt động tôn mạ. Danh sách mặc định có HPG, HSG, NKG, SMC, TLH, VGS, TVN, POM, GDA.

Các nhóm được tách thêm gồm than đá, kim loại màu, khai khoáng, xi măng, đá xây dựng, thủy sản, chăn nuôi, mía đường, sữa, khí và lọc/phân phối xăng dầu. Tra cứu [điều kiện và nguồn từng ngoại lệ](../src/workspace/sector-refinements.ts). Có thể xem lại cấp ngành gốc của VNDirect ở Fundamental & Hold. Tên nhóm phục vụ so sánh hoạt động kinh doanh. Doanh nghiệp đa ngành và thay đổi ngành nghề cần rà lại theo thời gian.

## Cơ bản và vùng theo dõi

- Đọc P/E, P/B, BVPS và [20 chỉ tiêu quý](../src/hold/catalog.mjs) theo lô tối đa 20 mã. Ví dụ [bản ghi HPG](https://api-finfo.vndirect.com.vn/v4/ratios?q=code:HPG~reportDate:2026-09-30&size=500). ROE/ROA ưu tiên TTM trên bình quân 5 quý, sau đó mới xét bình quân 4 quý cùng kỳ. Giá trị 0 được bảo toàn. Số liệu xung đột được đánh dấu. Kỳ báo cáo dùng cho sàng lọc có tuổi tối đa 200 ngày.
- Giá, multiple và nến cuối phải cùng phiên. Lệch trên 3% giữa giá quét và giá gốc hoặc giữa multiple và phép tính giá chia EPS/BVPS sẽ khóa kết luận kết hợp. Thiếu mẫu số thì chỉ hiển thị so sánh khi đủ tham chiếu. Lỗi nguồn hoặc thiếu dữ liệu thiết yếu không mở vùng vị thế.
- Dùng lịch sử dương 5 năm nếu đạt độ phủ, kế tiếp 3 năm, loại ngày đang xét. Tự tải thống kê 3 năm theo thước đo chính, tối đa 10 mã mỗi lô. Khi phù hợp có thể dùng trung vị của ít nhất 3 mã khác cùng nhóm, mẫu báo cáo và ngày. Điều kiện độ phủ nằm trong [history.mjs](../src/hold/history.mjs).
- Ngân hàng dùng P/B, NIM, nợ xấu, bao phủ nợ, tăng trưởng lợi nhuận và ROE/ROA khi có. Với doanh nghiệp phi tài chính thiếu tỷ suất sinh lời, có thể đối chiếu ROIC ≥ 8%, biên ròng và CFO/doanh thu TTM dương cùng điều kiện ngành. Dữ liệu thay thế chỉ áp dụng khi thiếu. Mỗi nhóm có [quy tắc riêng](../src/cycle/sector.mjs) và [điều kiện bổ sung](../src/hold/sector-evidence.mjs). Mã chưa xác định được thước đo sẽ giữ trạng thái thiếu.
- Với thép, dầu khí và các nhóm chu kỳ được khai báo, so biên ròng TTM với ít nhất 4 kỳ trước trong 2 năm. Yêu cầu biên dương, không giảm, lợi nhuận và EBITDA hoạt động TTM cùng tăng so với năm trước. Cảnh báo khi biên bằng hoặc cao hơn ít nhất 80% quan sát trước, CFO/DT TTM không dương, hoặc vòng quay tồn kho chậm lại cùng lúc đòn bẩy tăng. Trần định giá theo P25 lịch sử P/B nhân BVPS. Dưới P10 cần kiểm tra bất thường. Không thay bằng trung vị ngành để mở vùng. HPG trong mẫu có P/E 6,09× nhưng biên 12,68% gần đỉnh mẫu và P/B dưới P10.
- Bảng theo dõi đọc nến đã đóng của từng khung tuần, tháng. Phải giữ MA20, giao vùng MA20 đến +2% với trần định giá và có ATR để xác định mốc vô hiệu. Hai khung là hai kịch bản riêng. Danh sách **Hold theo PTKT + cơ bản** vẫn cần cả tuần và tháng cùng đạt bộ lọc kỹ thuật. Vùng chờ theo TA ngắn hạn không đồng nghĩa đạt điều kiện tích sản.

[Aswath Damodaran, NYU Stern, Ups and Downs](https://pages.stern.nyu.edu/~adamodar/pdfiles/papers/commodity.pdf) giải thích vì sao P/E có thể chạm đáy khi lợi nhuận ở đỉnh chu kỳ. Các ngưỡng P10, P25, 80%, ATR và MA20 ở trên là giả định của ứng dụng, chưa được kiểm định lợi nhuận. Biên TTM của doanh nghiệp chỉ là chỉ báo gián tiếp, chưa phản ánh đầy đủ giá hàng hóa, chênh lệch đầu vào, công suất hay chu kỳ toàn ngành. Không đưa bản số liệu hiện hành thiếu ngày công bố vào kiểm định lịch sử. Xem [định dạng dữ liệu kiểm định](CYCLE-DATA.md).
