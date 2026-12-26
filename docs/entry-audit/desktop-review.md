# Finlens desktop · Kết luận D và E

**Giữ luật mặc định hiện hành cả năm mục.** Chưa đủ bằng chứng ngoài mẫu để thay thế luật nào. Không tự bật cờ, không ghi lệnh. Tệp desktop-report.json ghi số đếm và lý do loại từng mã. Đây là kiểm tra mô tả, không phải báo cáo lợi nhuận.

## Hạn mức cho mẫu phân bổ mới

- Tổng giá trị nắm giữ và giữ chỗ tối đa bằng số nhỏ hơn giữa 200 triệu đồng và 100% NAV. Từng mã tối đa 15% NAV, từng ngành 25% NAV. Tại NAV 200 triệu, hai trần lần lượt là 30 và 50 triệu.
- Chọn ngân sách rủi ro toàn danh mục đến stop là 3% NAV (6 triệu khi NAV 200 triệu). Mức này chừa khoảng đệm so với ngưỡng sụt giảm 7% cho trượt giá, khóa sàn và các vị thế cùng giảm. Đây là lựa chọn quản trị, chưa tối ưu bằng hồi cứu.
- Cảnh báo từ 7% so với đỉnh NAV đã điều chỉnh nạp/rút. Ví dụ đỉnh 200 triệu, NAV 186 triệu sẽ báo. Cần nhập peakNav. Không tự bán và không bảo đảm chặn lỗ tại 7%.
- Dùng nút **Tạo mẫu nhập trống** trong phần cấp vốn. Cần xác nhận vốn và rủi ro, điền tiền đã về, rủi ro mỗi mã (symbolRiskPct), lô, giữ chỗ, sàn và ngành phù hợp. Không ghi đè tài khoản JSON cũ hay đổi vốn giả định của Scanner.

## Đối chiếu 122 phiên từ 04/05 đến 23/10/2026

Mốc mã nguồn 709aaeb. Dữ liệu provider-sample.json gồm rổ cố định 12 mã và VNINDEX. Mỗi nhánh có 1.464 lượt mã–ngày. Rổ hiện tại có thiên lệch sống sót. Lịch sử giờ biết, quyền, sàn và thành viên từng ngày chưa được xác minh. Hai phép đo dưới đây có đồng hồ và mục đích riêng.

**A · Ý định tại 17 giờ Việt Nam**, 800 nến gần nhất, cấu hình Scanner mặc định, bỏ activity, thời điểm tải được dựng lại. Chỉ hai cờ dưới đây thay đổi. Cách đặt tên A0–A3 dựa vào cặp cờ cụ thể. Trên 709aaeb cả hai đều tắt.

| Nhánh | Focus | Bán | Báo bán | Có bán, không có ticket | Focus đổi so với A0 |
|---|---|---|---:|---:|---:|
| A0 | Gốc | Consensus | 441 | 441 | 0 |
| A1 | Composite | Consensus | 441 | 441 | 7 |
| A2 | Gốc | MA9 hoặc bearVeto | 668 | 667 | 0 |
| A3 | Composite | MA9 hoặc bearVeto | 668 | 667 | 7 |

A0 và A3 cùng im lặng 656 lượt, cùng báo 301, chỉ A0 báo 140, chỉ A3 báo 367. Luật mới thay đổi 507 lượt. POW ngày 14/07 có ticket thô PULLBACK và mất MA9, Focus chặn. A2 và A3 cùng báo bán ở lượt này. Đếm ý định không cho biết có hàng hay có quyền bán.

**Policy tại 16 giờ 15**, vốn 200 triệu. CURRENT, A_BASELINE, B_SIZE_ONLY, C_LEADER_ONLY, D_BOTH và FREEZE_DIAGNOSTIC đều có 1 READY, 0 PROBE và 121 phiên không có vé. Phiếu CURRENT duy nhất là POW, DONCHIAN_RS, 26/06/2026. Sáu cấu hình này khác sáu họ giả thuyết A–F của SPEC. Phí mua và bán mỗi bên 0,15%, thuế bán 0,1%, trượt 0,1% trong cấu hình. Không có kết quả sau phí đã xác minh.

## Phán quyết và phần còn thiếu

