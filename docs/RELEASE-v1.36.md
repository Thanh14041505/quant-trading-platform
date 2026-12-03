# T+ Lab 1.36.0 — Sức mạnh kỹ thuật STRENGTH-1

Ngày: 27/10/2026 (Việt Nam). Nền xác minh: ZIP1.35.0, SHA256 `7e4ca006c30c70df820c52ef86d137368bde8adfaf375d855d0129c8097d8b7f`. Không suy luận trạng thái MWG/BSR/NLG/TCH hiện tại từ ảnh. Ảnh chỉ chứng minh vấn đề diễn giải/UI; audit dùng snapshot giá thật cũ có nguồn và fetchedAt, không phải báo giá27/10.

## Nguyên nhân

`execution.ts` trước đây tính Playbook.score = round(tổng trọng số điều kiện đạt / tổng trọng số ×100). `model.ts` lấy điểm playbook dẫn dắt thành Analysis.score và bảng gọi Evidence. Vì checklist ngắn/khác nhau giữa playbook, nhiều mã100 nhưng có thể chưa mạnh hơn VNINDEX hoặc không mua được do giá, R:R, regime. Checklist hoàn thành không đo chất lượng cổ phiếu tổng quát.

## Kiến trúc và các file sửa

- `src/strength.ts`: score thuần, causal, fixed weights, exact-date benchmark, khấu trừ/trần, metric và lời giải thích; không dùng API, dữ liệu ngành hoặc tỷ trọng tổ chức tưởng tượng.
- `src/model.ts`: dùng lại Features cùng OHLCV; lưu `strength`, Analysis.score dùng thang mới. Không sửa `decide`, `buildPlaybooks`, `selectPlaybook`, SL/TP/trigger. `execution.ts` không đổi.
- `src/StrengthPanel.tsx`, `src/strength.css`: diễn giải5 nhóm, từng số đo/công thức/đóng góp, RS so chỉ số, nguồn/thời gian, lý do chưa mua, thiếu dữ liệu, rank cùng phiên trong mẫu scan. CSS responsive, không thêm cột phân tích dài.
- `src/App.tsx`, `src/scanner-sort.ts`: cột Sức mạnh/100; màu/nhãn; sort cao trước, tie GTGD rồi mã; lọc≥70/≥85/<40. N/A khác0. CSV đổi tên cột thành Strength_score và thêm version/session/coverage/JSON breakdown/checklist cũ.
- `src/focus.ts`, `FocusPanel.tsx`: giữ gate/điểm phù hợp cơ hội cũ riêng; sau trạng thái thực thi, ưu tiên sức mạnh trong các mã đã đủ điều kiện. Không thêm quyền mua.
- `src/workspace/session-brief.ts`, `SessionBrief.tsx`: các nhóm phiên tới giữ nguyên; trong cùng nhóm ưu tiên sức mạnh rồi khoảng cách/GTGD; hiện điểm trên thẻ. Không thêm ngưỡng để loại các nền mới.
- `src/desk/engine.ts`, `Desk.tsx`: DESK-8; vẫn đọc DESK-1…7. Không trộn thang cũ/mới; nhật ký lưu version/availability; N/A không vào rank study.
- `src/workspace/changes.ts`: cùng STRENGTH-1 có thể so qua hai playbook; cache DESK mới cách ly kết quả cũ. Giữ tương thích cách diễn giải dữ liệu legacy.
- `src/replay/Replay.tsx`, `worker.ts`: tên thang điểm mới, N/A không giả thành0. `src/diagnostics.ts`: breakdown mới.
- `tests/strength-v136.test.ts`, `tests/strength-panel-v136.test.tsx`, `scripts/audit-strength.ts`: kiểm tra công thức, không lookahead, phiên benchmark, khấu trừ, N/A, gate/rank/watch/markup và audit so ZIP cũ.
- package/lock/README/docs: version1.36.0. Strategy registry35/SMART-2.5 không đổi.

## Công thức công bố trước audit

