# T+ Lab / Finlens v1.25.0 — Money Flow Intelligence MF-1.0

Bản đầu vào đã kiểm tra: package v1.24.0. Bản mới giữ React19, TypeScript, Vite và Node local/Vercel. Không dùng Vnstock. Các nhãn mới là quy tắc nghiên cứu OHLCV, không phải xác suất hoặc danh tính người giao dịch.

## Chạy app

Dùng Node22.9 trở lên (khuyến nghị Node22 LTS), giải nén rồi vào thư mục `tplus-lab`:

```bash
npm ci
npm run dev
```

Mở http://localhost:8080. Đổi cổng: `npm run dev -- --port 8081`.

Production local:

```bash
npm run build
npm start
```

Vercel: giữ `vercel.json`/API handlers hiện có; build `npm run build`, output `dist`. Chưa deploy/kiểm tra trên tài khoản Vercel trong phiên này. `.env.example` giữ nguyên; nếu cấu hình MARKET_API_KEY thì nhập access key ở Settings. Không có key khối ngoại/tự doanh mới.

## Sử dụng

1. T+ Scanner → quét danh sách; Money Flow dùng lại feed và worker vừa phân tích. Có thể nạp snapshot cũ; snapshot v1.24 không có activity thì giữ N/A đến lần tải giá sau.
2. Tab Money Flow → chọn D20 / D60 / D120 / W đã đóng; chọn hành vi/ngành/danh sách cá nhân. Nhãn giao nhau, không ép xếp mỗi mã vào một loại người mua.
3. Bấm hàng để xem bằng chứng, phản chứng, vùng xác nhận/phủ định và hướng xử lý có/không có hàng. Bấm tên mã↗ để mở chart đầy đủ. Nhãn chỉ đúng **tại ngày giá được ghi**, không tự biến dữ liệu cũ thành tín hiệu mới.
4. Ngành dùng lại catalog VNDirect mức3 đã đồng bộ trong Hold/Market Map. Chưa có catalog → chưa phân ngành. So peers cần≥3 mã khác có cùng endpoints; W peers hiện N/A. Đây là mẫu scan, không phải toàn thị trường.
5. Chart → bật Wyckoff, chọn nền ngắn / trung hạn / cấu trúc lớn; nút “Xem trọn vùng Wyckoff” đổi cửa sổ xem và fit giá khi có vùng hợp lệ. D/W/M và scale là hai lựa chọn riêng. Không có swing/kiểm thử đủ thì không vẽ hộp. Events lịch sử dùng biên từng prefix, tối đa250 nến gần nhất. Spring?/Upthrust? không phải pha/sự kiện đã được hậu kiểm xác nhận.
6. “Kiểm chứng5/10/20/40 phiên” chạy nghiên cứu D60/scale trung hạn cho mã đang chọn và nhãn đã chọn; bảng train/test là nghiên cứu mô tả, chưa phải portfolio backtest. Hủy bằng nút Hủy nghiên cứu.
7. “Tạm dừng phân tích” ngừng dispatch batch mới; batch tối đa4 đang chạy được hoàn tất. Tiếp tục giữ dữ liệu đã có. Chuyển sang màn hình khác tự tiếp tục để không chặn chi tiết mã. Dừng tải API vẫn dùng nút Dừng quét trên Scanner.

## Có gì thay đổi

- Tab Money Flow tách khỏi Scanner, dark theme cũ. Nhãn Leading, leader nghỉ, hấp thụ, test cung, breakout, rũ bỏ ứng viên, suy yếu, phân phối, rủi ro cao. Mỗi nhãn có điều kiện cụ thể trong phần định nghĩa.
- Dữ liệu trực tiếp: thêm khớp lệnh/thỏa thuận VNDirect khi có trường, có ngày/giờ/source và fetchedAt. Không dùng thỏa thuận làm tiền tổ chức hoặc cộng vào volume khớp lệnh.
- Giữ các tính năng scanner/map/hold/sector/backtest. Cột flow cũ được ghi đúng là CMF proxy. Các nhãn VSA cũ tránh câu khẳng định danh tính.
- Wyckoff thay cửa sổ40 bằng vùng swing đa scale, độ bền/chạm/containment và thông tin biên đổi so5 nến. **Quy tắc research/backtest WYCKOFF thay đổi**: chỉ SOS là ứng viên mua; spring một nến và upthrust ứng viên không tự là lệnh mua/thoát. SOW vẫn cảnh báo suy yếu. Không so kết quả bản cũ như cùng một chiến lược.
- Không tự tạo entry/SL/TP từ nhãn mới; tái dùng ticket T+ long có cấu trúc/phí/dư địa nếu có.

## Báo cáo kiểm tra

