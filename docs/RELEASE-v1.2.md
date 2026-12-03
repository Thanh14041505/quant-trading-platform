# T+ Lab v1.2 — kế hoạch mới theo giá hiện tại, DG đa khung và MA–BB

## Sửa case OCB và R:R

Case báo lỗi: phiên 23/10/2026, OCB đóng 10,80 (nghìn VNĐ), trong khi vùng mua cũ quanh 9,91–10,04 và TP1/TP2 10,20/10,26 vẫn được vẽ. Các mức này nằm trên entry cũ nhưng đã bị giá hiện tại vượt qua. Đây là lỗi trình bày/tái sử dụng ticket hết hiệu lực, khác với lỗi TP nằm dưới chính entry.

v1.2:

- Chỉ nhận TP phía trên cả giá hiện tại và điểm vào hợp lệ. Các cản đã bị giá đóng cửa vượt qua không còn được gọi là TP của lệnh mua mới.
- Nếu giá chạy xa khỏi vùng vào, loại ticket khỏi bảng/chart và checklist. Không để “thăm dò đang tắt” che mất trạng thái ticket đã hết hiệu lực.
- Nếu cản gần nhất nằm ngay trong vùng entry kỹ thuật, thu hẹp mép trên vùng vào xuống dưới cản đó; không bỏ qua cản gần để chọn mục tiêu xa và làm đẹp R:R.
- Giữ nguyên TP cấu trúc; tính giá mua tối đa để đạt R:R ròng. Với `sellFactor=1−(phí bán+thuế+slippage)/100`, `buyFactor=1+(phí mua+slippage)/100`, `R=minRR`: `maxBuy = sellFactor × (TP1 + R×SL) / ((1+R) × buyFactor)`.
- Khi giá trong vùng, xét R:R sau phí tại giá D1 hiện tại. Không bắt toàn bộ vùng entry rộng phải có R:R đạt chuẩn ở tận mép cao nhất. Giá vượt maxBuy vẫn bị chặn; không hạ ngưỡng R:R hay tăng TP để tạo tín hiệu.
- Sizing vẫn lấy giá ở mép trên vùng để bảo thủ. Khi chờ pullback, mức mua cho phép là phần giao của vùng kỹ thuật với `price <= maxBuy`.

Đã tải VNDirect thật và tái hiện OCB: 1.428 nến có sẵn, đóng 10.800 VNĐ, bản mới trả EXTENDED, `ticket=null`, `row.tp1=null`, `row.tp2=null`. Regression fixture lưu trong tests, có benchmark và khóa ngày kiểm thử; không gọi mạng trong unit tests. Lịch sử OCB chưa đủ 129 tháng nên DG129 M là N/A.

## Vì sao không có mã mua/thăm dò?

Bản cũ chặn ngay theo R:R ở entryHigh, trước cả khi xét giá khớp thực tế. Đây là một nguyên nhân có thể loại mã ở phần thấp của vùng hỗ trợ dù R:R tại giá đó đủ tốt. Bản mới sửa bằng maxBuy và R:R thực tế như trên.

Các nguyên nhân khác vẫn có giá trị: chưa có nến/volume xác nhận, giá chạy xa vùng vào, thanh khoản/dữ liệu, vốn không đủ một lô, hoặc người dùng chưa bật thăm dò ngược xu hướng. Màn scanner có bảng chẩn đoán số mã theo trạng thái và top điều kiện còn thiếu; có nút bật đánh giá thăm dò (người dùng chủ động chọn). Không cam kết một phiên luôn phải có BUY.

## Ichimoku và Dao Găm

Bản cũ dùng mặc định cổ điển 9/26/52. Theo yêu cầu mới, mặc định hiện là:

- Tenkan 9, Kijun 17, Span B 26, displacement 26.
- DG65 = midpoint của high cao nhất / low thấp nhất trong 65 nến; DG129 tương tự 129 nến, KHÔNG phải SMA65/SMA129.
- Cùng công thức được tính riêng trên dữ liệu resample ngày / tuần / tháng. Không giả lập DG tháng bằng DG ngày, không giảm chu kỳ khi thiếu lịch sử.
- Mức mây tại nến hiện tại dùng Span tính từ `t−displacement`; không dùng mây tương lai để ra quyết định hiện tại.
- Tất cả chu kỳ mây có thể chỉnh trong Settings. Cách diễn giải “9/17/26” ở đây là T/K/SpanB; có biến thể dùng số 26 làm Chikou/displacement và SpanB33. Do chưa có script chart gốc của người dùng, app không tuyên bố hai biến thể tương đương hoặc đã tái tạo chính xác toàn bộ template Trịnh Phát.

Nguồn đối chiếu:

- Trịnh Phát, bài về lý thuyết số Ichimoku (nguồn tác giả): https://trinhphat.blogspot.com/2016/03/ichimoku-kinko-hyo-co-ien-phan-nang-cao.html
- Code Ichimoku công bố của Zenstock (nguồn triển khai tham khảo, có biến thể VN): https://zenstock.vn/bo-code-ichimoku-full-mien-phi-cho-amibroker
- Các repo tham khảo đã ghi revision trong RESEARCH.md. Công thức DG và cách xếp M > W > D trong app là cách triển khai minh bạch theo yêu cầu, chưa kiểm định xác suất thành công.

### Test và kháng cự

