# Rổ nghiên cứu theo lịch VNINDEX

Chỉ dùng cache giá đã xác minh. GTGD lịch sử ước tính bằng giá đóng × khối lượng. Rổ hiện tại có thiên lệch sống sót, thiếu mã hủy niêm yết. Đoạn test cũ đã được xem. Giữ riêng dữ liệu sau 2026-12-17 cho kiểm định tương lai. Không phải khuyến nghị đầu tư.

VNDirect · 344/354 mã có sàn xác định, giá điều chỉnh và ít nhất 250 nến ngày đã đóng.

999 phiên VNINDEX từ 2022-12-13 đến 2026-12-17. Yêu cầu tối đa 1000 nến mỗi mã. Chỉ dùng ngày có trong lịch chỉ số, không điền giá thiếu. Sàn theo danh sách hiện tại, chưa có lịch sử chuyển sàn.

Tải và kiểm tra bằng `npm run study:universe -- --download`. Chạy lại không kèm cờ để đọc ngoại tuyến. Mặc định lưu riêng trong `.cache/study-universe`. Dùng MARKET_CACHE_DIR mới để tải bộ khác. So sánh SHA-256 trong JSON trước khi đối chiếu vì dữ liệu điều chỉnh và cửa sổ nhà cung cấp có thể thay đổi.

Các mã loại do thiếu dữ liệu (SHORT), nguồn (SOURCE), phiên lỗi (INVALID) hoặc thiếu sàn (BOARD)

| Mã | Sàn | Số phiên | Lý do |
|---|---|---:|---|
| GEL | HOSE | 213 | SHORT |
| CLI | UPCOM | 158 | SHORT |
| ALC | UPCOM | 229 | SHORT |
| PCB | UPCOM | 88 | SHORT |
| LPS | HOSE | 84 | SHORT |
| DMX | HOSE | 92 | SHORT |
| HPA | HOSE | 213 | SHORT |
| AAN | HOSE | 146 | SHORT |
| VCK | HOSE | 249 | SHORT |
| KAI | UPCOM | 71 | SHORT |
