# Finlens v1.134.0 · Bằng chứng setup

Mở **Bằng chứng setup** từ chi tiết mã, Bảng Scanner hoặc quyết định cuối trong Khuyến nghị và Desk. Strategy Lab nhận đúng mã, setup, nguồn, phiên và revision qua deep link. Chọn kỳ 5, 10 hoặc 20 phiên. Với sổ Forward, nút chấm đọc các vé có liên kết canonical đã quan sát. Các vé legacy thiếu định danh vẫn đọc được trong sổ cũ. Khi cần phân tích hồi cứu, nạp JSON từ CLI. Chọn lọc theo revision để xem mẫu cùng lần quyết định.

Bảng tách số lần xác nhận setup, kết quả vé, và NAV của danh mục CURRENT nếu báo cáo có dữ liệu Portfolio. Forward và replay có nguồn hiển thị riêng. Số lượng ngày và cụm không chồng lấn được ghi cạnh E(R). Dữ liệu ngành PIT chưa có nên ước lượng dùng lớp rổ cùng setup, loại chính mã. Khi thưa mẫu, giao diện ghi rõ chưa đủ cơ sở chọn chiến thuật.

## Replay và đối chứng

- Signal edge dùng lần xác nhận có ngày ghi được. Lợi suất vượt chỉ số đo từ giá mở phiên kế tới đóng cửa sau kỳ hạn. Khuyết ngày hoặc volume không được thay bằng phiên muộn hơn.
- Execution edge dùng vé ghim, phí, sàn và chấm Forward với giá điều chỉnh. Báo MFE/MAE theo cửa sổ cố định, thời gian giữ và phần có thể bán. MFE bán được bỏ nến trước T+3, nến khóa bán và biên độ chưa biết thứ tự trong phiên thoát.
- TP dùng phân vị 60% MFE bán được, khóa trên các ngày train đã biết kết quả, yêu cầu 30 cụm. TP thử nghiệm bị giới hạn bởi TP cũ và phải qua R:R, biên lãi ròng, mức lỗ và ATR gốc. Không đủ mẫu giữ trạng thái fallback. Mất MA20 được xác nhận tại close, chỉ thực thi từ phiên đủ điều kiện kế tiếp. SL bị chạm trong lúc chờ vẫn được giữ.
- Fold mở rộng theo lịch VNINDEX, train 40, test 20, gap tối thiểu bằng kỳ hạn hoặc 10 phiên. Nhãn vượt biên bị loại. Giữ 20% cuối khỏi fitting và so sánh fold. Thống kê toàn bộ dữ liệu đã quan sát là mô tả. CI theo khối chỉ hiện khi đủ 30 cụm.
- Đối chứng RS thêm RS20/60 vào rank tín hiệu hình thái với trọng số 50/25/25 khóa trước. Cả hai cột IC và top 20% dùng cùng mã và cùng phiên đủ dữ liệu. Báo cáo xếp hạng này đo giá, chưa mô phỏng NAV hay turnover thực thi. Thiếu ngành PIT, GTGD khớp lệnh lịch sử và dữ liệu công bố theo tác nhân nên các nhánh ngành và tác nhân còn mở.

## Kết quả trên dữ liệu VNDirect

Replay 118 phiên ghi 350 xác nhận setup và một giao dịch mô phỏng đã đóng. [Báo cáo nghiên cứu v1.134](RESEARCH-v1.134-EVIDENCE.md) ghi số mẫu, kết quả 5/10/20 phiên, các fold và đối chứng RS theo từng kỳ.

## Lệnh tái lập

```sh
npm run study:policy -- provider-export.json --range 2026-07-01 2026-12-17 100000000 --adjusted --checkpoint ./policy-checkpoint --output ./policy-replay
npm run study:setup-evidence -- ./policy-replay.json provider-export.json ./setup-evidence.json
npm run study:ic -- --input provider-export.json --output ./paired-rs.json
```

CLI đối chiếu SHA-256 của export với manifest replay trước khi chấm. Phần xác nhận setup cần export P1 sinh bằng v1.134. Export cũ giữ quyền phân tích vé và được báo thiếu độ phủ tín hiệu. Các kết quả hồi cứu giữ nhãn nghiên cứu và không thay đổi live policy.
