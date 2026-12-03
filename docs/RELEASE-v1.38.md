# T+ Lab 1.38.0 — giữ workspace và theo dõi lựa chọn Scanner

Nguồn đối chiếu: ZIP1.37.0, SHA256 `18153fad6c275d5586a594ac8257dc4ec2a58f3441bbc8edc2a0679b777b9cda`. package.json/package-lock.json hiện1.38.0. React19 / TypeScript / Vite7 / Node22 và local/Vercel giữ nguyên. Không sửa quy tắc PTKT, STRENGTH-1, TP/SL, điều kiện BUY/PROBE hoặc backtest. Không thêm Trung tâm chất lượng dữ liệu.

## 1. Nguyên nhân và điểm tích hợp

App trước đây chọn module bằng biểu thức điều kiện: khi rời màn hình, React tháo component và chạy cleanup, kết thúc worker/controller. Market Map còn trì hoãn gửi việc bằng timer150ms. Scanner đọc hash của module khác thành tab mặc định. Đây là lỗi lifecycle của app, khác với Chrome hạn chế tab nền.

| File | Thay đổi |
| --- | --- |
| src/App.tsx | Giữ các workspace đã mở; ledger vẫn ở App; đưa Focus thực tế vào lượt ghi; bỏ tự resume khi rời Money Flow |
| src/workspace/WorkspaceSlot.tsx | Chỉ mount khi mở lần đầu; sau đó ẩn bằng hidden/inert, giữ state và worker |
| src/workspace/ui-state.ts | Lưu module/tab Scanner/tab Desk/cấu hình cohort; hash ngoài Scanner không reset tab |
| src/workspace/ScanWorkspace.tsx | Giữ các phần Scanner có job; nhớ tab; đồng bộ danh sách theo dõi |
| src/market-map/MarketMap.jsx, map-pipeline.mjs | Gửi việc ngay, một việc đang chạy + một input mới nhất; bỏ kết quả cũ, giữ kết quả hoàn tất khi cập nhật |
| src/desk/useLedger.ts, engine.ts | DESK-9 thêm nguồn Focus/BUY/PROBE, thứ hạng Focus, ngày của điểm; ghi khi scan/phân tích hoàn tất, không phụ thuộc mở Desk |
| src/desk/cohort.ts, CohortPanel.tsx | Theo dõi hợp lựa chọn qua nhiều ngày, xếp sức mạnh đã quan sát và đo kết quả sau lượt ghi |
| src/desk/Desk.tsx, desk.css | Mặc định Theo dõi tự động; giữ các công cụ cũ dưới Công cụ nghiên cứu/bổ sung |
| src/signal-events/SignalEventsPanel.tsx | Đồng bộ watchlist mà không cần remount |
| tests/workspace-cohort-v138.test.tsx | Kiểm tra pipeline, hash, membership, ngày điểm, mẫu thiếu và đánh giá không bỏ overflow |
| scripts/audit-cohort.ts | Đối chiếu13 lịch sử giá thật đã lưu + phép đo độ phức tạp bằng dữ liệu mô phỏng |

Worker phân tích chính ở use-analysis.ts vốn nằm tại App và không tự pause theo document.hidden. Bản này giữ các worker cấp module khi điều hướng. Thay dữ liệu/cấu hình, mở một backtest mới hoặc bấm Dừng vẫn có thể chủ động thay/hủy công việc tương ứng. Không giữ kết quả lỗi thời như thể hợp lệ.

Giữ mount làm tăng bộ nhớ sau khi đã ghé nhiều module; không mở tất cả module ngay từ đầu. Cohort giữ đầu vào hoàn tất trong lúc scan mới đang chạy, tránh tính lại theo từng batch đang dở. Market Map không xếp hàng vô hạn. Không phát sinh API giá mới cho cohort.

## 2. Dùng hằng ngày

