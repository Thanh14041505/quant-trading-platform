# Dữ liệu

Liên quan: [kiến trúc](kien-truc.md) · [lưu trữ](luu-tru.md)

## API

| Đường dẫn | Handler | Việc |
| --- | --- | --- |
| `/api/market?symbols=A,B&bars=800` | `server/market.mjs` | Nến ngày OHLCV |
| `/api/finfo` | `server/finfo.mjs` | Tỷ số, báo cáo tài chính, quyền (VNDirect finfo) |
| `/api/institutional` | `server/institutional.mjs` | Ngoại và tự doanh |
| `/api/attention-news` | `server/attention-news.mjs` | RSS CafeF |
| `/api/corporate-disclosures` | `server/corporate-disclosures.mjs` | Công bố của vài doanh nghiệp |

Đặt biến `MARKET_API_KEY` thì client phải gửi header `x-market-key`. `vercel.json` đặt `maxDuration` 30 giây cho `market`, `finfo`, `institutional`.

## Nến ngày

- `symbols`: 1–6 mã mỗi yêu cầu. `bars`: 400, 800, 1000, 2000, 3000.
- Nguồn: **VNDirect** trước, lỗi thì **VPS**. Không trộn từng dòng giữa hai nguồn.
- Tối đa 4 yêu cầu ra ngoài cùng lúc; gặp 429 thì tạm nghỉ nguồn đó 60–300 giây.
- Loại nến không hợp lệ; cùng ngày mà OHLCV khác nhau thì báo lỗi cả mã; cần ≥ 60 nến và nến cuối không cũ quá 7 ngày.
- Giá cổ phiếu nhân 1000 thành VND; chỉ số giữ điểm. `VNINDEX`, `VN30` là chỉ số.
- `priceBasis`: `ADJUSTED_OHLC`, `RAW_OHLC`, `INDEX_RAW`, `UNVERIFIED` (VPS). Thiếu một phần giá điều chỉnh thì loại chuỗi, không trộn với giá thô.
- `jumps`: ngày giá đóng đổi quá 20% (nghi có quyền hoặc lỗi nguồn).
- `activity`: tối đa 60 phiên khối lượng và giá trị khớp lệnh, thỏa thuận; dùng tính GTGD thật.

## Cache giá

| Tầng | Nơi | Hạn |
| --- | --- | --- |
| Máy chủ RAM | `market.mjs` (tối đa 1000 mục) | theo `priceCacheValid` |
| Máy chủ đĩa | `MARKET_CACHE_DIR` (local: `.cache/market`) | như trên |
| Client RAM | `data.ts` | 90 giây |
| IndexedDB | `tplus-snapshots` | tới khi quét lại |

`priceCacheValid`: dưới 90 giây thì dùng; nếu tải sau 16:00 đúng phiên thì dùng tiếp tới 9:00 hôm sau, tối đa 18 giờ.

## Phiên và "nến đã chốt"

- `session-clock.mjs`: mốc **16:00** giờ Việt Nam. Đây là quy ước, không phải lịch nghỉ lễ.
- `money-flow/pack.ts` → `closedDaily`, `closedWeekly`: bỏ nến chưa chốt. Tuần chỉ tính đóng khi đã tới thứ Sáu hoặc có nến tuần sau.
- Dữ liệu tải trước 16:00 không được dùng để cấp mua: phải quét lại.
- Mã ngày: luôn theo `Asia/Ho_Chi_Minh` (`quant/dates.ts`), không dùng ngày UTC.

## Luồng tải ở client

`data.ts` → `fetchFeeds`: luôn thêm `VNINDEX`, gọi theo lô 4 mã, tái dùng feed còn hợp lệ. Lỗi 401/403/429 dừng cả lượt. `market-feed.ts` có đường dự phòng cho server local cũ.

Snapshot: `snapshots.ts` lưu vào IndexedDB; khôi phục không đổi mốc thời gian nguồn. Snapshot VNDirect cũ chưa rõ cơ sở giá bị từ chối.

## Thanh khoản

`liquidity.ts`: GTGD20 dùng giá trị khớp thật (`MATCHED`) nếu đủ cả 20 phiên, không thì toàn bộ ước lượng `đóng × khối lượng` (`ESTIMATED`). Sàn: quét 0,5 tỷ, Khuyến nghị 3 tỷ, ưu tiên mua 5 tỷ; cấu hình người dùng cao hơn thì lấy cao hơn.

## Ngoại và tự doanh

- Ngoại: VNDirect (`foreigns`) và CafeF. Tự doanh: CafeF ghép CRQuant (`crtrading.io.vn`), khớp theo mã, phiên, đơn vị; hai nguồn lệch thì để trống.
- `institutional-rate.mjs` giữ nhịp và thời gian nghỉ cho CRQuant.
- Client: `institutional/client.ts` (đồng bộ, lưu, gộp). Số ròng một kỳ chỉ có khi **đủ toàn bộ phiên**; thiếu một phiên là thiếu cả kỳ.
- "Ngày không có báo cáo" khác "báo cáo bằng 0".

## Cơ bản và cổ tức

- `hold/client.mjs` đồng bộ tỷ số và báo cáo qua `/api/finfo`; danh mục chỉ tiêu cố định ở `hold/catalog.mjs`.
- Tỷ lệ (ROE...) là phân số, chỉ nhân 100 khi hiển thị.
- `hold/publication.mjs`: báo cáo chỉ "đã biết" sau ngày công bố; thiếu ngày công bố thì giả định **60 ngày** sau kỳ.
- `hold/point-in-time.mjs` lưu bản quan sát thật theo thời điểm, cho đối chứng lịch sử.
- Chỉ tiêu ngày quá 10 ngày, chỉ tiêu kỳ quá 200 ngày coi như không có.

## Demo

`model.ts` → `demoFeeds` tạo giá giả (`quant/demo-data.ts`). Demo không ghi sổ, không cấp mua thật.
