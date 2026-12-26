# Đối chứng A0–A3 trên hai mốc b439079 và 4dcd537

Chạy `node --import tsx scripts/study-exit-intents.ts --trace` để lấy vết theo mã, ngày và cấu hình. Mẫu BALANCED mặc định, 12 mã × 20 phiên VNINDEX từ 28/09 đến 23/10/2026, tối đa 800 nến, chốt 17h ICT. Scanner không phát sinh lệnh khớp từ vé trong cả BASE và CONSERVATIVE. Không thể ước lượng hiệu quả chiến thuật từ tập vé này.

| Nhánh | Veto Focus | Ý định bán | Lượt bật | Khác trạng thái Focus so A0 | Lô đối chứng đã đóng | Trung bình NAV ròng (%) | DD xấu nhất từng tài khoản (%) |
|---|---|---|---:|---:|---:|---:|---:|
| A0 | Cũ | Consensus | 102 | 0 | 8 | -0.041 | -1.498 |
| A1 | Composite | Consensus | 102 | 0 | 8 | -0.041 | -1.498 |
| A2 | Cũ | MA9 hoặc veto | 130 | 0 | 12 | -0.250 | -0.964 |
| A3 | Composite | MA9 hoặc veto | 130 | 0 | 12 | -0.250 | -0.964 |

Ma trận tắt/tắt 71, tắt/bật 67, bật/tắt 39, bật/bật 63. A0 khớp b439079 và A3 khớp 4dcd537 trên từng mã và ngày cho sell, trạng thái Scanner và trạng thái T+. Không có bảo đảm tương đương trên rổ khác.

## Lô giả lập để kiểm tra đường thoát

Mỗi mã là một tài khoản riêng dùng portfolioDefaults và chi phí mặc định. Cùng tín hiệu giả lập trước ngày đầu, khớp tại mở cửa 28/09, không mua thêm, T+3, không có exitPlan. So NAV sau phí có đánh dấu lô còn mở. DD là số âm lớn nhất về độ giảm trong 12 tài khoản, không phải DD của danh mục gộp.

| Mã | A0/A1 ngày và lý do | A2/A3 ngày và lý do | NAV A0 (%) | NAV A2 (%) |
|---|---|---|---:|---:|
| MML | 2026-10-01 RULE_EXIT | 2026-10-01 RULE_EXIT | -0.553 | -0.553 |
| NAB | 2026-10-14 STOP | 2026-10-12 RULE_EXIT | -0.933 | -0.494 |
| ORS | Còn mở | 2026-10-01 RULE_EXIT | 2.838 | -0.388 |
| VSC | 2026-10-01 RULE_EXIT | 2026-10-02 RULE_EXIT | -0.388 | -0.279 |
| BSR | 2026-10-15 STOP | 2026-10-05 RULE_EXIT | -0.807 | -0.209 |
| PAN | 2026-10-01 RULE_EXIT | 2026-10-01 RULE_EXIT | 0.021 | 0.021 |
| TTA | Còn mở | 2026-10-05 RULE_EXIT | -0.063 | -0.109 |
| DPR | Còn mở | 2026-10-01 RULE_EXIT | -0.123 | 0.118 |
| BAF | Còn mở | 2026-10-01 RULE_EXIT | -0.219 | -0.350 |
| POW | 2026-10-01 RULE_EXIT | 2026-10-06 RULE_EXIT | 0.548 | 0.055 |
| ACB | 2026-10-01 RULE_EXIT | 2026-10-01 RULE_EXIT | -0.231 | -0.231 |
| CEO | 2026-10-01 RULE_EXIT | 2026-10-01 RULE_EXIT | -0.577 | -0.577 |

Giới hạn gồm rổ hiện tại có thiên lệch sống sót, giá hồi dựng, thiếu sàn và ngành theo thời gian, không có kiểm định ngoài mẫu hay khoảng bất định. Chưa so ATR/THESIS/HYBRID. Giữ cả hai cờ tắt. Không dùng lô giả làm bằng chứng cho tín hiệu mua.
