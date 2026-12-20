# Finlens v1.134.0 · Bằng chứng setup và đối chứng RS trên dữ liệu VNDirect

## Dữ liệu và giao thức

Bản xuất VNDirect được lưu lúc `2026-12-20T08:15:21.835Z`, SHA-256 `5ffbc717767349502f738230bab0fd6f6f7f4296abf040f7f1f3c17ef302c950`. Mẫu có 20 cổ phiếu giá điều chỉnh đơn vị VNĐ và VNINDEX đơn vị điểm, trên dữ liệu ngày. Rổ được chọn vì có dữ liệu kiểm tra và nhiều sàn, thiếu mã hủy niêm yết và lịch sử membership. Các kết quả chỉ mô tả rổ này.

Replay dùng 118 phiên VNINDEX từ 01/07 tới 17/12/2026. Mỗi quyết định đọc prefix tới 16:15 ICT, tối đa 800 nến. Phần Portfolio dùng vốn 100 triệu VNĐ, phí mua và bán 0,15% mỗi chiều, thuế bán 0,10% và trượt giá bảo thủ 0,20% mỗi chiều. Sàn và ngành trong giới hạn cấp vốn lấy từ catalog tại ngày quan sát. Nghiên cứu setup dùng các sự kiện xác nhận đúng phiên, ngày kích hoạt được giữ riêng và nhiều setup cùng mã được giữ thành các sự kiện riêng. Vé độc lập giữ điều kiện vào, điểm dừng, chi phí và tình trạng hàng về. Danh mục tính NAV trên tài khoản dùng chung vốn cùng phiên.

Kỳ hạn nghiên cứu setup là 5, 10 và 20 phiên. Fold mở rộng theo lịch VNINDEX với 40 phiên train, 20 phiên test, gap ít nhất bằng kỳ hạn hoặc 10 phiên và 20% cuối giữ ngoài fitting. Nhãn biết muộn hơn biên bị loại. Điều chỉnh TP dùng P60 MFE bán được theo ngày, yêu cầu ít nhất 30 cụm kết quả huấn luyện. MA20 xác nhận tại giá đóng cửa, thực thi sớm nhất từ phiên có thể bán kế tiếp và giữ ưu tiên SL. Thiếu ngành point-in-time nên nhóm tham chiếu co về các mã khác cùng setup trong rổ. Các cửa sổ chồng lấn và các kỳ hạn của một lệnh có phụ thuộc.

Đối chứng xếp hạng ghép trên cùng ngày và cùng tập mã có kết quả đủ kỳ. Baseline là rank điểm mẫu hình ngày. Biến thể dùng 50% rank mẫu hình, 25% RS20 và 25% RS60 so VNINDEX. Lợi suất vượt chỉ số từ mở phiên kế tới đóng phiên thứ N. Kỳ hạn xuyên biên thời gian bị loại. IC là Spearman theo từng ngày, nhóm đầu là 20% số mã còn lại và so với rổ đều trọng số cùng ngày. Dùng nguồn từ 04/10/2023, đủ lịch sử từ 03/10/2024 đến 17/12/2026, lấy mẫu mỗi 5 phiên và áp bộ lọc thanh khoản OHLCV hiện hành. Giữ cùng trọng số xuyên suốt và trình bày riêng phần kiểm tra lịch sử sau cùng.

## Replay setup và danh mục

Tái tạo replay ID `4e911eca16e56bf6` tại commit `972270e1c3ad6640fd06cd006b4fdc6657fa0647`. Chấm bằng chứng và chạy đối chứng RS tại `c41a330fbba50653f93a6fcbd5e8ce7dd3449292`, trên working tree sạch. Đầu ra ghi mã nguồn, mã replay, ngày quan sát, hash nguồn và giá dùng cho từng mã.

| Kỳ hạn | Xác nhận đủ kỳ | Chờ đủ kỳ | Vượt VNINDEX TB | Vé đóng độc lập | R ròng của vé đóng | MFE bán được |
|---|---:|---:|---:|---:|---:|---:|
| 5 phiên | 343 | 7 | +0,019 đpt | 1 | +0,195R | +1,085% |
| 10 phiên | 331 | 19 | +0,274 đpt | 1 | +0,108R | +3,991% |
| 20 phiên | 310 | 40 | −0,512 đpt | 1 | −1,000R | +3,991% |

Có 350 lần xác nhận trong 353 mẫu sự kiện hoặc vé. Mỗi dòng vé đóng là cùng vé VNM TREND_CONTINUATION phát ngày 12/08, mô phỏng khớp ngày 13/08. Hai cửa sổ ngắn thoát do hết kỳ. Cửa sổ 20 phiên chạm SL. Ba số R phụ thuộc vào cùng một giao dịch. Snapshot tại cuối phiên phát vé ghi trạng thái chờ đủ kỳ.

