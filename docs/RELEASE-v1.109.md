# Vĩ mô tự động · v1.109

Mở Hold → Chu kỳ & tích sản → Vĩ mô & nguồn tại ngày hôm nay. Máy chủ lấy một đợt dữ liệu khi mở hoặc bấm cập nhật, có bộ nhớ đệm 15 phút trên mỗi tiến trình. Không cần gửi danh mục hay mã cổ phiếu ra ngoài. Khi máy chủ dùng MARKET_API_KEY, API yêu cầu khóa giống Finfo.

- [FRED](https://fred.stlouisfed.org/) cung cấp DFF, DGS10, DGS2, DTWEXBGS, DEXCHUS, DCOILBRENTEU, PCOPPUSDM, PIORECRUSDM, PCOALAUUSDM và PRUBBUSDM. USD rộng là chỉ số danh nghĩa theo trọng số thương mại. Đối chiếu hai quan sát có số mới nhất. Kỳ tháng dùng ngày đầu tháng.
- [Vietcombank](https://portal.vietcombank.com.vn/Usercontrols/TVPortal.TyGia/pXML.aspx?b=1) cung cấp giá bán USD. Tỷ giá này khác tỷ giá trung tâm. Mỗi lần chỉ lấy một ngày.
- [Cục Thống kê](https://www.nso.gov.vn/du-lieu-va-so-lieu-thong-ke/) cung cấp CPI và IIP tháng so với cùng kỳ năm trước. Nếu thiếu kỳ tháng hoặc cấu trúc câu thay đổi, bộ đọc có thể bỏ qua dữ liệu. Đối chiếu bài gốc ở từng hàng.

Mỗi quan sát mới lưu tại trình duyệt với ngày biết là ngày tải, không điền ngược về ngày bắt đầu kỳ. Cùng chỉ tiêu và kỳ, dữ liệu đã ghi cùng ngày được giữ nguyên. Khi một nguồn lỗi, nguồn khác vẫn có thể cập nhật. Sổ có thể tiếp tục thiếu tỷ lệ huy động, OMO, tín dụng, M2 và các chỉ tiêu nội địa. Dùng biểu mẫu hoặc JSON để bổ sung đúng nguồn và ngày công bố. Cần đủ cả ba nhóm tín hiệu để kết luận trạng thái tiền tệ. Gợi ý ngành là giả thuyết cần đối chiếu với giá, sản lượng và biên lợi nhuận.
