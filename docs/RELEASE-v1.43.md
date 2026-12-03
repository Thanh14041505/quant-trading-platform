# v1.43.0 — Entry / TP theo bối cảnh và đối chiếu kế hoạch qua phiên

## Vấn đề được xác nhận

Bản1.42 tái tính từng ngày; không có một sổ lệnh chờ tự giữ mốc của mọi setup. Đỉnh20 phiên và MA/DG hiện tại có thể đổi. Do đó, hôm qua “chờ” và hôm nay “chờ” chưa chắc đang nói về cùng một kế hoạch. Không có cơ chế khớp lệnh nền chỉ vì giá từng đi vào vùng chờ.

Đã tái tạo đúng kết quả trong ảnh bằng lịch sử VPS: ngày09/07/2025 VIX12.506 có LOW_RR, VND17.542 có WAIT_SETUP. Mức biên lợi nhuận6% dùng trong replay đối chiếu, mặc định app vẫn3%. Giá trong kho là giá điều chỉnh hiện tại, không phải vintage nguồn của tháng7/2025.

VIX cũ: entry khoảng12.195–12.384, SL10.195, TP14.837. R:R tới TP1 trước phí khoảng1.32 ở entry thấp và1.12 ở entry cao; tại close12.506 chỉ còn xấp xỉ1.01. Sóng tăng về sau không thay đổi những con số đã biết tại ngày vào. Tuy nhiên, SL quá xa hoặc lấy một nhịp nghỉ nhỏ làm TP1 có thể khiến một thiết kế entry kém phù hợp với việc theo xu hướng.

## TARGETS-3: mục tiêu theo bối cảnh

Cài đặt & danh sách → Chính sách mục tiêu:

- **Theo bối cảnh TARGETS-3** là mặc định mới. Chỉ phân loại lại khi giá trên MA20, MA50 tăng và CMF≥0; rule thông thường không áp dụng phân loại này trong BEAR/STRONG_BEAR. Trigger, dữ liệu, giới hạn vốn và ngược xu hướng vẫn phải đạt.
- **Bảo thủ** giữ cách phân loại mục tiêu cũ. Đây là chính sách mục tiêu trong engine mới, không phải tái lập toàn bộ v1.42: CONT-1 và cách diễn đạt trạng thái vẫn có trong v1.43.

Trong bối cảnh được phép:

| Mốc | Cách xử lý |
|---|---|
| Swing D còn hiệu lực, phản ứng giá <3 ATR, chưa có phản ứng cung theo rule | Checkpoint; không tự là TP chính khi có mục tiêu độc lập khác |
| MA, VP, Tenkan, Kijun D chưa có cung từ chối | Checkpoint khi còn mục tiêu độc lập khác |
| Swing D phản ứng≥3 ATR; cấu trúc không đủ thông tin | Giữ vai trò chính nếu trước đó là major |
| Range, DG/Kumo W/M, Kijun W/M | Không bị quy tắc trên tự hạ xuống mốc phụ |
| Mốc có bằng chứng từ chối cung | Không bị hạ chỉ vì muốn tăng dư địa |
| Chỉ có một nhóm mục tiêu, không có mục tiêu độc lập/dự phóng | Giữ bản đồ gốc; không ẩn hết rồi dựng TP khác |

Phản ứng swing là high pivot trừ low thấp nhất trong tối đa10 nến tiếp theo **đã có trong prefix**, chia ATR14 của snapshot. Không đọc10 nến tương lai nếu chưa xảy ra. Cung từ chối dùng quy tắc sẵn có: nến đỏ đóng thấp hơn mốc0.3%, volume≥1.2 lần20 phiên trước; recentRejection hoặc≥2 lần supplyRejections. Đây là heuristic của ticket, **không phải** RES-1 với các đợt hậu kiểm3 phiên của bảng Sức cản.

Không chọn cản theo mục tiêu R:R. Sau khi phân loại mới tính cap và R:R tới **TP1 sau phí**. TP2 không tự cấp quyền mua nếu TP1 vẫn không đủ. Checkpoint còn hiển thị và vẫn có thể làm giá quay đầu.

