# Cùng một phiên, tại sao có cơ hội hồi nhưng không có vé mua?

Kiểm tra ngày 01/01/2027 trên mã nguồn `731c654`. Đây là bài đối chiếu cho [nhu cầu tìm cơ hội ở mọi pha](nhu-cau.md). Dữ liệu VNDirect chốt 31/12/2026. Lấy tháng 7/2026 làm ví dụ theo mốc thời gian của các ảnh. Tên mã và tháng do người dùng nhớ sau khi sự việc đã xảy ra, nên phải kiểm tra cả phần còn lại của mẫu.

## Hai câu hỏi cần tách

1. **Tín hiệu kỹ thuật có xuất hiện và có thể mô phỏng khớp không?** Đọc nến của mã, thử cùng cách vào và thoát, giữ cả ca thua. Gắn nhãn pha để phân tích sau. Một số quy tắc có thể cần VNINDEX để tính sức mạnh tương đối.
2. **Scanner đã có thể cấp vé với cấu hình hiện tại chưa?** Phát lại từ đầu vào có đến cuối phiên đó. Xem các điều kiện của chính kế hoạch được xét. Quy tắc nghiên cứu có thể chưa có kế hoạch tương ứng trong Scanner. Số lượt mô phỏng và số vé trả lời hai câu hỏi khác nhau.

## A. Thử tìm nhịp hồi không lọc theo điểm tổng hay pha

Trên rổ hiện tại, 357/358 mã có giá điều chỉnh đã xác minh, 354 có chuỗi tối thiểu 61 nến. Mỗi mã chỉ xét ngày đã có đủ nến và có giao dịch. Bắt đầu không có vị thế đầu năm 2026. Chỉ nhận tín hiệu tới **16/12/2026**, để cả lệnh thua sớm lẫn lệnh giữ tới hạn đều có đủ 11 phiên tiếp theo. Không chỉ lấy những lệnh đã kịp bán trong mấy ngày cuối năm.

| Pha Scanner lúc tín hiệu | Ngày có lệnh | Mã | Lượt đã đóng | Lượt lãi | Ròng TB | So VNINDEX cùng kỳ |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Bull mạnh | 90 | 199 | 698 | 179 | −2,63% | −1,12 đpt |
| Bull | 18 | 119 | 164 | 66 | −0,16% | −1,33 đpt |
| Trung tính | 19 | 114 | 156 | 39 | −3,61% | −4,27 đpt |
| Bear | 31 | 167 | 290 | 81 | −3,29% | −2,07 đpt |
| Bear mạnh | 72 | 193 | 650 | 267 | −0,79% | −1,76 đpt |
| ↳ Trong tháng 7 | 10 | 135 | 146 | 95 | **+1,93%** | −1,81 đpt |
| ↳ Ngoài tháng 7 | 62 | 187 | 504 | 172 | **−1,58%** | −1,75 đpt |

Các dòng con nằm trong Bear mạnh. Mỗi lệnh một trọng số. 58/146 lượt trong tháng 7 xuất phát cùng ngày 23/7. 22/146 lượt chạm SL trước lúc được phép bán. Nhiều mã hưởng cùng một nhịp hồi, không thể coi 146 lượt là 146 lần đảo chiều độc lập. Tháng 7 có lãi tuyệt đối nhưng bình quân vẫn kém VNINDEX. Không suy ra chỉ cần bỏ chặn là có lợi thế.

### Đối chiếu ví dụ người dùng nêu

Cùng rổ, chỉ xét 10 phiên Bear mạnh của Scanner từ 20–31/7. Những mã nêu cho các giai đoạn khác cũng được đưa vào kiểm tra chung. Không khẳng định đây là chính xác các lệnh người dùng nhớ.

| Mã | Báo cuối ngày | Quy tắc | Mua → bán | Ròng mô phỏng |
| --- | --- | --- | --- | ---: |
| DGW | 23/7 | MEAN | 24/7 → 7/8 | +14,95% |
| GEL | 23/7 | MEAN | 24/7 → 7/8 | +19,56% |
| FTS | 22/7 | MEAN | 23/7 → 28/7 | −14,78% |
| FTS | 28/7 | MEAN | 29/7 → 12/8 | +8,61% |
| NKG | 23/7 | MEAN | 24/7 → 7/8 | +2,90% |
| NVB | 22/7 | MEAN | 23/7 → 6/8 | +4,11% |
| ABB | — | Có tín hiệu MA ngoài nhóm thử | — | — |
| MSB | 23/7 | RSI2 | 24/7 → 7/8 | −0,40% |
| MSR | 23/7 | MEAN | 24/7 → 7/8 | +14,44% |
| PVT | 22/7 | MEAN | 23/7 → 6/8 | +5,34% |

MEAN yêu cầu phiên trước dưới dải Bollinger dưới, phiên hiện tại đóng từ dải dưới trở lên, RSI14 dưới 40. RSI2 yêu cầu đóng trên MA200 và RSI 2 phiên vượt lại 10. GEL có 112 nến tới 23/7, đủ xét MEAN, thiếu lịch để chạy nhánh Scanner lịch sử yêu cầu 250 nến. DGW đã chạm ngưỡng dừng lỗ trong thời gian chưa bán được rồi mới hồi. FTS có hai kết quả trái chiều cách nhau vài phiên.

