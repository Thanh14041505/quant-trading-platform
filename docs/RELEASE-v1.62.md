# Tích sản theo ngành từ năm 2020

Giải nén ZIP, mở terminal ở thư mục chứa package.json, chạy `npm ci` rồi `npm run dev -- --port 8081`. Giữ địa chỉ cổng cũ để đọc dữ liệu trình duyệt đang có.

## Dùng với một danh sách mã

1. Mở Fundamental & Hold → Chu kỳ & tích sản. Nhập các mã cần nghiên cứu vào danh sách Hold rồi bấm **Đồng bộ cơ bản**, **Tải lịch sử P/E, P/B cả danh sách** và **Tải chỉ tiêu theo kỳ cho danh sách**. Nút cuối cập nhật cả snapshot v1.61 đang thiếu trường mới.
2. Giữ **Tự chọn theo ngành**, chọn lịch sử 3 hoặc 5 năm. Chọn **Ngành tích sản** để lọc các mã tương đồng. Median lịch sử so nhiều thời điểm của cùng mã; median ngành dùng multiple dương hiện có từ ít nhất ba mã khác trong cùng nhóm của danh sách đã tải. Đọc số peers cạnh median. Mở tên ngành trong hàng của mã để xem ngưỡng và giá trị thực tế.
3. **Lịch sử chỉ tiêu ngành từ 2020** tải đúng các chuỗi cần cho mã đã chọn, lưu từng mã trong trình duyệt. Bảng hiển thị kỳ đầu/cuối thực tế, số mẫu, lịch sử theo kỳ và median 3/5 năm theo từng chỉ tiêu. Tối thiểu ba quan sát/năm, có dữ liệu gần đầu cửa sổ và cùng phương pháp tính tại nguồn. CFO/DT lũy kế chỉ so cùng tháng kết thúc kỳ với tối thiểu một mẫu/năm. TTM là cửa sổ trượt nên các quý liền kề có phần dữ liệu trùng nhau. Không dùng số mẫu này làm số quan sát độc lập khi suy luận thống kê.
4. Phân ngành ưu tiên mẫu báo cáo tài chính với ngân hàng, chứng khoán, bảo hiểm, sau đó đối chiếu tên ngành trong catalog và danh mục mã đã nhận diện. Nếu thiếu phân ngành, đồng bộ catalog tại Sector Intelligence và dùng mức ngành chi tiết hơn. Xem bảng **Quy tắc theo ngành** để biết chính xác chỉ tiêu, toán tử và ngưỡng.
5. **Định giá + điểm vào** cũng dùng checklist ngành. Tab này kiểm tra discount tối thiểu 15%, cơ sở giá/multiple, động lượng ngành dương và kỹ thuật. **Hold Scanner** dành 50 điểm cho chất lượng ngành, 25 cho động lượng, 25 cho multiple chính dưới median lịch sử. Thiếu tiêu chí thì hiện độ phủ và để trống điểm tổng cơ bản. Ma trận chu kỳ xếp vùng theo percentile; tín hiệu theo dõi có thể khác vì mỗi màn hình trả lời một câu hỏi riêng.

## Ví dụ cách đọc

- MBB có P/B thấp vẫn cần ROE ≥12%, ROA ≥1%, NIM ≥2%, nợ xấu ≤3%, bao phủ nợ xấu ≥60% và tăng trưởng lợi nhuận TTM YoY dương để vượt phần chất lượng và động lượng. Bao phủ 60% là giả định của chiến thuật sàng lọc. Cần xem thêm xu hướng các quý, tài sản bảo đảm, nợ cơ cấu và mức trích lập.
- FPT dùng P/E, ROE ≥15%, ROIC ≥10%. Động lượng là trung bình tăng trưởng doanh thu và lợi nhuận TTM. HPG dùng P/B để sàng lọc, biên lợi nhuận dương, nợ vay/vốn chủ ≤1,5 lần và động lượng kết hợp tăng trưởng lợi nhuận với tăng trưởng EBITDA hoạt động.
- Nhà ở và khu công nghiệp cùng dùng P/B tham chiếu nhưng có checklist và trục động lượng riêng. Phải đưa giả định tài sản, pháp lý, thời gian khai thác và nghĩa vụ tài chính vào RNAV ở phần kịch bản. Giá trị sổ sách chưa thể hiện toàn bộ các điều kiện đó.
- 21 bộ quy tắc bao quát các nhóm liệt kê trong app. Doanh nghiệp đa ngành được mô hình hóa theo một hoạt động chính. Mã chưa nhận diện ngành sẽ hiện thiếu dữ liệu. Các mức ROE, ROA, NIM và ngưỡng định giá đều là tham số nghiên cứu của phiên bản này, chưa được tối ưu ngoài mẫu ở Việt Nam.

