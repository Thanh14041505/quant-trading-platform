# Dữ liệu: nguồn, API, cache, snapshot

Liên quan: [kiến trúc](kien-truc.md) · [lưu trữ](luu-tru.md) · [mô hình dữ liệu](mo-hinh-du-lieu.md)

Máy chủ chỉ là proxy: lấy dữ liệu công khai, kiểm, chuẩn hóa, cache. Không lưu dữ liệu người dùng.

## Nguồn

| Dữ liệu | Nguồn | Handler |
| --- | --- | --- |
| Nến ngày | VNDirect `api-finfo`, dự phòng VPS `histdatafeed` | `server/market.mjs` |
| Cơ bản, BCTC, quyền, ngành | VNDirect finfo | `server/finfo.mjs` |
| Khối ngoại | VNDirect `foreigns`, CafeF | `server/institutional.mjs` |
| Tự doanh | CafeF, CRQuant `crtrading.io.vn` | `server/institutional.mjs`, `institutional-rate.mjs` |
| Tin | RSS CafeF | `server/attention-news.mjs` |
| Công bố doanh nghiệp | trang của một số doanh nghiệp | `server/corporate-disclosures.mjs`, `disclosure-documents.mjs` (API còn đó nhưng [giao diện gọi nó không được app nạp](giao-dien.md#code-app-không-chạy-tới)) |

Mọi API chỉ nhận `GET`, trả `Cache-Control: no-store`. Đặt `MARKET_API_KEY` thì client gửi header `x-market-key` (người dùng nhập trong Cài đặt, chỉ giữ trong phiên). Local (`server/local.mjs`) nghe `0.0.0.0` và tự đặt thư mục cache trong `.cache/`.

## `/api/market?symbols=A,B&bars=800`

- 1–6 mã; `bars` ∈ 400, 800, 1000, 2000, 3000 (mặc định 800).
- Trả `{series, errors, fetchedAt}`; mọi mã lỗi thì 502.
- Mỗi mã: thử VNDirect trước, lỗi thì VPS; lý do ghi ở `fallbackReason`.
- Tối đa 4 yêu cầu ra ngoài cùng lúc; yêu cầu trùng `mã:bars` dùng chung một promise; gặp 429 thì nghỉ nguồn đó 60–300 giây.
- VNDirect phân trang tối đa 8 trang trong 16 giây; trả sai mã thì lỗi ngay.

### Quy tắc chuẩn hóa (`src/provider-prices.mjs`)

| Quy tắc | Chi tiết |
| --- | --- |
| Đơn vị | Cổ phiếu × 1000 thành VND; `VNINDEX`, `VN30` giữ điểm |
| Giá điều chỉnh | Dùng `ad*`. Chỉ khi **toàn bộ** chuỗi không có `ad*` mới dùng giá thô (`RAW_OHLC`) |
| Không trộn | Thiếu `ad*` ở một phần chuỗi thì lỗi cả mã |
| Khối lượng | `nmVolume` (khớp lệnh), thiếu thì `accumulatedVol` |
| Trùng ngày khác số | Lỗi cả mã |
| Tối thiểu | 60 nến; nến cuối cũ quá 7 ngày thì lỗi |
| Giờ nến | 07:00 giờ VN của ngày giao dịch |

`priceBasis`:

| Giá trị | Nghĩa | Hệ quả |
| --- | --- | --- |
| `ADJUSTED_OHLC` | Giá điều chỉnh VNDirect | Dùng được mọi nơi |
| `RAW_OHLC` | Giá thô | Có cảnh báo |
| `INDEX_RAW` | Chỉ số | |
| `UNVERIFIED` | Từ VPS | Có cảnh báo; **sổ Forward không ghi** |

Kèm theo: `jumps` (ngày đóng cửa đổi > 20%), `activity` (tối đa 60 phiên khối lượng, giá trị khớp và thỏa thuận, giá đóng thô), `historyPartial`, `receivedBars`.

## Cache và độ mới

| Tầng | Nơi | Hạn |
| --- | --- | --- |
| Máy chủ RAM | `market.mjs`, ≤ 1000 mục | `priceCacheValid` |
| Máy chủ đĩa | `MARKET_CACHE_DIR` | `priceCacheValid` |
| Client RAM | `data.ts`, ≤ 400 mã | 90 giây |
| Client bền | IndexedDB `tplus-snapshots` | tới khi quét lại |

`priceCacheValid`: loại dữ liệu vượt qua mốc chốt của phiên trước khi xét thời hạn 90 giây. Lâu hơn thì chỉ khi tải sau 15:00, đúng phiên hôm đó, chưa quá 18 giờ, và hiện tại cùng ngày hoặc trước 9:00 hôm sau.

`session-clock.mjs` định mốc 15:00: dữ liệu tải trước mốc của một phiên phải tải lại sau mốc mới được coi là chốt. Từ đúng 15:00 ICT, quét lại cả mã và VNINDEX. Đây là quy ước của app. Nguồn có thể cập nhật muộn, nhất là trong khoảng 15:00–15:15. Kiểm tra ngày và thời điểm tải của từng nguồn. Replay giá mô phỏng lúc 15:15. Các bản ghi đã lưu giữ nguyên thời điểm gốc.

### Sàn giao dịch theo phiên

Theo [QĐ 122/QĐ-SGDVN](https://stream.vnx.vn/VNX//Article/20261223083615922122_0002_Quyet-dinh-chuyen-co-phieu-niem-yet.pdf), dùng `transferBoard(symbol, day)` trong `quant/hnx-transfer.ts` cho 299 mã. Từ 22 đến 27/12/2026 là HNX, từ 28/12/2026 là HOSE. Xem `venueAt` để phân biệt ngày tạm ngừng và ngày nghỉ. Sàn theo lịch không chứng minh đã có khớp lệnh.

Tổng quan, bộ lọc Hold và định giá theo phiên ưu tiên lịch này khi nguồn còn ghi sàn cũ. Ngoài phạm vi đã xác minh, giữ dữ liệu nguồn và cấu hình. Giữ nguyên UPCOM, dữ liệu HNX lịch sử và thông tin sàn gốc để đối chiếu xung đột trong kiểm toán phiên.

## Tải ở client (`data.ts` → `fetchFeeds`)

1. Phạm vi = `VNINDEX` + danh sách mã.
2. Khi tải bù, giữ feed cũ còn hợp lệ.
3. Lô 4 mã, tuần tự; timeout 27 giây mỗi lô.
4. 401, 403, 429: dừng cả lượt. Lỗi khác: ghi vào `errors` của mã rồi đi tiếp.
5. `onProgress` trả dữ liệu từng phần để UI hiện dần.

`market-feed.ts`: đường cứu cho máy chủ local cũ (thiếu `priceBasis`): trình duyệt gọi thẳng VNDirect, **chỉ khi chạy ở localhost**, để không gửi danh sách mã của người xem bản host cho bên thứ ba.

## Snapshot (`snapshots.ts`)

- `SavedSnapshot {meta, feeds}`; `meta.version = 3`, `mode: 'live'`, `scope`, `symbols`, `errors`, `bars`, `partial`, `revision`.
- IndexedDB `tplus-snapshots`, mỗi mã một bản ghi `feed:<mã>` cộng `latest-live`; chỉ ghi lại feed đã đổi object.
- `validateLiveFeed`: từ chối demo, nến lỗi, trùng ngày, phiên sau ngày tải.
- `assertSnapshotBasis`: snapshot VNDirect cũ không rõ cơ sở giá bị từ chối.
- Khôi phục **không đổi** `fetchedAt`: mở lại app không làm dữ liệu "mới" hơn.
- Nhập file JSON tối đa 180 MB; thay cả feeds và danh sách mã.

## Ngoại và tự doanh

`/api/institutional?symbol=FPT&sessions=60&through=YYYY-MM-DD`: một mã mỗi lần, `sessions` 1–250 (mặc định 60). Giới hạn thì 429 kèm `Retry-After`.

- Kiểm từng dòng: đúng mã, đúng ngày; ròng báo cáo phải bằng mua − bán; khối lượng và giá trị không được mâu thuẫn.
- Tự doanh: CafeF ghép CRQuant; hai nguồn lệch thì **để trống** phiên đó và ghi vào `disputedDays`.
- Client (`institutional/client.ts` → `syncParticipantCodes`): tải tuần tự có giãn nhịp, gặp giới hạn thì dừng và hẹn giờ.
- Độ phủ mỗi phía: `complete`, `partial`, `unavailable`. Số ròng một kỳ chỉ có khi đủ mọi phiên.

## Cơ bản và cổ tức

`/api/finfo?action=...`:

| `action` | Giới hạn | Hạn cache |
| --- | --- | --- |
| `dividends` | ≤ 50 mã; 5 năm trước đến 1 năm tới | 6 giờ |
| `fundamentals` (`daily`, `quarter`) | ≤ 20 mã | 6 giờ / 1 ngày |
| `fundamentals` (`pe`, `pb`) | ≤ 10 mã, khoảng 3 năm | 6 giờ |
| `valuation` | ≤ 10 mã, tối đa 10 năm | 6 giờ |
| `ratios`, `quote`, `profiles`, `statements`, `pricehistory` | theo tham số | |
| `models`, `industries`, `universe` | danh mục | 7 ngày |

Chỉ nhận mã chỉ tiêu trong `hold/catalog.mjs`. Client lưu vào `tplus-fundamental-v1`: `company:<mã>` (cơ bản), `income:<mã>` (cổ tức).

**Phụ thuộc quan trọng:** Khuyến nghị (`useReport`) **chỉ đọc kho này**, không tự tải. Chưa đồng bộ ở Fundamental & Hold hoặc qua lượt cuối phiên thì nhóm Hold, gom cổ tức và rổ dài hạn thiếu dữ liệu.

Công bố báo cáo: chỉ "đã biết" sau ngày công bố; thiếu ngày thì giả định 60 ngày sau kỳ (`hold/publication.mjs`).

## Demo

`demoSession` / `demoFeeds` tạo giá giả cho tối đa 30 mã, `source` chứa `DEMO`. Không lưu snapshot, không cấp mua thật, không ghi sổ Forward.
