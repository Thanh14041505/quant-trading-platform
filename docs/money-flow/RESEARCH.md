# Money Flow Intelligence — nghiên cứu và giới hạn áp dụng

Ngày nghiên cứu: 26/10/2026 (Việt Nam). Quy tắc MF-1.0 là giả thuyết thử nghiệm, không phải xác suất được hiệu chuẩn. ZIP đầu vào xác nhận package v1.24.0. Bản triển khai v1.25.0.

## Kết luận thiết kế

Không thể suy ra danh tính người mua từ nến ngày. “Tổ chức”, “cá nhân” là phân loại chủ thể; “đầu cơ” là hành vi/ý định. Ba khái niệm không phải ba lớp loại trừ nhau. Khối ngoại có thể có cá nhân và tổ chức; tự doanh chỉ là một tập con. Tổng giá trị khớp lệnh không phải tiền ròng chảy vào cổ phiếu: mỗi giao dịch có cả mua và bán.

Bản này giữ hai lớp: số quan sát trực tiếp có nguồn/thời gian; diễn giải OHLCV có quy tắc và phản chứng. Không có chart tỷ trọng tổ chức/cá nhân. Không hứa “sắp đánh lên”; chỉ có vùng cần xác nhận/phủ định. Không thêm xác suất hay điểm tổng hợp tự đặt. Mức bằng chứng là số nhóm lập luận đủ điều kiện, không phải độ tin cậy thống kê.

## Nguồn đã đọc và ý tưởng sử dụng

Các đường dẫn dưới đây là tài liệu gốc/chuyên môn; mã tham chiếu dùng trong bảng phương pháp.

- [S1] Cont, Kukanov, Stoikov, *The Price Impact of Order Book Events*, Journal of Financial Econometrics: https://arxiv.org/abs/1011.6402 — nghiên cứu 50 mã NYSE, phân tích order book và độ sâu. Có ích để phân biệt OFI thực với proxy daily; không chuyển hệ số ước lượng sang VN.
- [S2] Wyckoff Analytics, *Wyckoff Method*: https://www.wyckoffanalytics.com/wyckoff-method/ — quan hệ supply/demand, effort/result, spring và test; tài liệu phương pháp, không phải bằng chứng backtest cho Việt Nam.
- [S3] StockCharts, *Chaikin Money Flow*: https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-indicators/chaikin-money-flow-cmf — CLV×volume, cảnh báo gap.
- [S4] StockCharts, *Money Flow Index*: https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-indicators/money-flow-index-mfi — typical price và volume-weighted momentum.
- [S5] StockCharts, *On Balance Volume*: https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-indicators/on-balance-volume-obv — signed daily volume, phụ thuộc các nến volume đột biến.
- [S6] StockCharts, *Accumulation/Distribution Line*: https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-indicators/accumulation-distribution-line — tổng CLV×volume; CMF là biến thể chuẩn hóa cùng thông tin.
- [S7] NYU V-Lab, *Historical ILLIQ*: https://vlab.stern.nyu.edu/docs/liquidity/ILLIQ-HIST — |return|/traded value; bản này dùng VND theo tỷ và cửa sổ20, chỉ xấp xỉ với giá điều chỉnh×volume.
- [S8] Barber et al. (2024), *A (Sub)penny for Your Thoughts: Tracking Retail Investor Activity in TAQ*: https://onlinelibrary.wiley.com/doi/full/10.1111/jofi.13334 — nhận diện retail phụ thuộc microstructure và dữ liệu giao dịch cụ thể tại Mỹ. Không áp thuật toán subpenny vào OHLCV VN.
- [S9] HNX, công bố giao dịch tự doanh từ 20/05/2022: https://hnx.vn/vi-vn/chi-tiet-tin-60014419-0.html và trang thống kê https://www.hnx.vn/vi-vn/co-phieu-etfs/du-lieu-thi-truong-ny-thong-ke-gd.html — xác nhận có kênh công bố, không chứng minh có API miễn phí ổn định. Trang tin được tìm thấy qua chỉ mục; lần tải trực tiếp không thành công.
- [S10] SSI FastConnect Data, danh sách API: https://guide.ssi.com.vn/ssi-products/tieng-viet/fastconnect-data/danh-sach-cac-api — OHLC/daily stock, cần consumer ID/secret để lấy access token. Không gọi đó là nguồn vô điều kiện/không cần tài khoản.
- [S11] SSI, ý kiến chuyên gia về cấu trúc thị trường (05/12/2025): https://www.ssi.com.vn/tin-tuc/tin-tuc-su-kien-ssi/chuyen-gia-ssi-ky-vong-cua-nha-dau-tu-nuoc-ngoai-da-co-su-thay-doi — bối cảnh thông tin bất cân xứng và vai trò cá nhân; không dùng số liệu toàn thị trường để gán tỷ trọng cho một mã.

