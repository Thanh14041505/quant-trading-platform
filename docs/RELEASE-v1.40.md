# T+ Lab v1.40.0 — bằng chứng sức cản giá–volume20/40 phiên

Baseline1.39.0, SHA256 `037ff34cbb94898c9aa01c91384573f5dad201d8ff9299effcfa4beb0f737379`. Đọc logic trade-structure.ts, execution.ts, research.ts, technical.ts, Chart/Guidance và ảnh tham chiếu trước khi chỉnh. package.json/package-lock.json hiện1.40.0. Giữ framework, các module và nguyên tắc long-only.

## Đã có gì và phần được thêm

Cũ: Level.strength ưu tiên D1/W2/M3; supplyRejections đếm nến giảm bị từ chối quanh một giá trong40 phiên, RVOL≥1.2 và cách nhau≥3 chỉ số nến; recentRejection xét5 phiên. Các hàm này đang tham gia chọn cản/ticket, nhưng chưa là báo cáo sức cản nhiều chiều. VP cũ cũng là proxy từ OHLCV, chưa là giao dịch tại từng giá.

Mới: một lớp **giải thích độc lập RES-1** trong chi tiết mã. Không thay các hàm cũ, TP/SL, BUY/PROBE, R:R, Sức mạnh, Smart rules hoặc chiến lược backtest. Không tự điều chỉnh ticket từ nhãn mới trước khi có kiểm chứng phù hợp.

## Dùng trong app

Quét giá như cũ rồi mở chi tiết mã. Ngay dưới chart có **Cản mạnh hay chỉ là mốc tham chiếu?**. Chọn20 hoặc40 phiên D; mặc định40. Cản1/2/3 của ticket trên chart D nhận nhãn tương ứng, rê chuột vào đường để đọc lý do. Nhãn cản mạnh dùng màu cảnh báo, không dùng như tín hiệu tăng giá. Chart W/M không giả lập grade tuần/tháng từ số phiên D.

Bảng hiển thị:
- Vùng giá gốc, nguồn và biên kiểm thử có đệm; gồm các cản ticket, TP cấu trúc có vùng, MA/DG/Kumo và swing high đang có căn cứ. TP dự phóng không được tạo thành một cản đã xác nhận.
- Nhãn bằng chứng, trạng thái giá so vùng và cửa sổ20/40 để đối chiếu cùng vùng.
- Số đợt độc lập, từ chối, đủ hậu kiểm, ngày phát sinh/ngày đủ dữ liệu.
- RVOL tại từ chối, mức lùi chuẩn hóa ATR và volume liên quan.
- Bằng chứng trái chiều, lần vượt vùng và điều kiện cần đánh giá lại.

Mặc định hiển thị6 vùng gần giá theo thứ tự giá; có nút xem đủ tối đa20 vùng. Ưu tiên giữ các vùng ticket. Có xuất JSON toàn bộ bằng chứng. Không cần tải API mới; chỉ tính khi mở chi tiết, không thêm một lượt tính cho toàn bộ300–400 mã Scanner.

## Quy tắc RES-1

Tất cả bằng chứng dùng nến D đã chốt theo fetchedAt nguồn; nến tải trước16h bị loại. Vùng là **giá của snapshot hiện tại**, có thể xuất phát từ đường đang hình thành; đây là kiểm tra phản ứng giá quá khứ quanh vùng hiện tại, không phải test lịch sử của đường MA/DG tại mỗi ngày. Hai cửa sổ dùng cùng vùng và cùng đệm.

1. Đệm mỗi mép = max(0.3% đáy vùng,0.25 ATR14 chốt cuối). Vùng phân tích = [low−đệm, high+đệm].
2. Đợt chạm mới cần nến giao vùng và close phiên trước dưới biên dưới phân tích. Chạm cách nến chạm gần nhất≤2 chỉ số nến thì tiếp tục cùng đợt. Không cộng nhiều nến quanh vùng thành nhiều lần kiểm thử; không bắt đầu đợt từ một test hỗ trợ phía trên.
3. Mỗi đợt lấy **nến từ chối đầu tiên**, không chọn cây có volume lớn nhất: close dưới biên dưới và close nằm≤50% H–L hoặc râu trên≥25% H–L.
4. RVOL = volume nến từ chối / trung bình20 phiên trước; sử dụng cả dữ liệu warmup trước cửa sổ20/40, không chứa volume chính nến đó.
5. Mức lùi = max(0,(biên dưới phân tích−close thấp nhất từ nến từ chối tới3 phiên tiếp)/ATR14 tại nến từ chối). Chỉ công bố đủ phản ứng sau khi có đủ3 phiên tiếp và không có volume0 trong đường hậu kiểm. ≥0.75 ATR là đợt đủ phản ứng theo giả thuyết hiện tại.
6. Sau lần vượt vùng gần nhất, **mạnh theo phản ứng** khi có≥2 đợt đủ phản ứng, ít nhất một đợt đó RVOL≥1.2 và có đợt đủ phản ứng phát sinh trong10 phiên gần nhất. **Có phản ứng cản** khi có≥1 đợt; chạm mà chưa đạt là **ít bằng chứng**; chưa chạm là **chưa được kiểm thử**, không gọi cản yếu.
7. Cần đủ20/40 nến, ATR và≥80% phiên có volume dương. Thiếu thì ghi **chưa đủ dữ liệu**, không gán0 hay lực cản thấp.
8. Hai close liên tiếp trên biên trên phân tích đánh dấu đã vượt. Phản ứng trước lần vượt không được cộng vào độ mạnh hiện hành. Khi giá trở xuống nhưng chưa có đợt từ chối mới đủ hậu kiểm, ghi **đã bị vượt — chờ kiểm thử lại**. Một close trên vùng vẫn là chờ xác nhận.

