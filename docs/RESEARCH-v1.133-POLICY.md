# Finlens v1.133.0 · Đối chứng chính sách trên 118 phiên VNDirect

## Dữ liệu và cấu hình

Baseline của PR là `8919ee7a5736612d3d484413dd70ed1107ea6c41`. Báo cáo 118 phiên được tính trên working tree sạch tại `67ac6f05b0704bb1eb02ffae47d4779da1ea6720`. Export VNDirect được ghi nhận lúc `2026-12-20T08:15:21.835Z`, SHA-256 `5ffbc717767349502f738230bab0fd6f6f7f4296abf040f7f1f3c17ef302c950`. Export giữ giá đóng cửa và nến ngày điều chỉnh VND của 20 cổ phiếu, cùng VNINDEX đơn vị điểm. Sàn và ngành là thông tin VNDirect Finfo quan sát ở ngày tải. Báo cáo giữ nguồn và giờ lấy của từng chuỗi.

Lịch thực gồm 118 phiên VNINDEX từ 01/07 đến 17/12/2026. Replay quan sát được 2.360/2.360 lượt mã cùng phiên và đủ 250 nến, sử dụng tối đa 800 nến tại mỗi lần quyết định. Chế độ thị trường tại cutoff có 65 phiên STRONG_BEAR, 18 BEAR, 4 SIDEWAYS, 8 BULL và 23 STRONG_BULL. Phần quyết định dùng prefix nến đến 16:15 ICT, với người tham gia thị trường và membership lịch sử để trống. Metadata sàn và ngành hiện tại được dùng trong mô phỏng cấp vốn. Đây là rổ chọn thuận tiện, gồm 12 mã từ mẫu kiểm tra cũ và 8 mã dùng trong E2E.

Vốn nghiên cứu mỗi tài khoản là 100.000.000 VNĐ. Cấu hình tham chiếu của CLI dùng BALANCED, `alphaExposure=false` và `allowCountertrend=false`. Phí mua và bán mỗi chiều 0,15%, thuế bán 0,10% và trượt giá mô phỏng 0,20% mỗi chiều theo Portfolio CONSERVATIVE. Mỗi biến thể chạy với cap gross theo exposure và với gross cap 100%. Các phiên từ 23/11 tới 17/12 được chạy lại tại commit `1246ef8` để kiểm tra CLI checkpoint. Bài kiểm tra ngắt sau 13/18 phiên, chạy lại hoàn tất 18/18, rồi xuất lại JSON và CSV trùng từng byte.

## Kết quả mô phỏng

Hai mức gross cho kết quả giống nhau trong mẫu này. Bảng ghi kết quả của mỗi tài khoản trên cùng lịch phiên.

Regression tại `1246ef8` chạy lại 23 phiên từ 10/08 tới 14/09, bao gồm các phiên có vé và lệnh đóng của mẫu 118 phiên. Các giữ vốn, lệnh gửi, lệnh đóng và NAV tại cuối khoảng trùng với báo cáo gốc cho cả 12 tài khoản. Xuất lại qua checkpoint trùng từng byte.

| Chính sách | READY | PROBE | Phiên không vé | Đã giữ vốn | Đã khớp | Đã đóng | NAV ròng | MDD |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| CURRENT | 3 | 0 | 115 | 2 | 1 | 1 | −0,68448% | −1,04874% |
| A_BASELINE | 3 | 0 | 115 | 2 | 1 | 1 | −0,68448% | −1,04874% |
| B_SIZE_ONLY | 1 | 0 | 117 | 1 | 0 | 0 | 0,00% | 0,00% |
| C_LEADER_ONLY | 3 | 0 | 115 | 2 | 1 | 1 | −0,68448% | −1,04874% |
| D_BOTH | 1 | 0 | 117 | 1 | 0 | 0 | 0,00% | 0,00% |
| FREEZE_DIAGNOSTIC | 3 | 0 | 115 | 2 | 1 | 1 | −0,68448% | −1,04874% |

