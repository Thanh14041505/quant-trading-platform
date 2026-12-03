# T+ Lab 1.41.0 — Chiến thuật chủ đạo, hợp lưu và giá–volume

## Kết quả và cách dùng

1. Mở **Cài đặt & danh sách → CHIẾN THUẬT → Chọn họ chủ đạo**. Chọn một hoặc nhiều họ, lưu. Cấu hình lưu trong trình duyệt cùng các settings cũ; không tải lại OHLCV chỉ vì đổi lựa chọn.
2. Xem **T+ Scanner → Chủ đạo & hợp lưu**. Góc **Hợp lưu tín hiệu** lọc các mã có setup chủ đạo, ≥2 họ kích hoạt, cả kích hoạt lẫn cảnh báo, hoặc trigger mới trong 3 phiên D. Góc **Giá–volume theo bối cảnh** lọc bốn tổ hợp và diễn giải cụ thể.
3. Đọc **Kết luận & phiên tới**, **Ưu tiên theo dõi** và chi tiết mã để xem kế hoạch được chọn. Mỗi playbook có nhãn chủ đạo/tham khảo. Các bộ lọc khác vẫn kết hợp AND; xóa bộ lọc nếu đang vô tình lọc quá hẹp.
4. Link **Test đúng rule** mở Strategy Lab đúng mã/rule/khung. Lab kiểm định rule độc lập; kiểm định Scanner dùng cấu hình Scanner để xét quyết định tổng hợp. Không hiểu kết quả của rule độc lập là hiệu quả của toàn bộ hồ sơ ưu tiên.
5. Quay về **Tất cả chủ đạo** để giữ cách chọn và công thức ưu tiên v1.40. Chọn đủ cả 7 họ cũng có ý nghĩa này.

Chọn một họ là thu hẹp luận điểm được ưu tiên, có thể cho ít mã hơn. Không cố tạo BUY/PROBE khi không có trigger, kế hoạch long hoặc dữ liệu đủ tốt. Điểm cao, nhiều nhãn và volume cao đều chưa tự cấp quyền mua.

## Kiến trúc và file tích hợp

Nền tảng giữ React 19 / TypeScript / Vite 7, Node local và API Vercel. Giá VNDirect/VPS, cache giá và worker hiện có được tái sử dụng; không thêm API, Vnstock hay phân loại nhà đầu tư giả.

| File | Vai trò trong bản này |
| --- | --- |
| `src/strategy-profile.ts` | Danh mục 7 họ, validation, ánh xạ SmartId/native playbook, chọn chủ đạo/tham khảo |
| `src/model.ts` | Settings mặc định `strategyLeads='all'`, metadata hồ sơ, tính PV ở nến D đã chốt bằng features có sẵn; Strength giữ nguyên |
| `src/execution.ts` | Chọn primary trong các họ chủ đạo, giữ các playbook tham khảo và các điều kiện thực thi |
| `src/focus.ts`, `src/FocusPanel.tsx` | Điểm phù hợp cơ hội tùy hồ sơ, giải thích từng thành phần, phân biệt cảnh báo với veto chung |
| `src/workspace/session-brief.ts` | Danh sách phiên tới theo setup/chuẩn bị của họ chủ đạo |
| `src/confluence.ts` | Gom Smart D/W và trạng thái nâng cao, giữ bằng chứng trái chiều/thiếu dữ liệu |
| `src/price-volume.ts` | PV-1: mô tả giá–volume và các giả thuyết có điều kiện |
| `src/workspace/ConfluenceBoard.tsx`, `ScanWorkspace.tsx`, `ui-state.ts` | Tab riêng, lọc, ngày/tuổi, phân trang, liên kết rule và theo dõi |
| `src/App.tsx`, `src/SmartFilters.tsx` | Cấu hình, vai trò playbook, xuất CSV thêm hồ sơ/PV |
| `src/desk/engine.ts`, `useLedger.ts`, `CohortPanel.tsx` | Lưu cấu hình từng lượt; chặn ghi lượt cũ dưới hồ sơ vừa đổi; không viết lại nhật ký cũ |
| `src/signal-events/cache.ts`, `src/strategy-lab/backtest.ts` | Tách cache theo hồ sơ; không thay quy tắc vào/ra độc lập |
| `src/BacktestLab.tsx`, `src/strategy-lab/StrategyLab.tsx` | Nêu phạm vi backtest độc lập so với ưu tiên Scanner |
| `src/desk/desk.css` | Bảng mới có cột giới hạn, wrap, cuộn ngang; màu thuận/chờ/rủi ro |
| `tests/strategy-profile-v141.test.tsx`, `tests/analysis-pipeline.test.ts` | Cấu hình, selector, gates, confluence, causal PV, SSR và đổi hồ sơ khi worker đang chạy |
| `scripts/audit-profile.ts`, `docs/strategy-profile/audit.json` | So sánh bản 1.40 và đo các phép chiếu mới |

