# T+ Lab v1.53.0 — Chỉ tiêu doanh nghiệp theo kỳ

Mở Fundamental & Hold → Định giá, đồng bộ cơ bản, chọn mã và bấm **Tải chỉ tiêu theo kỳ**. App lấy catalog ratios cho riêng mã ở ngày báo cáo mới nhất quan sát được giữa EPS và ROE. Mỗi lần tải chỉ dùng một kỳ. Ngày công bố thực tế chưa được xác minh.

Bảng mới hiển thị doanh thu thuần, lợi nhuận ròng, tăng trưởng doanh thu và lợi nhuận cùng kỳ, biên lợi nhuận ròng, nợ vay trên vốn chủ, dòng tiền hoạt động lũy kế từ đầu năm và CFO trên doanh thu lũy kế. Các chỉ tiêu TTM dùng 12 tháng. Trị số 0 được giữ nguyên. Khi chỉ tiêu thiếu hoặc nguồn có nhiều giá trị khác nhau cho cùng mã, chỉ tiêu và ngày, giao diện hiển thị N/A cùng lý do. Bảng chỉ tiêu bổ sung phục vụ nghiên cứu doanh nghiệp, độc lập với điểm Hold và backtest.

Dùng **Xuất audit mã** để xem mã chỉ tiêu, dòng dữ liệu nguồn, thời điểm tải và phân trang trong fiscalDetails.provenance. Catalog được lưu sau khi lấy xong các trang. Khi kỳ báo cáo thay đổi, bảng cũ giữ nhãn kỳ và hiển thị lời nhắc tải kỳ mới.

## Đồng bộ danh sách

Nếu API lỗi thông thường ở trang sau, dữ liệu các trang trước vẫn được xét. Khi chưa đọc đủ trang và chưa tìm thấy mã, app có thể giữ lại từng chỉ tiêu, báo giá hoặc hồ sơ công ty đã lưu với bằng chứng gốc, kèm cảnh báo. Nếu đã đọc hết và nguồn thiếu chỉ tiêu, giá trị hiển thị là N/A. Khi hủy, gặp giới hạn tần suất, hoặc gặp lỗi xác thực, đồng bộ dừng. Lỗi tải phân ngành thông thường vẫn cho phép tải cơ bản. Sáu chỉ số cốt lõi tiếp tục dùng quy tắc kiểm tra độ mới hiện có.

## Kiểm tra

Phản hồi Finfo đã lưu cho kỳ 30/06/2026 trả đủ tám chỉ tiêu với FPT, HPG và SSI. MBB và VCB có bảy chỉ tiêu, thiếu nợ vay trên vốn chủ. Mẫu kiểm thử kiểm tra số 0, giá trị xung đột, lỗi trang thứ hai, dòng hợp lệ từ trang đầu và việc giữ nguồn của chỉ tiêu cũ. Môi trường phát triển chưa kiểm tra luồng yêu cầu trực tuyến tới VNDirect cho bản này.
