# Đọc vùng mua, SL và TP sau chi phí

## Một ca có thể kiểm tra ngay

Trong mẫu NAB ngày 21/01/2026, giá D1 là 12.207 đ, hỗ trợ cho SL 12.002,43 đ và cản đầu 12.416 đ. Dùng HOSE, phí mỗi chiều 0,15%, thuế bán 0,1% và trượt giá mỗi chiều 0,1%.

| Mốc | Giá khớp mô hình | Tiền sau phí trên 1 cp |
|---|---:|---:|
| Mua ở giá D1 | 12.250 | chi 12.268,375 |
| Bán tại cản đầu | 12.400 | thu 12.369 |
| Bán khi chạm SL | 11.950 | thu 11.920,125 |

Theo hai mốc này, mỗi cổ phiếu lãi 100,625 đ nếu tới cản hoặc lỗ 348,25 đ nếu dừng đúng kế hoạch. Tỷ số lãi/lỗ ròng chỉ **0,29R**. Yêu cầu lãi ròng 4% của pullback cho phép mua tối đa 11.800 đ. Đáy kỹ thuật đã làm tròn là 12.200 đ. Hai điều kiện không giao nhau nên **không có vùng mua** và khối lượng bằng 0. Con số 11.800 chỉ giải thích vì sao loại kèo, tuyệt đối tránh đặt lệnh dưới SL dựa vào nó.

Bản cũ cũng chặn ca này ở T+. Vấn đề là nhiều màn hình vẫn hiển thị vùng kỹ thuật và cản gần dưới dạng Entry/TP. Có ca khác thực sự qua được bộ lọc cũ, như BSR ngày 13/01/2026 với SL thấp hơn giá hơn 20% và mục tiêu dự phóng.

## Checklist để review

- [x] Vùng kỹ thuật, vùng mua khả thi, trạng thái xác nhận và lý do loại được tách riêng.
- [x] Trần mua dùng R:R ròng, lãi tối thiểu, ATR, lỗ tối đa, sàn, bước giá, phí, thuế và trượt giá.
- [x] SL theo cấu trúc, đáy retest đã xác nhận, hạn mức vốn và lô 100 cp. Có tình huống gap qua SL.
- [x] Phân loại cản theo phản ứng cung, giữ cản gần, chặn mua nếu chỉ có dự phóng. TP2 không tham gia phép tính R:R để mua.
- [x] Ba chế độ, ngưỡng theo nhóm, ngoại lệ sàn theo mã, T+ nhanh có mục tiêu riêng.
- [x] Scanner, biểu đồ, T+, nghiên cứu theo khung, nền, đảo chiều, Hold, cảnh báo, Replay và CSV cùng phân biệt mốc quan sát với vùng đủ biên.
- [x] Thử thay giá mua, SL, TP1 trong kế hoạch. Xem R:R, ngưỡng giá bán cần thiết và tỷ lệ thắng hòa vốn theo hai kết quả.
- [x] Khóa điều kiện lúc phát tín hiệu. Kiểm tra lại chi phí khớp, ưu tiên SL, bỏ qua TP sớm, xử lý bán muộn và phiên khóa.
- [x] Sổ forward theo nhóm, số lần quay lại vùng, R thực nhận, MAE/MFE và so sánh bốn kịch bản.
- [x] Kiểm thử hồi quy NAB, BSR, ranh giới bước giá, chốt từng phần, dừng lỗ động và so sánh trên dữ liệu mẫu.

## Chọn chế độ trong Cài đặt bàn giao dịch

- **Cân bằng** là mặc định. Mỗi nhóm có ngưỡng riêng trong [entry-pricing.ts](../src/entry-pricing.ts).
- **Chặt** nâng các ngưỡng lên ít nhất 2R và 5% ròng, trừ T+ nhanh.
- **So sánh v1.113** khôi phục công thức xác định vùng giá cũ. Giao diện mới và quy tắc loại TP chưa thể bán vẫn áp dụng.
- Mặc định HOSE. Nhập ngoại lệ mỗi mã một dòng như `CEO,HNX` hoặc `MML,UPCOM`. HOSE áp dụng bước 10, 50, 100 đ ở các dải dưới 10.000, dưới 50.000 và từ 50.000 đ. HNX và UPCoM dùng 100 đ. Dữ liệu giá điều chỉnh có thể nằm giữa hai bước. Hãy kiểm tra lại giá giao dịch và sàn trước khi dùng.