Luồng: OHLCV cache → worker `analyze` → SmartSnapshot/technical/playbooks/Strength/PV → chọn primary theo hồ sơ → Focus/phiên tới → tab hợp lưu đọc lại snapshot. Đổi cấu hình làm pipeline hủy kết quả cũ bằng epoch và tính lại các batch, không tải lại nguồn giá. Không tạo engine cảnh báo riêng lệch với rule.

## Thiết kế chủ đạo và điểm số PROFILE-1

7 họ: Ichimoku/Dao Găm, MA, Bollinger, SMC, Phân kỳ, Wyckoff/nền đáy, Giá–volume/breakout. Khung D/W/M không tạo họ mới. Chọn nhiều họ dùng **OR**: setup thuộc ít nhất một họ được xét làm primary. Rule giao thoa được nhận ở các họ thành phần; mapping cụ thể ở `SMART_FAMILIES`.

**Tất cả chủ đạo:** selector, veto, Focus, thứ tự Top10 và ticket giữ v1.40.

**Chọn riêng:** primary được chọn trong các ứng viên thuộc họ chủ đạo, tiếp tục ưu tiên khả năng thực thi trước checklist. Kế hoạch không chủ đạo vẫn có đủ bằng chứng/ticket để xem, nhưng không tự thay primary. Nếu chưa có setup chủ đạo thì ghi rõ, không lấy setup tham khảo lấp vào.

Điểm **phù hợp cơ hội** ở Focus, tối đa 100:

| Thành phần | Điểm |
| --- | --- |
| Thiết lập chủ đạo | 40 × checklist primary /100; nếu chưa có primary: 36 khi Smart D có trigger chủ đạo, 24 khi chỉ có chuẩn bị, 0 nếu không có |
| Thiết lập tham khảo | 10 × checklist cao nhất trong các ứng viên không chủ đạo /100; không cộng số plan |
| Sức mạnh chung | 20 × STRENGTH-1 /100; thiếu dữ liệu không nhận điểm |
| Thực thi | BUY_NOW/PROBE:20; WAIT_PRICE/BREAKOUT/CONFIRMATION:10; còn lại:0 |
| CMF | 5 nếu CMF20 không âm, còn lại 0 |
| RS20 | 5 nếu RS20 dương so VNINDEX trên các phiên khớp chính xác, còn lại 0 |

Làm tròn từng thành phần. Không chuẩn hóa thiếu dữ liệu lên 100; Focus vẫn cần điểm ≥60, phủ ≥80%, thanh khoản tối thiểu, dữ liệu/benchmark hợp lệ và setup chủ đạo. Trong cùng trạng thái thực thi, hồ sơ riêng sort điểm phù hợp cơ hội trước Sức mạnh; chế độ tất cả giữ Sức mạnh trước.

