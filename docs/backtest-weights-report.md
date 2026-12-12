# Báo cáo backtest tối ưu trọng số — Khuyến nghị tổng hợp

> Báo cáo mô phỏng lưu trữ. Từ v1.90, lệnh kiểm định dùng giá lịch sử thật và giữ nguyên trọng số. Xem [phương pháp và kết quả](RELEASE-v1.90.md).

*Tạo lúc: 2026-11-29T12:33:23.069Z · Thời gian chạy: 14s*

> ⚠️ **Cảnh báo dữ liệu:** backtest này dùng **dữ liệu tổng hợp (demoFeeds)** — chuỗi giá mô phỏng dạng sóng, **KHÔNG phải dữ liệu thị trường thật**. Kết quả chỉ dùng để kiểm tra **tính nhất quán** của mô hình trọng số (mã điểm cao có thực sự xếp hạng tốt theo lợi nhuận tương lai trong chính tập dữ liệu này không), **không phải bằng chứng hiệu quả giao dịch thật**.

## 1. Thiết lập backtest

- **Số mã:** 20 (lấy từ `FULL_WATCHLIST`): FPT, VCB, HPG, TCB, ACB, BID, MWG, SSI, VND, CTD, VHM, VIC, VRE, PNJ, MSN, GAS, PLX, SAB, STB, SHB
- **Số nến/mã:** 560
- **Walk-forward:** 27 cửa sổ, nến 410→540, bước 5 nến (cắt dữ liệu tại mỗi điểm, loại hẳn nến tương lai để chống look-ahead).
- **Khung giữ (forward):** T+ = 5 nến · Hold = 60 nến · Vùng mua gom = 20 nến.
- **Định nghĩa thắng:** T+ & Vùng mua gom: return > 0 · Hold: return > 2%.
- **Tối ưu:** random search 400 bộ trọng số/nhóm (Dirichlet, mỗi factor ≥ 0.05, tổng = 1), mục tiêu **tối đa hoá Spearman(điểm, lợi nhuận tương lai)**. Seed = 12345 (tái lập được).
- **Tổng số mẫu picks thu được:** 1420.
- **Ngưỡng áp dụng:** chỉ đổi trọng số khi Spearman cải thiện **≥ 10%** tương đối.

## 2. Kết quả tổng hợp (trước → sau tối ưu)

| Nhóm | Số mẫu | Spearman gốc | Spearman tối ưu | Cải thiện tương đối | Win rate gốc | Win rate tối ưu | Avg return Top | Quyết định |
|------|-------:|-------------:|----------------:|--------------------:|-------------:|----------------:|---------------:|-----------|
| Mua T+ | 540 | 0.431 | 0.453 | 5.1% | 49.6% | 49.6% | 2.6% | Giữ nguyên |
| Hold dài hạn | 360 | -0.135 | 0.252 | 286.2% | 43.3% | 43.3% | 19.7% | **Đổi trọng số** |
| Vùng mua gom | 520 | 0.193 | 0.279 | 44.6% | 48.8% | 48.8% | 8.8% | **Đổi trọng số** |

*Win rate ở đây tính trên toàn bộ pool mẫu (không phụ thuộc trọng số — vì cùng tập mã); cột quan trọng để so sánh chất lượng xếp hạng là **Spearman** và **Avg return Top**.*

## 3. Chi tiết từng nhóm

### Mua T+ (giữ 5 nến)

- Spearman(điểm, lợi nhuận): **0.431 → 0.453** (5.1% tương đối).
- Win rate Top (5×6 mã điểm cao nhất): 63.3% → 73.3%.
- Avg return — toàn bộ: -0.1% · nhóm Top: **2.6%**.

**Trọng số gốc vs tối ưu & tương quan từng factor:**

| Factor | Trọng số gốc | Trọng số tối ưu | Spearman(factor, return) | Nhận xét |
|--------|-------------:|----------------:|-------------------------:|----------|
| `focus` | 0.40 | 0.10 ↓ | 0.378 | Tương quan dương rõ — xứng đáng trọng số cao |
| `strength` | 0.18 | 0.06 ↓ | 0.374 | Tương quan dương rõ — xứng đáng trọng số cao |
| `execution` | 0.20 | 0.27 ↑ | 0.058 | Tương quan yếu |
| `flow` | 0.12 | 0.23 ↑ | 0.363 | Tương quan dương rõ — xứng đáng trọng số cao |
| `rs20` | 0.10 | 0.34 ↑ | 0.375 | Tương quan dương rõ — xứng đáng trọng số cao |

