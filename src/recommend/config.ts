// ===========================================================================
// CẤU HÌNH MÔ HÌNH "KHUYẾN NGHỊ TỔNG HỢP"
// ---------------------------------------------------------------------------
// Toàn bộ trọng số chấm điểm nằm ở đây để bạn tự tinh chỉnh mà không phải sửa
// engine. Mỗi nhóm (Mua T+, Hold dài hạn, Vùng mua gom) có một bộ trọng số
// cộng lại = 1.0. Điểm tổng mỗi mã = 100 × Σ(trọng số × mức đạt của yếu tố),
// trong đó mỗi "mức đạt" được chuẩn hoá về khoảng 0–1 trong engine.
//
// Cơ sở lý thuyết tham khảo: CANSLIM & Minervini SEPA/Trend Template (xu hướng
// + sức mạnh tương đối), Wyckoff accumulation / VCP (nền tích lũy khô cung),
// luân chuyển dòng tiền ngành (sector rotation) và dòng tiền MFI/CMF/OBV.
// Đây là công cụ hỗ trợ ra quyết định, KHÔNG phải khuyến nghị đầu tư.
// ===========================================================================

export interface WeightSet { [factor: string]: number }

// ===========================================================================
// HIỆU CHỈNH TRỌNG SỐ TỪ BACKTEST (scripts/backtest-recommend-weights.ts)
// Chạy: 2026-11-29 · 20 mã · 560 nến/mã · 27 cửa sổ walk-forward · 400 lượt
// random search/nhóm · mục tiêu tối đa Spearman(điểm, lợi nhuận tương lai).
//
// ⚠️ NGUỒN DỮ LIỆU: backtest dùng DỮ LIỆU TỔNG HỢP (demoFeeds) — KHÔNG phải
// thị trường thật. Trọng số dưới đây là KẾT QUẢ TẠM THỜI, cần kiểm định lại
// bằng dữ liệu lịch sử thật trước khi tin dùng cho giao dịch thực.
//   - T+ (Mua T+):  cải thiện Spearman 5.1% (< ngưỡng 10%) → GIỮ NGUYÊN trọng số gốc.
//   - Hold:         cải thiện 286% (Spearman -0.135 → 0.252) → ĐÃ ĐỔI (xem caveat).
//   - Vùng mua gom: cải thiện 44.6% (Spearman 0.193 → 0.279) → ĐÃ ĐỔI.
// Chi tiết & cách hoàn tác: docs/backtest-weights-report.md.
// ===========================================================================

// --- Nhóm MUA T+ (lướt sóng ngắn hạn, vài phiên đến ~2 tuần) ---------------
// Ưu tiên điểm vào sẵn sàng, sức mạnh giá và dòng tiền ngắn hạn.
// Backtest chỉ cải thiện 5.1% (< 10%) → giữ nguyên trọng số gốc đã hợp lý.
// v1.70: bổ sung factor `pattern` (điểm mẫu hình khung D từ structure engine) và
// chuẩn hoá lại để tổng vẫn = 1.0.
export const TPLUS_WEIGHTS: WeightSet = {
  focus: 0.36,      // Điểm engine ưu tiên T+ (focus.ts) — đã tổng hợp MA/BB/DG/SMC/thực thi
  strength: 0.16,   // Sức mạnh kỹ thuật tổng (STRENGTH-1)
  execution: 0.18,  // Mức sẵn sàng thực thi theo decision engine (BUY_NOW/PROBE/WAIT)
  flow: 0.10,       // Dòng tiền CMF20 ≥ 0
  rs20: 0.08,       // Sức mạnh tương đối 20 phiên so VNINDEX
  pattern: 0.12,    // Mẫu hình giá khung D (structure engine): tăng & vừa xác nhận > đang tạo
};

// --- Nhóm HOLD DÀI HẠN (đầu tư xu hướng, vài tháng trở lên) ----------------
// Theo trend template của Minervini + sức mạnh tương đối dài hạn.
// Trọng số GỐC (lý thuyết Minervini): { trend:0.30, rs:0.25, strength:0.20, flow:0.15, base:0.10 }
// ⚠️ CAVEAT: dữ liệu demo là chuỗi sóng mang tính HỒI QUY VỀ TRUNG BÌNH, nên
// factor `trend` bị tương quan ÂM (-0.42) — đây là ARTEFACT của dữ liệu tổng hợp,
// KHÔNG phủ nhận giá trị thực của trend-following. Với dữ liệu thật rất có thể
// cần nâng lại `trend`/`rs`. Giữ bộ tối ưu để nhất quán với quy trình backtest,
// nhưng ĐÂY LÀ MỤC ƯU TIÊN KIỂM ĐỊNH LẠI khi có dữ liệu thị trường thật.
// v1.70: bổ sung factor `pattern` (điểm mẫu hình khung W/M từ structure engine)
// cho góc nhìn dài hạn; chuẩn hoá lại để tổng vẫn = 1.0.
export const HOLD_WEIGHTS: WeightSet = {
  trend: 0.07,      // (gốc 0.30) Trend template: giá > MA50 > MA200, MA50 dốc lên
  rs: 0.06,         // (gốc 0.25) RS20 + RS60 so VNINDEX (leaders dẫn dắt)
  strength: 0.06,   // (gốc 0.20) Sức mạnh kỹ thuật tổng
  flow: 0.21,       // (gốc 0.15) Dòng tiền tích cực (CMF) + nền tích lũy
  base: 0.50,       // (gốc 0.10) Chất lượng nền (đang giữ nền / vừa rời nền)
  pattern: 0.10,    // Mẫu hình giá khung W/M (structure engine): tăng & vừa xác nhận > đang tạo
};

