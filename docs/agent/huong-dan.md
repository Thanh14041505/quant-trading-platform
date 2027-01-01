# Hướng dẫn theo tình huống

## Người mới đọc theo thứ tự

1. [AGENT.md](../../AGENT.md) và [nhu cầu người dùng](nhu-cau.md).
2. [kiến trúc](kien-truc.md), [mô hình dữ liệu](mo-hinh-du-lieu.md).
3. [quyết định T+](scanner.md).
4. Tài liệu của mảng đang làm; [bản đồ file](ban-do-file.md) để định vị.

## "Vì sao hôm nay không có mã mua?"

Kiểm cả tín hiệu và quyết định cuối. Ghi đủ các điều kiện chưa đạt kể cả khi đã tìm được một lý do chặn.

1. **Dữ liệu:** phiên của VNINDEX và của mã; `fetchedAt` sau 15:00; lỗi tải (`errors`).
2. **Thị trường:** `detectRegime(VNINDEX)`. `BEAR`/`STRONG_BEAR` với cấu hình mặc định không có READY/PROBE. Vẫn tra tín hiệu của mã trong Radar, đối chiếu nhãn Scanner và kiểm tra những bước sau. Xem [ví dụ DGW, GEL và FTS](doi-chieu-co-hoi.md). `decision/market-unlock.ts` cho biết còn thiếu gì.
3. **Thanh khoản:** GTGD20 so 0,5 / 3 / 5 tỷ.
4. **Quyết định thô:** `analysis.decision`, `decisionReason`.
5. **Quyết định cuối:** `DecisionRecord.finalStatus`, `group`, `gates`, `nextCondition`.
6. **Gom cả rổ:** `decision/close-funnel.ts`, `blocker-summary.ts`, `funnel.ts`; trên UI là phễu ở Tổng quan và `BuyAudit`.

Khi nghiên cứu thay đổi chính sách, dùng `decision/research-policy.ts` và `policy-study.ts`. Tắt riêng MARKET_FREEZE chưa tách hết điều kiện thị trường hay điểm. Đo các nhánh ghi ở [nhu cầu người dùng](nhu-cau.md) rồi đối chiếu trước khi đổi quyền mua.

## "Hai màn hình nói khác nhau"

| Hiện tượng | Nguyên nhân thường gặp |
| --- | --- |
| Toàn cảnh nói hạn chế mua, nơi khác vẫn cho mua | Ba định nghĩa [trạng thái thị trường](tong-quan.md#ba-định-nghĩa-trạng-thái-thị-trường) |
| Scanner `BUY_NOW` nhưng Khuyến nghị chờ | Thô khác cuối: admission, Focus, thanh khoản 5 tỷ |
| Scanner chờ nhưng Khuyến nghị mua | Đường cấu trúc (`source = STRUCTURE`) |
| R ở Family Lab khác nơi khác | Phí và cách thoát khác, xem [backtest](backtest.md) |
| Thẻ mã không khớp Family Lab | Thẻ đọc 3 chiến thuật cũ |

## "Khuyến nghị không có nhóm Hold hay cổ tức"

Kho cơ bản chưa được tải: chạy lượt cuối phiên hoặc đồng bộ ở Fundamental & Hold ([dữ liệu](du-lieu.md#cơ-bản-và-cổ-tức)).

## "Số liệu trông cũ hoặc thiếu"

Xem `session-clock.mjs`, `priceCacheValid`, `priceBasis`, `jumps` ([dữ liệu](du-lieu.md)). Thiếu thì hiển thị thiếu; không vá bằng nội suy.

## Làm P0.2 (Family Lab vào thẻ mã)

- `overview/family-store.ts` (`loadRun`, kiểm `stamp`), `rule-detail.ts` (`symbolFits`, `provenFit`), `profile.ts` (`symbolProfile`, tham số `regime`), `regime-store.ts`, `StockCard.tsx`.
- Lượt đã lưu không khớp dữ liệu hiện tại thì ghi "cần chạy lại", không hiện số cũ.
- `fits` của Family Lab không đòi walk-forward, khác với `fits` thẻ đang dùng: xem [tổng quan](tong-quan.md#family-lab).

## Trước khi mở PR

- [ ] `npm test`, `npm run build`, `npm run check:size`, parity.
- [ ] Đã cập nhật tài liệu, backlog, ngày xác minh.
- [ ] Ghi rõ có hay không ảnh hưởng quyết định giao dịch.
- [ ] Ghi phần chưa kiểm chứng.

## "Backtest có tín hiệu mà không có lệnh"

Xem `execution` / `signalLog` trong kết quả: danh sách mã lý do ở [phòng thí nghiệm](phong-thi-nghiem.md#một-phiên-được-mô-phỏng-thế-nào-simulate).

## "Family Lab mở lại thì trống"

Dấu `stamp` lệch: có thể do giá mới, đổi rổ, ngành, **bất kỳ cấu hình nào**, chế độ, hoặc `METHOD`. Chạy lại.

## "Sổ Forward không tăng thêm"

Kiểm lần lượt: Live; quét đúng ngày sau 15:00; nguồn giá `ADJUSTED_OHLC` (không phải VPS); regime khác `UNKNOWN`; có mã `READY`/`PROBE`. Thị trường `BEAR` thì không có vé là đúng thiết kế.

## "Mẫu hình biến mất hôm sau"

Đúng thiết kế: chỉ báo "Vừa xác nhận" ở nến vượt mốc; nến sau không báo lại. Mẫu đóng xuyên mốc vô hiệu bị bỏ.