| Nhóm | R:R ròng tối thiểu | Lãi ròng tối thiểu | Lỗ ròng tối đa | Từ giá khớp tới SL |
|---|---:|---:|---:|---:|
| Vượt nền / tiếp diễn | 1,8 | 5% | 7% | 2,5 ATR |
| Pullback / kiểm thử | 1,5 | 4% | 6% | 2 ATR |
| Swing | 2 | 7% | 10% | 3 ATR |
| Thăm dò / đảo chiều | 1,5 | 3% | 6% | 2 ATR |
| T+ nhanh | 1,3 | 3% | 4% | 1,5 ATR |
| Nền tích lũy | 1,5 | 5% | 10% | 3 ATR |
| Hold theo vùng hỗ trợ | 2 | 10% | 15% | Không chặn theo ATR |

Các ngưỡng là giả thuyết để kiểm định. Giữ ngưỡng R:R người dùng nếu cao hơn mức của nhóm. Thăm dò dùng cấu hình R:R thăm dò. T+ nhanh có mục tiêu 3% riêng, kiểm tra cả bước giá cần thiết để đạt mức này trước cản. Hold W/M còn có phần đánh giá hỗ trợ tham chiếu độc lập với bộ lọc vùng mua.

## Cách tính

1. Dùng cấu trúc để xác định vùng kỹ thuật, mốc vô hiệu và cản. Chỉ thay đáy cũ bằng đáy kiểm thử khi nến đã đóng, giữ mốc, đạt điều kiện [heldRetest](../src/risk-levels.ts) và SL gốc xa hơn 2 ATR. Đệm là mức lớn hơn giữa 0,5 ATR và 0,5% hỗ trợ. Quy tắc mới áp dụng thêm cho pullback và BREAK_RETEST. CONT-1 giữ mốc tại phiên hình thành.
2. Với danh sách cản trên Scanner, phản ứng cung đã xác nhận trong 40 phiên đóng có thể nâng mức cảnh báo. Giữ chính sách phân loại cản, xét mép gần của vùng TP1. TP2 và mục tiêu dự phóng chỉ để tham khảo. Trường hợp chỉ có dự phóng không được mua ở hai chế độ mới.
3. Gọi B là tiền mua một cổ phiếu đã cộng phí. T và S là tiền bán ròng tại TP1 và SL. Trượt giá áp dụng một lần, làm tròn khớp mua lên và khớp bán xuống trước khi tính phí và thuế. R:R ròng bằng (T − B) / (B − S). Với yêu cầu r lần rủi ro, lãi tối thiểu g và lỗ tối đa d dưới dạng số thập phân, trần chi phí mua là giá nhỏ nhất trong ba mức **(T + rS)/(1 + r)**, **T/(1 + g)** và **S/(1 − d)**.
4. Đảo ngược phí mua, bước giá và trượt giá để tìm giá đặt tối đa. Kiểm tra thêm khoảng SL theo ATR, biên gộp do người dùng chọn, dư địa 1 ATR nếu có và mép trên vùng kỹ thuật. Đáy mua là bước giá đầu tiên từ đáy kỹ thuật và sàn giá lọc. Nếu không còn giao, chờ cấu trúc mới.
5. Khối lượng theo trần mua là số lô 100 cp nguyên thỏa đồng thời ngân sách lỗ và giới hạn vốn. Thăm dò dùng 50% ngân sách rủi ro. Mô phỏng giá bán thấp hơn SL 3% trong phần kế hoạch giúp thấy hậu quả của gap. Lỗ có thể lớn hơn nếu không bán được.
6. Vùng giá chỉ là điều kiện cần. Vẫn kiểm tra nến, thanh khoản, thị trường, xác nhận và các điều kiện Focus. Sổ theo dõi cố định quy tắc lúc phát, xét giá mở phiên sau, dùng T+3 bảo thủ, giữ yêu cầu thoát do SL và bỏ qua TP không bán được. Nếu cùng nến chạm cả hai, ưu tiên SL. T+ nhanh dùng giá đóng phiên thứ ba sau tín hiệu làm đại diện chiều T+2 tính từ ngày mua.

