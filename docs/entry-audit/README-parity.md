# Đối chứng 4dcd537

Chạy `npm run --silent audit:decision-parity -- --verify` trên fixture provider-sample. Mỗi hàng trong decision-4dcd537.json lưu ngày, alphaExposure, mã, trạng thái cuối, nguồn, selectedId, hai biên ticketEntry, SL, TP1, TP2 và số cổ phiếu giả định. Không diễn giải số lượng là phân bổ tài khoản. Bản đầy đủ dùng lệnh trên bỏ phần `-- --verify`.

## Ý định bán BALANCED

Sao chép scripts/compare-exit-flags.ts vào scripts/ trong hai worktree b439079 và 4dcd537 đã cài phụ thuộc. Chạy tại từng gốc `node --import tsx scripts/compare-exit-flags.ts > ../old.json` và đổi tên đầu ra thứ hai thành new.json. Sau đó chạy `node scripts/exit-matrix.mjs ../old.json ../new.json` ở nhánh này.

| b439079 so với 4dcd537 | Tắt | Bật |
|---|---:|---:|
| Tắt | 71 | 67 |
| Bật | 39 | 63 |

Trên 20 phiên × 12 mã, 102 → 130 lượt bật. Có 106 thay đổi. Chưa xét lô mở, quyền bán, giá khớp, phí hay lợi nhuận. bearVeto chưa có ở bản cũ nên để null.
