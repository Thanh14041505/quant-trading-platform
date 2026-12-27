# QuantLens: tài liệu cho AI agent

> Xác minh lần cuối: 27/12/2026, theo `main` tại `deb8481` (PR #114, v1.136.0).

## Luật bắt buộc

- Đọc file này trước mọi việc. Chỉ mở tài liệu liên kết khi việc đang làm cần tới.
- Đổi hành vi, kiến trúc, lệnh chạy hoặc backlog thì sửa file này (hoặc file liên kết) **trong cùng PR**.
- Khi sửa, cập nhật ngày và commit ở dòng "Xác minh lần cuối".
- Khi code và tài liệu khác nhau: **tin code**, rồi sửa tài liệu.

## Cách làm việc

- Trao đổi, comment code, README, tài liệu: **tiếng Việt**.
- Comment và tài liệu giải thích **vì sao** làm vậy, không chỉ làm gì.
- Một tính năng lớn có thể nhiều commit nhưng đi kèm **một PR riêng**.
- Trước khi viết mới, tìm code có sẵn để tái dùng.
- PR theo mẫu `.github/pull_request_template.md`.

## Dự án

Thanh (developer) tự dùng app để tìm cơ hội **cân nhắc** mua cổ phiếu Việt Nam: đánh T+ (T+2.5), hoặc giữ trung và dài hạn, ăn cổ tức. Sàn HOSE, HNX, UPCOM. App chỉ để nghiên cứu, không đặt lệnh.

Kết quả mong muốn: cuối ngày quét một lần, app trả lời được:

1. Thị trường ra sao ở ngắn, trung, dài hạn; có nên mở mua không.
2. Dòng tiền ở đâu; ngành và mã nào dẫn dắt ở phiên này, 5, 20, 60 phiên.
3. Mã nào đáng theo dõi mua, theo mục tiêu nào, vì sao, điểm vào và điểm sai.
4. Trạng thái thị trường hiện tại hợp chiến thuật nào, mã nào.
5. Mã đang giữ cần làm gì.

Pain point:

- Các workspace chạy rời nhau, phải tự ghép; muốn chúng bổ trợ nhau.
- Tổng quan và Khuyến nghị cần nhiều thông tin hơn nhưng phải dễ đọc, đẹp.
- Chiến thuật và tín hiệu trùng nhau: cần gom nhóm, chú thích.
- Cái gì bỏ hoặc tinh gọn được thì đề xuất.

## Chạy, kiểm tra, triển khai

Node 22.9 trở lên (CI dùng Node 24). React 19 + TypeScript + Vite 7.

```sh
npm ci
npm run dev -- --port 8081     # server/local.mjs: API + Vite middleware
npm test                       # node:test, 1207 test, khoảng 3 phút
npm run build                  # tsc --noEmit && vite build
npm run check:size             # trần gzip tải đầu
npm run audit:decision-parity -- --verify
npx playwright install chromium && npm run test:ui   # cần build trước
npm start -- --port 8081       # production local
```

CI (`.github/workflows/quality.yml`) chạy: test, parity, build, check:size, Playwright, đóng gói.

Triển khai Vercel: `vercel.json` (output `dist`, hàm `api/*.mjs`; `market`, `finfo`, `institutional` có `maxDuration` 30 giây).

Biến môi trường (chỉ ghi tên, không ghi giá trị): `MARKET_API_KEY`, `PORT`, `MARKET_CACHE_DIR`, `FINFO_CACHE_DIR`, `ATTENTION_NEWS_CACHE_DIR`, `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`.

**Trần bundle:** JS tải đầu 315.266 / 320.000 byte gzip (còn khoảng 4,7 KB). Code mới nên nạp bằng `lazy()`.

## Tài liệu chi tiết

- [Kiến trúc, luồng dữ liệu, lưu trữ, workspace](docs/agent/kien-truc.md): đọc khi thêm màn hình, sửa dữ liệu hoặc nối workspace.
- [Logic lõi: cổng mua, trạng thái thị trường, backtest, T+ và phí](docs/agent/logic-loi.md): đọc trước khi đụng tín hiệu, khuyến nghị, backtest.
- [Backlog và vấn đề mở](docs/agent/backlog.md): đọc trước khi nhận việc.

## Bất biến không được phá

1. Backtest, Family Lab, thẻ mã, "Nên xem trước" chỉ để nghiên cứu: **không đổi cổng mua Scanner, không đổi logic BÁN/GIỮ**.
2. Gợi ý mua phải tôn trọng cổng thị trường. Lưu ý hiện có 3 định nghĩa trạng thái, xem [logic lõi](docs/agent/logic-loi.md#trạng-thái-thị-trường).
3. Thiếu dữ liệu ghi là thiếu, không coi là xấu hay bằng 0.
4. Không nhìn trước tương lai; tính trên nến đã chốt (mốc 16:00 giờ Việt Nam).
5. Có tính phí và T+.
6. Không cộng tín hiệu thành một điểm tổng khi chưa có số liệu đặt trọng số. Ngoại lệ đang có sẵn: thứ tự "Nên xem trước" (`connectDots`) và điểm của Khuyến nghị tổng hợp.
7. Sổ đã lưu (quyết định, tín hiệu) chỉ thêm, không ghi đè bản cũ.
8. Dữ liệu Demo không trộn với dữ liệu thật.

## Giới hạn đã biết

- Dữ liệu nằm trong trình duyệt theo từng địa chỉ; đổi máy, đổi cổng là không thấy.
- Rổ quét là các mã hiện có, không gồm mã đã hủy niêm yết (thiên lệch sống sót).
- Nến ngày không cho biết thứ tự trong phiên hay hàng đợi lệnh.
- 56 rule trên hàng trăm mã dễ ra kết quả đẹp do may mắn.
- Mốc 16:00 là quy ước, không phải lịch nghỉ lễ của sàn.
