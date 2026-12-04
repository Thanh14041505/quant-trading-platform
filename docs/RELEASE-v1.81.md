# Finlens / T+ Lab v1.81.0 · Lịch sử khối ngoại và tự doanh
Ngày 04/12/2026 · Đối chiếu `main@28567b8` (v1.80.0)

## Cách dùng

Mở **Ngoại & tự doanh**, nhập mã hoặc bấm **Đồng bộ … mã trong rổ quét**. Có thể tra độc lập khi chưa quét giá. App nạp lịch VNINDEX khi cần. Chọn 1, 5, 10 hoặc 20 phiên và ngày kết thúc, rồi bấm một ô của ma trận để xem mã trong nhóm. Chọn mã để kiểm tra từng phiên, giờ lấy và độ phủ riêng của hai khối.

Bảng xếp hạng đọc riêng danh sách mua ròng và bán ròng. Đổi hạng và chuyển nhóm dùng các mã đủ số ở cả hai cửa sổ liền kề. **Khuyến nghị tổng hợp → Dòng tiền ngành** dùng chung dữ liệu đã tải và có nút đồng bộ các mã trong ngành đang xem. **Kế hoạch phiên tới** hiện số ròng 5 phiên theo mã. **Market Map → Dòng tiền đổi chiều** hiện số cùng mã, cùng phiên ở hai cột riêng.

## Nguồn và cách xử lý

- Khối ngoại lấy từ **VNDirect Finfo**, tự doanh từ **CafeF**. Hai yêu cầu chạy và lưu độc lập. Mặc định tra tối đa 60 dòng nguồn cho mỗi khối, trong khoảng một năm tính đến phiên yêu cầu. Có thể chọn phiên cũ để tra lại. Cache chuyển tiếp số tự doanh đã lưu. Khối ngoại cần đồng bộ lại theo nguồn mới.
- VIC 25/11/2026 có khoảng **−4.701,40 tỷ** khối ngoại theo VNDirect, so với **−106,73 tỷ** ở API ngoại CafeF cũ. Bài của CafeF cùng ngày ghi khoảng −4.800 tỷ sau giao dịch thỏa thuận lớn. Tự doanh CafeF được đối chứng với dữ liệu mẫu Vietstock có giao dịch thỏa thuận, như VCI 19/02/2024. Mỗi phía giữ nguyên phạm vi của nguồn và đơn vị VNĐ. [VNDirect · VIC 25/11](https://api-finfo.vndirect.com.vn/v4/foreigns?q=code%3AVIC%7EtradingDate%3A2026-11-25&sort=tradingDate%3Adesc&page=1&size=12) · [CafeF · VIC 25/11](https://cafef.vn/khoi-ngoai-giao-dich-thoa-thuan-dot-bien-mot-co-phieu-4800-ty-dong-phien-25-11-188261125151859485.chn) · [CafeF · tự doanh theo mã](https://cafef.vn/du-lieu/lich-su-giao-dich/hose/all-4.chn) · [Vietstock · đặc tả tự doanh](https://datafeed.vietstock.vn/Home/ApiDocumentation?selectedApiId=15)
- VNDirect có thể trả cả mua lẫn bán bằng 0 khi phiên đó thực tế có giao dịch. App đối chiếu các dòng này với CafeF theo đúng mã–phiên. Chỉ giữ số 0 khi có dữ liệu đối chứng đồng thuận. Ca 23/11 trả 0 ở cả 15 mã thử, dù nguồn độc lập ghi nhận FPT được mua ròng khoảng 25 tỷ. CafeF ở bước đối chiếu không được dùng để điền giá trị vào chuỗi VNDirect. [Đối chứng 23/11 · Thời Báo Tài Chính](https://thoibaotaichinhvietnam.vn/fpt-dut-chuoi-12-phien-chiu-ap-luc-ban-rong-tu-khoi-ngoai-207433.html)
- Một phiên có mua và bán dương nhưng cân bằng vẫn là số ròng 0. Ô thiếu ghi rõ độ phủ. Bảng hiện phần tạm cộng khi có số ở một số ngày. Xếp nhóm và xếp hạng chỉ dùng tổng đủ cửa sổ. Phần hiển thị sử dụng số ròng theo dấu của từng khối, không cộng hai khối hoặc chuẩn hóa trên một GTGD chung.
- CafeF có dòng khối lượng và giá trị mâu thuẫn. Ví dụ ELC tự doanh 09/11 có khối lượng mua 0 nhưng GT mua 9,5392 tỷ. NVL tự doanh 25/11 có khối lượng mua 0 nhưng GT mua 41,8508 tỷ. Khi tra lại, app bỏ giá trị cũ đúng mã–khối–ngày đã xác minh mâu thuẫn. Dữ liệu khối còn lại và các phiên hợp lệ được giữ.
- Giờ tải là lúc app nhận dữ liệu. Hai endpoint chưa cung cấp giờ công bố theo mã và phiên. Hậu kiểm giả thuyết ghi rõ giả định về thời điểm biết số. API có đặc tả riêng về phạm vi giao dịch và giờ công bố đáng kiểm tra trước khi dùng để đo hiệu quả trong phiên. [DNSE · lịch khối ngoại](https://developers.dnse.com.vn/docs/dnse/get-foreign-trading/) · [SSI FastConnect](https://guide.ssi.com.vn/ssi-products/fastconnect-data/api-specs)

## Kiểm chứng dữ liệu thật

VNDirect và CafeF sau phiên 04/12/2026. Lịch phiên từ VNINDEX. Mẫu 15 mã gồm FPT, CTG, CMG, ELC, VTP, NVL, KLB, PCB, NVB, HPG, MBB, SSI, TCB, VCB và VNM.

- **FPT** ngày 03/12 có ngoại +60,35 tỷ và tự doanh +20,87 tỷ. Ngày 04/12 chuyển sang ngoại +169,25 tỷ và tự doanh −16,39 tỷ. Kỳ 5 phiên là ngoại +245,72 tỷ và tự doanh −156,52 tỷ. Kỳ 10 và 20 phiên đi qua ngày 23/11 bị loại phía ngoại. App ghi phần có số và ngày khuyết.
- **PCB** ngày 02/11 có ngoại ròng 0 được hai nguồn đối chứng. Tự doanh không có dòng. Ngày 04/12 có ngoại +2,83 tỷ và vẫn thiếu tự doanh. **NVB** ngày 04/12 có ngoại +1,75 tỷ. Phiên tự doanh mới nhất nguồn trả là 11/11.
- Tự doanh đủ lần lượt 9/9/8/8 mã trong các kỳ 1/5/10/20 của mẫu 15 mã. Khối ngoại đủ 15/15 mã ở kỳ 1 và 5 phiên. Kỳ 10 và 20 còn lần lượt 9/10 và 19/20 phiên ở mỗi mã vì ngày 23/11.
- Kiểm tra Chrome bằng API thật ở 8 mã. Đã xem FPT đổi nhóm trong ma trận, FPT thiếu một phiên ở kỳ 20, PCB có số 0 và Khuyến nghị dùng đúng số ròng 5 phiên đã tải. Test tự động bao phủ phân trang, lỗi riêng từng khối, phiên mâu thuẫn và cập nhật thiếu một phía.

Vòng sau đáng kiểm chứng một nguồn thứ hai có hợp đồng rõ về khớp lệnh, thỏa thuận và giờ công bố. Khi có nguồn, đối chiếu từng mã–phiên trước khi thêm lựa chọn phạm vi giao dịch vào ma trận.
