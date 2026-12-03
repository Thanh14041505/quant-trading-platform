> **Cập nhật v1.1:** tài liệu dưới đây ghi lại nghiên cứu ban đầu. Lớp thực thi mới đã có thêm dấu ấn từ Web ChatGPT/Grok/Live; xem [RELEASE-v1.1.md](RELEASE-v1.1.md) để biết thay đổi chính xác. Score bảng hiện là Evidence của playbook, consensus chỉ tham khảo.

# Nguồn tham khảo và quyết định triển khai

Đọc code từ cả 5 repository ngày 25/10/2026. Không sửa hoặc push vào repo nào. Đây là project độc lập.

| Repo / revision tham khảo | Code đã đối chiếu | Kế thừa và thay đổi |
|---|---|---|
| [quant-trading-web-chatgpt](https://github.com/Thanh14041505/quant-trading-web-chatgpt/tree/e4340a77a23f1543c9a3afa9116d625896749272) | `src/quant/tplus/tplus-engine.ts`, T+ page, settings, `_vnstock_util.py` | Bố cục bảng rõ ràng, cấu hình secret server. Không mang fundamental/vnstock SDK; không lấy target cứng của engine. |
| [quant-trading-web-grok](https://github.com/Thanh14041505/quant-trading-web-grok/tree/fefa753624751fed0e48966550a27ee2ec31e3ac) | Settings page, `tplusRisk.ts`, `tplusSetups.ts`, `_vndirect_util.py` | Nhập/lưu danh sách, tùy chỉnh vốn/rủi ro, setup-aware. Giữ R:R thấp đúng thực tế thay vì ép TP cao. |
| [quant-trading-stock-scanner](https://github.com/Thanh14041505/quant-trading-stock-scanner/tree/6c076f48903f7045f003ba5095932c154d622d7a) | Strategy wrappers 01–06/08/09, mapping, `ui/charts.py` | Các family chiến thuật, drilldown theo chiến thuật, swing high/low xác nhận. Loại S7. Không nhúng nguyên notebook Python/legacy engine: có API/hold/fundamental và target floors không phù hợp app nhẹ này. |
| [live_stock_scan](https://github.com/Thanh14041505/live_stock_scan/tree/80ff23ea9f578cdc0d3abb4b2912c486e38e746b) | `app.py`, `vn_quant/engine.py`, `vn_quant/smc.py` | Các cột Trend, flow, Ichimoku, VSA, PK RSI; dùng chỉ báo kỹ thuật từ giá/volume, không tuyên bố nhận diện chính xác dòng tiền tổ chức. |
| [quorum-grok](https://github.com/Thanh14041505/quorum-grok/tree/f361232bbe27a6aa566bd0a3cf2dfe9469c3d3f0) | Quant modules/strategies, fetch.server, consensus/trade-plan, scanner table, detail, SMC chart | Nền TypeScript engine, SMC swing lớn và OTE/W/M, 20D sparkline, setup-aware synthesis, filter SMC Longs. UI mới và API độc lập; bỏ auth/holdings/database/PWA của app gốc. |

## Các điểm sửa có chủ đích

- Quorum tải cả VNDirect và VPS cho từng mã ngay cả khi nguồn đầu hợp lệ. Bản này gọi nguồn thứ hai khi cần; giảm lượt gọi/độ trễ. Không hứa tốc độ realtime hoặc SLA của bên thứ ba.
- VNDIRECT `sort=date:desc` tránh nhận các phiên cũ nhất khi giới hạn size.
- Quorum xuất ZigZag ở vị trí đỉnh/đáy nhưng không ghi thời điểm chốt; walk BOS/CHoCH có thể dùng pivot trước khi thực sự xác nhận. Bổ sung `confirmedI`; chart vẫn đặt điểm tại vị trí cực trị, engine chỉ dùng từ bar xác nhận.
- Retest không tự tính chính cây nến tạo swing low là một lần kiểm định lại thành công; bắt đầu tìm sau bar xác nhận.
- Không lấy median entry/SL/TP từ nhiều chiến thuật. Một ticket chọn đúng một cấu trúc; phí/slippage tính nhất quán cùng entry.
- TP theo swing highs hoặc measured move được gắn nhãn. Target không được tăng để thỏa min R:R/min lãi. Raw chiến thuật kế thừa vẫn có target tham chiếu nội bộ, nhưng các mức đó không hiển thị thành execution plan.
- M1 Ichimoku cần 78 tháng để có mây đầy đủ ở hiện tại. Với 1.000 D1 chỉ khoảng 47–50 tháng, app ghi N/A/cảnh báo, không coi dữ liệu thiếu là xác nhận.
- Đồng thuận 6 chiến thuật có tương quan mạnh vì dùng chung dữ liệu/chỉ báo; số phiếu không phải 6 quan sát thống kê độc lập.
- Không dùng S7 trong engine, bundle hoặc voting. ID S8/S9 vẫn giữ để truy vết nguồn Quorum.

## ID chiến thuật không phải bản port 1:1 của Python scanner

Quorum đã tổ chức lại các notebook thành 6 góc nhìn TypeScript. Bản này kế thừa hệ đó và đối chiếu family logic của Python scanner; **không tuyên bố parity tuyệt đối với S1–S6 notebook gốc**.

| ID app | Nội dung |
|---|---|
| S1 | Daily Pulse: trend/momentum/flow/structure/relative strength |
| S2 | Ichimoku D/W/M |
| S3 | VSA Smart Money |
| S4 | Volume Profile / value areas |
| S5 | Multi-Factor / regime-adjusted ranking |
| S6 | RSI Composite divergence, pivots xác nhận |
| S8 | Tape: cấu trúc, effort/result, compression |
| S9 | SMC khung lớn / Fibonacci / OB / FVG |

Score app dùng Daily Pulse để xếp hạng, không trộn điểm các chiến thuật có thang đo khác nhau. Call ở bảng là bộ lọc thực thi mới của T+ Lab, được tách khỏi tín hiệu thô của từng chiến thuật.

## Những giới hạn có thể tác động kết quả

- Vẫn là heuristic kế thừa, chưa có kiểm định lợi nhuận. SMC có thể thay đổi khi thêm nến và khi dữ liệu adjusted thay đổi sau corporate actions.
- Nến ngày không biết thứ tự high/low bên trong cùng phiên; ZigZag % có giả định khi một bar đủ rộng vừa tạo extreme vừa xác nhận reversal.
- VP dựng từ OHLCV ngày là xấp xỉ; CMF/OBV/VSA là proxy dòng tiền, không phải dữ liệu lệnh tổ chức thực.
- Trading calendar dùng ngưỡng ngày lịch; kỳ nghỉ dài có thể bị đánh stale dù feed đúng.
- Preset là danh sách tham khảo tĩnh, không tự đồng bộ listing/delisting.
- Chart SVG có hover/chọn cửa sổ/layer toggles; không phải full TradingView, chưa có intraday, drawing tools hoặc drag-pan.
- Nguồn giá public có thể đổi schema/rate limits. Giá mua hiện tại trong app là close/latest daily bar; không đồng bộ với bảng điện broker theo tick.
