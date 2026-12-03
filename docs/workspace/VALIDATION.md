# Validation1.30.0

- Build TypeScript/Vite đạt; vẫn có cảnh báo main chunk>500kB. Không coi là lỗi build.
- `npm test`:316/316 đạt,0 skip. Có13 test mới về policy/scope/availability, zero buy trong market mạnh, không sửa ticket, shortlist không ép mã, veto/empty band/expiry, trước-sau hướng trái chiều, điểm khác playbook, DATA và partial scope, cache sửa nến giữa chuỗi, CMF/SMA/RVOL khớp công thức và SSR navigation.
- Smoke local8081: root, App, ScanWorkspace, SessionBrief, ChangesPanel và worker trả HTTP200.
- Chưa có Chrome visual/click/IndexedDB QA thật trong môi trường này. SSR/build/HTTP/Node-worker không thay thế kiểm tra trình duyệt; cần kiểm tra trên localhost8081 của người dùng.

## Dữ liệu thật đã lưu

`npm run audit:workspace` đọc `docs/entry-audit/provider-sample.json`:12 mã chọn có chủ đích và VNINDEX từ lượt trước. Không gọi nguồn mới; không phải toàn352 mã thực. Source/fetchedAt/session giữ nguyên trong input.

Kết quả đóng gói xem `actual-audit.json`:

- 0 BUY,0 PROBE nhưng có8 ý tưởng theo dõi:4 chuẩn bị (BAF/PAN/MML/TTA),2 chờ thị trường (BSR/NAB),2 ngược xu hướng đang tắt (CEO/DPR). Đây là output thử nghiệm trên snapshot cũ, không là khuyến nghị đặt lệnh ở giá hiện tại.
- Raw session26/10, benchmark đã chốt23/10; vì snapshot có ngày/availability khác nhau chỉ6/12 mã đủ ngày chung cho breadth. Policy **INCOMPLETE**, không đưa kết luận mở rộng mua hoặc full cash từ một mẫu thiếu. Chưa được coi là kết luận cuối phiên26/10.
- Quick comparisons có12/12 dòng; lượt cuối khoảng3.49ms. So22/10→23/10, không lén dùng nến26/10 chưa khả dụng theo benchmark.
- Browser worker thật qua Node adapter trả12/12 mã, khoảng13.45s;6 cải thiện,2 suy yếu,4 trung tính theo định nghĩa. Một mã có thể có nhiều bằng chứng; output không phải portfolio return hay xác suất. Không chọn threshold để tối đa số mã tích cực.
- Total audit khoảng23.51s, gồm phân tích raw snapshot và worker; thời gian phụ thuộc môi trường, có chạy kiểm thử/build đồng thời. Chưa benchmark tối đa500 mã tái dựng trên máy Windows người dùng.
- Provider error QNS từ fixture được giữ riêng, không bù giá. Bộ12 mã audit không bao gồm QNS.

## Tải mô phỏng352 mã

`load-352.json`: lặp/tile12 lịch sử thật thành352 nhãn để đo tải. **Không phải352 mã thị trường thực**. Quick price/MA/CMF khoảng73.98ms; full-history fingerprints khoảng103.39ms;352 dòng,0 lỗi. Không gồm DOM, IndexedDB hay full Scanner replay. Không suy thời gian reconstruction352 từ phép đo này.

Chốt policy và shortlist chỉ tính khi scan/pipeline đã ngừng xử lý; trong lúc chạy hiển thị chờ, không lặp Market Health nặng theo từng batch. Quick search ngày sử dụng binary search thay vì Intl.format từng nến; cache fingerprint dùng đầy đủ bits số liệu, không chỉ nến cuối.

## Giới hạn

- Kết luận là chính sách tham khảo, chưa backtest hiệu quả bật/tắt rủi ro hoặc cash allocation. Không đề xuất tỷ lệ cash tối ưu, không bán thay danh mục đang giữ.
- EOD chưa đủ không được sửa bằng đổi đồng hồ fetchedAt; phải tải lại nguồn. Tái dựng dùng giá điều chỉnh hiện có, còn survivorship/vintage bias.
- Nhật ký thật cần ít nhất hai ngày CLOSED cùng cấu hình/engine; missing symbols là DATA. Reconstructed không ghi vào journal thật.
- Cancel terminate worker và giữ phần đã nhận; cache checkpoint có thể ít hơn số dòng trên màn hình, chạy lại chưa resume từng mã. Tối đa500 scope, không giới hạn top20.
- Tín hiệu chờ có thể không bao giờ kích hoạt, gặp gap hoặc thất bại. Không thêm BUY chỉ để làm bớt khó chịu khi đứng ngoài.