Số MA/DG trùng nhau không được cộng thành các bằng chứng độc lập. Volume và mức lùi là điều kiện của cùng phản ứng. Các ngưỡng0.75 ATR/1.2 RVOL/3 phiên/2 đợt là quy tắc thử nghiệm công bố rõ, không lấy từ xác suất đã được kiểm chứng cho Việt Nam.

## Volume: quan sát gì, không biết gì?

“Volume các phiên chạm” là tổng volume của những nến chạm được đưa vào các đợt / tổng volume cửa sổ. Không phải volume khớp đúng tại vùng.

“Ước lượng volume trong vùng” = tổng V×độ dài phần giao vùng với H–L/(H−L), chia tổng volume. Nến một giá được gán tại giá đó. Đây là giả định phân bổ đều trong nến ngày, không phải volume profile intraday thực; **không dùng tỷ lệ này để gắn cản mạnh**. Khối lượng lớn có thể đi cùng từ chối, hấp thụ hoặc chấp nhận giá; không đo được hàng còn kẹt, lệnh bán chờ hoặc danh tính người mua/bán.

Không có thang100 điểm hay xác suất bịa thêm. Không nói “cản yếu nên chắc vượt”; ít bằng chứng chỉ là chưa có đủ phản ứng theo quy tắc. Cản chưa được chạm20–40 phiên vẫn có thể quan trọng trong cấu trúc lớn hơn. Vùng rộng>2 ATR có cảnh báo vì độ rộng tự làm tăng số chạm/volume.

## Cơ sở nghiên cứu và giới hạn áp dụng

- Osler/New York Fed, *Support for Resistance: Technical Analysis and Intraday Exchange Rates* (2000): nghiên cứu các mức do6 hãng cung cấp trên FX intraday. Tham khảo ý tưởng kiểm tra phản ứng quanh mức đã xác định; không nhập tỷ lệ thành công, thời gian hay kết luận lợi nhuận FX thành mặc định cho chứng khoán Việt Nam. https://www.newyorkfed.org/research/epr/00v06n2/0007osle.html
- TradingView, *Volume profile indicators: basic concepts*: profile dùng dữ liệu khung nhỏ hơn; ngay cả phân loại up/down cũng không đồng nghĩa buy/sell thật. Đây là lý do OHLCV ngày chỉ được ghi như ước lượng, không là bằng chứng lượng cung còn tồn. https://www.tradingview.com/support/solutions/43000502040-volume-profile-indicators-basic-concepts/

Thêm3 phiên để đo phản ứng tạo độ trễ có chủ đích. `knownDate` ghi ngày đủ hậu kiểm; không đưa kết quả đó về ngày từ chối như thể đã biết. Tuy vậy, lựa chọn vùng từ snapshot hiện tại vẫn là hồi cứu. Chưa có detector vùng point-in-time đầy đủ cho một chiến thuật mới, holdout chưa xem hay thống kê chứng minh grade dự báo được giá. Không dùng báo cáo này làm bằng chứng một backtest lịch sử đã giao dịch theo RES-1.

## File và kiểm chứng

| File | Vai trò |
| --- | --- |
| src/resistance.ts | Pure engine, cửa sổ/đợt/volume/hiệu lực, chọn vùng và ghép đúng vùng chart |
| src/ResistanceWorkspace.tsx, resistance.css | Chart + bảng bằng chứng, đổi20/40, mở từng đợt, JSON |
| src/App.tsx | Nối vào chi tiết mã |
| src/Chart.tsx | Nhãn/tooltip Cản1/2/3, gutter đủ chỗ; sửa SVG title nhiều children bị React cảnh báo |
| tests/resistance-v140.test.tsx | 11 kiểm thử tính toán, chronology, volume, trạng thái và SSR |
| scripts/audit-resistance.ts | So baseline1.39 và đo chi phí tính; chạy bằng npm run audit:resistance |

429 test toàn bộ pass; TypeScript/Vite build pass. 11 kiểm thử mới gồm:20 vs40; volume cao nhưng không từ chối; không nhân bản đợt nhiều nến; RVOL đúng20 phiên trước; hậu kiểm chưa đủ/volume0; vượt vùng và không hồi sinh điểm cũ; một close chưa đủ; test hỗ trợ không thành cản; ước lượng volume; prefix/thay tương lai; không mutate ticket; loại nến chưa chốt; ghép đúng vùng; SSR.

`docs/resistance/audit.json` dùng13 lịch sử provider thật đã đóng băng, không phải giá live ngày27/10. So với1.39: **0 thay đổi** Sức mạnh, điểm setup, quyết định/primary, ticket và quyết định/ticket từng playbook. Nhãn mới không tự tham gia quyết định. Phép đo400 lần là lặp13 lịch sử đã có để đo độ phức tạp, không phải400 mã thị trường khác nhau; không đo API, tương tác Chrome hay toàn bộ RAM của app. Thời gian thực tế nằm trong audit.

Chưa kiểm tra trực tiếp hình thức/tương tác trên Chrome Windows; hiện có kiểm tra unit/SSR/pipeline/build. Bundle chính vẫn có cảnh báo>500kB. Không dựng screenshot để thay kiểm tra UI thật. Không thêm Trung tâm chất lượng dữ liệu hoặc nguồn trả phí.

## Chạy

```powershell
npm ci
npm run dev -- --port 8081
```

Mở http://localhost:8081, quét rồi mở mã → chart/bảng sức cản → chọn20/40. Giữ .env.local riêng; ZIP không chứa node_modules hoặc thông tin bí mật.

```powershell
npm test
npm run build
npm run audit:resistance -- PATH_TO_v1.39_ZIP
```
