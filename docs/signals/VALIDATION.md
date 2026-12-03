# Kiểm tra1.32.0

- TypeScript/Vite build đạt; main bundle khoảng820kB, còn cảnh báo chunk>500kB.
- 341 kiểm thử đạt,0 lỗi/skip.13 test mới gồm mặc định theo ảnh, toàn bộ10 family chia sẻ rule/tolerance D/W,4 loại PK đúng ngày xác nhận, chuỗi liên tục so lần khớp gần nhất, độ mới0/1/2, khả dụng W, prefix/future mutation, loại nến chưa chốt, terminal signal không khớp hồi tố, nhật ký held/open/closed/gap, BSR nguồn thật, và ngăn wrapper lọc tự thêm ticket Scanner.
- Các test hiện có về causal rules, settlement, cost, ranking, portfolio, target và UI SSR vẫn đạt. SSR không là kiểm tra click/layout Chrome.
- Audit thực tế: 12 mã chọn có chủ đích từ snapshot đã lưu; BSR/VNINDEX800 nến mới tải theo nguồn của app. Nguồn và fetchedAt giữ nguyên từng feed. Không lấy ảnh để dựng dữ liệu. Không tải lại352 mã.
- Tính snapshot33 rule D/W cho12 mã: 2324.2ms; backtest33 rule trên riêng BSR: 2775.8ms. Chạy local Node trong lúc có tác vụ build/test khác; không phải benchmark Chrome, không phải scan352 mã/3000 nến. Không suy rộng tuyến tính thành cam kết hiệu năng.
- BSR: có hai kích hoạt riêng19 và26/10; full có3 lệnh đóng, test1 lệnh đóng. Signal26/10 close29400 ở trạng thái WAIT_NEXT_SESSION; không có vị thế cuối đoạn. Kết quả chỉ chứng minh ngày/đường nối hiện đúng, không chứng minh chiến thuật có lợi thế.
- Không thay quy tắc cũ thành chỉ phát ở rising-edge; nhật ký kỹ thuật có thể ghi nhiều nến true nhưng account bỏ lệnh khi đang giữ. Bộ lọc “mới” chỉ dùng chọn cơ hội hiện tại.
- Không tối ưu tham số theo BSR; các33 tổ hợp không được chọn winner trên chính tập này. Có selection/survivorship bias, dữ liệu điều chỉnh có thể sửa hồi tố. D1 không biết thứ tự intraday hay queue/trần-sàn đầy đủ.
- Chưa có Chrome click/visual QA trong môi trường này. Cần kiểm tra bản local: tham số mặc định; mở bộ lọc, đổi D/W/độ mới; đối chiếu ngày/giá BSR; nút test một mã/cả cohort; nhật ký cuối kỳ và vị thế mở. Giữ sửa grid1.31.1 để bảng rộng không kéo giãn thẻ.

Báo cáo: `actual-audit.json`; input: `provider-bsr.json`; lệnh tái lập: `npm run audit:signals`. Build/test/audit log kèm cùng thư mục.