Đây là **trọng số thiết kế minh bạch**, chưa được hiệu chỉnh để dự đoán lợi suất. CMF/RS đã góp vào Strength nên các phần không độc lập; tổng điểm chỉ là ưu tiên giao diện. Không gọi là xác suất hoặc chứng cứ thống kê. STRENGTH-1 ở bảng/chart, điểm SIG-1 và checklist từng setup giữ ý nghĩa riêng, không tự tăng điểm Sức mạnh khi chọn họ yêu thích.

Trong hồ sơ riêng, mất MA9/DG ngày không còn là veto chung của Focus. PK âm chỉ còn là veto mua toàn cục khi họ Phân kỳ có vai trò chủ đạo; cảnh báo PK vẫn còn. Các điều kiện riêng của rule vẫn áp dụng. Cảnh báo MA/SMC/PK tham khảo chuyển sang yêu cầu bảo vệ/đối chiếu SL gốc thay vì tự kết luận giảm vị thế.

**Vẫn giữ** chặn dữ liệu, thanh khoản, regime, nến cung áp đảo, long geometry, trigger, phí/trượt giá, dư địa TP, R:R, lot100, vốn và chính sách ngược xu hướng. MA50 vẫn là một phần phân loại countertrend của engine: Ichimoku giữ hỗ trợ nhưng MA yếu có thể vẫn là COUNTERTREND_OFF/PROBE, không tự thành mua đầy đủ. App không biết vị thế/SL thật của người dùng.

Các wrapper BASE/QB/DG/Ichimoku trước chỉ là nghiên cứu có thể tạo ứng viên trong hồ sơ riêng của đúng họ **khi đã có trigger chốt, anchor và stop hợp lệ của chính rule**; sau đó qua `makeLongTicket`/`decide` bình thường. Chỉ có trạng thái nền thì không sinh ticket. Chế độ tất cả giữ nguyên tập ticket cũ.

## Hợp lưu: thuận, nghịch và chưa biết

Mỗi mục ghi tên, họ thành phần, khung, vai trò, lý do và ngày. Phân biệt:

- TRIGGER: rule đã có kích hoạt, hiển thị ngày xác nhận từ timing dùng chung; không phải ngày khớp lệnh backtest.
- PREPARE: trạng thái chuẩn bị, chưa tự có ngày entry. Smart preparation không gán ngày kích hoạt giả; trạng thái nâng cao ghi ngày đánh giá.
- RISK: điều kiện xấu/thoát của rule, nếu đang có vị thế; không phải lệnh short.
- CONTEXT: khung đang hình thành hoặc blocker cần đọc; không đếm thành kích hoạt/rủi ro độc lập.

Một họ có cả TRIGGER và RISK vẫn hiện cả hai. D/W cùng họ chỉ một nhóm; rule phối hợp đếm một nhóm chuẩn đầu tiên trong mapping thay vì một phiếu cho từng thành phần. Vì vậy confluence không phải “đủ cả Ichimoku+MA+volume độc lập”. Các họ vẫn dùng chung OHLCV và còn tương quan.

Nhãn BB/MA nền hoặc test TK/KJ/DG là trạng thái theo bộ nâng cao, không tự thành entry event. MA/DG W/M đang hình thành chỉ là context. Tuổi trigger từ timing hiện tại là số phiên **D** kể từ ngày khả dụng, kể cả rule W. Rule/khung chưa ready được đếm riêng; thiếu bằng chứng không bị đổi thành xấu. Bảng không tự nâng BUY, TP hoặc điểm thắng.

## PV-1: công thức và cách đọc

Chỉ dùng D đã chốt; volume0 không được coi là cạn cung. Cần ≥21 nến, ATR14 và volume dương. Tham chiếu 20 nến trước **không gồm nến đang xét**:

