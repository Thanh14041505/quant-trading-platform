# Kiểm tra WD-1 / T+ Lab1.29.0

## Phạm vi và kết quả

- `npm run build`: TypeScript/Vite đạt. Còn cảnh báo main chunk >500kB như trước; không là lỗi build.
- `npm test`:303/303 đạt,0 lỗi,0 skip; có log kèm theo. Test riêng WD-1 gồm disjoint volume windows, range xác nhận, prepare không tự mua, trigger có phản ứng, volume yếu/giá thủng/giá đuổi/zero volume bị từ chối, expiry, không hồi sinh nền thủng, prefix và future-mutation D/W, W chỉ phát ở tuần đã đóng, stop/anchor đúng snapshot, nến D chưa chốt bị bỏ, standalone filter/Scanner/portfolio và next-open fill.
- Smoke local8081: `/`, SmartFilters, ResearchPanel, module WD-1 và strategy worker trả HTTP200.
- Chưa có QA hover/click/layout bằng Chrome thật; build, SSR và HTTP không chứng minh tương tác trình duyệt đầy đủ.

## Audit trên dữ liệu nguồn thật đã lưu

Chạy `npm run audit:wyckoff-dryup`. Không tải API mới. Input `docs/entry-audit/provider-sample.json`:12 mã chọn có chủ đích từ lượt kiểm tra trước (MML, NAB, ORS, VSC, BSR, PAN, TTA, DPR, BAF, POW, ACB, CEO) và VNINDEX. Phản hồi có source/fetchedAt/session từng mã; nguồn tới26/10/2026, nhưng nến26/10 chưa chốt tại fetchedAt được loại theo quy tắc hiện tại. Xem `first/last` riêng từng phép thử. CEO800 nến, các mã khác có độ dài khác nhau; không bịa lịch sử thiếu.

Ngưỡng WD-1 đã cố định trước lượt chạy, không thử nhiều ngưỡng rồi lấy tốt nhất. Cùng cấu hình defaults, minValue1000 triệu đồng, next-open, phí/slippage/settlement và stop SIGNAL của Strategy Lab.

| Khung | Nến khớp prepare thô | Trigger sau lọc lịch sử | Lệnh đóng toàn kỳ | Lệnh đóng development | Lệnh đóng test |
|---|---:|---:|---:|---:|---:|
|D|32|1|1|1|0|
|W|2|0|0|0|0|

Prepare là số nến khớp, có chồng lấn, không là32/2 nền độc lập. D có3 trigger thô trước lọc, chỉ1 qua eligibility. Các mã/khung là tài khoản độc lập, không cộng return thành portfolio.

Một lệnh D của BSR trong đoạn development có lợi suất ròng khoảng−5.24%, MFE khoảng1.96%, MAE khoảng−5.28%; thoát theo rule, không phải stop. Đây là ví dụ thất bại phải giữ lại, không là khuyến nghị BSR hiện tại hay bằng chứng chiến thuật chắc chắn vô dụng. Test không có lệnh đóng, win rate phải là N/A, không tính0% hay dùng win rate development quảng bá. Snapshot cuối của cả12 mã không khớp prepare/trigger; không nới ngưỡng để làm đẹp bảng.

Lượt audit24 phép thử mã×D/W hoàn tất khoảng2.21s,0 lỗi engine, trong môi trường hiện tại; không phải benchmark352 mã hoặc full browser. Lỗi nguồn QNS đã có ở fixture gốc vẫn được ghi trong report, không điền giả dữ liệu.

## Giới hạn và bước kiểm chứng tiếp

- Đây là backtest hồi cứu trên current universe được chọn; các đoạn test có thể đã từng được quan sát ở phân tích khác. Không gọi là unseen holdout đã chứng minh.
- Mẫu quá ít để đánh giá win rate, kỳ vọng hoặc hiệu quả theo regime. Tích lũy quan sát DESK-3 tiến tới; nếu sửa threshold, ghi version mới và chọn ở development, giữ giai đoạn tương lai riêng.
- Volume thỏa thuận/cổ phiếu điều chỉnh, biến động free float, gap và sự kiện doanh nghiệp có thể gây co/đột biến giả. Không có order-book/investor classification để kết luận tổ chức gom hàng.
- Range swing nghiêm ngặt sẽ bỏ sót đáy V, nền mới chưa đủ pivot, xu hướng tái tích lũy trên cao và những mã không có vùng swing hợp lệ. Đây là giới hạn có chủ đích, không sửa bằng hộp chart tham chiếu.
- Threshold D/W cùng tính theo nến của khung, không được suy rằng hiệu quả tương đương. Giá W có thể xa vùng khi xem giữa tuần; ticket thực thi vẫn kiểm tra D.
- Simulator chưa mô hình đầy đủ queue/trần-sàn/giá tham chiếu chính thức và vintage corporate actions. Không mặc định luôn khớp SL hoặc mua ở giá đóng cửa.