| Kiểm tra | Kết quả |
|---|---|
| Baseline v1.24 |210/210 tests đạt trước sửa|
| Bản v1.25 |226/226 tests đạt; gồm3 render SSR checks và12 tests engine mới + pause/resume|
| Production build |TypeScript + Vite đạt; vẫn có cảnh báo chunk chính>500kB (không phải build fail)|
| HTTP local |Root200; `/api/market?symbols=TCB&bars=400`200,400 nến, activity60 dòng; xem `money-flow/http-smoke.json`|
| Toàn pipeline worker |352 mã×3000 nến synthetic,0 lỗi,1 outstanding, batch≤4, detail mở được;156.21s; peak main heap212.5MiB, process RSS532.8MiB. Đo trước tối ưu nhỏ session-key, trong môi trường có thêm audit chạy đồng thời; không dùng làm cam kết tốc độ. `stress-analysis-3000.json`|
| Engine money-flow riêng |400 mã×3000 nến synthetic,0 lỗi,30.63s; kết quả trung bình~7.1KB/mã cho4 khung. Process memory gồm toàn bộ1.2triệu input candles và temporary allocations; không phải peak riêng worker. `money-flow/stress-400.json`|
| Thí nghiệm thật |TCB/MWG/REE, mỗi mã2000 nến VNDirect; VNINDEX1999 nến tại lần lấy; lưu capture/source/time. Retrospective, không phải prospective holdout. `money-flow/live-experiment.json`|
| Browser UI |Chưa xác minh tương tác/visual bằng browser: runtime không có Chromium; tải browser trả archive lỗi; cloud browser không mở được localhost. SSR render đạt nhưng không thay E2E/visual QA.|
| Vercel |Chưa deploy hoặc đo giới hạn serverless thực tế|

Các stress là **dữ liệu DEMO tổng hợp để đo CPU/transport**, không phải kiểm tra lợi nhuận. Các probe/API capture và thí nghiệm3 mã là **dữ liệu nhà cung cấp thật**.

Tests mới kiểm tra: prefix invariance khi tương lai tồn tại; pivot availability; từ chối range trong trend một chiều; không nội suy benchmark thiếu phiên; volume0 giữ missing; CMF/A-D chỉ một nhóm; intraday/weekly availability; fees/next-open/split purge/censoring/de-cluster; synthetic hấp thụ/test cung/failed breakout; renderer và trường thiếu≠0; pause/resume.

## Thí nghiệm chưa cho phép kết luận gì

Số sự kiện đủ đường đi20 phiên ở tập test sau de-cluster40:

| Nhãn | TCB | MWG | REE |
|---|---:|---:|---:|
|Hấp thụ|0|0|0|
|Test cung|0|0|0|
|Breakout|2|0|2|
|Rũ bỏ ứng viên|0|1|1|
|Leading|6|7|6|

Đây là số mẫu **sau lọc/capacity/split**, không có nghĩa lịch sử không từng có hành vi đó. Không đủ để công bố win rate hay kỳ vọng đáng tin; không nới ngưỡng sau khi nhìn test nhằm tạo thêm mẫu. Tại capture, TCB/MWG có nhãn Leading D60; REE suy yếu. Đây là kết quả audit kỹ thuật tại ngày23/10 đã chốt, không phải khuyến nghị mua hiện tại. TCB/MWG không có range đủ2 lần kiểm thử mỗi biên trên các scale đang chọn; REE D60 có vùng54 nến. Không dựng hộp cho đủ.

## Giới hạn còn lại

Không xác minh được feed khối ngoại/tự doanh/phân loại tổ chức-cá nhân nên các trường này chưa tích hợp. Nghiên cứu microstructure/retail ở Mỹ chỉ giúp hiểu yêu cầu dữ liệu; không áp hệ số hoặc thuật toán subpenny cho VN. Quota/SLA/quyền tái phân phối VNDirect/VPS chưa xác nhận; giữ cache/concurrency/cooldown, không hứa nguồn luôn sẵn.

Không có lịch sử point-in-time corporate-action factors và universe gồm cả hủy niêm yết; không mô hình đầy đủ trần/sàn, queue/partial fill hoặc chi phí tác động thị trường. Event study không phải danh mục và không có confidence calibration. Việc split historical không đủ gọi là out-of-sample chưa dùng để phát triển.

Các bước tiếp: khóa quy tắc/universe/chi phí, thu các phiên mới rồi đánh giá; nghiên cứu nới range/absorption trên development set riêng; đối chứng cùng regime/liquidity/sector; bootstrap theo mã/giai đoạn và test multiple hypotheses; tích hợp participant feed chỉ khi đã xác minh schema/đơn vị/coverage/điều khoản. Không có tính năng tự tối ưu ngưỡng trên cùng tập test trong bản này.

Đọc [nghiên cứu, công thức và11 nguồn](money-flow/RESEARCH.md), [bản đồ kiến trúc và file sửa](money-flow/ARCHITECTURE.md). Chạy lại kiểm tra: `npm test`, `npm run build`; audit live: `npm run audit:money-flow`; CPU stress synthetic: `npm run stress:money-flow`. Audit live có gọi API; các test/unit thường không cần Internet.
