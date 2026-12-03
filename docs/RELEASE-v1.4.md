# T+ Lab v1.4 — Fundamental, Valuation & Hold Research

## Phạm vi và thứ tự thực hiện

Bản nguồn thực tế là T+ Lab v1.3 (React/TypeScript, Vite, Node local/Vercel), không phải bộ mã Finlens trong các ảnh. Không có sẵn Sector Board, Maker, SLong, Quant Flow hay forecast để kế thừa công thức. Bản này thêm một không gian **Fundamental & Hold**; không sửa engine, checklist, TP/SL, UI chart hoặc danh sách T+ Scanner. Backtest cũ chỉ thêm tùy chọn `holdMonths`, không đổi hành vi khi tùy chọn vắng mặt.

Các module mới dùng JavaScript (`.mjs`, `.jsx`, worker `.js`). Giữ TypeScript hiện có, không rewrite app để đổi ngôn ngữ. Không thêm database server, Python, Vnstock hoặc SDK tài chính.

| Giai đoạn | Kết quả trong v1.4 |
|---|---|
| Data Foundation | Finfo adapter, cache IndexedDB/disk local, raw evidence, validation, batch/pagination, cooldown; audit thực tế 5 mã |
| Valuation Dashboard | EPS/BVPS/PE/PB, ROE/ROA, TTM/YTD đúng nhãn, lịch sử, peers, vùng kịch bản có kiểm tra cơ sở |
| Sector Intelligence | Phân ngành provider / custom tách riêng, heatmap, breadth, rotation5/20/60, leaders F/T, matrix và snapshot rank |
| Hold Scanner | Bản nghiên cứu có checklist và trọng số giải thích được; thiếu dữ liệu giữ N/A, chưa phải mô hình xác suất được hiệu chỉnh |
| Backtest | Baseline technical Hold3/6/12/24 tháng qua engine cũ; **fundamental backtest bị khóa** vì chưa có PIT đáng tin cậy |

Không khẳng định mọi mục của prompt Finlens đã được chứng minh hiệu quả đầu tư. Score và trạng thái là giả thuyết sàng lọc có công thức; chưa có tối ưu thống kê hoặc kiểm chứng hiệu quả toàn thị trường cho bộ Hold Score.

## Chạy local / Vercel

Tắt server phiên bản cũ trước khi thay source. Giải nén thư mục mới, giữ `.env.local` nếu có:

```powershell
npm ci
npm run dev -- --port 8081
```

Mở URL terminal, vào sidebar **Fundamental & Hold**. Vercel vẫn dùng Vite / `npm run build` / output `dist`; thêm endpoint `/api/finfo`, maxDuration30s. `MARKET_API_KEY` bảo vệ cả API giá và Finfo; key nhập qua Settings chỉ giữ trong memory, không gửi upstream.

Thử với 5 mã mặc định FPT/HPG/MBB/VCB/SSI:

1. Bấm **Đồng bộ cơ bản**: tự tải phân ngành nếu chưa có, batch6 chỉ tiêu cập nhật thị giá, lấy kỳ ROE mới nhất và toàn catalog chỉ tiêu ở kỳ đó.
2. Bấm **Tải lịch sử [mã]** để tải lịch sử PE/PB/EPS/ROE riêng mã đang xem. Không quét lịch sử sâu tất cả mã mặc định.
3. Bấm **Tải OHLCV Hold** hoặc dùng dữ liệu thực đã quét ở T+; danh sách Hold không sửa danh sách T+. Đồng bộ rộng mặc định400D để đủ MA200/DD250 và tiết kiệm request, backtest từng mã có thể lấy theo lịch sử trong Settings.
4. Sector Intelligence chọn cấp phân ngành. Nhóm custom dùng JSON; mã trùng giữa các nhóm sẽ bị loại khỏi thống kê nhóm, không cộng hai lần.
5. Khi cần mở rộng, bấm **Lấy danh sách toàn thị trường**, rồi chủ động đồng bộ. Nút lấy universe không tự phát sinh hàng nghìn lượt quét. Chỉ cổ phiếu STOCK/listed HOSE/HNX/UPCOM, không gồm ETF/CW.
6. Snapshot rank phải bấm lưu; so sánh lịch sử chỉ khi cùng scope/danh sách/cấp/nhóm. Không dựng rank trước ngày bắt đầu quan sát.