1. Quét danh sách như cũ, đợi tải và phân tích xong. App tự ghi nhật ký tại trình duyệt đang dùng, dù chưa mở Bàn giao dịch. Kiểm tra dòng trạng thái Đã lưu/CHƯA LƯU NHẬT KÝ.
2. Mở Bàn giao dịch → Theo dõi tự động. Mã từ Ưu tiên theo dõi, Có thể mua, Thăm dò được đưa vào nhóm nguồn đã quan sát. Không cần nhập lệnh/giao dịch.
3. Chọn cửa sổ sức mạnh5/10/20 phiên và số mã hiển thị30/40/50. Mặc định10 và50; không ép đủ50 nếu ít ứng viên.
4. Hôm sau scan tiếp. Mã mới được thêm, mã cũ rớt Top10 vẫn ở nhóm trong cửa sổ nguồn20/40/60/120 phiên (mặc định60). Không tự xóa do rớt Top10. Lịch sử quá cửa sổ vẫn trong nhật ký gốc.
5. Đọc điểm gần nhất/ngày điểm, trung vị, độ phủ, RS và MDD riêng. Mã thiếu kết quả hoặc đã bỏ khỏi danh sách scan có nhãn riêng; không coi là yếu hoặc lệnh bán.
6. Xem Hiệu quả các nguồn lựa chọn; xuất báo cáo cohort để nghiên cứu, xuất JSON Nhật ký để sao lưu/phục hồi. Hai loại file có mục đích khác nhau.

Ví dụ EVF từng ở Focus ngày26 rồi không ở Focus ngày27: membership vẫn giữ. Nếu điểm gần nhất còn≥70 và có kết quả cùng phiên, nhãn cho biết không còn nhóm chọn nhưng vẫn mạnh theo điểm CP. Đây là hành vi của engine, không phải xác nhận EVF thực tế có điểm đó; không có nhật ký người dùng để kiểm chứng ví dụ cụ thể.

## 3. Công thức, độ phủ và so sánh

- Điểm sức mạnh nhiều phiên = trung vị các điểm STRENGTH-1 thực sự đã ghi, có ngày điểm nằm trong N phiên benchmark đã chốt gần nhất. Không cộng thêm chỉ báo thành điểm tổng mới, không dự báo hay tính xác suất thắng.
- Một ngày điểm chỉ một mẫu: ưu tiên bản CLOSED ghi đúng ngày, giữ bản đầu tiên; EARLY chỉ dự phòng khi có scoreSession rõ ràng. Không đếm nhiều lần scan thành nhiều phiên, không forward-fill ngày không scan. Thiếu điểm/N/A không gán0.
- Ưu tiên đủ độ phủ: ít nhất ceil(N/2) và tối thiểu3 phiên. Sau đó trung vị cao hơn → RS cao hơn → MDD nhỏ hơn → GTGD20 cao hơn. Bảng cho đổi thứ tự theo RS, điểm gần nhất hoặc ngày được chọn.
- RS_N = ((1+return_mã)/(1+return_VNINDEX)−1)×100, dùng N+1 giá đóng cửa cùng ngày. MDD close = mức giảm lớn nhất từ đỉnh đóng cửa trong cửa sổ. “Giảm theo thị trường” = tổng phần giảm của mã trong các phiên VNINDEX giảm / tổng mức giảm VNINDEX trong các phiên đó. Đây là chỉ số mô tả, chưa tính tương quan hay bằng chứng hấp thụ.
- Thiếu phiên chung, lệch ngày cuối hoặc có phiên không khối lượng: N/A. Không coi giá đứng yên ở mã không giao dịch là giữ giá tốt. Chất lượng điều chỉnh giá phụ thuộc nguồn OHLCV hiện có.
- Ưu tiên theo dõi là nguồn do buildFocusReport thực tế chọn, không suy từ thứ hạng điểm đơn thuần. Từ1.38 mới lưu trường này. DESK-8 đọc được BUY/PROBE và điểm STRENGTH-1; không tự bịa Focus cũ. DESK≤7/checklist và dữ liệu tái dựng không được đưa vào cohort quan sát.

## 4. Kiểm tra hiệu quả lựa chọn

Giữ toàn bộ mã đã chọn trong cửa sổ nguồn, gồm mã ngoài giới hạn hiển thị và mã đã rớt nhóm chọn. Bộ lọc nguồn/tìm mã/thứ tự bảng không thay tập đánh giá; loại mẫu nghiên cứu có bộ chọn EARLY/CLOSED riêng, mặc định CLOSED. Dữ liệu thật/Demo tách biệt.

Với mỗi mã-ngày-phase được chọn: giả định mua open phiên sau ngày ghi (có slippage/phí mua), bán close sau H=5/10/20 phiên benchmark chung (slippage/phí bán/thuế). Tái dùng forwardOutcome. Báo cáo lợi suất ròng, vượt VNINDEX cùng kỳ/cùng phí, MFE và MAE. MFE/MAE là biên giá so entry đã trượt giá, không phải lãi/lỗ thực hiện sau mọi loại phí. Chưa đủ H phiên là chờ; thiếu giá/phiên không volume hoặc không khớp lịch là thiếu, không tính0%.

