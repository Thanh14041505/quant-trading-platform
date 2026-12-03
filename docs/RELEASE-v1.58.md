# T+ Lab v1.58.0 · Hậu kiểm kế hoạch đã lưu

Sau khi có giá phiên kế, mở lại kế hoạch từ lần quét trước để đối chiếu OHLC với entry, cap, SL và TP1 đã lưu. Màn hình cho biết giá mở cửa nằm ở đâu, biên cả phiên có giao phần entry còn trong cap hay không và nhật ký có ghi nhận trigger kỹ thuật của cùng kế hoạch hay không.

## Thử ngay trong app

Giải nén ZIP. Trong thư mục `tplus-lab`, dùng Node 22.9 trở lên và chạy:

```sh
npm ci
npm run dev -- --port 8081
```

Mở `http://localhost:8081` rồi chọn **T+ Scanner → Kế hoạch đã lưu → Thử ví dụ hậu kiểm**. Mở phần chi tiết của từng mã để đối chiếu các mốc:

| Mã trong ví dụ | Điều cần thấy |
| --- | --- |
| VND | Biên giá giao phần entry hợp cap. Nhật ký cuối phiên ghi nhận trigger của cùng bộ mốc. |
| VIX | Mở ở 10,65 nghìn VNĐ, cao hơn cap 10,30. Biên phiên sau đó giao vùng hợp cap. Lượt ghi nhận khớp vẫn chưa đạt trigger. |
| HPG | Biên phiên chỉ giao phần entry nằm trên cap. |
| SSI | Cùng một nến chạm SL và TP1. Thứ tự chạm và kết quả giao dịch không xác định từ OHLC ngày. |
| VCB / BID | VCB còn nến tạm tính. BID thiếu giá mã đúng phiên tiếp theo của VNINDEX. |

Ví dụ dùng OHLCV và nhật ký mô phỏng. Bấm **Về nhật ký của tôi** để quay lại dữ liệu riêng. Với dữ liệu thật, mở app bằng địa chỉ và cổng quen dùng để đọc nhật ký đã lưu trên trình duyệt. Chọn lượt lập kế hoạch sau giờ chốt rồi cập nhật giá của mã và VNINDEX để hậu kiểm phiên kế.

Xác nhận trigger dựa vào lượt nhật ký cuối phiên khớp mã, nguồn, giá đóng, cấu hình và kế hoạch gốc. Khi còn thiếu lượt khớp, màn hình ghi rõ chưa đủ căn cứ. Chạm vùng hay ghi nhận trigger cho biết các điều kiện quan sát được. Giá khớp lệnh và kết quả giao dịch cần dữ liệu riêng.

## Checklist roadmap

- [x] Có từ v1.57.0 · Market Map dẫn tới chart và ticket, Back giữ chỗ nghiên cứu.
- [x] v1.58.0 · Hậu kiểm phiên kế hiển thị riêng chạm entry, chạm trong cap, mở vượt cap và trạng thái trigger có căn cứ từ nhật ký.
- [x] v1.58.0 · Cùng nến chạm SL/TP có nhãn thứ tự chưa rõ. Ca nến đang chạy, thiếu giá, đổi nguồn và hết hạn có trạng thái riêng.
- [x] v1.58.0 · Mẫu thử offline và đọc nhật ký cũ bằng luồng phục hồi hiện có.
- [ ] Đo tỷ lệ thiếu xác nhận và các lý do bỏ lỡ trên cùng tập mã qua nhiều phiên live.
- [ ] Tiếp theo · Tổng hợp nhiều lượt hậu kiểm theo playbook để xem điều kiện nào lặp lại, kèm số kế hoạch đủ dữ liệu và số phiên quan sát.