### Mục tiêu hình học

Các kế hoạch pullback / test MA / DG / Tenkan–Kijun có thể có dự phóng AB=CD khi bộ swing lớn đã xác nhận được L–H–higher-L, C mới trong60 phiên và giá đã lấy lại B. D = C + (B−A). Giữ ngưỡng ZigZag SMC chung của người dùng; không rút ngắn xác nhận hoặc dùng pivot tương lai.

Dự phóng ghi rõ A/B/C và ngày xác nhận C. Nếu không có cản chính phía trên, có thể làm TP1; nếu có cản chính gần hơn thì TP1 vẫn là cản đó và dự phóng chỉ có thể làm TP2 khi đủ tách biệt. Không tự nhân1.618/2/3 để ép đủ R:R. Nếu dự phóng gần, app hiển thị kế hoạch với biên/R:R không đạt thay vì chỉ nói không có mục tiêu.

## CONT-1: kế hoạch tiếp diễn có mốc cố định

Thuộc họ MA / Giá–volume. Tính trên nến D đã chốt, cùng engine dùng cho Scanner và Replay.

Input: OHLCV, MA20/50, CMF, ATR14, volume20 phiên trước, bản đồ cản tại ngày sự kiện và cấu hình vốn/phí.

Điều kiện sự kiện:

1. Giá trên MA20>MA50, MA50 cao hơn5 phiên trước, CMF≥0; nến xanh, đóng ở≥55% biên nến.
2. Vượt high của20 phiên trước với RVOL≥1.3; **hoặc** vượt high của nền5 phiên với RVOL≥1, ít nhất2 phiên không tăng trong nền và range nền≤4 ATR.
3. Close sự kiện không vượt cap hình học ban đầu. Gap quá xa không được coi là mua được tại mốc breakout cũ.

Entry neo ở đỉnh nền: low = đỉnh −0.3×buffer; high = đỉnh + max(1 ATR,2.5% đỉnh). Buffer = max(0.25 ATR,0.3% đỉnh). SL breakout20 ở dưới đáy nến breakout và mốc vượt nền; SL nền5 ở dưới đáy nền. Đây là hai luận điểm khác nhau, không kéo mọi SL lên chỉ để đạt R:R. Stop ngắn hơn có thể bị quét thường hơn.

TP ưu tiên cản còn hiệu lực tại sự kiện. Dự phóng là sóng tương đương nếu có L–H–higher-L phù hợp; nếu không thì chiều cao nền cộng lên đỉnh nền. Mọi phép chiếu đều ghi DỰ PHÓNG. Phí và biên tối thiểu có thể vẫn loại kế hoạch.

Output: ID `CONT-1:ngày:chu-kỳ`, ngày neo, tuổi, entry, cap, SL, TP1/2, công thức và lý do chưa đạt. Cả bản đồ cản và giá mục tiêu giữ nguyên trong cùng episode, không đòi volume breakout lặp lại hằng ngày. Hiệu lực tối đa **8 phiên tiếp theo** sau sự kiện, hoặc hủy sớm khi thủng SL. Không tự dùng dữ liệu tương lai để biết ngày hết hạn. Hết hạn/hủy rồi có sự kiện khác thì ID khác.

CONT-1 bổ sung một kiểu entry, không bao phủ mọi dạng trend riding. Giá đã lên quá vùng có thể vẫn không mua được dù xu hướng còn tăng. Đây chưa phải một SmartId/entry rule mới trong Strategy Lab hoặc portfolio; không gắn nhầm kết quả backtest family cũ thành backtest CONT-1. Các simulator và EXIT-1 không thay entry/exit trong lần phát hành này.

## Phân biệt các trạng thái

