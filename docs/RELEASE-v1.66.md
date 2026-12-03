# T+ Lab v1.66.0 · Nền ngắn trước phiên vượt giá

**T+ Scanner → Bảng Scanner → Nền tích lũy** bổ sung nền ngắn 4–8 phiên D đã chốt. Có hai dạng để theo dõi là co biên quanh MA9 và co cung dưới MA9 trong nhịp hồi. Nền đáy theo MA9 và Fib 0.618 có bộ lọc riêng.

Bộ lọc tách **Nền ngắn chờ vượt**, **Nền ngắn vừa vượt** và **Nền ngắn mất hiệu lực**. Chi tiết mã ghi ngày nhận diện, vùng đáy–đỉnh, bằng chứng co biên và khối lượng, điều kiện vượt và mốc vô hiệu. Điều kiện giải ngân và cap vẫn đọc từ ticket T+ đang mở.

## Chạy và tự thử

Cần Node.js 22.9 trở lên. Giải nén, vào thư mục `tplus-lab`, chạy:

```sh
npm ci
npm run dev -- --port 8083
```

Mở [localhost:8083](http://localhost:8083). Cổng thử riêng giữ dữ liệu đang dùng trên cổng cũ. Nạp mẫu sẽ thay snapshot và danh sách mã trên cổng thử.

1. Trong **T+ Scanner → Nạp bản sao**, chọn `docs/examples/oil-short-base-2026-11-27.json`.
2. Mở **Bàn giao dịch → Công cụ nghiên cứu / bổ sung → Replay giá**. Nhập **BSR** vào **Mã mở chart**, chọn **16/11/2026** rồi bấm **Phân tích tại ngày này**. Phần **Nền ngắn · giá và dòng tiền** nằm dưới ticket.
3. BSR hiện vùng **25.200–26.000 đ** và mốc chờ D1 đóng trên **26.000 đ** kèm xác nhận. Đổi sang **17/11** để thấy D1 đóng dưới đáy nền, làm nhịp này mất hiệu lực.
4. Cùng ngày **16/11**, thử **PVD** với vùng **16.100–16.900 đ**, hoặc **PVS** với vùng **27.800–28.900 đ**. Cả hai mất nền ngày **18/11**.
5. Đối chiếu **26/11** và **27/11**. Ngày 26 cả ba mã giảm thêm. Ngày 27 cả ba đóng ở giá trần theo bảng VNDirect. Các mức này vẫn dưới đỉnh của nhịp trước. Replay cho đọc riêng cú hồi, trạng thái nền và quyết định mở mua của Scanner. [Nguồn giá trần VNDirect](https://api-finfo.vndirect.com.vn/v4/stock_prices?q=code%3ABSR%2CPVD%2CPVS&size=8&page=1&sort=date%3Adesc%2Ccode%3Aasc)

Với dữ liệu mới, bấm **Nền tích lũy → Nền ngắn chờ vượt** để xem mã đang giữ nền. Chọn **Nền ngắn vừa vượt** để thấy cú vượt đang chờ khối lượng hoặc đã xác nhận. Khi mở mã, so các mốc với ticket ở giá hiện tại.

## Cách đọc tín hiệu

Nền ngắn dùng dữ liệu OHLCV D tại mốc chốt của từng nguồn. App so trung vị biên dao động thực chuẩn hóa với 20 nến trước nền. Tỷ lệ khối lượng trong nền cũng dùng 20 nến đó làm mốc. Dạng co dưới MA9 yêu cầu giá thôi trượt mạnh, khoảng cách tới MA9 thu hẹp và khối lượng co thực sự. MA9 còn dốc xuống được ghi trong bối cảnh hồi.

- **Co quanh MA9** cần ít nhất 75% số giá đóng trong ±2,5% quanh MA9. Biên đóng tối đa 4,5% và trung vị biên dao động thực tối đa 0,85× đoạn tham chiếu.
- **Co cung dưới MA9** có giá đóng nằm dưới MA9 đang giảm. Giá đóng cuối cách MA9 tối đa 2,5%, khoảng cách thu hẹp ít nhất 1,5 điểm phần trăm từ đầu nền, biên đóng tối đa 2,5%, trung vị biên dao động thực tối đa 0,65× và khối lượng bình quân tối đa 0,75× đoạn tham chiếu.
- Cửa sổ theo dõi kéo dài tối đa 5 phiên sau phiên lần đầu nhận diện. Dạng co dưới MA9 phù hợp để đặt cảnh báo theo dõi, nhất là khi giá còn nằm dưới MA20.

Mốc theo dõi lấy từ biên nền đã quan sát. Xác nhận cần D1 đóng trên đỉnh, RVOL từ 1,3× bình quân 20 phiên trước và giá đóng nằm trong 35% trên của nến. Trước xác nhận, đóng dưới đáy thì nền mất hiệu lực. Sau xác nhận, đóng lại dưới đỉnh thì mất xác nhận. Tỷ lệ giá cách đỉnh nền và giá mua tối đa trong ticket là hai mốc riêng.

Snapshot mẫu lấy ngày 29/11/2026, có 400 nến mỗi mã và VNINDEX đến 27/11. Replay dùng phần chuỗi đến đúng phiên được chọn. Phiên 24/11 thiếu trong cả bốn chuỗi nguồn lưu. Mỗi cửa sổ dùng các phiên quan sát được. Khả năng khớp lệnh tại giá trần cần dữ liệu riêng.

## Đối chiếu ngoài ba mã ví dụ

Chạy theo từng phiên trên sáu chuỗi lưu sẵn KDH, DXP, MWG, VGT, PVB và MML cho 842 nền nhận diện, trong đó 42 nền co dưới MA9. Có 187 lần đạt xác nhận kỹ thuật và 309 lần ghi nhận mất hiệu lực. Một nền có thể xác nhận rồi mất hiệu lực sau đó. Đây là số lần quan sát trên sáu mã, chưa mô phỏng lệnh, khớp giá hay lợi nhuận.

## Kiểm tra

616/616 test đạt, TypeScript và production build thành công. Chromium kiểm tra nạp snapshot, bộ lọc, chi tiết mã và Replay. Bộ nến kiểm tra có cú vượt đủ xác nhận, cú vượt thiếu khối lượng, cú rũ thủng đáy, râu xuyên đỉnh và nến chưa chốt. Sáu kết quả ticket của BSR/PVD/PVS qua 26–27/11 trùng kết quả của bản v1.65 trên cùng dữ liệu. Vite vẫn cảnh báo kích thước bundle chính.

## Checklist roadmap

- [x] Bộ lọc nền ngắn theo nến đã chốt và các trạng thái chờ, vượt, mất hiệu lực.
- [x] Đối chiếu giá và bằng chứng cho BSR, PVD và PVS trong Replay.
- [ ] Đo tỷ lệ vượt, hụt và mất nền trên tập mã rộng hơn. Nối quy tắc vào Strategy Lab sau khi xác định điều kiện mô phỏng khớp giá và phí.
- [ ] Đồng bộ kỳ chỉ tiêu Hold và phạm vi GTGD trong ma trận Ngoại × Tự doanh.