## Đối chiếu lại

Chạy sau `npm ci` với Node 24.

```sh
node --import tsx --test tests/entry-pricing.test.ts tests/forward-reliability.test.tsx
node --import tsx scripts/audit-entry-pricing.ts 252 CLASSIC BALANCED STRICT
```

Mỗi ngày lấy tối đa 800 nến tới ngày đó trong [mẫu 12 mã](entry-audit/provider-sample.json), chạy Scanner và T+ với VNINDEX lúc 16 giờ 30 Việt Nam. Chỉ sau khi cố định tín hiệu mới đọc 10 phiên tiếp theo. Để so sánh cùng cơ sở, tính lại R:R ở trần của mọi chế độ theo cùng mô hình khớp HOSE. Mẫu có giá điều chỉnh, thiếu thông tin sàn lịch sử. Không suy rộng cho toàn thị trường.

| Cơ chế | READY + thăm dò | R:R bình quân tại trần | Chỉ có dự phóng | Lỗ tới SL trên 10% | Khớp mở cửa |
|---|---:|---:|---:|---:|---:|
| v1.113 | 9 + 1 | 1,86 | 2 | 2 | 2 |
| Cân bằng | 4 + 0 | 2,41 | 0 | 0 | 0 |
| Chặt | 3 + 0 | 2,69 | 0 | 0 | 0 |

Cả bốn phiên sau tín hiệu Cân bằng đều mở trên trần mua rồi quay lại vùng trong ngày. Ba ca thuộc DPR và một ca thuộc POW. Nến OHLCV không chứng minh thứ tự khớp hay thanh khoản tại giá đặt. Sổ vẫn ghi không khớp. Tín hiệu trùng mã và thời gian có thể phụ thuộc lẫn nhau. **Chưa có dữ liệu để kết luận lợi nhuận tăng.**

Khi có thêm lệnh, so sánh số tín hiệu, số khớp, số lần SL bị hoãn, TP1 trước SL, MAE/MFE và R thực nhận trung bình theo nhóm, sau đó kiểm tra trên giai đoạn khác. R thực nhận bằng % lãi/lỗ ròng chia cho % rủi ro ban đầu tại giá khớp. Sổ chính dùng thoát toàn bộ tại TP1.

## So sánh cách vào và thoát

Mở **Sổ forward → So sánh cách vào và chốt lời**. Chỉ dùng tín hiệu đã lưu đủ điều kiện tính giá mới, không bổ sung giả định vào bản ghi cũ.

| Kịch bản | Điều kiện |
|---|---|
| Mở cửa | Chỉ mua nếu mở phiên sau trong vùng và khớp dự kiến vẫn đạt ngưỡng. |
| Chờ về vùng | Thêm trường hợp mở trên trần mua, thấp hơn TP1, không gap quá 2,5% so với giá phiên tín hiệu và đáy xuyên qua trần. Giả định mua tại trần cộng trượt giá. Hết phiên lệnh hết hiệu lực. |
| Chờ về vùng + chia lô | Cùng quy tắc vào. Tại TP1, bán một nửa số lô làm tròn xuống nếu có ít nhất hai lô và đủ ATR14. Từ phiên sau, giữ SL không giảm, nâng theo đỉnh từ khi mua trừ 3 ATR14, tối đa tới giá đóng cửa. TP2 phải là cản quan sát độc lập và phiên trước phải đóng từ TP1 trở lên. |
| Chờ về vùng + trượt giá ×2 | Nhân đôi trượt giá hai chiều, kiểm tra lại điều kiện trên cùng vùng gốc. Không nới trần để tăng số lệnh. |