Các trọng số/ngưỡng dưới đây là giả thuyết thiết kế, chưa phải ngưỡng tối ưu ở Việt Nam. Không chỉnh lại từ kết quả audit.

clamp(x)=min(1,max(0,x)). Điểm mỗi thành phần làm tròn0.1; điểm cuối làm tròn số nguyên, giới hạn0…100 rồi áp dụng trần. Không biến phân vị thành điểm hoặc ép phải có mã điểm cao.

| Nhóm | Tối đa | Công thức đóng góp |
|---|---:|---|
| RS so VNINDEX |30|15×clamp(RS20/10%) +15×clamp(RS60/20%)|
| Xu hướng |25|10×clamp((C/MA50−1)/10%) +5×clamp((MA20/MA50−1)/5%) +5×clamp((MA50/MA50[t−10]−1)/3%) +5×clamp((C/MA200−1)/15%)|
| Giá–volume |20|10×clamp(CMF20/0.20) +10×clamp((Σsign(ΔC)×V/ΣV)/0.35),20 phiên|
| Giữ giá |15|10×clamp(1−MDD close20/15%) +5×clamp(1−downsideCapture/1.5)|
| Thanh khoản |10|10×clamp(log(GTGD20/1 tỷ)/log(50)); GTGD xấp xỉ close điều chỉnh×volume|

RS_n=((C_t/C_t−n)/(I_t/I_t−n)−1)×100%. Cần đủ n+1 phiên cổ phiếu trùng chính xác các phiên VNINDEX; không forward-fill, không chọn ngày chung cũ để che dữ liệu lệch. Điểm tổng N/A nếu thiếu200 nến, RS20/60, MA200, GTGD hoặc phiên cuối không có volume. Không có≥3 phiên chỉ số giảm thì downsideCapture N/A/0 điểm; giữ nguyên mẫu số100 và ghi coverage95. DownsideCapture=Σmax(0,−r_stock)/Σ(−r_index), chỉ trên phiên index giảm trong20 phiên.

- Kéo dài: trừ12×clamp(((C−MA20)/ATR14−2)/4), tối đa12.
- Áp lực cung: trong5 phiên, mỗi nến RVOL≥1.5 so20 trước, nến đỏ, close giảm và đóng≤30% biên nến trừ4, tối đa8.
- Trần59 nếu lợi suất mã cả20/60 phiên âm; trần59 nếu2 phiên đóng dướiMA50.
- Các MA chung nhóm25, hai proxy volume chung nhóm20; không thưởng thêm nhiều oscillator tương quan. Các nhóm vẫn có phần tương quan, không thể coi là5 bằng chứng độc lập thống kê.
- Dùng nến đã chốt theo fetchedAt từng nguồn. Khi raw có nến đang hình thành, chỉ đọc giá trị indicator trailing ở chỉ số nến trước; không recompute full Features lần nữa. Test đối chiếu prefix và thay nến chưa chốt xác nhận không đổi điểm.
- ≥85 rất mạnh theo quy tắc;70–84 mạnh;55–69 khá;40–54 trung bình;<40 yếu. Không có ý nghĩa xác suất thắng. Đây là kỹ thuật D20/60, không đo giá trị doanh nghiệp. Điểm cao vẫn có thể WAIT/LOW_RR/BLOCKED.

## Kiểm tra dữ liệu thật và giới hạn kết quả

13 lịch sử nhà cung cấp đã lưu, tái dùng13 mã đã được xem trước đây; không phải mẫu ngẫu nhiên hay holdout chưa nhìn. Mẫu nhỏ này có 4 điểm100 theo thang cũ; thang mới có 0 điểm100, 1 mã≥70 và 6 N/A vì phiên chốt không khớp. Trong7 mã đủ dữ liệu, min15, median42, max74. Không dùng việc giảm số100 làm bằng chứng dự báo tốt hơn.

So sánh toàn bộ primary/decision/ticket/score-checklist/decision-ticket của từng playbook với ZIP1.35: **0 thay đổi** trên13 mã. Có thể thay đổi thứ tự theo dõi có chủ đích; không sửa hành động/mức giá.