Có thể dừng tác vụ; các mã hoàn tất đã lưu IndexedDB. Khi mở lại, dữ liệu tự khôi phục. Tác vụ đồng bộ tiếp sẽ dùng cache còn hạn. Request upstream đã phát đi có thể hoàn tất và được cache sau khi client dừng.

## Audit trực tiếp Finfo — 25/10/2026

Nguồn: host `https://api-finfo.vndirect.com.vn/v4/`. Script tái kiểm tra:

```powershell
npm run audit:finfo
npm run audit:finfo -- --history
```

Script mặc định ghi audit JSON vào thư mục tạm của hệ điều hành (`/tmp/finfo-capture.json` trên Linux). Có thể chỉ rõ đường dẫn trên Windows, ví dụ:

```powershell
npm run audit:finfo -- --history --out=finfo-audit.json
```

Không tự đồng bộ nền hay cron.

### Endpoint/query đã thử

- `ratios?q=code:FPT~ratioCode:PRICE_TO_EARNINGS&sort=reportDate:desc&size=3`: data[] có code, reportDate, ratioCode, itemName, value. PE/PB có lịch sử ngày.
- Batch `code:FPT,HPG,MBB,VCB,SSI` với **một ratioCode** đã trả đúng từng mã. Không trộn PE cập nhật ngày với ROE theo quý trong một trang rồi coi là đầy đủ.
- EPS/ROE/ROA có lịch sử quý. Kỳ mới nhất quan sát cho 5 mã ở audit là2026-06-30; EPS/ROE có35 bản ghi/mã trong mẫu.
- `ratios?q=code:FPT~reportDate:2026-06-30&size=500`: 240 chỉ tiêu thực, giúp lấy doanh thu/LN/biên/tăng trưởng/debt/CFO mà không đoán mã. HPG239, MBB180, VCB183, SSI200 chỉ tiêu trong cùng kỳ audit.
- Pagination có `page`, `size`. **Các trang sau có thể thiếu totalElements/totalPages**, nhưng vẫn trả currentPage. Khi thiếu tổng trang, adapter giữ null, đi tiếp đến trang ngắn hoặc giới hạn; không tự gán đã đầy đủ. Kiểm tra currentPage chống việc provider bỏ qua tham số.
- `financial_statements?q=code:FPT~reportType:QUARTER&sort=fiscalDate:desc`: có code/itemCode/modelType/reportType/numericValue/fiscalDate/createdDate/modifiedDate. Query không lọc reportType đã trả cả **ESTIMATION2026-12-31**, nên tuyệt đối không lấy dòng đầu làm BCTC mới nhất thực tế.
- `financial_models?q=modelType:1`: dictionary balance sheet NON_FINANCE, itemCode/itemVnName. Model103 có companyForm BANK. Đây là dictionary, không query `code:FPT` như BCTC (query kiểu đó đã trả rỗng).
- `company_profiles`: tên doanh nghiệp, sàn, summary kinh doanh. `industry_classification`:185 dòng, mã/cấp/codeList trong audit; phiên bản taxonomy chưa có bằng chứng tài liệu để gọi chính thức là ICB phiên bản X.
- `stocks?q=type:STOCK~status:listed`: trang đầu1000 dòng, metadata tổng1519/2 trang tại lúc audit; có HOSE/HNX/UPCOM. Client chỉ công bố universe đầy đủ khi đã lấy hết trang, số mã unique khớp tổng sau các loại bỏ hợp lệ; phát hiện thiếu/trùng trang sẽ báo lỗi.
- Raw giá đóng cửa FPT tại2026-10-23:57.0 trong stock_prices, tương ứng57.000VND; raw P/E10.749376..., PB2.697177..., BVPS_CR21.133,202...VND/cp. Đây là số audit theo thời điểm, **không hardcode vào giao diện**.

