# Lưu trữ phía trình duyệt

Không có cơ sở dữ liệu máy chủ. Dữ liệu gắn với **origin**: đổi tên miền hoặc cổng là không thấy. Tên `tplus-*` là tên cũ, **đừng đổi**. Bảng lập từ đọc code; chưa đối chiếu trên trình duyệt thật.

## IndexedDB: sổ và dữ liệu lớn

| Database | Nội dung | Ghi |
| --- | --- | --- |
| `tplus-snapshots` | giá đã quét, mỗi mã một bản ghi | ghi đè theo lượt |
| `tplus-decision-runs-v1` | revision quyết định T+ | chỉ thêm |
| `tplus-horizon-runs-v1` | revision hồ sơ kỳ hạn | chỉ thêm |
| `tplus-forward-tickets-v1` | sổ Forward | giữ bản đầu |
| `tplus-signal-ledger-v1` | nhật ký Desk | giữ bản đầu |
| `tplus-frozen-session-plans` | kế hoạch phiên | giữ bản đầu |
| `tplus-recommend-sessions` | phiên khuyến nghị | |
| `tplus-backtest` | lượt Backtest Lab | |
| `tplus-exact-profiles` | hồ sơ rule | |
| `tplus-flow-turns-v1` | điểm quay dòng tiền | |
| `tplus-attention-research` | nghiên cứu chú ý | |
| `tplus-fundamental-v1` | **kho khóa–giá trị dùng chung** (bên dưới) | ghi đè |

Sổ dùng `desk/storage.ts`: `loadRecords`, `appendRecords(db, records)` chỉ thêm `id` chưa có, an toàn giữa nhiều tab.

## Kho dùng chung `tplus-fundamental-v1`

Tên gợi ý "cơ bản" nhưng nhiều mảng cùng dùng, qua `hold/storage.mjs` → `readRecord`, `writeRecord`. Không có IndexedDB hoặc lỗi thì lùi về bộ nhớ (mất khi tải lại).

| Khóa | Nội dung |
| --- | --- |
| `company:<mã>` | số liệu cơ bản |
| `income:<mã>` | lịch quyền, cổ tức |
| `holdprice:…`, `fiscal-observations:…` | giá và quan sát tài chính cho Hold |
| `industry-catalog`, `sector-history` | ngành |
| `institutional-participants-v2` (cũ: `institutional-cafef-v1`) | ngoại và tự doanh |
| `backtest:regimes`, `portfolio-lab:last`, `strategy-lab:last`, `rank-history:last` | kết quả lượt cuối |
| `scan-changes:last`, `technical-events:last`, `cycle-history:…`, `cycle-study-pack` | khác |
| `bulk-backtest:…` | quét backtest |

Xóa database này là mất cả dữ liệu ngoại/tự doanh đã tải, không chỉ cơ bản.

## localStorage

| Khóa | Nội dung |
| --- | --- |
| `tplus-ledger-v1-live`, `-demo` | **vị thế và giao dịch người dùng nhập**, quan trọng nhất |
| `tplus-positions-live`, `-demo` | vị thế dùng ở khối Ý tưởng |
| `tplus.settings` | cấu hình |
| `tplus.snapshot` | con trỏ snapshot |
| `tplus.ui.*` | màn hình, tab |
| `tplus.desk.*` | theo dõi, cảnh báo, kế hoạch vốn |
| `quantlens.family-lab.v1` | lượt Family Lab |
| `quantlens-close-digest-v1`, `tplus-overview-changes-v1` | so thay đổi phiên |
| `tplus-overview-pins-v1` | mã ghim |
| `tplus.map.preferences`, `tplus.profiles`, `tplus.recommend.held.*` | tùy chọn |

Các chuỗi như `tplus-income`, `tplus-regimes`, `tplus-watchlist-change` là **tên sự kiện** trong trang, không phải khóa lưu.

## Sao lưu

`journal/BackupPanel.tsx` + `decision/backup.ts`: xuất, nhập sổ; chỉ phục hồi vào sổ trống. Desk và kế hoạch phiên có xuất riêng. Snapshot giá tải về dạng JSON.

## Phiên bản

| Hằng | Giá trị | File |
| --- | --- | --- |
| `POLICY_VERSION` | `TPLUS-1.130` | `decision/snapshot.ts` |
| `PRICE_VERSION` | `PRICE-2` | `entry-pricing.ts` |
| `STRATEGY_VERSION` | `SMART-2.9` | `strategy-lab/rules.ts` |
| `DESK_VERSION` | `DESK-21` | `desk/engine.ts` |
| `METHOD` | 5 | `overview/family-store.ts` |
| `COST_VERSION` | `FILL-2` | `trading-costs.ts` |
| `EXIT_VERSION` | `EXIT-1` | `exit-engine.ts` |
| `RECOMMEND_WEIGHTS_VERSION` | `RANK-1` | `recommend/config.ts` |
| `walkConfig.version` | `WF-1` | `validation/walk-forward.ts` |

Đổi cách tính mà không tăng phiên bản sẽ làm số cũ và mới lẫn nhau.

## Gợi ý theo nguồn (P0.1)

IndexedDB `tplus-signal-journal-v1`: xem [backtest](backtest.md). Giữ bản đầu theo nguồn|phiên|mã; sao lưu bằng nút Xuất/Nhập JSON riêng.