Bốn cohort lịch sử định trước, cùng13 mã, entry open phiên sau/exit close phiên10, có phí mua0.15%, bán0.15%, thuế0.1%, slippage0.1% mỗi chiều:

| Ngày | Số mã | Nhóm1/3 cao: return10 ròng TB | Nhóm1/3 thấp: return10 ròng TB |
|---|---:|---:|---:|
|2026-08-31|13|-2.21%|-2.25%|
|2026-09-15|13|-1.41%|-0.56%|
|2026-09-30|13|-2.99%|-2.75%|
|2026-10-09|13|4.27%|6.48%|

Nhóm cao hơn nhóm thấp ở1/4 cohort. **Chưa có bằng chứng xếp hạng này dự báo lợi suất tốt hơn ổn định.** Đây chỉ kiểm tra ban đầu về ý nghĩa sức mạnh hiện tại; không diễn giải thành hiệu quả giao dịch. Mẫu chọn hiện tại có selection/survivorship bias, cùng mã lặp lại, giá có thể điều chỉnh hồi tố; chưa kiểm tra universe hủy niêm yết/PIT hoặc danh mục thực thi. Tiếp tục dùng Rank Performance trong DESK-8 và nhật ký tiến tới; giữ trọng số cố định, nếu phát triển biến thể phải chọn ở development rồi khóa trước holdout.

## Kiểm tra kỹ thuật và hiệu năng

- `npm test`:383/383 pass (10 kiểm tra mới liên quan sức mạnh/UI/watch).
- `npm run build`: TypeScript/Vite pass; cảnh báo bundle chính vẫn lớn hơn500kB.
- 400 lượt tính strength riêng dùng lại Features trên13 lịch sử thật lặp lại: 1.27s trên máy chạy audit. Đây là microbenchmark tính toán, không phải scan400 mã thật, không gồm tảiAPI/toàn engine. Không thêm API.
- Kiểm tra markup React SSR và CSS responsive/source; chưa có kiểm tra bằng trình duyệt thật trong môi trường này.
- Ngưỡng mới chưa được hiệu chỉnh và chưa chứng minh lợi thế ngoài mẫu; có thể bỏ sót những mã đảo chiều sớm chưa có RS/trend tốt. Bộ nền/PK vẫn dùng được riêng, không cần đạt70 điểm.

## Tài liệu tham khảo và phạm vi áp dụng

- [Fidelity — Relative Strength Comparison](https://www.fidelity.com/learning-center/trading-investing/technical-analysis/technical-indicator-guide/relative-strength-comparison): so hiệu suất với benchmark; mạnh tương đối không phải RSI hoặc quyền mua.
- [StockCharts — Price Relative](https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-indicators/price-relative-relative-strength): cơ sở dùng tỷ số giá tương đối.
- [MSCI — Momentum Indexes](https://www.msci.com/indexes/group/momentum-indexes): tham khảo cách tách momentum và rủi ro; không sao chép horizon/trọng số hoặc coi kết quả index quốc tế là kiểm chứng cho T+ VN.

## Chạy local / nâng cấp

Node≥22.9. Giải nén bản mới, giữ `.env.local` cá nhân nếu có; `npm ci`, `npm run dev -- --port 8081`, mở http://localhost:8081. Không cần đổi sang8080. Giữ origin/port để dùng lại browser cache. Sau thay code có thể Ctrl+F5; không xóa Site Data. Snapshot giá cũ được đọc và phân tích lại, không bắt tảiAPI; ngày dữ liệu cũ vẫn giữ. Sao lưu nhật ký/snapshot trước nâng cấp; DESK cũ vẫn xem riêng trong selector.

Trong Scanner: chọn “Sức mạnh cao trước” hoặc lọc≥70/≥85; click mã, đọc khối “Sức mạnh kỹ thuật” trước chart. Checklist playbook nằm riêng bên dưới. N/A: đọc dữ liệu thiếu, không coi là mã yếu. Đánh giá lại giá thực và ticket trước giao dịch.
