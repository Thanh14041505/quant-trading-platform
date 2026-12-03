# v1.5.0 — Hold theo tuần / tháng, fundamental sáu chỉ số

Phạm vi theo yêu cầu mới: P/E, P/B, EPS TTM, BVPS, ROE, ROA và phân ngành. Bỏ phụ thuộc nợ, CFO, tăng trưởng doanh thu/lợi nhuận, BCTC/models khỏi đồng bộ và scoring Hold. Không gian T+ và các quy tắc T+ không đổi. Những mô tả scoring v1.4 được thay bằng tài liệu này.

## Dùng ngay

```powershell
npm ci
npm run dev -- --port 8081
```

1. Vào Fundamental & Hold, giữ/chỉnh danh sách riêng, bấm Đồng bộ cơ bản.
2. Chọn lịch sử Hold 2.000 hoặc 3.000 phiên rồi Tải OHLCV Hold. Mặc định 2.000; các mã niêm yết ngắn chỉ có số nến thật nguồn trả về. Bộ tính tháng cần nhiều năm dữ liệu.
3. Xem chi tiết mã: kế hoạch theo dõi nằm trước phần valuation, chọn W/M và overlay MA/Ichimoku/SMC/Wyckoff. Các đường ngang là mốc hiện tại, không phải đường chỉ báo lịch sử. Khung kỹ thuật dùng giá điều chỉnh; định giá dùng raw close với mẫu số cùng cơ sở.
4. Hold Scanner có filter W, M, nền tích lũy và từng chiến thuật kích hoạt mua W/M độc lập. Không đòi mọi chiến thuật đồng thuận. Nút vào danh sách/chi tiết không đặt lệnh.
5. Sector heatmap chọn return20D, kỹ thuật W, kỹ thuật M, hoặc tỷ lệ nền tích lũy W.
6. Hold Backtest chọn một mã, khung W/M, chiến thuật, kỳ giữ tối đa 3/6/12/24 tháng. Bán sớm nếu có tín hiệu thoát hoặc SL/trailing; không bắt buộc giữ đủ tháng.

## Fundamental tối giản, không tự nhận thẩm định doanh nghiệp

Đồng bộ batch riêng sáu ratioCode qua Finfo; thêm profile/quote, không gọi statements/models hoặc catalog mọi chỉ tiêu theo quý. API BCTC cũ vẫn tồn tại để tương thích, không còn xuất hiện trong luồng/giao diện Hold. Snapshot cũ vẫn đọc được, chỉ sáu chỉ số được chấm.

Điểm cơ bản /100: EPS dương10, BVPS dương10, ROE≥15%25, ROA≥1% với tài chính hoặc≥5% doanh nghiệp thường15, P/E≤median tham chiếu20, P/B≤median tham chiếu20. Từng multiple ưu tiên percentile lịch sử đủ phủ (≤50), nếu thiếu mới dùng median≥3 peers cùng nhóm/loại hình. P/E/P/B không dương không đạt; thiếu tham chiếu giữ N/A. ROA là ngưỡng heuristic phân nhóm rộng, không phải chuẩn đánh giá mọi ngành.

Phải phủ≥60 điểm mới có F score; phần thiếu không được cộng điểm hay chia lại để tạo100. Có đủ EPS/BVPS/ROE/ROA nhưng chưa tải lịch sử hoặc chưa đủ peers thì tối đa60 điểm. Không còn slot nợ/CFO, không khóa điểm tài chính chỉ vì thiếu NPL/CAR. Điều đó không xác nhận rủi ro tài chính thấp: người dùng tự nghiên cứu phần này.

Median3/5 năm, percentile, Z-score, độ phủ mẫu, kiểm tra giá/EPS/BVPS và dải kịch bản vẫn giữ nguyên điều kiện nghiêm ngặt v1.4. Không nhân đôi cơ sở adjusted giá / raw EPS. Giá hợp lý tiếp tục N/A khi cơ sở không khớp.

## Kỹ thuật Hold W/M

`src/hold/technical.mjs` tái dùng prepareFrame/ruleAt, bandRead, wyckoffAt và significantZigZag từ engine hiện có; không sửa chúng hoặc engine T+.

Mỗi khung có sáu nhóm điểm /100:

| Góc nhìn | Điều kiện có điểm | Trọng số |
|---|---|---:|
| MA | Close>MA20 và MA9≥MA20 |20|
| Ichimoku9/17/26, displacement26 | Close≥Kijun và≥Kumo trên |20|
| SMC | Major ZigZag8% xác nhận HH/HL |20|
| BB | Nén + nền MA9, hoặc breakout theo rule BB |15|
| Phân kỳ RSI/MACD/MFI/CMF | Có phân kỳ dương xác nhận trong10 nến và không có âm mới hơn |15|
| Wyckoff | Accumulation candidate hoặc Markup theo OHLCV heuristic |10|

Cần phủ≥60% ở mỗi khung để công bố điểm khung. T=65%W+35%M; phải có cả hai. Đây là điểm chọn bối cảnh, khác tín hiệu mua/thoát cụ thể. Không có phân kỳ dương không đồng nghĩa xu hướng xấu, chỉ không nhận15 điểm của góc nhìn đó.

