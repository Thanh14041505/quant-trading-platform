
## Lưu dữ liệu theo phiên và kiểm định cả rổ desktop

Tổng quan → Chốt và kiểm định gọi lại luồng bổ sung, rồi deep-close.mjs cập nhật phân ngành trống, kỳ báo cáo thiếu, lịch sử định giá và Worker 80 quy tắc. Dừng giữ phần đã lưu, chạy lại sẽ kiểm tra cache. Cần quyền nguồn, có thể mất nhiều phút. Trong Bổ sung → Độ phủ → Kiểm tra theo mã xem lỗi từng trường và kho. Chỉ lưu lần đầu của từng run.id trong ngày sau chốt ở quantlens-close-v1. Giữ tham chiếu về quyết định, ngành, sàn, giá chốt, báo cáo đã công bố, P/E, P/B hợp lệ và lịch quyền đã biết. Kho bắt đầu từ ngày bật, không suy ngược thành phần thị trường.

Chạy node --use-env-proxy --import tsx scripts/ro-thuc.mjs /thu-muc-rieng trên Node 24 để tải tối đa 1.200 nến VNINDEX và 358 mã rồi tính ngoài mẫu. Thêm --offline khi dùng lại bộ nến đã tải. Kiểm tra ket-qua.json trước khi đọc ma-tran.csv. Đây là rổ hiện tại, không có danh mục ngành lịch sử, có thiên lệch sống sót. Không commit dữ liệu gốc.