- Ba vé thuộc VNM, setup TREND_CONTINUATION. Vé ngày 10/08 ghi giữ vốn cho 200 cổ phiếu, sau đó bị từ chối vì mở cửa ngày 11/08 vượt vùng. Vé ngày 12/08 mô phỏng mua 200 cổ phiếu ở 57.600 VNĐ ngày 13/08 và thoát STOP ở 54.400 VNĐ ngày 14/09. Kết quả ròng −684.480 VNĐ (xấp xỉ −1R), gồm 44.480 VNĐ phí và thuế. Vé ngày 24/08 bị chặn cấp vốn vì đã giữ VNM. Không có vị thế mở cuối kỳ.
- B và D mất hai vé ngày 10/08 và 12/08 khi thang tỷ trọng ở mức 25%. Mức NAV 0% của hai tài khoản phản ánh không có lệnh khớp. C giữ quyền cấp vé của A trong cấu hình vẫn tắt `allowCountertrend`. FREEZE_DIAGNOSTIC không thêm vé so với CURRENT.
- Tất cả tài khoản có 118 ngày NAV ghép được với A cùng cap. Lợi suất đối chiếu của VNINDEX là −11,71% theo chỉ số giá. Rổ đều trọng số trước phí là −13,09%, với 20 mã ở mỗi cặp phiên liền nhau. Tỷ trọng gross trung bình của CURRENT là 1,86%, nên mức giảm của hai chỉ số cung cấp bối cảnh thị trường.
- Phễu CURRENT ghi 1.934 lượt mã có trở ngại Focus, 1.755 policy, 1.529 veto, 1.073 xác nhận và 327 R:R. Một lượt mã có thể xuất hiện ở nhiều nhóm. Đây là tần suất quan sát, không phải số vé được cứu nếu bỏ riêng từng quy tắc.

## Độ tin cậy và tái lập

Cơ sở giá điều chỉnh, sàn và ngành lấy từ catalog cuối kỳ, thiếu hủy niêm yết và corporate action PIT là các nguồn sai lệch. Benchmark chỉ số giá và rổ giá điều chỉnh trước phí có cơ sở khác nhau. Khớp lệnh, trượt giá và phí là giả định của mô hình nến ngày. Một lệnh đóng cùng setup và mã không đủ để quyết định cấu hình thắng, ước lượng khoảng tin cậy, kiểm định Holm hoặc chọn TP theo MFE ngoài mẫu. Kết quả không cung cấp căn cứ đổi live policy.

```sh
npm run study:policy -- provider-export.json --range 2026-07-01 2026-12-17 100000000 --adjusted --checkpoint ./local-checkpoints --output ./policy-v1.133-provider
npm run audit:decision-parity
```

Export gốc nằm ngoài Git. Lệnh CLI đọc bản export đúng SHA-256 để tái lập kết quả. Parity dùng cùng 72 tổ hợp từ export repo và so từng mã, trạng thái thô/cuối, setup đã chọn, nguồn, gate, vé trước/sau và quyền cấp vé. Kết quả baseline và v1.133 giống nhau từng byte.

## Chẩn đoán RS chuẩn bị P2

Chạy lại IC-1 có sẵn trên cùng 20 mã VNDirect. Chuỗi bắt đầu 04/10/2023, ngày đủ lịch sử đầu tiên là 03/10/2024 và ngày cuối là 17/12/2026. Dùng bước lấy mẫu 5 phiên, bộ lọc thanh khoản hiện hành và lợi suất vượt VNINDEX từ giá mở phiên kế đến giá đóng kỳ hạn. Các nhãn qua biên chia mẫu bị loại. Bảng dưới đây là trung bình Spearman theo ngày cho nhóm ALL.

| Kỳ hạn | Số ngày có IC | RS20 | RS60 |
|---|---:|---:|---:|
| 5 phiên | 107 | +0,0178 | +0,0014 |
| 10 phiên | 104 | −0,0140 | −0,0170 |
| 20 phiên | 98 | −0,0202 | −0,0137 |

IC gần 0 và đổi dấu giữa các kỳ hạn trong mẫu này. Các nhãn có thể chồng lấn, dữ liệu lịch sử đã được xem và rổ thiếu membership theo ngày. Kết quả mô tả cung cấp baseline cho thí nghiệm RS/ngành/tác nhân. Việc đánh giá ngoài mẫu, kiểm định sellable MFE và TP/exit theo setup còn mở.
