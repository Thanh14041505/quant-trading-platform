# QuantLens v1.136.0

[QuantLens giúp trả lời những câu hỏi nào?](docs/agent/nhu-cau.md) · [Vì sao có tín hiệu hồi nhưng chưa có vé mua?](docs/agent/doi-chieu-co-hoi.md)

Ứng dụng nghiên cứu cổ phiếu Việt Nam. Scanner đọc OHLCV và tính tín hiệu trên trình duyệt. Khuyến nghị tổng hợp đối chiếu điểm vào, mức vô hiệu, kháng cự và chi phí. Fundamental & Hold bổ sung báo cáo doanh nghiệp, định giá theo ngành và vùng theo dõi trung, dài hạn.

[Hướng dẫn v1.132 · Kiểm định chính sách T+, hồ sơ đầu tư theo kỳ hạn, PIT, cấp vốn và bằng chứng chiến thuật](docs/RELEASE-v1.132.md) · [Quyết định cuối v1.131](docs/RELEASE-v1.131.md)

[Hướng dẫn v1.113 · T+ 2,5 phiên, xem lại tín hiệu và kiểm tra R:R cho Hold, vùng mua gom](docs/RELEASE-v1.113.md)

[Hướng dẫn v1.112 · Trạng thái dòng tiền, phân kỳ VNINDEX, vốn hóa, VN30 và Hold cổ tức](docs/RELEASE-v1.112.md)

[Giá, khối lượng, hợp lưu mẫu hình và sửa lỗi localhost v1.99](docs/RELEASE-v1.99.md) · [Nỗ lực, mẫu hình và cổ tức v1.98](docs/RELEASE-v1.98.md) · [Tải tiếp lịch sử P/E và P/B ở v1.97.1](docs/RELEASE-v1.97.1.md) · [Thay đổi và nguồn dữ liệu v1.97](docs/RELEASE-v1.97.md) · [Ảnh giao diện](docs/preview-v1.96/README.md) · [Định dạng lịch sử chu kỳ](docs/CYCLE-DATA.md)

[Dòng tiền, radar, luân chuyển ngành và kiểm chứng lệnh v1.105–v1.108](docs/RELEASE-v1.108.md) · [Kế hoạch cổ tức v1.110](docs/RELEASE-v1.110.md) · [Sổ giao dịch và rủi ro v1.111](docs/RELEASE-v1.111.md)

[Chuẩn bị phiên v1.104 · GTGD trên Amihud, so top 2, vị thế, chuyển pha và cổ tức](docs/RELEASE-v1.104.md)

[Tổng quan v1.103 · Khuyến nghị phiên, tâm lý, chu kỳ, Amihud và Hold cổ tức](docs/RELEASE-v1.103.md)

[Tổng quan v1.102 · Bản đồ nhiệt theo ngành, cổ phiếu nổi bật và ngày định giá P/E, P/B](docs/RELEASE-v1.102.md)

[Tổng quan thị trường v1.101 · RVOL20, bản đồ và bảy workspace](docs/RELEASE-v1.101.md)

[Hướng dẫn và thay đổi v1.100 · R1–R4](docs/RELEASE-v1.100.md)

## Chạy trên máy cá nhân

Dùng Node.js 22.9 trở lên, ưu tiên Node 24 như CI. Tại thư mục chứa `package.json`, chạy

```sh
npm ci
npm run dev -- --port 8081
```