| Trạng thái | Người dùng cần hiểu / thao tác |
|---|---|
| CHỜ SETUP | Chưa có điểm vào theo rule, không đồng nghĩa mã xấu. Xem mốc breakout/MA tại phiên đó và checklist |
| CHỜ BREAKOUT | Chưa lấy lại vùng/mốc cần vượt |
| CHỜ XÁC NHẬN | Còn thiếu volume/nến/giữ hỗ trợ; lý do ghi phần thiếu. Đã vượt giá chưa chắc đạt toàn bộ trigger |
| CHỜ VÙNG MUA | Có vùng/cap nhưng close chưa ở đó; chạm trong phiên chưa chứng minh trigger đã đạt |
| R:R CHƯA ĐỦ | So entry, SL, TP1 và cap sau phí. Cap dưới đáy entry nghĩa là chờ quay về chính vùng đó cũng chưa giải quyết được |
| BIÊN LỢI NHUẬN MỎNG | Chưa đủ % đang chọn và1 ATR tới TP1, ngay cả khi SL hẹp làm R:R nhìn đẹp |
| KHÔNG MUA ĐUỔI | Giá vượt cap/vùng hoặc mục tiêu kế hoạch cũ; cần sự kiện mới để có kế hoạch mới |

Bản mới báo phần thiếu trigger trước phần kinh tế lệnh. Do đó một số LOW_RR/LOW_REWARD trở thành CHỜ XÁC NHẬN, **không phải** được cho phép mua. Bảng Replay hiển thị thêm mốc entry/cap/SL/TP để không đọc nhầm việc đổi nhãn thành đổi cơ hội.

## Replay: kiểm tra đúng câu hỏi “hôm qua chờ, hôm nay đạt chưa?”

1. Nạp snapshot giá → Bàn giao dịch → Công cụ nghiên cứu → Replay giá.
2. Chọn mã, ngày và phân tích. Chọn kế hoạch trong danh sách; có thể ghim một kế hoạch khác primary nếu nó có ticket.
3. Bấm **Ghim Entry / SL / TP tại phiên này**.
4. Bấm **1 phiên→** hoặc chọn phiên sau rồi phân tích. Mốc ghim giữ nguyên.
5. Đọc trạng thái ghim, sự kiện giá kể từ phiên sau, rồi đối chiếu kết quả Scanner hiện tại. Nếu khác ID/mốc, đó là kế hoạch khác, không ghi đè lịch sử cũ.

Ghim là snapshot đối chiếu trong bộ nhớ giao diện; tải lại trang sẽ mất. Kết quả replay không ghi thành nhật ký quan sát thật và không tự tạo giao dịch.

Các kết quả của phần ghim gồm: đúng vùng/cap, dưới vùng, vượt cap, ngay từ đầu không có giá khả thi, từng vi phạm SL, từng chạm TP1, hết hạn hoặc đổi nguồn/cấu hình. Không hồi sinh kế hoạch sau khi SL bị vi phạm rồi giá hồi lại. Với rule không có kỳ hạn riêng, ghim không tự đặt một kỳ hạn tùy ý.

D1 chỉ biết OHLCV: cùng nến chạm entry/SL/TP không xác định được thứ tự. Vì vậy phần ghim báo các sự kiện, **không dựng lệnh khớp hoặc lợi nhuận**. Đúng giá còn cần trigger, dữ liệu và giới hạn thực thi của phiên đó.

**Lưu ý quan trọng:** MA/DG và các rule cũ vẫn là rule động tính lại theo phiên. Chỉ CONT-1 có cơ chế giữ episode trong Scanner ở lần phát hành này. Ghim Replay giúp đối chiếu các rule còn lại; chưa biến tất cả thành lệnh chờ bền vững.

## Kiểm chứng và giới hạn