| Mục | Kết luận cho bản này | Đối chứng và giới hạn |
|---|---|---|
| E01 | Giữ Focus hiện hành. Không đồng nhất veto. | A1 thay đổi 7 lượt, chưa có bằng chứng hiệu quả tăng thêm. |
| E02 | Giữ Consensus. Giữ nguyên sell=false của policy-series. | A2 làm tăng ròng 227 báo bán. Thiếu vị thế đầu kỳ, thời điểm bán được và lệnh khớp để đồng bộ replay. |
| E03 | Giữ preset đang dùng. Chỉ so riêng từng chân. | Họ C dùng cùng entry, SL, số cổ phiếu, so với chốt 50% tại 2R làm tròn xuống lô 100. Mỗi nến xét tối đa một chân. Nếu cả hai chạm, ưu tiên SL. SL bị khóa chờ cơ hội bán. Trailing cuối phiên chỉ hiệu lực phiên sau. Chưa có lịch sử lô thật, khớp một phần theo thanh khoản hay vòng quay vốn. |
| E04 | Giữ phân bổ hiện hành. 8 mã, 3 mã mỗi ngành chỉ là kịch bản khi chọn. | Họ F tính lại từ đầu gồm lô và khoản giữ chỗ, không ép bán. Thiếu chuỗi tài khoản để đo bỏ lỡ, tập trung và DD. |
| E05 | Giữ Blue Sky hiện hành. Không bật cách neo mới. | Họ B mới kiểm đỉnh 252 nến trước ngày phá và tính bất biến với dữ liệu tương lai. Chưa đủ kiểm định retest, quyền, MFE/MAE và lợi nhuận B0–B2. |

Họ D cần so co tại xác nhận với co duy trì trên cùng tập đủ dữ liệu, kể cả LEADER_REST và CONT-1. Họ E đếm được 182 lượt có ID cấu trúc, 45 DISTRIBUTION và 137 DRY_VOLUME. Chưa tách được tác động nhân quả từng veto, ngành, tự doanh hoặc ngoại. Thiếu lịch sử thành viên và thời điểm biết từng nguồn.

Cả 12 mã bị chặn ở bước kinh tế do thiếu cơ sở OHLCV điều chỉnh và đơn vị được xác minh. Còn thiếu xác nhận VNINDEX, sàn và ngành. Vì vậy **không có số** cho lệnh khớp, nEff, kỳ vọng ròng, khoảng tin cậy, tỷ lệ thắng hay max drawdown. Không điền số 0. Không xem mẫu đã nhìn là tập kiểm tra độc lập.

Trước khi cân nhắc đổi luật, cần khóa riêng tập kiểm tra chưa dùng, lịch quyền và dữ liệu biết tại từng thời điểm, vị thế đầu kỳ, giả thuyết A–F và chi phí. So cùng vốn, theo khối ngày ghép cặp ngoài mẫu, loại nhãn chồng lấn, kiểm tra khoảng 95% sau hiệu chỉnh nhiều phép thử, chi phí xấu và mức sụt giảm 7%. Chưa đạt thì giữ nguyên.

## Tái lập từ thư mục dự án

~~~sh
node --import tsx scripts/study-policy.ts docs/entry-audit/provider-sample.json --range 2026-05-04 2026-10-23 200000000 --adjusted --output /tmp/d-replay
node --import tsx scripts/study-desktop-intents.ts --trace >/tmp/d-trace
node scripts/desktop-report.mjs /tmp/d-replay.json /tmp/d-trace
node --import tsx scripts/study-setup-evidence.ts /tmp/d-replay.json docs/entry-audit/provider-sample.json /tmp/d-evidence.json
~~~

Lệnh cuối dự kiến từ chối bộ mẫu này. Mã lần chạy và SHA phản ánh bản đang chạy. Cấu trúc lot và bars cho lệnh dưới có ví dụ tại tests/frozen-replay.test.ts. Đầu vào là mảng các cặp lot và bars. Tỷ lệ phí ghi dạng thập phân, ví dụ 0.0015 cho 0,15%. Cần cấp đủ lịch, giá tham chiếu, sàn và quyền bán thực tế theo từng phiên.

~~~sh
node --import tsx scripts/compare-frozen.ts /tmp/lots.json
~~~

## D02 · Giả định đã nắm giữ từ đầu kỳ

Xét riêng từng mã như một vị thế mở sẵn, không gán số lượng hoặc tự suy luận quyền bán. Trong 12 mã, A2 báo bán lần đầu sớm hơn A0 cho 10 mã, cùng ngày cho MML và ORS. Chẳng hạn POW chuyển ngày báo đầu tiên từ 28/08 sang 20/05. Mỗi mã là một tình huống độc lập. Không gộp thành một danh mục giả định. Xem firstIntentForExistingPosition trong JSON.

Khi có lịch lô được xác minh, thêm symbol cho mỗi lot và truyền tệp trace để đối chiếu cả A0–A3. Lô mở trước đầu lịch được xem là còn nguyên lúc bắt đầu. Cần khai báo sellable cho toàn bộ lượng còn lại của lô. Không nội suy phần quyền bán thiếu. Ý định cuối ngày chỉ xét ở mở cửa tiếp theo. Theo dõi riêng ngày chạm, ngày phát hiện, phiên khớp, lý do bị chặn, số cổ phiếu và kết quả sau phí. Thiếu ngày hoặc trùng tín hiệu sẽ làm phép so sánh dừng.

~~~sh
node --import tsx scripts/compare-frozen.ts /tmp/lots.json /tmp/d-trace
~~~