- RVOL = V hiện tại / SMA(volume 20 nến trước). Cao ≥1.3; thấp ≤0.8.
- Hướng giá: close/close trước−1, tăng >0.1%, giảm <−0.1%; phần còn lại ít đổi.
- Tiến triển = (close−close trước)/ATR14; spread=(high−low)/ATR14.
- Close location=(close−low)/(high−low), biên0 dùng0.5.
- Cản=high cao nhất20 trước; hỗ trợ tham chiếu là low20/MA20 còn dưới close, chọn gần low nến nhất. Đây là mốc đơn giản, khác module bằng chứng sức cản20/40.
- Xu hướng giữ: close≥MA50, MA20 và MA50 không giảm so3 nến trước; độ giãn=(close−MA20)/ATR.

| Nhãn | Điều kiện chính | Chờ xác nhận / dễ sai |
| --- | --- | --- |
| Tăng có tiến triển | RVOL cao, tăng ≥0.5ATR, nến xanh, close≥65% biên | Giữ kết quả; gap/tin tức vẫn có thể đảo chiều |
| Tăng ít, volume cao sát cản | Tiến triển <0.35ATR hoặc close thấp/bóng trên lớn, gần high20 hoặc giãn ≥2.5ATR | Có thể cung chặn hoặc hấp thụ; chưa gọi phân phối |
| Nhích lên ít volume trong xu hướng | RVOL thấp, xu hướng còn giữ, spread≤1.2ATR, close≥60%, chưa vượt high20, giãn<2.5ATR | Có thể ít cung hoặc thiếu cầu; cần tiếp diễn |
| Hồi/vượt cản ít volume | RVOL thấp khi vượt/gần high20 hoặc dưới MA50 | Cần giữ/vượt mốc và retest, không mặc định tốt/xấu |
| Điều chỉnh ít volume giữ hỗ trợ | RVOL thấp, xu hướng trước còn giữ, low gần hỗ trợ≤0.5ATR, spread≤1.2ATR, close≥40% | Chưa xác nhận test cung thành công; cần phục hồi |
| Giảm ít volume cấu trúc yếu | RVOL thấp nhưng close thủng low20 hoặc dưới MA50/MA20 giảm | Không coi ít giao dịch là tích lũy |
| Giảm volume cao mất mốc | RVOL cao, giảm≥0.5ATR, close≤35%, dưới low20 hoặc MA50 | Áp lực giá, không định danh người bán |
| Xuyên đáy rồi lấy lại | RVOL cao, close vẫn giảm, low xuyên low20 nhưng close lấy lại, close≥65%, bóng dưới≥35% | Ứng viên rũ bỏ, chờ vượt high nến và giữ low |
| Nỗ lực nhưng ít tiến triển | RVOL cao, abs(tiến triển)<0.35ATR, spread≤1.2ATR, quanh hỗ trợ/cản | Cả hấp thụ và cung chặn đều có thể xảy ra |
| Cạn volume giữ mốc | RVOL thấp, abs(%giá)≤1, spread<1ATR, giữ hỗ trợ | Cầu yếu vẫn có thể dẫn đến thủng đáy |

Ngưỡng là giả thuyết kỹ thuật của app, không lấy kết quả thắng của Mỹ áp sang Việt Nam. Nhãn có thể giao nhau; không cộng thành điểm mới và chưa có chiến thuật entry/exit PV độc lập. Độ trễ tối thiểu một nến D chốt; chỉ quan sát phản ứng sau mới củng cố/phủ định. Mỗi mã có mốc xác nhận/phủ định; đây không tự là SL của lệnh.

## Nguồn nghiên cứu và giới hạn chuyển giao

Đã đọc tài liệu chính thức/chuyên môn ngày27/10/2026:

- [StockCharts — Relative Volume](https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-indicators/relative-volume-rvol): so sánh volume với nền trước, phân biệt pullback ít volume và giảm với volume tăng. Tài liệu không xác lập một ngưỡng thắng phổ quát cho VN; app chọn RVOL20/0.8/1.3 để thử nghiệm.
- [StockCharts — Wyckoff tutorial](https://chartschool.stockcharts.com/table-of-contents/market-analysis/wyckoff-analysis-articles/the-wyckoff-method-a-tutorial): đọc cung–cầu, nỗ lực–kết quả trong cấu trúc và bối cảnh thị trường. Dùng ý tưởng tạo giả thuyết, không suy ra “tổ chức đang gom” từ OHLCV.
- [TradingView — Strategies](https://www.tradingview.com/pine-script-docs/concepts/strategies/): tham khảo cách phân biệt kết quả giả lập, phí/trượt giá và các bias khi kiểm định; tách phát triển/lựa chọn khỏi lần kiểm tra cuối.

Không có dữ liệu mới phân loại tổ chức/cá nhân/chủ động mua bán. OHLCV ngày không cho biết sổ lệnh, tồn kho hay giao dịch nội bộ từng vùng. Chứng khoán VN có biên độ, gap, thanh khoản và hạn chế settlement; RVOL thấp có thể do thiếu cầu, cao có thể do sự kiện/cơ cấu danh mục. Không có nhãn nào hứa tiếp diễn.

## Kiểm chứng và hiệu năng

- `npm test`: **446/446 pass**. Có test hình học long/phí/R:R/countertrend không bị hồ sơ bỏ qua, profile không đổi Strength/SmartSnapshot, confluence gom D/W/composite và giữ xung đột, PV bốn ô/context, mẫu số20 trước, loại nến chưa chốt/volume0, prefix không đọc tương lai, SSR và pipeline đổi hồ sơ khi đang chạy.
- `npm run build`: TypeScript và production build pass. Còn cảnh báo bundle chính >500kB, không phải lỗi build.
- `npm run audit:profile`: 13 lịch sử **giá thật đã lưu**, đối chiếu ZIP1.40 theo SHA256. Chế độ tất cả: **0 thay đổi** row quyết định/ticket/playbook/Strength/Focus, không đổi Focus report và watch phiên tới.
- Thử hồ sơ Ichimoku/SMC/Wyckoff trên cùng13 lịch sử để kiểm tra đúng họ, kế hoạch tham khảo và Strength bất biến. Đây không là so sánh hiệu suất giao dịch; không tối ưu trọng số bằng lợi suất.
- Đo400 phép chiếu: tổng 15.7ms; median 0.027ms; p95 0.108ms, tối đa 0.924ms trên môi trường kiểm tra này.
- `docs/strategy-profile/audit.json` lưu thời gian thực đo cho400 phép chiếu PV+confluence luân phiên13 lịch sử với features có sẵn. **Không phải400 mã thật**, không là thời gian scan gồmAPI hoặc benchmark Chrome. PV tính trong worker bằng features sẵn; bảng chỉ đọc snapshot, phân trang30, không tải thêm giá.
- Chưa có holdout chưa xem, chưa chứng minh hồ sơ ưu tiên hay số nhóm confluence cải thiện lợi nhuận/win rate tại VN. Chưa chạy kiểm tra trực quan tương tác trên Chrome; hiện có SSR/unit/pipeline/build.

Để thí nghiệm: giữ nguyên universe, kỳ, phí, settlement, giới hạn vốn/thanh khoản; so sánh tất cả với một hồ sơ đã chọn trên development set, sau đó kiểm tra kỳ chưa dùng chọn. Nhật ký lưu settingsKey/họ từng lượt; cohort có thể gộp nhiều hồ sơ và ghi rõ chưa là thí nghiệm kiểm soát. Không chọn hồ sơ tốt nhất trên cùng test rồi gọi là xác nhận.

## Chạy local

Yêu cầu Node≥22.9. Giải nén, mở thư mục `tplus-lab`:

```powershell
npm ci
npm run dev -- --port 8081
```

Mở `http://localhost:8081`. Không cần `.env.local` nếu chưa dùng khóa API. Giữ cùng origin/port để dùng tiếp settings, cache và nhật ký trên trình duyệt hiện tại. Sao lưu nhật ký/snapshot bằng chức năng xuất trước khi dọn dữ liệu trình duyệt. Không kèm `node_modules`, `dist` hoặc khóa riêng trong ZIP.
