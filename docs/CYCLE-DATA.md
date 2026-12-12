# Tệp lịch sử để kiểm định chu kỳ

Dùng tại **Fundamental & Hold → Chu kỳ & tích sản**. Quy tắc đọc nằm trong [valuation.mjs](../src/cycle/valuation.mjs). Khi thiếu ngày công bố thực tế, dữ liệu sàng lọc hiện tại chưa đủ để kiểm định lịch sử.

## Định dạng JSON

Tệp JSON chứa một mã. Mẫu rút gọn dưới đây minh họa kiểu dữ liệu. Một backtest có độ phủ cần nhiều năm nến và các kỳ BCTC tương ứng.

```json
{
  "schema": 1, "symbol": "ABC", "source": "URL hoặc tên bộ dữ liệu đã đối chiếu",
  "basis": "raw_vnd", "actionsComplete": true,
  "bars": [
    {"date":"2020-03-31","open":20100,"close":20000},
    {"date":"2020-04-01","open":20100,"close":20300,"split":1,"dividend":0,"rs":0.03,"rvol":1.2,"breadth":0.58,"supportHeld":true,"higherHighLow":false}
  ],
  "reports": [
    {"periodEnd":"2020-03-31","availableOn":"2020-04-27","eps":2100,"bvps":16000,"roe":0.14,"profitGrowth":0.10,"revenueGrowth":0.08,"epsGrowth":0.09}
  ]
}
```

- Nến đã đóng, tăng dần theo phiên. Giá raw VND/CP. EPS TTM và BVPS theo số cổ phần tại cuối kỳ tương ứng. ROE, YoY, breadth, RS nhập dạng phân số. RS dương nghĩa là mạnh hơn benchmark. RVOL là hệ số. Hai cờ cấu trúc dùng thông tin có thể biết lúc đóng cửa. Thiếu cờ thì bỏ trống.
- `availableOn` là ngày đầu tiên báo cáo đã công khai **trước lúc chốt tín hiệu**. Nếu công bố sau giờ đóng cửa, dùng phiên kế. Khi điều chỉnh BCTC, giữ cả hai phiên bản cùng periodEnd với ngày availableOn khác nhau. Không suy ngày công bố từ ngày cuối quý. Quá 200 ngày kể từ cuối kỳ, hệ thống bỏ số liệu đó khi phát tín hiệu.
- `split` là số CP mới cho mỗi CP cũ tại đầu phiên sự kiện. dividend là tiền thực nhận trên mỗi CP cũ. Mô hình đơn giản ghi có tiền ngay tại phiên đánh dấu. Bên nhập chịu trách nhiệm xác định ngày và cơ sở. Quyền mua trả tiền, cổ phiếu bị hủy niêm yết hay cổ tức về tài khoản trễ cần được nghiên cứu riêng. Chỉ đánh dấu actionsComplete nếu lịch sử phù hợp với mô hình. Nguồn công bố và điều chỉnh được khai báo bởi người nhập. app kiểm tra cấu trúc và trình tự, không tự xác thực hồ sơ gốc.
- Lịch sử khởi động trước cửa sổ kiểm định rất quan trọng. Ví dụ kiểm định 2008 với median 5Y cần có giá, cơ sở cổ phần và BCTC có ngày công bố từ trước đó khoảng 5 năm. Đọc số phiên đủ đánh giá, số phiên đủ percentile và ngày đầu/cuối thực có. 0 lệnh với dữ liệu đủ khác với chưa đủ quan sát. Bộ ZIP chưa có lịch sử PIT Việt Nam xuyên năm chu kỳ được nêu.

## Dữ liệu theo ngành

Ví dụ một **bản ghi BCTCgiả lập** cho ngân hàng, các tỷ lệ nhập dạng phân số.

```json
{"periodEnd":"2021-12-31","availableOn":"2022-02-08","eps":2400,"bvps":16000,"roe":0.16,"roa":0.013,"nim":0.032,"npl":0.018,"llr":0.91,"profitGrowth":0.12,"epsGrowth":0.09}
```

Các trường bổ sung theo doanh nghiệp gồm `roic`, `margin`, `debtEquity`, `cfoSales`, `revenueGrowth`, `ebitdaGrowth`. Nợ vay/VCSH nhập theo lần. Căn cứ báo cáo tại ngày công bố, bao gồm cả các lần điều chỉnh sau đó. Dữ liệu cũ thiếu trường vẫn đọc được và hiển thị thiếu độ phủ. Cả chiến thuật một lần và bốn lần dùng chung điều kiện ngành. Giải ngân bổ sung cũng phải duy trì chất lượng ngành. Điểm vào dùng percentile từ P10 đến dưới giới hạn từng chiến thuật. Bảng sau ghi các mức thử nghiệm. Thoát khi đạt percentile cột cuối hoặc khi động lượng ngành của mã chuyển âm.