Không dùng `/ratios/latest`. Không có tài liệu quota/SLA chính thức được xác minh; không tuyên bố API miễn phí sẽ luôn ổn định hoặc truy cập được từ mọi vùng.

### Đơn vị và khác biệt cơ sở

| Nhóm | Xử lý |
|---|---|
| PE/PB/debt-equity | Multiple x; giữ raw, không nhân100 |
| EPS_TR/BVPS_CR | VND/cp; EPS TTM khác EPS của một quý |
| ROAE_TR_AVG5Q/ROAA_TR_AVG5Q/growth/margin/yield | Fraction, nhân100 **khi hiển thị**; ROE0.24≈24% |
| MARKETCAP/revenue/profit/equity/CFO ratios | Raw tiền VND, display có nhãn tỷ/nghìn tỷ |
| OUTSTANDING_SHARES | Số cp, có cadence fiscal/quý trong mẫu; không yêu cầu cập nhật hằng ngày |
| CFO_YD/CFO_TO_SALES_YD | Lũy kế từ đầu năm, không giả làm TTM |
| financial_statements.numericValue generic | Giữ raw; chưa chuẩn hóa toàn bộ đơn vị/phạm vi theo từng model để đưa vào score |

Các đối chiếu audit đã kiểm thử: EPS_TR = NET_PROFIT_TR / OUTSTANDING_SHARES **cùng kỳ**; marketcap hiện tại = raw closeVND × shares hiện tại; dividend yield = DIVIDEND_PAID_TR / marketcap trong mẫu FPT. Điều đó kiểm tra quy mô đơn vị, không chứng minh tất cả chỉ tiêu của mọi doanh nghiệp không có lỗi.

**Cơ sở EPS quan trọng:** FPT có EPS_TR5869.8447... tại kỳ2026-06-30, trong khi giá57.000/P/E provider không khớp EPS này. Có thể liên quan điều chỉnh vốn/cổ phiếu hoặc phương pháp provider, chưa xác minh nguyên nhân. App không tự “sửa” EPS hay đoán hệ số chia tách. Khi giá/EPS hoặc giá/BVPS lệch multiple provider>3%, thiếu mẫu số dương hoặc giá/multiple khác ngày, phép tự tính và vùng giá tương ứng bị khóa. PB và PE được kiểm tra độc lập.

Dividend yield là số provider, không bảo đảm cổ tức tương lai hoặc khẳng định mọi khoản trả là tiền mặt theo cùng chính sách. Nợ vay tuyệt đối, FCF và các phép cộng BCTC đa model chưa được chuẩn hóa đầy đủ; hiện có debt/equity raw và bảng BCTC để đối chiếu. Không suy ra số nợ rồi trình bày như dữ kiện đã kiểm toán.

## Cache, đồng bộ và API budget

- Hai request Finfo đồng thời / process; giãn khởi tạo ít nhất400ms, kể cả retry. Timeout10s, tối đa một retry cho lỗi mạng/5xx với backoff. 401/403 dừng, 429 tôn trọng Retry-After và cooldown. Không đổi fingerprint, proxy, tài khoản hoặc xoay IP.
- Daily valuation/quote6h; fiscal ratios/catalog24h; universe/profile/models/industry7d; lỗi nguồn tạm lưu60s. Không tự bịa record cho mã thiếu.
- Browser IndexedDB lưu raw resources, snapshot công ty, lịch sử, phân ngành và rank; OHLCV Hold cache6h riêng. Finfo raw server local lưu `.cache/finfo` với atomic writes và hash URL. Không đóng gói cache/API key trong zip.
- Vercel dùng memory instance và IndexedDB của người dùng, không giả định disk/cache chia sẻ giữa instances. Quota/cache nhiều instances vẫn là giới hạn triển khai thực tế.
- Fundamental không được gọi lại theo mỗi tick. Khi người dùng đồng bộ và TTL fiscal đã hết, app dò ROE/EPS kỳ mới, tải catalog kỳ đó. Không có cơ chế push bảo đảm phát hiện ngay lúc BCTC công bố.
- Không cache “lịch sử đã đầy đủ” bằng số mẫu giả. Lịch sử PE/PB tối đa4×500 điểm/chỉ tiêu/mã; EPS/ROE tối đa500 điểm. Dữ liệu ngoài cap không được mô tả là đã tải.