- Dung sai Settings chỉ nhận 1,5–2%, mặc định 2%.
- Test hợp lệ cần đáy ngày vào band quanh đường, đóng lại trên đường và vẫn trong band; đóng quá dưới band không được coi là entry thành công.
- Ưu tiên đường đang gần giá trong band trước, rồi xếp độ mạnh M > W > D. Đường mạnh xa giá có thể làm vùng chờ, không tự biến thành tín hiệu mua.
- DG/Kumo trên giá là kháng cự, dưới giá là hỗ trợ. TP vẫn xét cản gần nhất trước, đồng thời hiển thị khung/độ mạnh; không bỏ qua cản ngày để lấy mục tiêu tháng xa hơn.
- Khi giá còn dưới DG/Kumo mạnh và sát cản, hiển thị cảnh báo chốt/giảm khi test thất bại; phải vượt và retest mới đánh giá tiếp tục giữ.
- W/M hiện là giá trị cập nhật của chuỗi cuối cùng, có thể đang hình thành; app ghi rõ chỉ làm bối cảnh, xác nhận thực thi dựa vào ngày.

## Setup mới: DG_RETEST và MA_BB

Giữ bốn playbook cũ, bổ sung:

1. **DG_RETEST:** test/giữ DG trong band, nến đóng trên đường, đóng nửa trên biên nến, CMF không âm / có cầu / cạn cung. SMC/MA hỗ trợ bối cảnh. Nếu xu hướng MA50 chưa tăng thì chỉ thăm dò và phải bật opt-in; strong-bear / phân phối / phân kỳ âm vẫn có thể chặn.
2. **MA_BB:** ít nhất 4/5 nến gần SMA9/10/12 trong 2%, cụm MA không tách quá 2%, BB D1 thật sự nén. Có giữ nền bằng nến và CMF không âm, hoặc breakout đỉnh nền 5 phiên trước với RVOL >=1.2. SMC tăng/gần đáy và BB W/M thêm bối cảnh. Không yêu cầu một nến breakout lớn để xem xét mua nền đã giữ được MA.

BB dùng SMA20 và ±2 độ lệch chuẩn trên mỗi khung. Squeeze cần đủ >=20 mẫu width lịch sử và một trong hai: width ở <=20th percentile và <=75% median width 120 mẫu trước; hoặc width <=4% và không nở hơn median. Các ngưỡng là heuristic do app chọn, không phải xác suất hay quy chuẩn phổ quát. D/W/M đều được tính riêng; thiếu dữ liệu trả N/A.

## Kế hoạch đi vốn / thoát

Phần chi tiết có lời hướng dẫn cụ thể:

- Chờ pullback vùng nào / breakout giá nào và điều kiện xác nhận.
- Giá mua tối đa sau phí, số cổ phiếu, trần vốn/rủi ro.
- Phân bổ lô 100 theo 50/30/20 tổng khối lượng dự kiến; phần quá nhỏ được gộp, vị thế một lô không bị chia thành odd lot.
- Gia tăng chỉ khi retest giữ vùng / breakout xác nhận; phải tính lại R:R và rủi ro ở giá mới, không bình quân xuống dưới SL.
- SL cứng, TP1/TP2 và gợi ý chốt theo lô thực tế; không có TP2 thì dùng trailing thay vì bịa target.
- Nếu có hai nến ngày liên tiếp đóng dưới SMA10, cảnh báo giảm/thoát phần T+ đang giữ. Không coi một râu nến chạm MA là tín hiệu thoát hai phiên.
- Có cảnh báo cổ phiếu chưa về tài khoản, gap, thanh khoản: các mức là kế hoạch quản trị, không bảo đảm khớp.

## UI và dữ liệu

- Sáu thẻ chính, nút mở thêm trạng thái; bộ lọc kỹ thuật nằm trong phần nâng cao để tránh trải toàn bộ filter thành nhiều hàng thẻ lớn.
- Bộ lọc test DG M/W/D, gãy/sát cản DG, nền MA9/10/12, BB nén D/W/M, mất MA10.
- Bảng DG/Kumo và MA/BB trong chi tiết; chart có công tắc DG, mốc Kumo, SMA9/10/12 và BB D1. Mặc định không bật tất cả để tránh rối.
- API cho chọn 400/800/1000/2000/3000 D1. VNDirect phân trang tối đa 1000/page, có tổng ngân sách thời gian cho nguồn; trả số nến thực nhận và cảnh báo nếu thiếu. 3.000 phiên thường đủ hơn cho DG tháng nhưng mã niêm yết mới vẫn thiếu.
- Worker nhận delta feed thay vì toàn bộ snapshot đang lớn lên mỗi batch; sửa khởi tạo StrictMode để không bỏ sót feed đã restore. Không thêm fundamental hoặc cron.

## Xác minh v1.2

44 kiểm thử offline bao gồm fixture OCB, DG/Kumo đúng chu kỳ/shift, thiếu tháng không giả lập, BB/MA, lô đi vốn, maxBuy sau phí, cản nằm trong entry, TP đã bị vượt và phân trang nguồn. TypeScript/Vite build pass. Audit nguồn thật cho OCB/FPT/HPG/TCB/MBB/SSI đã chạy; chưa chạy lại toàn bộ universe 251 mã hay triển khai Vercel trong lượt này. Chưa có backtest lợi nhuận.
