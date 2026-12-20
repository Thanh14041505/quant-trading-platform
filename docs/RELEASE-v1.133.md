# Finlens v1.133.0 — Replay chính sách và danh mục nhiều phiên

Baseline nghiên cứu `8919ee7a5736612d3d484413dd70ed1107ea6c41`. Replay tính lại Scanner, Focus, hợp lưu cấu trúc và quyết định cuối T+ trên prefix nến đã chốt từng phiên VNINDEX, với cutoff 16:15 ICT giả định. Mã thiếu phiên hoặc chưa đủ 250 nến xuất hiện là thiếu dữ liệu. Sáu chính sách dùng chung rổ, cutoff, chi phí và vốn nghiên cứu. Gross ON/OFF là lựa chọn riêng, không nhân thêm tỷ lệ vào ticket. Mỗi tổ hợp dùng tài khoản riêng.

## Sử dụng

Trong **Khuyến nghị tổng hợp → Kế hoạch phiên tới → Kiểm định chính sách T+ → Replay danh mục nhiều phiên**, chọn khoảng phiên, nhập vốn giả định và chạy. Có thể nạp lịch sử JSON thay cho dữ liệu giá đang mở. Bật mô phỏng NAV điều chỉnh khi export có đủ metadata. Nút dừng kết thúc worker. Xuất JSON cho ledger, giả định, NAV và trạng thái theo phiên, hoặc CSV cho quyết định từng mã. Dữ liệu replay ở trong báo cáo nghiên cứu khi tải xuống.

```sh
# Đối chứng quyền cấp vé với export legacy.
npm run study:policy -- docs/entry-audit/provider-sample.json --range 2026-09-01 2026-10-23 100000000 --output /workspace/policy-legacy

# Mô phỏng danh mục trên export VNDirect có metadata.
npm run study:policy -- provider-export.json --range 2026-11-23 2026-12-17 100000000 --adjusted --output /workspace/policy-study --checkpoint /workspace/policy-checkpoints

# Lệnh legacy vẫn nhận danh sách ngày.
npm run study:policy -- docs/entry-audit/provider-sample.json 2026-01-13,2026-06-15,2026-10-23
```

Export JSON phải có `feeds` keyed theo mã, gồm `VNINDEX` và nến OHLCV tăng, duy nhất theo phiên ICT. Giữ nguyên `source`, `fetchedAt` UTC tính bằng mili giây và `sessionDate` của nguồn. Cho NAV hồi cứu, VNINDEX cần `frequency: "D1"`, `priceBasis: "INDEX_RAW"`, `unit: "INDEX_POINTS"`, cổ phiếu cần `frequency: "D1"`, `priceBasis: "ADJUSTED_OHLC"` và `unit: "VND"`. Cung cấp `scope`, `exchanges` theo mã (HOSE/HNX/UPCOM), `membership` theo mã (`id`, `name`), `catalogSource` và `observedAt` nếu đã ghi nhận. Giữ các ngày gián đoạn basis do nguồn đánh dấu trong `feed.jumps`. Export thiếu basis, đơn vị hoặc dữ liệu sàn/ngành vẫn dùng được cho đối chứng quyền cấp vé, với các mục loại trừ đi kèm. CLI ghi SHA-256 của file đầu vào, Git SHA, trạng thái working tree, Node, cấu hình và lịch thực tế vào manifest.

Với `--checkpoint`, CLI lưu lần lượt quyết định và ticket đã ghim cho từng ngày hoàn tất. Chạy lại lệnh cũ sau khi dừng để dùng lại các ngày đã lưu. Mô phỏng trạng thái tài khoản luôn đi theo lịch từ đầu. Thay đổi dữ liệu, cấu hình, khoảng phiên hoặc mã chạy tạo khóa checkpoint khác. Trình duyệt dừng worker và chạy lại từ đầu khi bấm chạy lại.

## Khớp lệnh và kế toán mô phỏng