## Công thức định giá

1. Multiple không dương loại khỏi phân phối định giá và ghi rõ số mẫu loại. Không định nghĩa PE âm là rẻ.
2. Phân phối3/5 năm tính từ ngày multiple hiện tại, loại ngày hiện tại khỏi reference. Cần≥150 mẫu dương/năm, ≥12×năm−1 tháng, điểm đầu cách đầu cửa sổ không quá45 ngày và ít nhất80% mẫu trong cửa sổ có multiple dương. Thiếu bất kỳ điều kiện nào thì median/percentile/z/range là N/A.
3. Median tính từ từng ngày thật, không thay bằng AVG3Y/AVG5Y provider; percentile midrank, Z=(current−mean)/sampleSD (n−1). SD0 cho Z=N/A. Ngày trùng có value xung đột bị loại, không tùy tiện chọn một giá trị.
4. Peers: cùng nhóm đang chọn và cùng loại hình, loại chính mã đó, ≥3 multiple dương còn mới. Đây là median multiples của mẫu đã tải, **không phải** PE ngành = tổng vốn hóa/tổng LN và không mặc định đại diện toàn ngành.
5. Kịch bản = EPS/BVPS cùng cơ sở × P25/median/P75 multiple lịch sử đủ phủ (ưu tiên5 năm, rồi3). Đây là dải giả định giữ multiple lịch sử, không phải DCF, khoảng tin cậy hay mục tiêu giá chắc chắn. Chất lượng, chu kỳ, thay đổi tăng trưởng và chi phí vốn có thể làm multiple cũ không phù hợp.

Mẫu FPT audit có1223 PE và1241 PB dương trong cửa sổ5 năm tham chiếu đến22/10/2026; có thể kiểm tra bằng fixture thực. Không hardcode median hoặc percentile đó; luôn tính lại từ data.

## Scoring và trạng thái Hold

Toàn bộ điểm là checklist do tác giả đề xuất, **không được huấn luyện thành xác suất**. Mỗi yếu tố có true/false/N/A và trọng số; phần thiếu không cộng điểm, không tự chia lại denominator để đạt100. Hiển thị độ phủ riêng.

Fundamental /100:

- ROE≥15%:20; ROA≥5% (doanh nghiệp thường) hoặc≥1% (financial):10.
- EPS TTM dương:10; EPS TTM YoY>0:15; LN TTM YoY>0:10; DT TTM YoY>0:10.
- PE percentile lịch sử<50 hoặc (khi thiếu history) PB dưới median peers:15. Đây là một yếu tố, không đồng nghĩa cổ phiếu rẻ.
- Doanh nghiệp thường: debt/equity0–1:5; CFO/sales YTD>0:5.
- Financial: thay hai mục trên bằng slot10 điểm rủi ro nghiệp vụ **chưa có dữ liệu**, luôn N/A. Chưa xác minh NPL/CAR, CTCK/bảo hiểm chưa đủ asset-quality/underwriting/capital data, nên điểm chỉ sơ bộ; không gắn nhãn Quality Compounder nhờ áp công thức công nghiệp.
- Cần≥70% coverage và biết loại hình để có điểm. Loại hình ban đầu suy từ ngành/tên; khi tải BCTC và dictionary thống nhất companyForm, lưu loại hình theo model thực. Chưa xem đây là phân loại nghiệp vụ đầy đủ.

Technical /100: giá>MA50(15), >MA100(15), >MA200(20), MA50>MA200(15), RS60 vượt VNINDEX(15), return20>0(10), DD250 tốt hơn−20%(5), áp lực giá-volume20>0(5). Cần≥80% coverage; dữ liệu cũ>10 ngày không được chấm. RS so cùng ngày thực tế, không align hai chuỗi bằng vị trí mảng.