## Dữ liệu và kiểm định

Lịch sử P/E và P/B khi tải cả danh sách ở tab Chu kỳ ưu tiên mốc 01/01/2020. Nguồn trả theo trang nên trang cuối có thể chứa dữ liệu sớm hơn; dữ liệu đã lưu sâu hơn vẫn hữu ích để khởi tạo median. Backtest mặc định từ **2020 → nay**, có **2021 → nay** và từng năm từ 2020 đến năm hiện tại. Phiên trước cửa sổ chỉ dùng làm lịch sử khởi tạo. Cửa sổ cuối dừng tại ngày thực có trong tệp và tối đa là ngày hiện tại.

Lịch sử VNDirect theo kỳ hiển thị bản số liệu có thể truy xuất ở thời điểm tải. Các giá trị thiếu ngày công bố chưa được tự động dùng để khớp lệnh quá khứ. Với backtest, nhập tệp có cấu trúc giá raw, sự kiện vốn, kỳ và ngày công bố như hướng dẫn v1.61. Bổ sung `sectorId` (ví dụ `bank`, `tech`, `steel`), hoặc chọn ngành áp dụng cho mã trong phần backtest. Khi mã thay đổi ngành kinh doanh chính trong lịch sử, chạy riêng các giai đoạn có ngành đại diện phù hợp. Giả định ngành cố định cho cả lần chạy.

Ví dụ một **bản ghi BCTC giả lập** cho ngân hàng, các tỷ lệ nhập dạng phân số:

```json
{"periodEnd":"2021-12-31","availableOn":"2022-02-08","eps":2400,"bvps":16000,"roe":0.16,"roa":0.013,"nim":0.032,"npl":0.018,"llr":0.91,"profitGrowth":0.12,"epsGrowth":0.09}
```

Các trường bổ sung theo doanh nghiệp gồm `roic`, `margin`, `debtEquity`, `cfoSales`, `revenueGrowth`, `ebitdaGrowth`. Nợ vay/VCSH nhập theo lần. Căn cứ báo cáo tại ngày công bố, bao gồm cả các lần điều chỉnh sau đó. Dữ liệu cũ thiếu trường vẫn đọc được và hiển thị thiếu độ phủ. Cả chiến thuật một lần và bốn lần dùng chung điều kiện ngành. Giải ngân bổ sung cũng phải duy trì chất lượng ngành. Điểm vào dùng percentile từ P10 đến dưới giới hạn từng chiến thuật. Bảng sau ghi các mức thử nghiệm. Thoát khi đạt percentile cột cuối hoặc khi động lượng ngành của mã chuyển âm.

| Chiến thuật | Vùng vào | Thoát theo định giá |
|---|---|---|
| Chất lượng tài chính | P10–<P25 | ≥P90 |
| Phục hồi chu kỳ | P10–<P20 | ≥P80 |
| Chiết khấu tài sản | P10–<P20 | ≥P85 |
| Tăng trưởng có lợi nhuận | P10–<P35 | ≥P90 |
| Hiệu quả vốn và dòng tiền | P10–<P25 | ≥P85 |

 Theo dõi ngày đủ dữ liệu đầu tiên, số phiên đủ bộ chỉ tiêu và số lệnh riêng biệt.

Một tệp bắt đầu năm 2021 có thể phù hợp để nghiên cứu giai đoạn 2021–nay nhưng median 3Y sẽ cần tích lũy gần ba năm mới được tính. 5Y cần gần năm năm. App không thay lịch sử 5Y bằng cửa sổ ngắn hơn rồi gắn nhãn 5Y.

## Nguồn đối chiếu

- [Tài Chính · MBB](https://taichinh.com/chung-khoan/mbb) cung cấp chuỗi ROE/ROA 2020–2025 theo số dư bình quân đầu/cuối năm. Chuỗi này nằm ở bảng tham khảo, tách với TTM bình quân 4/5 quý của VNDirect.
- Snapshot gốc lưu trong dự án ngày 25/10/2026 cho kỳ 30/06/2026 cung cấp các trường thực tế của MBB, VCB, SSI, HPG và FPT. Mỗi hàng trong bảng đối chiếu có URL của VNDirect. Không suy ngày công bố BCTC từ ngày truy xuất snapshot.
- [NYU Stern · Valuing Financial Service Firms](https://pages.stern.nyu.edu/~adamodar/pdfiles/papers/finfirm09.pdf) trình bày vai trò của vốn chủ sở hữu, ROE và chất lượng tài sản đối với định giá doanh nghiệp tài chính. Ngưỡng ứng dụng là giả thuyết riêng của T+ Lab.