- READY trước PROBE, rồi theo mã. Giữ vốn tại close theo trần vùng và chi phí. Tính room từ NAV gồm tài sản đang giữ, tiền đã thanh toán và tiền chờ về. Phần giữ chỗ giảm tiền khả dụng. Gross tính theo giá trị vị thế và lệnh giữ chỗ. Trần mã, ngành, tổng rủi ro và lô 100 vẫn áp dụng.
- Chỉ xét khớp tại open phiên VNINDEX kế sau theo ticket đã ghim. Giá mở cửa của các vị thế đang giữ có thể làm giảm room. Lượng tại open được giới hạn bởi lệnh giữ vốn. Từ chối gap ngoài vùng, vé quá hạn, R:R sau chi phí dưới ngưỡng, phiên khóa giá, không đủ khối lượng hoặc thiếu phiên. Dùng quy tắc trượt giá, bước giá, rủi ro và khớp của Portfolio. Lệnh còn giữ chỗ cuối khoảng nằm trong báo cáo.
- Hàng chỉ bán từ phiên T+3 theo nến ngày. SL trong lúc chờ hàng giữ yêu cầu bán đến khi có thể khớp. Ưu tiên SL khi nến chạm cả hai ngưỡng, dùng open khi gap xuyên SL. Tiền bán chờ hai phiên mô phỏng. Vị thế còn mở tiếp tục xuất hiện ở cuối kỳ. Vị thế qua gián đoạn basis bị kiểm duyệt, ngày thiếu giá đánh dấu có NAV null.
- VNINDEX là đối chứng chỉ số giá. Rổ đều trọng số trước phí dùng giá điều chỉnh của các mã có giá ở cả hai phiên liền nhau. Báo số mã mỗi cặp phiên. So NAV với A_BASELINE cùng chế độ gross và đếm ngày có thể đối chiếu.

## Giới hạn xác minh

NAV từ giá điều chỉnh là kịch bản hồi cứu. Catalog sàn và ngành quan sát ở ngày tải không chứng minh lịch sử, nến ngày không chứa sổ lệnh hay giá tham chiếu từng ngày, và quyền cổ đông thiếu lịch sử đầy đủ. Kết quả phục vụ mô tả và đối chứng. Nghiên cứu cần thêm nguồn PIT, mẫu ngoài giai đoạn đã xem, kiểm định cặp theo cụm ngày và phân tích độ nhạy chi phí trước khi đề xuất ngưỡng mới. P2–P4 cần triển khai riêng.

Kết quả nghiên cứu thực tế và giao thức tái lập trình bày trong [báo cáo đối chứng 118 phiên](RESEARCH-v1.133-POLICY.md).

## Xác minh

GitHub Actions của commit mã `1246ef8` đã qua npm ci, 1.085 kiểm thử Node, production build, bundle budget, cài Chromium, 26 bài Playwright và kiểm tra checksum gói release. Gzip initial là 319.731 byte JS và 24.224 byte CSS. [Run 50603079409](https://github.com/Thanh14041505/quant-trading-platform/actions/runs/50603079409)

Chromium cũng quét trực tiếp FPT, VNM và VNINDEX từ VNDirect trên production server của Cloud. Hai mã phân tích xong cho phiên 18/12/2026, báo cáo có 4 ứng viên và 0 vé READY/PROBE. Chromium không ghi nhận lỗi JavaScript.

Benchmark trên cùng máy, Node 24.22.3, hai worker và năm cặp chạy xen kẽ cùng bộ tải Demo 354 mã × 800 nến. Cold gồm tạo worker, phân tích, tính trạng thái thị trường và dựng quyết định cuối. Warm đo đường cache khi đầu vào giữ nguyên. Mỗi p95 là giá trị lớn nhất trong năm lần đo, chưa đo mạng hoặc render.

| Đường đo | v1.132 p50 | v1.132 p95 | v1.133 p50 | v1.133 p95 |
|---|---:|---:|---:|---:|
| Cold | 21,009 s | 24,635 s | 21,282 s | 21,396 s |
| Warm | 0,695 ms | 1,010 ms | 0,663 ms | 0,752 ms |