Danh mục CURRENT ghi 3 READY, 0 PROBE, 2 giữ vốn, 1 khớp và 1 đóng. Cả hai cap gross có cùng kết quả. Lỗ ròng 684.480 VNĐ gồm 44.480 VNĐ phí và thuế. NAV giảm 0,68448% và MDD −1,04874%. Vé 10/08 mở vượt vùng mua. Vé 24/08 không được cấp vốn khi danh mục còn giữ VNM. Các kết quả cấp vốn, khớp và NAV khớp báo cáo [P1](RESEARCH-v1.133-POLICY.md).

Hai fold 5/10 phiên kiểm tra 14/09–09/10 và 12/10–06/11. Fold 20 phiên kiểm tra 28/09–23/10. Vùng giữ lại bắt đầu 13/11. Có một nhãn giao biên train ở fold đầu của kỳ 10 và 20. Tất cả fold có 0 cặp đóng; chưa có mẫu phù hợp để fit TP, đo chênh NAV do TP/MA20, ước lượng CI của expectancy hay so phiếu phí nhạy trên các biến thể. Các số liệu toàn giai đoạn ở bảng trên là thống kê mô tả.

Export P1 cũ có thể đọc được ba vé nhưng thiếu metadata xác nhận của cả 2.360 lượt mã–phiên. Cần chạy lại replay từ nguồn gốc để tái lập phần xác nhận. Archive và sổ Forward giữ nguồn riêng, và sổ chỉ gộp quan sát cùng cấu hình với revision đã chọn.

## Đối chứng RS

Có 309 cặp ngày–kỳ hạn qua các tập phát triển, xác thực và kiểm tra lịch sử. Bảng ghi chênh lệch của biến thể so baseline trong tập kiểm tra cuối, với số ngày có đủ hai kết quả.

| Kỳ hạn | Cặp IC và top bucket | Δ IC | Δ top 20% vượt rổ đều | Số ngày top 20% cải thiện |
|---|---:|---:|---:|---:|
| 5 phiên | 18 | +0,149 | −0,179 đpt | 8 |
| 10 phiên | 17 | +0,022 | −0,513 đpt | 4 |
| 20 phiên | 15 | −0,085 | −1,802 đpt | 2 |

Ở 5 và 10 phiên, Spearman tăng nhưng nhóm đầu giảm lợi suất tương đối. Kỳ 20 phiên giảm cả hai số đo. Mẫu ghép điều kiện đủ nhãn của cả hai rank sau kỳ hạn, nên so sánh này có thể chịu sai lệch do các cửa sổ bị thiếu. Báo cáo chưa có turnover hay P&L thực thi, và giai đoạn lịch sử đến 17/12 đã được quan sát trước đó. Kết quả chưa đủ để ưu tiên RS cao hơn trong live policy.

## Giới hạn và tái lập

Giá điều chỉnh lịch sử có thể đổi sau sự kiện doanh nghiệp. VNINDEX là chỉ số giá. Mẫu thiếu lịch sử delist, thay đổi sàn/ngành theo ngày, giá tham chiếu sàn trong từng phiên và dữ liệu intraday. Dữ liệu GTGD khớp lệnh và lịch công bố ngoại/tự doanh chưa bao phủ rổ theo ngày, nên chưa chạy ablation theo ngành hoặc tác nhân. Các nghiên cứu này còn thiếu Holm, độ nhạy chi phí và leave-one-symbol/subperiod, cùng dữ liệu mới ngoài kỳ đã xem. Điểm vào, TP, SL, điều kiện mua và phân bổ live giữ nguyên.

Ưu tiên tiếp tục lấy mẫu Forward, khóa dữ liệu ngành/tác nhân và giữ riêng một khoảng xác nhận mới. Daily Investment Dashboard v1.135 và các cohort PIT 63/126/252 phiên v1.136 là những giai đoạn tiếp theo.

```sh
npm run study:policy -- provider-export.json --range 2026-07-01 2026-12-17 100000000 --adjusted --checkpoint ./policy-checkpoint --output ./policy-replay
npm run study:setup-evidence -- ./policy-replay.json provider-export.json ./setup-evidence.json
npm run study:ic -- --input provider-export.json --output ./paired-rs.json
```

Đối chiếu hash export gốc ở đầu báo cáo. Dữ liệu đầu vào được giữ ngoài Git.