## Phương pháp được chọn / không chọn

| Phương pháp / luận điểm | Dữ liệu / công thức hay quy tắc trong bản này | Độ trễ | Dễ sai / điều kiện áp dụng |
|---|---|---|---|
| OFI / price impact [S1] | OFI cần thay đổi bid/ask, size, đặt/hủy/khớp và depth. **Không triển khai OFI từ nến**. Daily effort/result chỉ proxy khác. | tick → khoảng lấy mẫu | Volume lớn không biết aggressive side, hidden liquidity hoặc chủ thể; price impact thấp chưa chứng minh tổ chức hấp thụ. |
| Effort/result, hấp thụ [S2] | ≥2/5 nến tại đáy vùng±tolerance; volume≥1.3×20 nến trước; spread≤1.3 ATR; close≥60% range, giữ đáy và close≥99.5% close trước. | nhận diện sau close, nhìn5 nến | Hai chiều giao dịch, giao dịch chéo, cơ cấu chỉ số, tin tức và giới hạn giá; bằng chứng lặp lại vẫn không định danh người mua. |
| Volume dry-up [S2] | mean(volume5)/mean(volume20 trước)<0.75; leader nghỉ cần giữ biên, |return5|<4% và bối cảnh MA/RS tốt. |5 nến| Cạn cầu cũng ít volume; intraday volume thấp không được coi là cạn cung. |
| Trading range / Wyckoff [S2] | Tìm suffix từ pivot đã xác nhận: scales min/max15–90,40–220,80–500 nến; pivot right3/5/8. ≥2 lần chạm mỗi biên, tolerance=max(0.6 ATR20 đơn giản,0.8% giá trước), width≥3ATR & ≥4tolerance, width/mid≤50%, containment≥85%, biên phải còn được kiểm thử gần đây. Chọn vùng bền nhất trong scale; không lấy mọi mã vào pha A–E. |right3/5/8, biên chỉ từ nến trước sự kiện| Quy mô là dải tìm kiếm, không phải hộp cố định. Vùng có thể đổi khi pivot mới được xác nhận; vùng mới không được vẽ ngược thành vùng đã biết trong quá khứ. |
| Spring / upthrust [S2] | Low<biên−0.2tolerance rồi close>biên và close position≥65%; upthrust đối xứng≤35%. **Ứng viên**, chưa xác nhận Spring/Upthrust hay LPS. Không ép volume phải cao vì spring có thể ít volume. |close hôm đó, chờ phản ứng sau| Hồi kỹ thuật sau breakdown, news/gap, trần/sàn; cần giữ/test lại vùng. Không tự sinh lệnh mua từ spring một nến. |
| Breakout / SOS, SOW [S2] | Close vượt biên+0.3tolerance từ trong biên, RVOL≥1.3 và close position≥65%; SOW đối xứng. Retest2–10 nến giữ biên cũ, volume<80% bình quân và thấp hơn nến sự kiện, close xanh và cao hơn close trước. |close; test trễ2–10| RVOL không phân biệt cơ cấu/đầu cơ; close dưới biên cũ−0.3tolerance trong10 nến là failed breakout. Mỗi sự kiện dùng biên đóng băng ở thời điểm nó xảy ra. |
| Relative strength, leadership | RS_h=100×[(C_t/C_t-h)/(B_t/B_t-h)−1], h20/60/120 D hoặc20 W. Phải đủ mọi endpoint cùng phiên; thiếu thì N/A. Leading thêm MA20>MA50 không giảm và CMF>0.05. Peers: return mã−median ≥3 mã khác cùng ngành, cùng endpoints. |h nến bối cảnh,5 nến slope MA| RS tốt có thể vì index giảm; leadership không phải điểm mua. Peers chỉ là mẫu đã scan, không đại diện toàn ngành. Weekly peer comparison tạm N/A. |
| CMF [S3] | CLV=(2C−H−L)/(H−L); CMF20=sum(CLV×V)/sum(V). Δ5=CMF_t−CMF_t-5; ±0.05 là deadband thử nghiệm. H=L: CLV0; toàn volume0: new balance N/A. |20 nến,so sánh5| Gap-down đóng cao trong range vẫn CMF dương; đóng thấp dù gap-up có thể CMF âm. Không biết net capital hoặc định danh. |
| OBV [S5] | OBV_t=OBV_t-1+sign(C_t−C_t-1)×V_t; balance20=ΔOBV20/sum(V20), tránh chia theo gốc OBV tùy ý. |20 nến| Đổi giá nhỏ gán toàn volume cùng dấu; volume spike, corporate action và ngày không giao dịch làm méo. |
| A/D [S6] | AD=sum(CLV×V); balance20=ΔAD20/sum(V20), **bằng CMF20** theo cùng cửa sổ. Chỉ hiển thị minh bạch, không cộng phiếu. |20 nến| Không phải advance/decline breadth; cùng nhược điểm CLV và CMF. |
| MFI [S4] | TP=(H+L+C)/3; positive/negative flow theo TP tăng/giảm ×volume; MFI=100−100/(1+positive14/negative14). Tái dùng features hiện có, không thêm phiếu; không dùng ngưỡng80/20 để tự mua/bán. |14 nến| Overbought kéo dài, chuỗi phẳng/zero flow. Bộ cũ trả100 khi negative0 kể cả positive0; bản mới hiển thị N/A nếu cả cửa sổ volume0 và không dùng MFI cho nhãn. |
| Phân phối / suy yếu | Mất MA20/50 hoặc breakout fail là suy yếu. Chỉ gọi dấu hiệu phân phối khi thêm CMF<−0.05 và≥2/5 nến giảm volume≥1.3× đóng≤35% range. |sau close,5–50 nến| Không có mua gom ≠ bán ra. Giảm kỹ thuật có thể hồi; không suy ra insider xả. |
| Rủi ro đầu cơ / thanh khoản [S7] | Nhãn thận trọng “biến động/rủi ro cao”: stretch=(C−MA20)/ATR>3, ATR/C>6%, value20 xấp xỉ<0.5tỷ hoặc volume0. ILLIQ20=mean(|return|/(C×V/1e9)) khi đủ20 quan sát có volume. |14–20 nến| Không có freefloat/turnover, margin, order book: chưa đo được ý định đầu cơ. Ngưỡng khác sàn/sector chưa hiệu chuẩn. |