**Quyết định:** ⏸️ **Giữ trọng số gốc** — cải thiện dưới ngưỡng 10% tương đối, trọng số hiện tại đã hợp lý.

### Hold dài hạn (giữ 60 nến)

- Spearman(điểm, lợi nhuận): **-0.135 → 0.252** (286.2% tương đối).
- Win rate Top (5×6 mã điểm cao nhất): 6.7% → 90.0%.
- Avg return — toàn bộ: -0.1% · nhóm Top: **19.7%**.

**Trọng số gốc vs tối ưu & tương quan từng factor:**

| Factor | Trọng số gốc | Trọng số tối ưu | Spearman(factor, return) | Nhận xét |
|--------|-------------:|----------------:|-------------------------:|----------|
| `trend` | 0.30 | 0.08 ↓ | -0.424 | Tương quan âm — nên giảm ảnh hưởng |
| `rs` | 0.25 | 0.07 ↓ | -0.146 | Tương quan yếu |
| `strength` | 0.20 | 0.07 ↓ | -0.104 | Tương quan yếu |
| `flow` | 0.15 | 0.23 ↑ | 0.329 | Tương quan dương rõ — xứng đáng trọng số cao |
| `base` | 0.10 | 0.55 ↑ | 0.413 | Tương quan dương rõ — xứng đáng trọng số cao |

**Quyết định:** ✅ **Áp dụng trọng số tối ưu** (cải thiện vượt ngưỡng).

### Vùng mua gom (giữ 20 nến)

- Spearman(điểm, lợi nhuận): **0.193 → 0.279** (44.6% tương đối).
- Win rate Top (5×6 mã điểm cao nhất): 50.0% → 63.3%.
- Avg return — toàn bộ: 0.1% · nhóm Top: **8.8%**.

**Trọng số gốc vs tối ưu & tương quan từng factor:**

| Factor | Trọng số gốc | Trọng số tối ưu | Spearman(factor, return) | Nhận xét |
|--------|-------------:|----------------:|-------------------------:|----------|
| `base` | 0.30 | 0.38 ↑ | 0.179 | Tương quan dương rõ — xứng đáng trọng số cao |
| `nearSupport` | 0.25 | 0.06 ↓ | 0.045 | Gần như không tương quan trong tập này |
| `dryUp` | 0.20 | 0.14 ↓ | 0.000 | Gần như không tương quan trong tập này |
| `structure` | 0.15 | 0.34 ↑ | 0.279 | Tương quan dương rõ — xứng đáng trọng số cao |
| `flow` | 0.10 | 0.08 ↓ | 0.037 | Gần như không tương quan trong tập này |

**Quyết định:** ✅ **Áp dụng trọng số tối ưu** (cải thiện vượt ngưỡng).

## 4. Giải thích & khuyến nghị tinh chỉnh khi có dữ liệu thật

- **Vì sao một số factor quan trọng hơn:** factor có Spearman dương cao với lợi nhuận tương lai nghĩa là, trong tập dữ liệu, mã được factor đó chấm điểm cao thường tăng giá sau đó → nên giữ/nâng trọng số. Factor tương quan ~0 hoặc âm đóng góp ít (hoặc nhiễu) cho việc xếp hạng.
- **Hạn chế dữ liệu tổng hợp:** chuỗi demo có cấu trúc sóng mượt, nên các factor bắt xu hướng/động lượng dễ tương quan cao một cách "nhân tạo". Con số tuyệt đối (Spearman, win rate) **không** chuyển trực tiếp sang thị trường thật.
- **Khi có dữ liệu thật:** nên (1) thay `demoFeeds` bằng feed lịch sử thật (nguồn VNDirect/VPS) cho ≥ 100 mã, nhiều năm; (2) tách **train/validation theo thời gian** (tối ưu trên nửa đầu, kiểm tra trên nửa sau) để tránh overfit; (3) thêm chi phí giao dịch vào forward return; (4) kiểm định ổn định của trọng số qua nhiều giai đoạn thị trường (bull/bear/sideways) trước khi chốt.
- Phiên bản mô phỏng của script còn trong lịch sử Git ở v1.87. Lệnh hiện tại thực hiện quy trình kiểm định trên giá thật của v1.90.