Mở [localhost:8081](http://localhost:8081). Chọn **Quét** để lấy dữ liệu thật hoặc **Thử Demo** để xem dữ liệu mô phỏng.

Vite tự cập nhật giao diện. Nếu sửa mã máy chủ hay `.env.local`, dừng rồi khởi động lại. Từ v1.99, `npm run dev` bỏ chế độ theo dõi file của Node vốn có thể lặp khởi động khi Vite tạo cấu hình tạm.

**Khi nâng cấp từ bản đang chạy**, dừng tiến trình cũ bằng Ctrl+C trước khi cập nhật. Chạy lại lệnh trên, mở đúng cổng và trình duyệt cũ, rồi quét lại. Không cần xóa dữ liệu trình duyệt. Nếu đổi địa chỉ, hãy tải bản sao JSON trước khi chuyển. Snapshot cũ thiếu cơ sở giá sẽ được giữ lại và yêu cầu quét mới.

**Tải tiếp lịch sử Hold** trong **Fundamental & Hold → Tải lịch sử P/E, P/B cả danh sách**. Dùng cùng trình duyệt và địa chỉ để ứng dụng nhận lại các mã đã tải đủ cùng kỳ. Bấm **Đồng bộ cơ bản** trước nếu danh sách có mã mới chưa có dữ liệu doanh nghiệp.

## Báo cáo kiểm toán và ảnh lịch sử

GitHub Actions lưu gói `quantlens-research-<commit>` gồm báo cáo nghiên cứu đã sinh và ảnh minh họa các bản cũ. Có thể tạo lại gói bằng `bash scripts/package-research-artifact.sh` trong bản sao Git có lịch sử đầy đủ. Tệp `scripts/research-artifact-files.txt` liệt kê nội dung. Dữ liệu đầu vào của kiểm thử vẫn nằm trong repo để CI chạy được từ bản sao sạch.

## Đọc một phiên

Chọn **Tổng quan → Chuẩn bị cuối phiên** để tải giá và xem **Kế hoạch đầu tư phiên**. Mở cơ hội T+, hồ sơ gom/Hold/cổ tức, cấp vốn theo ảnh tài khoản và Forward gắn cùng revision. Các nguồn cơ bản, cổ tức và giao dịch chỉ tải khi bạn yêu cầu. [Hướng dẫn luồng cuối phiên v1.135](docs/RELEASE-v1.135.md)

**Tổng quan → Khuyến nghị phiên** dùng cùng báo cáo với Khuyến nghị tổng hợp. Xem **Sức khỏe thị trường** ở Tổng quan hoặc **T+ Scanner → Market Health**. Tìm nhiều mã ở bảng Amihud để so độ nhạy hai chiều. Bản đồ khối lượng lấy 100 mã, RVOL20 lấy 40 mã và dùng chung ngưỡng GTGD TB20 mặc định 5 tỷ. [Công thức và giới hạn](docs/RELEASE-v1.103.md).

1. Chọn **Tổng quan → Bảng giá → RVOL20** để lọc mã giao dịch từ 2 lần trung bình 20 phiên trước hoặc khối lượng thấp. Bấm mũi tên trên từng mục để mở workspace. **Tổng quan → Scanner** cho biết giá, ngày giao dịch và số mã đã phân tích. Dữ liệu lỗi, thiếu lịch sử và lỗi phân tích được đếm riêng.
2. **Khuyến nghị tổng hợp** hiển thị R:R ròng ở giá phiên và ở giá vào tối đa nếu có vùng đạt điều kiện. TP2 cần xác nhận vượt TP1. Mở chi tiết để kiểm tra cấu trúc và chi phí.
3. **Hold dài hạn → PTKT + cơ bản → Đồng bộ cơ bản danh sách đang quét** để đối chiếu giá, kỳ báo cáo và vùng kiểm định MA20 tuần, tháng. Mở **Tiêu chí ngành** để xem căn cứ. Chọn **Fundamental & Hold** để theo dõi một danh sách riêng và tải lịch sử chi tiết.
4. **Market Map**, **Money Flow** và **Ngoại & tự doanh** bổ sung bối cảnh. Các nhóm ngành hoạt động dùng chung danh mục, có thể đối chiếu với phân cấp gốc ở Fundamental & Hold.

Chọn **T+ Scanner → Giá & volume** để đọc 1/5/10/20 phiên và đối chiếu hai cụm 5 phiên. Từ **Chủ đạo & hợp lưu**, bấm **Giá & volume** trên từng mã để mở đúng dòng. Trong **Hộp · Kênh · Mẫu hình**, **Thẻ tín hiệu** cho phép lọc phân kỳ, xu hướng và vị trí giá cùng mẫu.

Giá trên thẻ kỹ thuật thường tính bằng nghìn đồng. Các mức có hậu tố **đ** tính bằng đồng/cổ phiếu. Các ngưỡng là giả thuyết sàng lọc. Cần kiểm tra thanh khoản, sự kiện doanh nghiệp, ngày công bố và khả năng khớp lệnh trước khi sử dụng.

## Mẫu hình và cổ tức

- **Khuyến nghị tổng hợp → Kế hoạch phiên tới → Khuyến nghị theo mẫu hình** hiển thị giá từ lúc xác nhận, mốc còn giữ hoặc đã mất và cách đọc theo ba kỳ hạn. Mở **Nỗ lực và kết quả** để so giá và khối lượng với vị trí 63 và 252 phiên. Cùng phép tính được dùng ở hai bảng Scanner về giá và khối lượng.
- **Fundamental & Hold → Cổ tức → Quét cổ tức** lấy lịch quyền theo danh sách Hold. Có thể lọc tiền mặt đều, cổ tức CP, tỷ suất, lịch sắp tới và định giá theo ngành. Để đối chiếu định giá, cần đồng bộ cơ bản và OHLCV cùng phiên. Danh sách Scanner có cùng công cụ tại **Khuyến nghị tổng hợp → Hold dài hạn → PTKT + cơ bản** khi dùng dữ liệu thật.

## Máy chủ và triển khai

- Có thể sao chép `.env.example` sang `.env.local` để cấu hình `PORT` và `MARKET_API_KEY`. Khóa này bảo vệ API ứng dụng. Khi bật, nhập cùng khóa ở Cài đặt. Tránh đưa khóa vào URL hoặc Git.
- Chạy bản production bằng `npm run build` rồi `npm start -- --port 8081`. Lệnh Vite preview chỉ phục vụ tài nguyên tĩnh.
- Trên Vercel, import repo với preset Vite. Chọn thư mục chứa `package.json` làm gốc, Node 22.x hoặc 24.x, build bằng `npm run build`, output `dist`. Thêm biến môi trường nếu cần. Kiểm tra `/api/market?symbols=FPT&bars=400` qua giao diện hoặc header `x-market-key` khi có khóa.
- Giá dùng VNDirect và có nguồn dự phòng VPS. Giới hạn của nhà cung cấp, lịch nghỉ và điều chỉnh giá có thể ảnh hưởng kết quả. Cache local nằm trong `.cache/`. Trình duyệt lưu danh sách, báo cáo và snapshot theo địa chỉ đang mở.

## Kiểm tra

```sh
npm test
npm run build
npm run check:size
npx playwright install chromium
npm run test:ui
npm run package:release
```

Các kiểm thử tự động dùng dữ liệu cố định. Chạy `node --import tsx tests/live-smoke.ts` để kiểm tra nguồn thật. Bản đóng gói và SHA-256 nằm trong `release/`.

Replay nhiều phiên dùng dữ liệu giá đã xuất và vốn mô phỏng nhập riêng. Mở **Khuyến nghị tổng hợp → Kế hoạch phiên tới → Kiểm định chính sách T+ → Replay danh mục nhiều phiên**. Xem cách chuẩn bị export, lệnh CLI và giả định mô phỏng trong [ghi chú v1.133](docs/RELEASE-v1.133.md).

Bằng chứng theo mã, setup và revision có thể mở từ bảng quyết định và chi tiết mã. [Ghi chú v1.134](docs/RELEASE-v1.134.md)

## Bản đồ mã nguồn

| Phần cần sửa | Điểm bắt đầu |
| --- | --- |
| Dữ liệu giá, khóa, phân trang và cache | `server/market.mjs`, `server/price-cache.mjs`, `src/provider-prices.mjs`, `src/market-feed.ts`, `src/data.ts` |
| Phân tích và hàng đợi | `src/analysis-pipeline.ts`, `src/analysis-pool.ts`, `src/analysis.worker.ts`, `src/model.ts` |
| Chiến thuật, chi phí và mốc giá | `src/quant/`, `src/execution.ts`, `src/risk-levels.ts`, `src/recommend/range-plan.ts` |
| Phân ngành và ngoại lệ có nguồn | `src/workspace/industries.ts`, `src/workspace/sector-refinements.ts` |
| Dữ liệu doanh nghiệp | `server/finfo.mjs`, `src/hold/catalog.mjs`, `src/hold/fundamental-batch.mjs` |
| Lịch sử định giá Hold và cập nhật worker | `src/hold/valuation-batch.mjs`, `src/hold/history.mjs`, `src/hold/analysis-pipeline.mjs` |
| Nỗ lực và mẫu hình | `src/effort-result.ts`, `src/recommend/pattern-history.ts`, `src/recommend/PatternBoard.tsx` |
| Lịch quyền và tỷ suất cổ tức | `server/finfo.mjs`, `src/hold/dividends.mjs`, `src/hold/DividendBoard.jsx` |
| Phân tích cơ bản và kế hoạch | `src/hold/sector-evidence.mjs`, `src/hold/position-plan.mjs`, `src/recommend/fundamentals.mjs` |
| Kiểm định lịch sử | `src/cycle/`, `src/bulk-backtest.ts`, `tests/`, `e2e/` |

## Tài liệu

- [Nguồn tham khảo ban đầu](docs/RESEARCH.md), [Money Flow](docs/money-flow/RESEARCH.md), [trọng số](docs/backtest-weights-report.md), [kiểm tra v1.91–1.94](docs/REVIEW-v1.91-1.94.md).
- Các bản phát hành từ v1.80 được giữ trong [docs](docs/). Nội dung cũ hơn còn trong lịch sử Git.

### Quyết định cuối phiên (v1.131)

Xem **Khuyến nghị tổng hợp → Kế hoạch phiên tới → Quyết định cuối T+**
hoặc **Bàn giao dịch → Cơ hội & điều kiện**. Cả hai dùng chung trạng thái
sau Focus/cấu trúc/tỷ trọng, tách Có thể mua và Thăm dò. Scanner CSV chứa
cột raw/final; JSON quyết định ghi revision độc lập với nhật ký tín hiệu cũ.
Không đổi quyền mua, ngưỡng hoặc chi phí. Xem [release v1.131](docs/RELEASE-v1.131.md)
để biết kiểm thử, cách đối chiếu với baseline và phạm vi còn lại.