Các ngưỡng trên là lựa chọn kỹ thuật **của dự án**, không phải hệ số được công trình gốc xác nhận cho Việt Nam. Các cửa sổ FLOW tương quan chỉ được tính thành một nhóm. Bằng chứng trái chiều luôn giữ lại dù nhãn thuận đang đạt.

## Khảo sát nguồn — kết quả thật

Xem `data-probes.json`, `probe-*.txt`, `provider-comparison.json`; timestamp là thời gian gọi thật, không phải dữ liệu mô phỏng.

| Nguồn | Kiểm tra / đơn vị / lịch sử | Trạng thái tích hợp |
|---|---|---|
| VNDirect v4 stock_prices | HTTP200 cho TCB; raw close33.95×1000=33,950 VNĐ; nmVolume9,215,800 CP, nmValue312,961,535,000 VNĐ; ptVolume395,000 CP, ptValue13,350,000,000 VNĐ. Ngày26/10 lúc11:30:19 là **chưa đóng phiên**. Phân trang thử size400 trả400 nến; size3 cho totalElements2098 tại lúc gọi. Đã so raw average×1000×nmVolume xấp xỉ nmValue. | Giá cũ giữ nguyên adapter; giữ tối đa60 dòng activity từ **cùng response**, không tải lại. Phân tích mới loại daily hôm nay trước16h VN. Không bảo đảm tất cả mã có đủ trường. |
| VPS TradingView history | Probe ngắn HTTP200 với arrays t/o/h/l/c/v và s=ok. Lượt adapter400 sau đó timeout8s; không tuyên bố SLA hoặc khả năng truy cập ổn định. | Tái dùng fallback cũ; không có activity trực tiếp, giữ N/A, không bù bằng0. |
| VNDirect foreigns thử nghiệm | HTTP500 FFv4-UNKNOWN / all shards failed. Endpoint thử không phải API đã xác nhận schema; lỗi này không chứng minh nhà cung cấp không có khối ngoại ở endpoint khác. | Không tích hợp, không đoán field/đơn vị hoặc dựng net foreign. |
| HNX | Có tài liệu công bố tự doanh [S9]; request trực tiếp503, search fetch timeout. Chưa xác nhận response machine-readable, lịch sử từng mã và đơn vị. | Không scrape/integrate vào số liệu trực tiếp. |
| SSI FastConnect [S10] | Tài liệu mô tả token consumerID/secret và API thị trường. Chưa có credential hay response thực tế trong phiên. | Chưa tích hợp. Không đưa key vào client. |
| Phân loại tổ chức/cá nhân | Không có nguồn xác minh được trong lần này. | N/A, không tạo tỷ trọng hoặc nội suy từ ngoại/tự doanh. |

