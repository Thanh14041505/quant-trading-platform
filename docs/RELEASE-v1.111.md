# Sổ giao dịch và rủi ro danh mục · v1.111

Sau khi quét, mở **Tổng quan → Khuyến nghị phiên → Danh mục**. Nhập giao dịch theo thứ tự thời gian đến ngày chốt. Mỗi dòng gồm ngày, mã, loại, số cổ phiếu, giá thực hiện bằng đồng và tổng phí kèm thuế thực trả của dòng đó. Dùng dấu phẩy ngăn trường, không phân nhóm hàng nghìn. Nếu bỏ cột phí, hệ thống dùng 0.

Ví dụ minh họa

```csv
2025-01-02,FPT,MUA,100,105000,15750
2025-06-02,FPT,CT,100,1000,5000
2025-07-02,FPT,TANG,10,0,0
2025-08-07,FPT,BAN,50,110000,13750
```

- MUA tăng số CP và cộng giá mua cùng phí vào giá vốn. BAN ghi nhận lãi ròng theo giá vốn bình quân. Không cho bán vượt vị thế.
- CT ghi tiền thực nhận theo ngày thanh toán và số CP đủ quyền. TANG dành cho cổ phiếu thưởng hoặc cổ tức cổ phiếu được ghi nhận, tăng số CP và giữ nguyên tổng giá vốn. Tự đối chiếu sổ với công ty chứng khoán, bao gồm quyền, chi phí và điều chỉnh.
- **Lưu sổ trên máy** ghi vào localStorage của trình duyệt. Demo và sổ thật dùng hai khóa khác nhau. Dữ liệu không được mã hóa. Chỉ lưu trên thiết bị cá nhân. Lưu nội dung trống sẽ xóa nội dung sổ hiện tại. **Dùng thay vị thế nhập tay** thay số lượng trong phần ước tính lệnh ở tab này.
- Nếu có mã không có giá chốt, thêm mã vào rổ rồi quét lại. Hệ thống ẩn tổng giá trị khi chưa định giá được toàn bộ vị thế. Lãi mở chưa trừ phí bán. Giá trị cổ phiếu không bao gồm tiền mặt.

## Cách đọc rủi ro

Chỉ tính khi tất cả vị thế có ít nhất 60 lợi suất liên tiếp đồng bộ với VNINDEX và dùng giá điều chỉnh, hoặc chạy trong Demo. Mô phỏng tối đa 252 phiên theo tỷ trọng hiện tại, tái cân bằng mỗi phiên. Tránh diễn giải là kết quả giao dịch thực tế.

- Beta dùng hiệp phương sai với VNINDEX chia phương sai chỉ số. Cú sốc −3% và −7% dùng quan hệ tuyến tính. Hệ số có thể thay đổi khi thị trường biến động mạnh.
- VaR lịch sử 95% lấy ngưỡng trong nhóm 5% ngày xấu nhất, số ngày làm tròn lên. ES lấy trung bình mức lỗ trong nhóm này. Số âm thể hiện nhóm ngày tương ứng vẫn có lãi. Sụt giảm tối đa tính trên đường giá trị mô phỏng. Tương quan Pearson loại cặp có phương sai bằng 0.
- Kịch bản giảm 10% áp riêng từng ngành. Kịch bản hai phiên giảm sàn áp cùng biên do người dùng chọn, chưa xét bước giá. Thời gian thoát dựa trên tỷ lệ tham gia và GTGD TB20, so với trường hợp GTGD giảm một nửa. Không bảo đảm có bên mua.
