# T+ Lab1.31.0 — TARGETS-2 và nền nhích lên RB-1

```powershell
npm ci
npm run dev -- --port 8081
```

Giữ React/TypeScript/Vite/Node, long-only, dark theme và cache hiện tại. Bản gốc đối chiếu là ZIP1.30.0 đã xác nhận package.json/SHA256; không suy trạng thái dự án từ ảnh.

## TP1/TP2 thay đổi thế nào

Lỗi thiết kế trước: nhiều MA50/MA200, DG hoặc đường khung lớn được xem là major chỉ vì tên/khung. Khi sát vùng entry, chúng kéo TP1 quá gần; cluster còn ghép nhãn swing đã vượt vào nguồn TP, khiến mục tiêu có vẻ có cấu trúc hơn thực tế.

TARGETS-2 không làm mọi TP xa hơn. Phân loại trước, rồi chọn mục tiêu:

1. **Mốc động gần vùng vào:** MA/DG/Tenkan/Kijun/Kumo/VP nằm cách mép trên entry không quá `max(minProfitPct% × entryHigh, ATR14)` được giữ làm checkpoint thay vì tự là TP1/TP2. Mặc định minProfitPct3%. Khoảng này xét biên tối thiểu có ý nghĩa so biến động, không tối ưu theo minRR.
2. **Có phản ứng cung thật:** một rejection có volume trong5 nến gần nhất hoặc ít nhất2 rejection cách nhau≥3 nến trong40 nến khiến mốc đó là barrier. Rejection: high chạm vùng gần mức giá, đóng đỏ dưới mức ít nhất0.3%, volume≥1.2×20 trước. Đây là phản ứng tại vùng giá hiện tại, không giả là đã có lịch sử đường MA hiện tại. Barrier gần không dùng làm TP nhỏ nhưng vẫn chặn mở lệnh; cần vượt/xác nhận theo setup. Không dùng TP xa để bỏ qua cản đã có cung.
3. **Swing/range có cấu trúc:** swing high còn hiệu lực và có nhịp giảm thực sau pivot ít nhất1.5ATR; range có swing test được engine xác nhận. Không hạ cấp một cản cấu trúc thật chỉ vì nó làm R:R thấp. Nếu gần thì vẫn có thể LOW_REWARD/LOW_RR.
4. **Mốc động xa:** các đường vốn được đánh giá major và nằm ngoài vùng nhiễu vẫn có thể làm mục tiêu kỹ thuật, không được gọi là chắc chắn có cung hoặc chắc chắn giá sẽ tới. Các MA nhanh vốn là minor không tự được nâng thành TP vì nằm xa.
5. **TP1:** lấy vùng mục tiêu đủ điều kiện đầu tiên, dùng mép gần để tính lợi nhuận. Nhãn nguồn TP chỉ gồm thành phần major; mốc nhỏ/swing đã nghỉ nằm ở phần checkpoint riêng, không mượn nhãn làm bằng chứng mục tiêu.
6. **TP2:** vùng mục tiêu tiếp theo đủ tách biệt bởi `max(2% entryHigh, 1ATR)`. Cản quan trọng ở giữa vẫn xuất hiện và làm mục tiêu có điều kiện. Không tăng TP dựa trên R:R mong muốn.
7. **Measured move:** chỉ từ chiều cao một nền/điểm breakout đã định nghĩa. Có thể dùng khi chưa có mục tiêu xác nhận, hoặc làm TP2 nếu cao hơn TP1 đủ khoảng cách. Luôn ghi DỰ PHÓNG, không gọi là kháng cự đã quan sát hay forecast chắc chắn. Không tạo TP2 nếu không có căn cứ.

Giữ nguyên phí/thuế/slippage, minRR/minProfit và cách chọn cản cấu trúc thật. R:R dùng TP1, không lấy TP2 xa để làm đẹp tỷ lệ mua mới. Sửa target không bảo đảm tăng win rate: TP xa có thể giảm tỷ lệ chạm hoặc tăng thời gian giữ.

## SL được rà lại thế nào

Không tự kéo toàn bộ SL lên để đạt R:R. Giữ mốc làm luận điểm sai của từng chiến thuật cũ; sizing giảm khi stop rộng. Chi tiết hiển thị khoảng cách từ entryHigh xuống SL theo % và ATR; trên3ATR có ghi chú xem lại thời điểm/khung và khối lượng, không phải stop mới tự động.

RB-1 mới có stop riêng dưới đáy5 nến giữ giá tại lúc chuẩn bị, trừ `max(0.25ATR,0.3% giá)`. Stop đó được đóng băng khi kích hoạt. Nó có thể gần hơn đáy toàn bộ nền vì luận điểm là nhịp giá nhích lên đang được giữ, không là lệnh bắt đáy toàn cấu trúc. Khi điểm giữ bị thủng thì chờ setup mới, không mở rộng SL.

## Bộ lọc mới: Nền nhích lên · MA9 + volume co

Trong Bộ lọc tự động → Breakout/co biến động, hoặc Strategy Lab, chọn **Nền nhích lên · MA9 + volume co**. Chi tiết mã và bộ lọc độc lập cũng có trạng thái chuẩn bị/kích hoạt D/W.

Quy tắc RB-1 cố định trước audit:

