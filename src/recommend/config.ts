import {LIQUIDITY} from '../liquidity';
// ===========================================================================
// CẤU HÌNH MÔ HÌNH "KHUYẾN NGHỊ TỔNG HỢP"
// ---------------------------------------------------------------------------
// Trọng số chấm điểm nằm ở đây để bạn tự tinh chỉnh mà không phải sửa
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
// --- Nhóm MUA T+ (lướt sóng ngắn hạn, vài phiên đến ~2 tuần) ---------------
// Giữ tỷ lệ gốc 16:12 giữa hai nhóm độc lập. STRENGTH-1 đã gồm CMF20 và RS20.
// Focus và trạng thái thực thi chỉ quyết định quyền vào lệnh.
export const TPLUS_WEIGHTS: WeightSet = {strength: 16/28, pattern: 12/28};

// Hold: quality and relative valuation first, with technical confirmation.
export const HOLD_WEIGHTS: WeightSet = {
  valuation: 1/3, technical: 2/3,
};

export const TECH_HOLD_WEIGHTS: WeightSet = {
  week: .35, month: .30, relative: .15, flow: .10, pattern: .10,
};

// --- Nhóm VÙNG MUA GOM (tích lũy dần quanh vùng giá tốt) -------------------
// Wyckoff/VCP: nền chặt, khô cung, cấu trúc chưa gãy, giá về vùng hỗ trợ.
// Bộ gốc, không dùng kết quả tối ưu trên demoFeeds.
export const ACCUMULATE_WEIGHTS: WeightSet = {
  base: .30, nearSupport: .25, dryUp: .20, structure: .15, flow: .10,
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
  minAvgValue: LIQUIDITY.shortlist,
  // Số nến tối thiểu để đủ cơ sở đọc nền/ xu hướng.
  minCandles: 60,
  // Số mã tối đa hiển thị mỗi nhóm.
  perGroupLimit: 12,
  // Ngưỡng điểm tối thiểu để một mã vào danh sách gợi ý của nhóm.
  minScore: { tplus: 55, hold: 47, accumulate: 55, reversal: 45 } as Record<string, number>,
  // Khoảng cách coi là "sát hỗ trợ" (%).
  nearSupportPct: 6,
  valuationTolerancePct: 6,
  // RVOL coi là khô cung (≤ ngưỡng này là tốt).
  dryUpRvol: 0.9,
  // Ngưỡng đạt tiêu chí theo điểm tổng.
  confidence: { high: 75, good: 62, medium: 48 },
} as const;

// Diễn giải mức đạt tiêu chí ra tiếng Việt.
export function confidenceLabel(score: number): string {
  const c = RECOMMEND_CONFIG.confidence;
  return score >= c.high ? 'Cao' : score >= c.good ? 'Khá' : score >= c.medium ? 'Trung bình' : 'Thấp';
}

// Kiểm tra bộ trọng số có tổng ~1 (dùng khi chỉnh tay để tránh lệch thang điểm).
export function weightsOk(w: WeightSet): boolean {
  const sum = Object.values(w).reduce((s, x) => s + x, 0);
  return Math.abs(sum - 1) < 1e-6;
}

// Giữ tên cũ cho chương trình đối chứng và các bản xuất đã lưu.
export const TPLUS_WEIGHTS_LEGACY=TPLUS_WEIGHTS;
export const RECOMMEND_WEIGHTS_VERSION='RANK-1';
export const TPLUS_RANK:WeightSet={strength:.30,pattern:.25,rank:.25,flowReal:.20};
export const HOLD_RANK:WeightSet={week:.30,month:.25,relative:.10,flow:.10,pattern:.10,rank:.15};

export const REVERSAL_WEIGHTS_LEGACY=REVERSAL_WEIGHTS;
export const TURN_WEIGHTS:WeightSet={position:.15,fading:.15,pattern:.25,flow:.10,support:.10,confirm:.25};