Sector /100: percentile rank return60 trong các nhóm đủ mẫu(40), breadthMA50(25), normalized price-volume proxy(20), nghịch median PE percentile lịch sử các thành viên (15, cần≥3 mã có history). Cần≥70% coverage, ≥3 mã có giá cùng phiên trong nhóm, phủ≥70% mẫu nhóm và ≥2 nhóm hợp lệ để có sector score.

Tổng = weighted average F/T/S (mặc định45/35/20). Thiếu nhóm có trọng số>0 thì tổng N/A. Cho phép đặt một nhóm bằng0 để nghiên cứu độc lập. Sort tổng trước, technical sau; N/A không giả là score cao.

Trạng thái là **ứng viên**:

- Undervalued & Accumulating: PE percentile≤30, PE<median peers, F≥65, ROE>0, không provisional/cảnh báo, T≥60, flow proxy>0.
- Quality Compounder: F≥80, ROE≥15%, non-provisional, không cảnh báo; cần≥12 record quý EPS/ROE trong3 năm (EPS đều dương, ≥75% ROE đạt15%), debt/equity≤1 và CFO/salesYTD>0. Không có lịch sử chất lượng thì không cấp nhãn này. Đây là shortlist cần nghiên cứu sâu, chưa chứng minh moat/tái đầu tư dài hạn.
- Growth Leader: EPS YoY≥15%, RS60>0, T≥70.
- Sector Leader: nhóm#1 đủ điều kiện score, RS60>0, T≥70.
- Fairly Valued: có percentile lịch sử30–70; không dùng nhãn này cho mã thiếu định giá.
- Overvalued / High Risk: PE percentile≥85 hoặc EPS không dương; hai trường hợp khác bản chất nên phải xem lý do chi tiết.
- Insufficient Data / Valuation Unconfirmed: dữ liệu hoặc bằng chứng chưa đủ; không ép vào trạng thái đẹp.

UI có lọc trạng thái/nhóm/sàn/PE/PB/ROE/min score/trênMA200 và breakdown từng yếu tố, điểm mạnh/yếu/cảnh báo/điều kiện đổi đánh giá. Danh sách rộng quét theo batch có checkpoint; không coi mẫu5 mã mặc định là toàn thị trường.

## Sector Board và 7 ảnh tham khảo

- Ảnh5/8: học bố cục sector table, sparkline/heatmap và rank; dùng returns/breadth/volume proxy có công thức, không sao chép Maker/SLong không có source.
- Ảnh6: học nhóm trạng thái và overview counts; không sao chép xác suất hoặc forecast chưa kiểm chứng.
- Ảnh7: học scatter với hover/nhãn chọn lọc để giảm chồng chữ. Trục X=PE/median peers cùng nhóm; Y=RS60 với VNINDEX. Thiếu peers hoặc benchmark thì không vẽ điểm giả. Đây **không phải** RRG chuẩn RS-Ratio/RS-Momentum.
- Ảnh9: học tách sector detail/leader/rank trail. Rank trail chỉ bắt đầu từ snapshot thật, cùng scope. Không dựng lịch sử từ một ảnh.
- Ảnh10 và ảnh cuối: học đưa thông tin chính lên đầu và chart riêng từng chủ đề. Giữ các chart valuation/giá/NAV/DD có nguồn; bỏ toàn bộ ô forecast/xác suất giả.

Breadth20/50/200 có denominator đủ nến riêng. Returns5/20/60 bình quân đều, không market-cap weighted. Giá-volume proxy=(GTGD phiên tăng−GTGD phiên giảm)/(tổng hai nhóm trong20 phiên), không gọi là dòng tiền tổ chức/tạo lập. Định giá heatmap dùng median dương≥3 mẫu, ROE≥3 mẫu; không so trực tiếp multiple ngân hàng và phần mềm rồi kết luận một ngành rẻ hơn.