### Cách tái lập phép đo A

- Dùng dữ liệu cùng ngày, cùng rổ của [bảng chu kỳ](nganh-theo-pha.md). Gọi `overviewMarket`, `verifiedQuotes`, `sectorContext`, `prepare`, `radarRules` và `simulator` như [Radar](tin-hieu.md). Dùng mặc định, nến ngày điều chỉnh khớp đuôi VNINDEX. Giữ dữ liệu trước năm 2026 để khởi tạo chỉ báo.
- Gom 16 quy tắc hiện có thành một phép thử cố định gồm `WYCKOFF_SPRING_TEST`, `WYCKOFF_DRYUP`, `BASE_WYCKOFF`, `BOTTOM_REVERSAL`, `DIV_WATCH`, `DIV_RECLAIM`, `FLOW_DIVERGENCE_RECLAIM`, `BASE_RSI`, `BASE_MACD`, `BASE_MFI`, `BASE_CMF`, `BB_MEAN_RECLAIM`, `ABSORB`, `RSI2`, `RSI5` và `MEAN`. Đây là phép thử riêng, chưa phải kết quả ngoài mẫu của một chiến thuật đã chọn.
- Duyệt theo thời gian, từ chỉ số 60 trở đi. Cần có khối lượng, giá đóng ≥ 5.000 đồng và GTGD20 ước tính từ giá đóng nhân khối lượng ≥ 5 tỷ. Không dùng tổng điểm, vé, cảnh báo hay nhãn pha để loại tín hiệu. Một vị thế mỗi mã cho cả 16 quy tắc, gộp cùng ngày. Chỉ xét lại từ phiên đã bán xong. Không khởi động lại vị thế khi đổi tháng hay pha.
- Dùng `trade(i,'OPEN','BASE',10)`. Mở phiên kế, SL 2 ATR, bán sớm nhất từ T+3, thoát theo thời gian sau 10 phiên, hoãn khi khóa sàn. Có chi phí và bước giá. Trong 1.959 lượt đủ cửa sổ, một lượt Bull mạnh không khớp và 1.958 lượt đã đóng. So VNINDEX từ mở phiên vào đến mở phiên ra theo trình mô phỏng, kể cả trường hợp SL trong ngày. Gắn nhãn bằng `detectRegime` trên tiền tố VNINDEX tới ngày báo. Không dùng nhãn sau giao dịch để quyết định vào.
- Rổ và ngành hiện tại có thiên lệch sống sót. Mỗi lượt độc lập về vốn giả định. Không áp hạn mức danh mục, không chứng minh từng lệnh khớp được đúng giá với tài khoản thật. Không dùng bảng này làm kết quả Scanner hay bộ lọc tự động.

## B. Tắt riêng MARKET_FREEZE thì có vé không?

Chạy `historicalFeed` và `studyPolicy` cho chín mã trên từng ngày 20–31/7/2026, tới mốc `replayClock`. Dùng giá tới đúng ngày, cấu hình mặc định 3.000 nến, phân ngành hiện tại, không thêm giao dịch tổ chức. So `CURRENT` và `FREEZE_DIAGNOSTIC` trước phân bổ, tách riêng bản ghi thiếu.

| Cách tính | Có vé READY / PROBE | WAIT | BLOCKED | UNKNOWN |
| --- | ---: | ---: | ---: | ---: |
| Cấu hình hiện tại | 0 | 0 | 80 | 10 |
| Tắt riêng MARKET_FREEZE | 0 | 29 | 51 | 10 |

Đơn vị là **mã × phiên**. 10 trường hợp thiếu đều là GEL. Sau khi tắt riêng lệnh tạm dừng, trong 80 lượt có dữ liệu vẫn có 68 lượt ghi điều kiện Focus, 52 thiếu thiết lập được chọn, 50 có cảnh báo chặn và 9 yêu cầu mã dẫn trong thị trường yếu. Những lý do này chồng nhau, gồm cả chẩn đoán của đường khác. Không cộng các số thành tổng hay quy hết cho một yếu tố.

Ngày 23/7, DGW báo MEAN ở phép A. Phép B sau khi tắt tạm dừng vẫn ghi chưa chọn được thiết lập, hai phiên đóng dưới MA9, gãy DG ngày và thiếu điểm Focus. Việc này lý giải chênh lệch giữa hai màn. Chưa thể gọi +14,95% là số tiền mà riêng cổng thị trường làm mất.

## Việc chưa giải quyết

Phải tạo cùng một ứng viên trước khi chia các nhánh kiểm định. Đo độc lập tác động điểm tổng và pha như [yêu cầu sản phẩm](nhu-cau.md), gồm cả các đường chọn thiết lập và phân bổ vốn. Đánh giá cả nhịp hồi thất bại, thay đổi chi phí và một giai đoạn chưa dùng để xây quy tắc. Lưu dữ liệu đã biết tại ngày quyết định. Hai phép trên không tự cấp vé, không thay logic giao dịch.