// --- Nhóm VÙNG MUA GOM (tích lũy dần quanh vùng giá tốt) -------------------
// Wyckoff/VCP: nền chặt, khô cung, cấu trúc chưa gãy, giá về vùng hỗ trợ.
// Trọng số GỐC: { base:0.30, nearSupport:0.25, dryUp:0.20, structure:0.15, flow:0.10 }
// Backtest nâng `structure` (tương quan +0.28) và `base`, hạ `nearSupport`/`flow`
// (gần như không tương quan trong tập demo). Cải thiện Spearman 44.6%.
export const ACCUMULATE_WEIGHTS: WeightSet = {
  base: 0.38,       // (gốc 0.30) Trạng thái nền tích lũy (BASE / nền ngắn PREPARE)
  nearSupport: 0.06,// (gốc 0.25) Giá về sát hỗ trợ/đáy hộp/Fib 0.5–0.618/MA200
  dryUp: 0.14,      // (gốc 0.20) Khô cung: RVOL thấp
  structure: 0.34,  // (gốc 0.15) Cấu trúc chưa gãy (không mất MA9 / nền chưa vỡ)
  flow: 0.08,       // (gốc 0.10) Dòng tiền chưa xấu (CMF ≥ 0) — proxy "cơ bản không xấu"
};

// --- Nhóm ĐẢO CHIỀU / HỒI KỸ THUẬT TỪ ĐÁY (v1.70) -------------------------
// Dành cho mã ở VỊ TRÍ GIÁ THẤP (dưới MA200 / sát đáy hộp / giảm sâu từ đỉnh)
// mà lực giảm đang yếu dần (impulse hồi sớm, phân kỳ dương, CMF cải thiện,
// khô cung rồi có cầu) và/hoặc có mẫu hình đảo chiều tăng (Hai/Ba đáy, VĐV
// ngược, Nêm giảm, Lấy lại đáy, Kim cương đáy). Đây là NHÓM RỦI RO CAO: trong
// thị trường giảm mạnh đa số chỉ là ỨNG VIÊN bắt đáy, KHÔNG phải tín hiệu mua
// đã xác nhận. Luôn tuân thủ vùng mua / cắt lỗ.
export const REVERSAL_WEIGHTS: WeightSet = {
  position: 0.25,   // Vị thế giá thấp (dưới MA200 / giảm sâu từ đỉnh 120 / sát đáy hộp)
  fading: 0.25,     // Lực giảm yếu dần (impulse hồi sớm, RVOL chưa quá nóng)
  pattern: 0.30,    // Mẫu hình đảo chiều tăng khung D (structure engine)
  flow: 0.10,       // Dòng tiền cải thiện (CMF hồi từ âm)
  support: 0.10,    // Giá sát vùng hỗ trợ gần nhất
};

// --- Ngưỡng lọc & hiển thị -------------------------------------------------
export const RECOMMEND_CONFIG = {
  // Thanh khoản tối thiểu (GTGD trung bình 20 phiên, VNĐ/ngày) để được xét.
  minAvgValue: 3e9,
  // Số nến tối thiểu để đủ cơ sở đọc nền/ xu hướng.
  minCandles: 60,
  // Số mã tối đa hiển thị mỗi nhóm.
  perGroupLimit: 12,
  // Ngưỡng điểm tối thiểu để một mã vào danh sách gợi ý của nhóm.
  minScore: { tplus: 55, hold: 60, accumulate: 55, reversal: 45 } as Record<string, number>,
  // Khoảng cách coi là "sát hỗ trợ" (%).
  nearSupportPct: 6,
  // RVOL coi là khô cung (≤ ngưỡng này là tốt).
  dryUpRvol: 0.9,
  // Ngưỡng tin cậy theo điểm tổng.
  confidence: { high: 75, good: 62, medium: 48 },
} as const;

// Diễn giải mức tin cậy ra tiếng Việt.
export function confidenceLabel(score: number): string {
  const c = RECOMMEND_CONFIG.confidence;
  return score >= c.high ? 'Cao' : score >= c.good ? 'Khá' : score >= c.medium ? 'Trung bình' : 'Thấp';
}

// Kiểm tra bộ trọng số có tổng ~1 (dùng khi chỉnh tay để tránh lệch thang điểm).
export function weightsOk(w: WeightSet): boolean {
  const sum = Object.values(w).reduce((s, x) => s + x, 0);
  return Math.abs(sum - 1) < 1e-6;
}