Chỉ chọn một cấp phân ngành VNDirect tại một thời điểm. Không tự nhận đây là ICB cập nhật2026 vì provider chưa cung cấp version/tài liệu mapping được xác minh. Custom groups có namespace riêng; mã chồng nhóm bị loại. Lịch sử rank lưu ngày quan sát thật, so sánh chỉ cùng scope và membership đầu vào.

## Hold Backtest

Chỉ một mã, horizon3/6/12/24 **tháng lịch**, cuối tháng được clamp đúng lịch VN; nếu kỳ hạn rơi ngày nghỉ thì phiên ngày tiếp theo. Mua khi close>MA50>MA100>MA200, RS60 vượt VNINDEX; vào open ngày kế tiếp. Không yêu cầu setup T+ hay fundamental hiện tại. Thoát theo SL/trailing hoặc tới kỳ hạn, sau đó có thể vào lại khi có tín hiệu mới.

Tái sử dụng simulator v1.3: phí/thuế/slippage, vốn và lô100, giới hạn volume entry, stop-first, gap, stock/cash settlement, không ép đóng cuối cửa sổ. Hold không tự chuyển dữ liệu tuần/tháng chưa đóng thành tín hiệu lịch sử. Có NAV, benchmark VNINDEX cùng ngày, DD, CAGR, Sharpe, win rate, turnover, phí, lệnh và xuất JSON kèm OHLCV snapshot để tái kiểm tra. Benchmark thiếu ngày giữ N/A, không forward-fill để làm đẹp.

VNINDEX là tham chiếu chỉ số toàn vốn, không phải ETF được khớp thực tế; strategy dùng risk sizing/exposure khác nên chênh return không mặc nhiên là alpha đã chuẩn hóa rủi ro. Turnover = (tổng notional mua+bán của lệnh đóng + mua của vị thế còn mở)/(2×vốn đầu), không annualize.

**Fundamental backtest chưa được chạy/công bố.** reportDate/fiscalDate không phải ngày công bố; createdDate/modifiedDate có thể là ngày hệ thống hoặc sửa dữ liệu. Chưa có bản tin công bố thực tế và các phiên bản BCTC PIT, nên không dùng EPS/PE mới gán vào các phiên cũ. Adapter hard-block mọi mode khác TECHNICAL trong module Hold này. Survivorship/delisted universe, total-return cổ tức và PIT ngành cũng chưa có.

## Kiểm chứng và giới hạn hiện tại

- Có fixture Finfo thực25/10/2026, được giữ nguyên giá trị nhận được, dùng cho test; không auto nạp fixture như dữ liệu live trong UI.
- Đã thử browser: sync5 mã, xem FPT, lịch sử PE/PB, cảnh báo lệch EPS và PB scenarios. Browser preview/CLI OHLCV800 qua module giá cũ bị upstream timeout ở môi trường này; **chưa xác nhận Hold backtest live end-to-end từ UI**. Không thay nguồn giá bằng dữ liệu bịa.
- Test gồm regression T+, BCTC estimation/future rejection, filter mismatch, sparse pagination metadata, history coverage/duplicate/conflict, unit arithmetic, peer sample floors, sector overlap/period ranks/coverage, missing-score handling, calendar-month execution, PIT hard block, auth/cooldown và cache dedup.
- Chưa load fundamental toàn bộ1519 mã trong môi trường kiểm thử, chưa đo quota/SLA công khai, chưa benchmark tốc độ full-market. Đây là capability có queue/cache/cancel, không phải lời hứa thời gian quét cố định.
- Các chỉ tiêu cơ bản chuyên sâu theo loại hình, absolute debt/FCF, bảo hiểm và publication provenance còn cần hoàn thiện mapping/tài liệu. Không dùng score hiện tại để thay nghiên cứu BCTC và rủi ro riêng doanh nghiệp.

Validation cuối: `npm run build` thành công và `npm test` đạt76/76. Đã kiểm tra khôi phục IndexedDB sau refresh. Kiểm thử cache đảm bảo backtest yêu cầu lịch sử sâu không âm thầm dùng cache400D của lượt scan.