Giá chạm đúng trần khi mở cao hơn chưa đủ để giả lập mua. Nếu phiên vào xuyên cả SL, vẫn giữ yêu cầu thoát. Chỉ cập nhật ATR từ nến đã đóng. Không dùng đỉnh nến vừa chạm TP1 để giả lập bán TP2 ngay trong ngày. Khi còn một lô, không đủ ATR hoặc đã đến hạn đánh giá thì thoát toàn bộ. Kịch bản mô phỏng không thay đổi sổ chính.

## Tài liệu tham chiếu

- [CME về vị trí SL và khối lượng](https://www.cmegroup.com/education/courses/trade-and-risk-management/proper-position-size.html) và [Fidelity về ATR](https://www.fidelity.com/learning-center/trading-investing/technical-analysis/technical-indicator-guide/atr).
- [StockCharts về hỗ trợ và kháng cự](https://chartschool.stockcharts.com/table-of-contents/chart-analysis/support-and-resistance) và [Chandelier Exit](https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-overlays/chandelier-exit). Mô phỏng ở đây dùng ATR14 và đỉnh từ khi mua.
- [TradingView về mô phỏng khớp, phí, trượt giá và thoát từng phần](https://www.tradingview.com/pine-script-docs/concepts/strategies/). Các ngưỡng trong bảng là lựa chọn của ứng dụng.

## PRICE-2 và WF-1

- [x] Validation giữ sàn của ticket. Thứ tự ưu tiên là sàn ghi riêng cho lần thử, ngoại lệ mã trong Cài đặt, danh sách tải thủ công từ nguồn niêm yết, rồi sàn mặc định. Danh mục sàn hiện tại có thể khác quá khứ.
- [x] Hồ sơ riêng cho từng chiến thuật. Đệm ATR bắt đầu từ SL cấu trúc mỗi lần tính. Biên rủi ro quá rộng sẽ loại vùng mua. T+ nhanh vẫn giữ kỳ riêng và mục tiêu 3% ròng.
- [x] Điểm cản tối đa 100 gồm 45 cho các đợt từ chối đã xác nhận, 20 cho khối lượng, 15 cho độ gần thời gian và 20 cho hợp lưu D/W/M. Không bỏ cản thực chỉ vì điểm thấp.
- [x] Sổ forward có phân vị MFE và độ lớn MAE, khoảng Wilson cho TP và các mốc R. Ước lượng trước lệnh dùng cùng playbook, nhóm và chế độ thị trường, chỉ với kết quả biết trước phiên đang xét. Mẫu dưới 30 chỉ báo độ phủ.
- [x] Mỗi cửa sổ WF-1 chọn bộ lọc R:R và cách thoát trên 120 phiên, rồi khóa và đánh giá 40 phiên tiếp theo. Cắt bỏ tín hiệu có kỳ 10 phiên chạm cửa sổ kế tiếp. Cần ít nhất 200 phiên xét ngoài 249 phiên khởi tạo với cấu hình mặc định. So sánh trên cùng cặp ticket khớp. Lệnh kẹt, lệch lịch, chưa đủ kỳ và không khớp không góp vào PnL. Không tái tạo tín hiệu bị loại bởi chiến lược gốc.
- [x] Sổ forward và tài khoản Scanner chia lô theo tỷ lệ gốc. Không dùng TP2 dự phóng. Chỉ có một lần chốt trên một nến. Tài khoản còn kiểm tra tiền, ngày thanh toán và thanh khoản nên có thể khác sổ forward.
- [x] Gợi ý theo nhóm được tạo từ các kỳ OOS đã quan sát. Đó là giả thuyết cần kiểm tra thêm. Mốc lọc R:R tại giá tín hiệu có thể khác chạy lại với trần mua tính lại. Không tự ghi đè cấu hình. WF-1 không dùng 20% cuối để chọn tham số. Các bảng kiểm định cố định khác vẫn có thể hiển thị đoạn này.
