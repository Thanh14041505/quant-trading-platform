# T+ Lab v1.57.0 · Từ Market Map đến kế hoạch T+

Khi đọc dòng tiền sau phiên, mở một nhóm ngay tại dòng ngành. Độ phủ tính trên số mã thuộc ngành trong danh sách quét có đủ đầu vào phân nhóm. Mỗi dòng mã ghi các điều kiện đang đạt và thay đổi so với phiên VNINDEX trước đó. Phiên thiếu dữ liệu so sánh hoặc còn tạm tính có nhãn riêng.

## Thử ngay trong app

Giải nén ZIP, vào thư mục `tplus-lab` và chạy bằng Node 22.9 trở lên.

```sh
npm ci
npm run dev -- --port 8081
```

1. Mở `http://localhost:8081`. Dùng cùng địa chỉ và cổng đã dùng trước đây nếu muốn tiếp tục với danh sách và snapshot đã lưu trên trình duyệt.
2. Mở **T+ Market Map → Thử Demo → Ma trận ngành**. Với danh sách mặc định và 3.000 nến, chọn **RS so VNINDEX → 120 phiên**. Có thể chọn **Hai trục → RS × đà RS5** để xem độ mạnh và đà dịch chuyển trên ma trận.
3. Ở dòng **Ngân hàng · DEMO**, bấm **Luân chuyển sớm · 3 mã**. Mở dòng thứ hai **VCB**. Đọc đường dẫn ngành và lý do vào nhóm, các mốc phương pháp cạnh chart, rồi bấm **Xem kế hoạch** để kiểm tra lý do chờ và giá mua tối đa.
4. Bấm **Về Market Map** hoặc Back của trình duyệt một lần. Đọc tiếp mã thứ ba **CTG** ngay trong nhóm đang mở. Thử **Thiếu dữ liệu · 1 mã → BID** để xem dữ liệu cần tải trước khi lập ticket.
5. Với dữ liệu thật, quét và đồng bộ phân ngành. Khi đang đọc một nhóm, có thể bắt đầu lượt quét mới ngay trong Market Map. Nhóm hiện tại giữ nguyên thứ tự lẫn OHLCV của lượt đang đọc. Khi app báo có kết quả mới, bấm **Xem kết quả mới** để chuyển lượt.

Dữ liệu Demo được sinh để thử giao diện. Độ phủ và trạng thái giao dịch ở dữ liệu thật phụ thuộc danh sách, phiên và cài đặt. Mục lịch sử lấy hồ sơ rule/khung của chính mã từ **Strategy Lab → Hồ sơ chiến thuật từng mã**. Chạy nghiên cứu ở đó nếu chưa có hồ sơ khớp; kết quả ghi riêng số lệnh và lợi nhuận ròng ngoài mẫu.

## Checklist roadmap

- [x] Có từ v1.56.0 · Ba ma trận Market Map, các nhóm MAP-1, chart D/W/M, hồ sơ chiến thuật và engine ticket của Scanner.
- [x] v1.57.0 · Độ phủ ở dòng ngành, nhóm mở tại chỗ, lý do và thay đổi qua phiên cho từng mã, kể cả mã thiếu dữ liệu.
- [x] v1.57.0 · Chart có mốc phương pháp, trạng thái đồng hạng/chưa đủ bằng chứng và bằng chứng ngoài mẫu của mã khi có hồ sơ.
- [x] v1.57.0 · Ticket ghi rõ playbook thực tế, cap và R:R sau phí, điều kiện đợi/hủy. Back giữ nhóm, bộ lọc, thứ tự và vị trí đọc. Lượt quét mới được áp dụng khi chọn cập nhật.
- [ ] Đo độ phủ và độ trễ luồng trên dữ liệu live toàn danh sách vào cuối phiên và trong phiên.
- [ ] Tiếp theo · Hậu kiểm kế hoạch đã lưu để phân biệt chạm vùng, thiếu xác nhận, mở cửa vượt cap và nến chạm cả SL lẫn TP.
