# Kiểm tra1.31.0

- Build TypeScript/Vite đạt; main bundle vẫn có cảnh báo>500kB.
- `npm test`:328/328 đạt,0 skip. Có12 test mới: ảnh GVR chỉ làm ví dụ hình học; mốc động gần được giữ như checkpoint, hard swing gần không bị vượt qua, barrier có cung vẫn chặn, đổi minRR không đổi TP, projected TP2 có điều kiện, RB-1 preparation không tự mua, volume/giá/stop veto, expiry, future mutation, W availability và next-open/shared stop.
- Regression KDH được cập nhật vì giả định cũ “Kumo gần tự là TP” là hành vi người dùng yêu cầu sửa. Thay vì chỉ đổi nhãn mong muốn, test giữ kiểm tra netRR≥cấu hình, stop hợp lệ, sizing50%, opt-in, checkpoint còn hiển thị và target trên giá. Các test hard barrier/không bịa target vẫn giữ.
- HTTP local8081: root, Guidance, ResearchPanel, rising-base module và Strategy Lab worker trả200. Chưa có Chrome visual/hover/click QA thật.

## Đối chiếu trên dữ liệu nguồn

`actual-audit.json`:14 mã chọn có chủ đích, cùng feed/cấu hình/clock cho baseline1.30 và1.31. Input gồm12 mã từ response đã lưu trước, KDH fixture23/10, GVR800 nến nguồn VPS và VNINDEX800 nến nguồn VNDirect mới. GVR có source/fetchedAt/session, giá theo VNĐ sau normalization có sẵn; screenshot không được dùng để dựng nến. SHA256 ZIP baseline có trong report. Đây không phải scan lại universe352.

So30 ticket của cùng playbook: **0 SL thay đổi**, TP1 cao hơn ở11, thấp hơn ở3, còn lại giữ nguyên. Primary plan có thể thay khi khả thi thay đổi; không so SL của hai chiến thuật khác nhau rồi gọi đó là siết stop.

GVR, cùng ICHI_RETEST: entry31591–32068, SL30879 giữ nguyên; TP1 khoảng32098→33527, TP2 khoảng33527→34750. Tại giá snapshot32050, netRR TP1 khoảng−0.11→0.94, vẫn dưới minRR1.3 và trạng thái vẫn BLOCKED. Không tuyên bố rằng đổi mục tiêu làm GVR đủ mua. Mục tiêu xa cũng có thể không đạt.

Các thay đổi không chỉ tăng target: CEO TP1 giảm12340→12100 do cản có cấu trúc gần; TTA vẫn LOW_REWARD. POW và KDH đổi thành PROBE trong cấu hình thử có allowCountertrend=true; không là khuyến nghị lệnh hiện tại hay bằng chứng tăng win rate.

## Backtest RB-1 trên cùng mẫu14 mã

| Khung | Nến setup | Trigger qua eligibility | Lệnh đóng toàn kỳ | Lệnh đóng test |
|---|---:|---:|---:|---:|
|D|227|23|22|10|
|W|4|1|1|1|

Setup có thể lặp nhiều nến của cùng nền; tổng lệnh từ các mã/khung không là mẫu độc lập hoặc portfolio dùng chung vốn. D test có2/10 lệnh thắng, lợi suất ròng/lệnh TB khoảng−2.62%; W test có1 lệnh lỗ khoảng−9.49%. **Kết quả đang yếu và quá ít mẫu**, không chứng minh RB-1 có lợi thế trên VN. Không sửa ngưỡng sau khi thấy kết quả để nâng win rate. Chưa có unseen holdout hoặc đánh giá đầy đủ regime/độ nhạy.

VSC ngày20/10/2026: trên lịch sử đã lưu, MA9 đổi5 nến khoảng−0.085%, chỉ3/5 bước không giảm; giá5 nến tăng3.88%. Không đạt RB-1 ổn định (MA9≥0.1%,4/5 bước và giá≤3.5%). Đây là giới hạn về độ trễ/định nghĩa, không được ép thành tín hiệu quá khứ sau khi biết giá tăng. RB-1 có thể bỏ lỡ giai đoạn MA9 vừa xoay từ giảm sang ngang; muốn nghiên cứu nhánh đó cần định nghĩa riêng và kiểm định riêng.

## Giới hạn còn lại

- So mức TP/SL hiện tại không là backtest lợi nhuận của TARGETS-2. Chưa có bằng chứng target mới cải thiện kỳ vọng, MFE capture hoặc drawdown; TP xa có thể chạm ít hơn.
- Lab RB-1 kiểm định trigger và stop/MA20/maxHold, không mô phỏng toàn bộ TP Scanner. Không gộp hai loại kết quả để quảng bá hiệu quả target.
- Có selection/survivorship bias, giá điều chỉnh hồi tố, khác độ dài lịch sử và dữ liệu chưa phải vintage PIT. Các đoạn test có thể đã được nhìn thấy trong phân tích trước; không gọi là holdout độc lập đã chứng minh.
- Rejection đánh giá tại vùng giá của level hiện tại, không tái tạo mọi giá trị MA/DG lịch sử. Cản yếu vẫn có thể chặn giá; không có bằng chứng cung không đồng nghĩa không có cung.
- Chưa mô hình đủ queue/trần-sàn/market impact, corporate actions hay khả năng khớp đúng SL. Không tự thu hẹp stop để có R:R đẹp.
- Chưa chạy stress full352 mã trong đợt này; thêm range/rejection cần đối chiếu runtime thực tế trên máy người dùng. Worker, concurrency/cancel/cache của các luồng cũ được giữ.