- 483/483 test pass; TypeScript và production build pass. Build còn cảnh báo kích thước chunk lớn, không phải build error.
- Test mới: bất biến mốc CONT-1; hủy/expiry; không dùng nến tương lai hoặc D đang hình thành; TP dự phóng không phụ thuộc minRR; cản chính không bị bỏ qua; ghim sâu, không hồi sinh SL, loại nến tương lai, đổi cấu hình, sự kiện cùng nến và render phần giải thích.
- 12 snapshot giá thật đã lưu: Strength không đổi. Quyết định/ticket có thể khác theo chính sách mục tiêu mới; nhật ký kết quả dùng DESK-10, vẫn đọc/giữ lịch sử cũ và tiếp tục cohort Strength tương thích.
- 70 snapshot replay VIX/VND từ16/06 đến01/08/2025, cùng dữ liệu/cấu hình6%: trước và sau đều có3 snapshot BUY_NOW/PROBE. Đây là **số snapshot**, không phải3 lệnh độc lập.
- Ngày22/07/2025 VND: LOW_REWARD → BUY_NOW theo CONT-1. Ngày09/07 VIX: LOW_RR → WAIT_CONFIRMATION do vẫn thiếu trigger; VND vẫn WAIT_SETUP. Không tái dựng một lệnh mua ở09/07 để minh họa sóng tăng về sau.
- Mẫu VIX/VND được chọn sau khi đã biết diễn biến và dùng trong quá trình phát triển. Đây là chẩn đoán trong mẫu, không phải holdout hoặc bằng chứng hiệu quả đầu tư. Không có tìm kiếm tự động để chọn ngưỡng thắng nhất.
- Ngưỡng3 ATR,8 phiên,5/20 phiên và các recipe là giả thuyết kỹ thuật cần đánh giá thêm. Chưa chứng minh ít bỏ lỡ hơn, lợi nhuận tốt hơn hoặc giảm drawdown tại Việt Nam.
- Chưa kiểm tra thao tác tương tác trên Chrome người dùng. SSR, engine, worker build và test được kiểm tra; không tuyên bố đã kiểm tra tay toàn bộ giao diện.

Dữ liệu/chi tiết: `docs/entry-v143/{VIX,VND,VNINDEX,audit}.json`. Script: `npm run audit:entry143` (cần bản1.42 ở đường dẫn baseline trong script). Không gọi lại API khi chạy audit.

## Bản đồ file

- `src/trade-structure.ts`: TARGETS-3 và độ sâu phản ứng swing.
- `src/continuation.ts`: sự kiện cố định, projection, bản đồ cản theo ngày sự kiện.
- `src/execution.ts`: Entry/SL/TP1/TP2, phân loại cản, CONT-1 và reason.
- `src/model.ts`, `src/App.tsx`: cấu hình/chính sách, giải thích WAIT_SETUP, phiên bản.
- `src/Guidance.tsx`: cách đọc giá/cap và hạn chế của rule động.
- `src/replay/{pinned-plan.ts,PinnedPlan.tsx,Replay.tsx,worker.ts}`: ghim và đối chiếu.
- `src/desk/{engine.ts,cohort.ts}`: phân phiên bản kết quả và đọc cohort cũ.
- `tests/entry-v143.test.tsx`: test mới; hai assertion cũ cập nhật theo số plan/lý do trước sau.

## Tham khảo phương pháp

- Fidelity, ATR: https://www.fidelity.com/learning-center/trading-investing/technical-analysis/technical-indicator-guide/atr
- Fidelity, Getting Started with Technical Analysis: https://www.fidelity.com/bin-public/600_Fidelity_Com_English/documents/atp-classroom/slides/investments-webinar-getting-started-technical-analysis.pdf
- Fidelity, Exit Strategies: https://www.fidelity.com/learning-center/trading-investing/trading/exit-strategies

Các nguồn giải thích ATR, xác nhận breakout và cơ chế quản trị lệnh; không xác nhận các ngưỡng CONT-1/TARGETS-3 hoặc hiệu quả app tại VN.

## Chạy local

```powershell
npm ci
npm run dev -- --port 8081
```

Mở http://localhost:8081. Cấu hình biên lợi nhuận của người dùng được giữ khi tải cài đặt hợp lệ; TARGETS-3 là mặc định mới cho trường chưa có. Muốn so: đổi chính sách mục tiêu, giữ nguyên các cấu hình còn lại và chạy lại đúng ngày/mã. Các báo cáo đã chạy không tự tính lại.