Đây là event study sau lựa chọn, không phải mô phỏng khớp lệnh: chưa có điều kiện entry/SL/TP, T+, vốn chung, thanh khoản theo tỷ lệ tham gia hay lệnh sàn không khớp. Nhiều ngày một mã và nhóm nguồn chồng nhau không là mẫu độc lập. Không cộng các hàng nguồn, không tự tối ưu engine từ kết quả này. Chưa có holdout chưa xem và universe lịch sử đầy đủ; ngày không scan không có mẫu. Không tái dựng Focus quá khứ từ OHLCV rồi gọi là nhật ký thật.

## 5. Chrome và công việc nền

Đổi module trong app giữ state/worker đã mở; quay về Scanner giữ tab đã chọn. Công việc không chủ động pause chỉ vì chuyển Chrome tab. Polling theo dõi riêng chỉ chạy nếu bật, tối đa20 mã/5 phút trong giờ đã định nghĩa; không tự bật và không biến thành realtime.

Chrome có thể throttle timer, Energy Saver có thể dừng tab nền nặng CPU, Memory Saver có thể deactivate/reload tab. Worker trong trình duyệt không thể bảo đảm chạy khi tab bị frozen/discard, trình duyệt đóng hay máy ngủ. Bản này **chưa chuyển job sang tiến trình Node độc lập**. Khôi phục snapshot/cache không có nghĩa mọi job đang dở tự tiếp tục sau discard.

Để dùng local: Chrome Settings → Performance → Always keep these sites active → thêm `http://localhost:8081`. Khi cần scan dài, tránh Energy Saver đang dừng tác vụ nền. Ngoại lệ Memory Saver không bảo đảm vượt mọi hạn chế hệ điều hành.

Nguồn chính thức đã đọc:
- https://developer.chrome.com/blog/timer-throttling-in-chrome-88
- https://developer.chrome.com/docs/web-platform/page-lifecycle-api
- https://support.google.com/chrome/answer/12929150?hl=en

## 6. Kiểm chứng và giới hạn QA

Kết quả máy đo nằm ở docs/cohort/audit.json. Đối chiếu baseline1.37 trên13 lịch sử provider thật đã đóng băng: **0 thay đổi** điểm CP/strength, decision, primary, ticket và điểm/decision/ticket từng playbook. Không phải giá live ngày27/10.

Đo phép chiếu cohort mô phỏng352 mã ×60 phiên =21.120 quan sát:5 lần khoảng42,6–65,7ms trên runtime này, heap toàn tiến trình khoảng42,6MiB. Đây chỉ là mô phỏng độ phức tạp, không phải352 mã thị trường thật, kết quả đầu tư hoặc đo end-to-end trên máy Windows. Không bao gồm API/React/Chrome và bộ nhớ các workspace khác.

407 test toàn bộ đã pass tại lượt kiểm tra; build TypeScript/Vite pass. Còn cảnh báo bundle chính>500kB (khoảng901kB chưa gzip). Kiểm tra SSR/pipeline không thay kiểm tra tương tác Chrome thật: môi trường không có executable Chromium, browser từ xa không truy cập được localhost workspace. Chưa xác nhận trực tiếp chuyển Chrome tab/freeze và hình thức giao diện trên máy người dùng.

Checklist thực tế nên chạy: chọn Scanner/Bảng Scanner → sang Map → về Scanner; chạy job Map/Strategy/Signals rồi đổi module và quay lại; scan rồi chuyển Chrome tab vài phút; đối chiếu nhật ký sau scan; scan ngày kế tiếp để thấy mã cũ còn giữ dù rớt Focus. Không dùng Demo để đánh giá hiệu quả thị trường.

## 7. Chạy local

Giữ nguyên .env.local của bạn, không đưa file này vào ZIP. Giải nén source mới, không chép đè node_modules cũ; giữ cùng địa chỉ8081 để dùng lại dữ liệu trình duyệt. Trước khi đổi địa chỉ/trình duyệt, xuất snapshot và JSON Nhật ký.

```powershell
npm ci
npm run dev -- --port 8081
```

Mở http://localhost:8081 . Kiểm tra:

```powershell
npm test
npm run build
```

`npm run audit:cohort -- PATH_TO_v1.37_ZIP` chạy lại đối chiếu và phép đo. Nhật ký/source Focus lịch sử chưa từng ghi sẽ cần tích lũy từ những lượt scan mới; app không dựng lịch sử giả để bảng trông đầy.
