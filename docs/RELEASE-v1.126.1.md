# T+ Lab v1.126.1

Bản vá sau review của bản 1.126.0. Không đổi hành vi khi các cờ `alpha*` tắt.

## Sửa lỗi

- **Đệm SL bị áp hai lần.** Khi `alphaRunner` bật và kế hoạch giữ phần còn lại (managed) làm số cổ phiếu dưới 2 lô,
  `priceTicket` quay về luật gốc nhưng truyền ticket đã đệm SL. `bufferedStop` chạy lần hai nên SL thấp hơn dự kiến
  (ca dựng thử: 9.220 thay vì 9.460, số cổ phiếu về 0). Nay nhánh dự phòng tính lại từ ticket chưa đệm.
  Test: `tests/price-fallback.test.ts`.

## Hiệu năng

- Ma trận xu hướng tốn khoảng 20 ms mỗi mã ở 400 nến và 100 ms ở 3000 nến. Trước đây worker tính cho mọi mã ở mọi lần quét.
  Nay chỉ tính khi bật **Tính ma trận xu hướng** (`alphaTrend`) hoặc **thang tỷ trọng** (`alphaExposure`, cần trạng thái D/W để chọn mã dẫn dắt).
  Mặc định tắt. Panel báo rõ «Chưa tính ma trận xu hướng» thay vì hiện bảng toàn chữ «Thiếu».
  Test: `tests/trend-gating.test.tsx`.

## Việc còn lại từ review

Các mục chưa sửa trong bản này: đổi hồ sơ giá mặc định của 14 id (`BASE_*`, `BB_BASE`, `DG_W`, `DG_M`) trong `planKind`,
mẫu đo quá nhỏ (39 mã, 399 phiên), và các lệch nhỏ so với đặc tả.