API công khai truy cập được không đồng nghĩa được phép tái phân phối không giới hạn. Chưa xác minh quota/SLA/quyền sử dụng thương mại của VNDirect/VPS; không bịa “60 calls/phút” từ Vnstock vì app không dùng Vnstock. Giữ cache90s, request tối đa4 mã, server concurrency4, cooldown429. Hoạt động Money Flow không gọi thêm endpoint; chỉ tái dùng snapshot. Độ trễ theo timestamps provider; không gọi nến ngày là tick realtime.

## Thí nghiệm và những bước chưa thể kết luận

- Tests nhân quả so cùng prefix khi full future tồn tại; range pivot chỉ nhận sau right bars; không vẽ sự kiện cũ theo biên hôm nay. Weekly giữ thứ Sáu đã chốt hoặc tuần trước được chứng minh bởi nến tuần kế tiếp; tuần nghỉ lễ có thể xác nhận chậm.
- Event study: mua open phiên kế sau signal close, long, 5/10/20/40 phiên; dùng Settings cho phí/tax/slippage; lô100 và capacity≤5% volume20, entry/exit. Volume phiên thực thi là screen khả thi ex-post; không dùng cho signal. Không mô hình đầy đủ trần/sàn, queue, giá mở cửa không khớp được.
- Tách70/30, purge path vượt split; de-cluster40 phiên mỗi nhánh. Đối chứng không có tag cùng mã khác ngày, chưa matched market-regime; chỉ là comparator mô tả. Benchmark VNINDEX forward cùng endpoint chỉ khi có dữ liệu.
- Báo `n`, censored, skipped và ngưỡng30 mẫu mỗi nhánh; ngưỡng này không phải đủ điều kiện thống kê tự động. Chưa có bootstrap/confidence interval hoặc kiểm định multiple hypotheses. Không chọn nhãn có kết quả test đẹp nhất để tuyên bố thành công.
- Dữ liệu captured mới có thể là lịch sử điều chỉnh lại theo corporate actions. Không có point-in-time adjustment factors/universe delisted; tồn tại survivorship và selection bias. Historical split không phải holdout chưa từng xem.
- Bước tiếp theo để đánh giá lợi thế: khóa MF-1.0 và universe/chi phí trước; thu snapshot các phiên sau theo thời gian thật; đánh giá stratified theo sàn, thanh khoản, regime và sector; chỉ đổi ngưỡng trên development set, giữ tập thời gian mới riêng. Bản này chưa tự tinh chỉnh theo kết quả test.