Có MA9/20/50/200 và DG65/129 riêng W/M; thiếu129 tháng thì DG129M N/A, không rút chu kỳ. SMC dùng major swing xác nhận, thêm vùng Fib OTE61.8–78.6% của nhịp tăng đã xác nhận khi đúng thứ tự low→high. Đây là lens SMC8% độc lập chia sẻ quy tắc research; không tuyên bố sao chép toàn bộ OB/FVG/đa khung Quorum. Chart T+ gốc giữ nguyên đầy đủ mô hình cũ.

Từng khung có10 chiến thuật độc lập: MA, Ichimoku, SMC, BB, RSI, MACD, MFI, CMF, Wyckoff, Confluence. Trạng thái mua/thoát/chờ/thiếu dữ liệu và nguyên tắc đều hiển thị. Phân kỳ pivot3 nến trái/phải chỉ xuất hiện sau ngày xác nhận. Wyckoff chưa xác nhận pha A–E hoặc dòng tiền tổ chức.

Kế hoạch theo dõi: hỗ trợ W/M trong2% để tìm pullback±1.5%, ưu tiên M; không mua thủng quá2%. Cản phía trên giá hiện tại làm mốc chờ đóng breakout/retest. Vùng vô hiệu pullback là hỗ trợ−2%; sau breakout phải lập vùng vô hiệu mới. Gợi ý chia1/3+1/3+1/3 là tỷ lệ trong tỷ trọng dự kiến, chưa tính số lô/vốn thực tế. Đây chưa phải ticket định lượng đầy đủ Entry/TP1/TP2/R:R có sizing. Người dùng xem các cản phía trên giá mua thực tế; không đặt TP dưới entry hoặc tự bịa mục tiêu.

## Đóng nến và backtest

W/M chỉ dùng kỳ đã đóng. Phiên thứ Sáu hoặc ngày làm việc cuối tháng xác nhận theo lịch; nếu thiếu phiên vì nghỉ lễ, chỉ xác nhận khi có close đầu kỳ kế tiếp. Không dùng việc nhìn thấy phiên tương lai vắng mặt để phát tín hiệu sớm. Nến ngày hiện tại chỉ đưa vào W/M từ16:00 giờ VN, tải lại sau thời điểm này. Mốc16:00 là cutoff bảo thủ, không phải lịch sàn đầy đủ hoặc bảo đảm provider đã final.

Backtest worker dùng cùng ruleAt trên W/M đóng, lệnh long khớp open D kế tiếp sau khi có tín hiệu; chạy10 chiến thuật độc lập, không dùng fundamental hiện tại trong lịch sử. Giữ simulator cũ: phí, thuế, slippage, sizing, lô100, volume participation, T+ settlement, NAV/DD/CAGR/Sharpe/win rate/turnover. Không tối ưu tham số để tăng win rate. Không backtest điểm F/T/S tổng hợp hoặc portfolio, không đưa ra xếp hạng chiến thuật hiệu quả nhất.

Benchmark vẫn đối chiếu theo ngày thực; thiếu lịch sử hoặc ngày giao dịch chung giữ N/A, không forward-fill. Giá điều chỉnh/cổ tức/survivorship vẫn có các giới hạn v1.4.

## Sector và xếp hạng

Giữ rotation D5/20/60, breadth và valuation cũ để tham khảo. Thêm mean technical W/M, breadth trên MA20 W/M và đếm accumulation candidate. Mỗi khung cần≥3 thành viên đủ dữ liệu và≥70% danh sách nhóm. S score =65%mean W+35%mean M, chỉ kỹ thuật, không phụ thuộc lịch sử valuation. Heatmap return có thể âm trong khi kỹ thuật W/M thuận hoặc đang nén nền. Không suy ra chắc chắn sắp tăng.

Tổng mặc định F35/T65/S0. Có thể thêm trọng số ngành khi đủ mẫu; thiếu nhóm có trọng số dương thì tổng N/A. Trạng thái mới Quality & Trend Candidate và Accumulation Watch thay nhãn Compounder/Growth Leader không đủ bằng chứng. Status là giả thuyết, không phải xác suất hoặc lệnh mua.

## Kiểm chứng bản1.5

-91/91 test qua, npm run build qua. Có test sáu ratio request, không gọi BCTC/catalog; độc lập nợ/CFO; W/M thiếu lịch sử; ngày nghỉ; tính bất biến theo prefix cho10 chiến thuật×2 khung; next-open long execution; sector âm D nhưng dương W/M; kế hoạch không đuổi hỗ trợ xa.
-Đã chạy audit computation cho FPT trên3.000 nến giá provider được thu25/10/2026, VNINDEX2.286 nến,10 chiến thuật×2 khung, horizon6 tháng. Không phải dữ liệu giả hoặc kết luận hiệu quả đầu tư. Benchmark N/A vì tập VNINDEX không phủ đủ toàn cửa sổ FPT.
-Chưa xác nhận browser end-to-end; cloud browser không mở được server local. Build/test/CLI audit không thay thế QA tương tác đầy đủ.

Tái lập audit trên dữ liệu thật:

```powershell
npm run audit:prices -- --bars=3000 --out=prices-audit.json
npm run audit:hold -- --input=prices-audit.json --out=hold-wm-audit.json
```

Audit Hold chạy computation trên snapshot, không gọi fundamental. Chưa đồng bộ/benchmark hiệu năng toàn thị trường; bộ score chưa được hiệu chỉnh thống kê và chưa chứng minh lợi nhuận ngoài mẫu. Các module Maker/SLong/forecast/lịch sử score và phân tích BCTC chuyên sâu đã nằm ngoài phạm vi theo yêu cầu mới.
