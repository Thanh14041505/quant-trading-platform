# Lưu trữ phía trình duyệt

Không có cơ sở dữ liệu phía máy chủ. Dữ liệu gắn với **origin**: đổi tên miền hoặc cổng là không thấy. Tên `tplus-*` là tên cũ, **đừng đổi**.

## IndexedDB

| Database | Nội dung | Tính chất |
| --- | --- | --- |
| `tplus-snapshots` | Giá đã quét | Ghi đè theo lượt |
| `tplus-decision-runs-v1` | Revision quyết định T+ | Chỉ thêm |
| `tplus-horizon-runs-v1` | Revision hồ sơ kỳ hạn | Chỉ thêm |
| `tplus-forward-tickets-v1` | Sổ Forward | Giữ bản đầu |
| `tplus-signal-ledger-v1` | Nhật ký Desk | Giữ bản đầu |
| `tplus-frozen-session-plans` | Kế hoạch phiên đóng băng | Giữ bản đầu |
| `tplus-recommend-sessions` | Phiên khuyến nghị | |
| `tplus-fundamental-v1` | Cơ bản, thu nhập (`hold/storage.mjs`) | Cache |
| `tplus-backtest` | Lượt Backtest Lab | |
| `tplus-exact-profiles` | Hồ sơ rule Strategy Lab | |
| `tplus-flow-turns-v1` | Điểm quay dòng tiền | |
| `tplus-attention-research` | Nghiên cứu chú ý | |
| `quantlens-close-digest-v1`, `tplus-overview-changes-v1` | So thay đổi phiên | |

Phần lớn sổ dùng chung helper `desk/storage.ts`: `loadRecords`, `appendRecords` (chỉ thêm id chưa có, an toàn giữa nhiều tab).

## localStorage

| Khóa | Nội dung |
| --- | --- |
| `tplus.settings` | Cấu hình |
| `tplus.snapshot` | Con trỏ snapshot |
| `tplus.ui.*` | Màn hình, tab |
| `tplus-ledger-v1-live` / `-demo` | **Vị thế đang giữ** (dữ liệu quan trọng nhất của người dùng) |
| `tplus.desk.*` | Theo dõi, cảnh báo, kế hoạch vốn |
| `quantlens.family-lab.v1` | Lượt Family Lab |
| `tplus-overview-pins-v1` | Mã ghim |
| `tplus.map.preferences`, `tplus.profiles`, `tplus.recommend.held.*` | Tùy chọn |

Bảng được lập từ tìm chuỗi trong code; chưa đối chiếu trên trình duyệt thật.

## Sao lưu

`journal/BackupPanel.tsx`, `decision/backup.ts`: xuất/nhập sổ; chỉ phục hồi vào sổ trống, không gộp suy đoán.

## Phiên bản cần để ý

| Hằng | Giá trị | Ở đâu |
| --- | --- | --- |
| `POLICY_VERSION` | `TPLUS-1.130` | `decision/snapshot.ts` |
| `PRICE_VERSION` | `PRICE-2` | `entry-pricing.ts` |
| `STRATEGY_VERSION` | `SMART-2.9` | `strategy-lab/rules.ts` |
| `DESK_VERSION` | `DESK-21` | `desk/engine.ts` |
| `METHOD` | 5 | `overview/family-store.ts` |
| `COST_VERSION` | `FILL-2` | `trading-costs.ts` |
| `EXIT_VERSION` | `EXIT-1` | `exit-engine.ts` |
| `RECOMMEND_WEIGHTS_VERSION` | `RANK-1` | `recommend/config.ts` |

Đổi cách tính mà không tăng phiên bản sẽ làm số cũ và mới lẫn nhau.