| Thành phần | Định nghĩa |
|---|---|
| Lịch sử | Ít nhất60 nến khung chọn; Scanner/entry còn phải qua minHistory250D, thanh khoản, giá và benchmark hiện có. |
| Nền | Xét30, rồi20, rồi12 nến, chọn nền dài nhất hợp lệ. Biên close≤8%, high/low≤12%; close còn dưới high nền và cách high không quá3%. Không chọn cửa sổ theo lợi nhuận tương lai. |
| Giá nhích lên | Close tăng0.3–3.5% trong5 nến; đáy của3 nến gần nhất cao hơn đáy3 nến liền trước. |
| MA9 | MA9 tăng0.1–2.5% trong5 nến; ít nhất4/5 bước không giảm. Close trên MA9 và không xa quá2.5%. |
| MA20 | Không giảm quá0.5% trong5 nến. Cho phép bối cảnh đang ổn định, không bắt buộc MA50 đã tăng; nếu chưa xác nhận thì Scanner chỉ xét countertrend có opt-in. |
| Volume | Mean5 nến ≤90% mean20 nến liền trước5 nến đó;25 nến volume>0. Không kết luận tổ chức gom. |
| Chuẩn bị | Chỉ là watchlist. Ghi high nền, low nền và stop5 nến gốc. Không tạo projected TP ở giai đoạn này. |
| Trigger | Trong1–10 nến sau chuẩn bị, lần đầu close vượt high nền gốc, nến xanh/tăng so close trước, RVOL≥1.3 so20 trước, close≥65% biên; giá vượt nền không quá3%; chưa low nào vi phạm stop gốc. |
| Mục tiêu dự phóng | Sau trigger: `high nền + (high nền−low nền)`. Lớp ticket Scanner vẫn xét cản thực, giá hiện tại, R:R, stop và vốn trước khi cấp quyền. |
| Thoát Lab | Stop SIGNAL gốc, hoặc2 nến đóng dưới MA20, hoặc maxHold. Entry open D kế tiếp, phí/thuế/slippage/lot/settlement hiện có. Nếu người dùng chọn FIXED stop/TP% thì phép thử đó đổi theo lựa chọn được ghi. |

W dùng cùng số nến tuần và chỉ phát khi tuần đã khả dụng, thực thi trên D. Không suy rằng D/W có hiệu quả giống nhau. Đây không phải bộ lọc xác suất “sắp nổ”; nền có thể thất bại hoặc không bao giờ kích hoạt.

Strategy Lab và portfolio dùng cùng membership/trigger/SL. **Lab chưa mô phỏng toàn bộ TP1/TP2 và lớp chọn ticket của Scanner**; không dùng kết quả MA20/maxHold để tuyên bố TARGETS-2 tăng lợi nhuận. Các thí nghiệm mục tiêu cần giữ cùng entry/SL/thời kỳ và kiểm tra giá chưa dùng để chọn luật trong bước tiếp theo.

## Nghiên cứu tham khảo

- [Fidelity — Support and Resistance](https://www.fidelity.com/bin-public/060_www_fidelity_com/documents/SupportandResistance.pdf): các phản ứng giá và sự đổi vai trò hỗ trợ/kháng cự cung cấp bối cảnh; không coi mọi đường động là cùng độ mạnh.
- [Fidelity — ATR](https://www.fidelity.com/learning-center/trading-investing/technical-analysis/technical-indicator-guide/atr): ATR đo biến động, có xét gap, có thể dùng khi xem stop/trigger. Không lấy một hệ số ATR nước ngoài làm quy luật tối ưu cho VN.
- [StockCharts — Ascending Triangle](https://chartschool.stockcharts.com/table-of-contents/chart-analysis/chart-patterns/ascending-triangle): phân biệt nền đang hình thành, breakout có xác nhận và mục tiêu đo từ chiều cao sau breakout. RB-1 **không tự gắn nhãn ascending triangle** vì chưa bắt buộc các swing tạo đường kháng cự ngang và đáy nâng theo định nghĩa mẫu đó.

Ngưỡng số là giả thuyết dự án, không được chứng minh tối ưu bằng các tài liệu trên. Xem kết quả âm/số mẫu nhỏ trong validation trước khi dùng.

## File và phiên bản

- `src/trade-structure.ts`, `src/execution.ts`: phân loại checkpoint/barrier/objective, phản ứng cung, mục tiêu range/swing, projected TP2 và gate cản gần.
- `src/research.ts`: góc nhìn độc lập dùng cùng target policy thay vì danh sách đường giá trần thô.
- `src/model.ts`, `src/Guidance.tsx`, `src/Chart.tsx`, `src/ResearchPanel.tsx`: loại mốc, lý do, SL %/ATR, nhãn dự phóng và thẻ RB-1.
- `src/strategy-lab/rising-base.ts`, `rules.ts`, `backtest.ts`, `src/smart-filters.ts`: engine RB-1 dùng chung, preset thứ23, SMART-2.2.
- `src/desk/engine.ts`, `Desk.tsx`: DESK-4 vì target/thứ hạng có thể đổi; vẫn đọc backup DESK-1/2/3, không xem đổi engine là biến động thị trường.
- `src/workspace/session-brief.ts`: shortlist ghi rõ điều kiện vượt barrier nếu có.
- `tests/targets-rising.test.ts`, `scripts/audit-targets.ts`: kiểm tra và đối chiếu baseline1.30; script cần Python3 và đường dẫn ZIP1.30 làm đối số nếu không có đường mặc định.

Không đổi ngôn ngữ/framework, không thêm dependency, không bỏ các tính năng workspace1.30. GVR và VNINDEX có hai response nguồn mới để đối chiếu; các audit còn lại dùng fixture đã lưu, không tải lại352 mã.
